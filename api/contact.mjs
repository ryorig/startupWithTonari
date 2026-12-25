// Vercel でお問い合わせを受け取り、Resend か Google Apps Script でメールにして送る（設定は worker/README.md）
import { contact, makeGoogle } from '../worker/contact.mjs';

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

const google = process.env.CONTACT_WEBHOOK_URL?.trim();
const handle = request => contact(request, {
  MAIL_FROM: process.env.MAIL_FROM || 'onboarding@resend.dev',
  MAIL_TO: process.env.MAIL_TO || 'nakamotoryoke@gmail.com',
  EMAIL: google ? makeGoogle(google) : makeEmail(process.env.RESEND_API_KEY?.trim()),
});
export const POST = handle;
export const GET = handle;
export const maxDuration = 30;
