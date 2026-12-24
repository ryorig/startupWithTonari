// サイト本体は Cloudflare がそのまま配信する。ここに来るのは「/」、フォームの送信、ないページだけ
const FIELDS = { name: ['お名前', 100], org: ['会社名・団体名・学校名', 200], role: ['所属・役職', 100], email: ['メールアドレス', 200], tel: ['電話番号', 50], body: ['お問い合わせ内容', 5000] };
const json = (status, data) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const fail = (status, message) => json(status, { ok: false, message });

export async function contact(request, env) {
  if (request.method !== 'POST') return fail(405, 'この方法では送信できません。');
  if (request.headers.get('origin') !== new URL(request.url).origin) return fail(403, 'このページからは送信できません。');
  if (!(request.headers.get('content-type') ?? '').startsWith('application/json')) return fail(415, '送信の形式が正しくありません。');
  if (env.LIMIT && !(await env.LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' })).success) return fail(429, '続けて送信されています。1分ほど待ってから、もう一度お試しください。');
  let input;
  try {
    const raw = await request.text(); if (raw.length > 20000) return fail(413, '内容が長すぎます。');
    input = JSON.parse(raw);
  } catch { return fail(400, '送信の形式が正しくありません。'); }
  if (!input || typeof input !== 'object') return fail(400, '送信の形式が正しくありません。');
  if (input.website) return json(200, { ok: true }); // 人には見えない欄。埋めるのは自動送信だけなので捨てる
  const v = {};
  for (const [k, [label, max]] of Object.entries(FIELDS)) {
    let s = typeof input[k] === 'string' ? input[k].trim() : '';
    if (k !== 'body') s = s.replace(/[\u0000-\u001f\u007f]+/g, ' ');
    if (s.length > max) return fail(400, `「${label}」は${max}字以内で入力してください。`);
    v[k] = s;
  }
  if (!v.name || !v.body || input.agree !== true) return fail(400, '必須項目を入力してください。');
  if (!/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(v.email)) return fail(400, 'メールアドレスを確認してください。');
  try {
    await env.EMAIL.send({
      from: { email: env.MAIL_FROM, name: '隣の高専生 お問い合わせ' }, to: env.MAIL_TO, replyTo: v.email,
      subject: `【隣の高専生】お問い合わせ（${v.org || v.name}）`,
      text: Object.entries(FIELDS).map(([k, [label]]) => `【${label}】\n${v[k] || '—'}`).join('\n\n'),
    });
  } catch (e) {
    console.error('お問い合わせメールを送れませんでした', e?.code, e?.message); // 入力内容は記録しない
    return fail(502, '送信できませんでした。');
  }
  return json(200, { ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/contact') return contact(request, env);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405 });
    if (url.pathname === '/') return env.ASSETS.fetch(new Request(new URL('/index.html', url), request));
    // 「/news」のように .html を省いた住所でも開けるようにする
    if (/^\/[\w-]+\/?$/.test(url.pathname)) {
      const page = url.pathname.replace(/\/$/, '') + '.html';
      if ((await env.ASSETS.fetch(new Request(new URL(page, url), { method: 'HEAD' }))).ok) return Response.redirect(new URL(page + url.search, url).href, 301);
    }
    return new Response('<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>ページが見つかりません｜隣の高専生</title><body style="font-family:sans-serif;padding:15vh 24px;text-align:center;color:#213a89"><h1 style="font-size:22px">ページが見つかりません</h1><p><a href="/index.html" style="color:inherit">トップへ戻る</a></p>', { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
  },
};
