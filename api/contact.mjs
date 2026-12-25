// Vercel でお問い合わせを受け取り、Resend か Google Apps Script でメールにして送る（設定は worker/README.md）
import { contact } from '../worker/contact.mjs';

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
      const r = await fetchImpl(url, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ replyTo: m.replyTo, subject: m.subject, text: m.text }) });
      const d = await r.json().catch(() => null); // 失敗したときは HTML が返る
      if (!r.ok || d?.ok !== true) throw new Error(`Google Apps Script ${r.status}`);
    },
  };
}

const google = process.env.CONTACT_WEBHOOK_URL?.trim();
const handle = request => contact(request, {
  MAIL_FROM: process.env.MAIL_FROM || 'onboarding@resend.dev',
  MAIL_TO: process.env.MAIL_TO || 'nakamotoryoke@gmail.com',
  EMAIL: google ? makeGoogle(google) : makeEmail(process.env.RESEND_API_KEY?.trim()),
});
export const POST = handle;
export const GET = handle;
export const maxDuration = 30;
