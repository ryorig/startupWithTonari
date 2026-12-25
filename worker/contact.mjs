// お問い合わせの受け取り。Vercel（api/contact.mjs）と Cloudflare（worker/index.js）で共通
const FIELDS = { name: ['お名前', 100], org: ['会社名・団体名・学校名', 200], role: ['所属・役職', 100], email: ['メールアドレス', 200], tel: ['電話番号', 50], body: ['お問い合わせ内容', 5000] };
const json = (status, data) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const fail = (status, message) => json(status, { ok: false, message });

export async function contact(request, env) {
  if (request.method !== 'POST') return fail(405, 'この方法では送信できません。');
  const from = request.headers.get('origin'), host = request.headers.get('x-forwarded-host') ?? new URL(request.url).host;
  if (!from || !URL.canParse(from) || new URL(from).host !== host) return fail(403, 'このページからは送信できません。');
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

/** worker/google-apps-script.gs を公開した URL に渡す。届け先はスクリプト側で決まる */
export function makeGoogle(url, fetchImpl = fetch) {
  return {
    async send(m) {
      const r = await fetchImpl(url, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ replyTo: m.replyTo, subject: m.subject, text: m.text }) });
      const d = await r.json().catch(() => null); // 失敗したときは HTML が返る
      if (!r.ok || d?.ok !== true) throw new Error(`Google Apps Script ${r.status}`);
    },
  };
}
