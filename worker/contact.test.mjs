import test from 'node:test';
import assert from 'node:assert/strict';
import { contact } from './contact.mjs';
import worker from './index.js';
import { makeEmail, makeGoogle } from './mail.mjs';
const OK = { name: '山田', org: '株式会社例', role: '', email: 'a@example.com', tel: '', body: '相談です\n2行目', agree: true, website: '' };
const run = async (over = {}, { env = {}, origin = 'https://tonari.ac', method = 'POST' } = {}) => {
  const sent = [];
  const r = await contact(new Request('https://tonari.ac/api/contact', { method, headers: { origin, 'content-type': 'application/json' }, body: method === 'POST' ? JSON.stringify({ ...OK, ...over }) : undefined }), { MAIL_FROM: 'no-reply@tonari.ac', MAIL_TO: 'to@example.com', EMAIL: { send: async m => { sent.push(m); } }, ...env });
  return { status: r.status, body: await r.json(), sent };
};
test('届くメールの中身が正しい', async () => { const r = await run(); assert.equal(r.status, 200); assert.equal(r.sent[0].replyTo, 'a@example.com'); assert.match(r.sent[0].subject, /株式会社例/); assert.match(r.sent[0].text, /相談です\n2行目/); });
test('必須項目、同意、メールの形を確かめる', async () => { for (const o of [{ name: ' ' }, { body: '' }, { agree: false }, { email: 'x' }, { email: 'a@b.com, c@d.com' }, { body: 'あ'.repeat(5001) }]) { const r = await run(o); assert.equal(r.status, 400); assert.equal(r.sent.length, 0); } });
test('件名に改行を入れられない', async () => { const r = await run({ org: 'A\r\nBcc: x@y.z' }); assert.ok(!/[\r\n]/.test(r.sent[0].subject)); });
test('自動送信は捨てる', async () => { const r = await run({ website: 'http://spam' }); assert.equal(r.sent.length, 0); });
test('別のサイトからと GET は断る', async () => { assert.equal((await run({}, { origin: 'https://evil.example' })).status, 403); assert.equal((await run({}, { method: 'GET' })).status, 405); });
test('回数の上限を守る', async () => assert.equal((await run({}, { env: { LIMIT: { limit: async () => ({ success: false }) } } })).status, 429));
test('メールが送れなければ失敗を返す', async () => { const r = await run({}, { env: { EMAIL: { send: async () => { throw new Error('x'); } } } }); assert.equal(r.status, 502); assert.equal(r.body.ok, false); });
test('別の住所の送信元は、転送された住所と違えば断る', async () => {
  const req = o => new Request('http://internal/api/contact', { method: 'POST', headers: { origin: o, 'x-forwarded-host': 'tonari.ac', 'content-type': 'application/json' }, body: JSON.stringify(OK) });
  const env = { MAIL_FROM: 'a@b.c', MAIL_TO: 'd@e.f', EMAIL: { send: async () => {} } };
  assert.equal((await contact(req('https://tonari.ac'), env)).status, 200); assert.equal((await contact(req('https://evil.example'), env)).status, 403);
});
test('Resend に正しい形で渡す', async () => {
  let got; const mail = makeEmail('KEY', async (u, o) => { got = { u, o }; return new Response('{}', { status: 200 }); });
  await mail.send({ from: { email: 'x@y.z', name: '隣の高専生' }, to: 'to@example.com', replyTo: 'a@example.com', subject: 's', text: 't' });
  const b = JSON.parse(got.o.body); assert.equal(got.u, 'https://api.resend.com/emails'); assert.equal(got.o.headers.authorization, 'Bearer KEY');
  assert.equal(b.from, '隣の高専生 <x@y.z>'); assert.deepEqual(b.to, ['to@example.com']); assert.equal(b.reply_to, 'a@example.com');
});
test('キーがない、または Resend が断ったら失敗にする', async () => {
  const m = { from: { email: 'x@y.z', name: 'n' }, to: 't', subject: 's', text: 't' };
  await assert.rejects(makeEmail('').send(m)); await assert.rejects(makeEmail('K', async () => new Response('no', { status: 403 })).send(m));
});
test('Google Apps Script は ok が返ったときだけ成功にする', async () => {
  const m = { replyTo: 'a@example.com', subject: 's', text: 't' };
  await makeGoogle('https://script.google.com/x', async () => Response.json({ ok: true })).send(m);
  await assert.rejects(makeGoogle('https://script.google.com/x', async () => Response.json({ ok: false })).send(m));
  await assert.rejects(makeGoogle('https://script.google.com/x', async () => new Response('<html>ログイン</html>')).send(m));
});
test('Cloudflare では登録した Google の URL に送り、未登録なら失敗にする', async t => {
  const req = () => new Request('https://tonari.ac/api/contact', { method: 'POST', headers: { origin: 'https://tonari.ac', 'content-type': 'application/json' }, body: JSON.stringify(OK) });
  const calls = []; t.mock.method(globalThis, 'fetch', async (u, o) => { calls.push({ u, b: JSON.parse(o.body) }); return Response.json({ ok: true }); });
  assert.equal((await worker.fetch(req(), { CONTACT_WEBHOOK_URL: ' https://script.google.com/x ' })).status, 200);
  assert.equal(calls[0].u, 'https://script.google.com/x'); assert.equal(calls[0].b.replyTo, 'a@example.com');
  assert.equal((await worker.fetch(req(), {})).status, 502); assert.equal(calls.length, 1);
});
