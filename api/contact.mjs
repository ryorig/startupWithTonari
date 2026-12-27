// Vercel でお問い合わせを受け取り、Resend か Google Apps Script でメールにして送る（設定は worker/README.md）
import { contact } from '../worker/contact.mjs';
import { makeEmail, makeGoogle } from '../worker/mail.mjs';

const google = process.env.CONTACT_WEBHOOK_URL?.trim();
const handle = request => contact(request, {
  MAIL_FROM: process.env.MAIL_FROM || 'onboarding@resend.dev',
  MAIL_TO: process.env.MAIL_TO || 'nakamotoryoke@gmail.com',
  EMAIL: google ? makeGoogle(google) : makeEmail(process.env.RESEND_API_KEY?.trim()),
});
export const POST = handle;
export const GET = handle;
export const maxDuration = 30;
