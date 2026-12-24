import test from 'node:test';
import assert from 'node:assert/strict';
import { contact } from './index.js';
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
