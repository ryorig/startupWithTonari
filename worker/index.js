// サイト本体は Cloudflare がそのまま配信する。ここに来るのは「/」、フォームの送信、ないページだけ
import { contact, makeGoogle } from './contact.mjs';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/contact') return contact(request, { ...env, EMAIL: { send: m => { if (!env.CONTACT_WEBHOOK_URL) throw new Error('CONTACT_WEBHOOK_URL が未登録'); return makeGoogle(env.CONTACT_WEBHOOK_URL.trim()).send(m); } } });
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
