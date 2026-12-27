// お問い合わせメールの送り方。Vercel（api/contact.mjs）と Cloudflare（worker/index.js）で共通
export function makeEmail(key, fetchImpl = fetch) {
  return {
    async send(m) {
      if (!key) throw new Error('RESEND_API_KEY が未登録');
      const r = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(9000),
        body: JSON.stringify({ from: `${m.from.name} <${m.from.email}>`, to: [m.to], reply_to: m.replyTo, subject: m.subject, text: m.text }),
      });
      if (!r.ok) throw new Error(`Resend ${r.status}`);
    },
  };
}

/** worker/google-apps-script.gs を公開した URL に渡す。届け先はスクリプト側で決まる */
export function makeGoogle(url, fetchImpl = fetch) {
  return {
    async send(m) {
      if (!url) throw new Error('CONTACT_WEBHOOK_URL が未登録');
      const r = await fetchImpl(url, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ replyTo: m.replyTo, subject: m.subject, text: m.text }) });
      const d = await r.json().catch(() => null); // 失敗したときは HTML が返る
      if (!r.ok || d?.ok !== true) throw new Error(`Google Apps Script ${r.status}`);
    },
  };
}
