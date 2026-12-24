import test from 'node:test';
import assert from 'node:assert/strict';
import { checkArticles, namesIn, pageText, parseFeed, robotsAllows, urlKey, verify } from './lib.mjs';
import { collect, makeGet } from './collect.mjs';

const SRC = '長岡工業高等専門学校（以下「長岡高専」）は令和8年12月16日、学生が企業の課題に取り組む発表会を開いた。機械工学科4年の山田 太郎さんらの4チームが、１，２００人の来場者を前に8テーマの成果を発表した。' + '学生は半年かけて準備を進めてきた。'.repeat(12);
const GOOD = { publish: true, title: '長岡高専の4チーム、企業の課題8テーマに挑む', summary: '長岡高専の学生が12月16日、地元企業の困りごとに向き合った成果を披露した。4つのチームが半年ほど準備を重ね、来場した1200人に解決のアイデアを伝えた。', schools: ['長岡'], category: '研究・開発' };

test('RSS 2.0、RSS 1.0 を読める', () => {
  const a = parseFeed('<rss><item><title><![CDATA[A &amp; B]]></title><link>https://x.jp/1</link><pubDate>Wed, 23 Dec 2026 01:00:00 +0000</pubDate></item></rss>');
  assert.equal(a[0].title, 'A & B'); assert.equal(a[0].date.toISOString(), '2026-12-23T01:00:00.000Z');
  const b = parseFeed('<rdf:RDF><items><rdf:Seq/></items><item rdf:about="https://x.jp/2"><title>B</title><link>https://x.jp/2</link><dc:date>2026-12-24T10:50:00+09:00</dc:date></item></rdf:RDF>');
  assert.equal(b.length, 1); assert.equal(b[0].url, 'https://x.jp/2');
});
test('PR TIMES の .jp と .com を同じ記事とみなす', () => assert.equal(urlKey('https://prtimes.jp/main/a.html'), urlKey('https://prtimes.com/main/a.html?utm_source=x')));
test('本文だけを取り出す', () => assert.ok(!pageText(`<body><nav>メニュー</nav><article><p>${SRC}</p><script>x()</script></article></body>`).match(/メニュー|x\(\)/)));
test('robots.txt を守る', () => {
  const r = 'User-agent: *\nDisallow: /wp/\nAllow: /wp/ok\n\nUser-agent: badbot\nDisallow: /';
  assert.equal(robotsAllows(r, 'tonari-news-bot', '/wp/a'), false); assert.equal(robotsAllows(r, 'tonari-news-bot', '/wp/ok'), true); assert.equal(robotsAllows(r, 'tonari-news-bot', '/a'), true);
});
test('正しい記事は合格する', () => assert.deepEqual(verify(GOOD, SRC), []));
test('本文にない数字、学校、個人名、丸写しを見つける', () => {
  assert.match(verify({ ...GOOD, title: '長岡高専の9チームが企業の課題に挑む' }, SRC).join(), /数字「9」/);
  assert.match(verify({ ...GOOD, schools: ['富山'] }, SRC).join(), /富山/);
  assert.ok(namesIn(SRC).includes('山田太郎'));
  assert.match(verify({ ...GOOD, title: '長岡高専の山田太郎が成果を発表した' }, SRC).join(), /名前/);
  assert.match(verify({ ...GOOD, summary: SRC.slice(40, 130) }, SRC).join(), /写している/);
});
const base = () => ({ data: { updated: '2026-12-24T19:00', articles: [{ id: 'old', date: '2026-12-20', title: '既存', summary: '既存', schools: [], category: '起業', source: 'x', url: 'https://x.jp/old' }] }, drafts: [], seen: {}, sources: [{ name: 'X', feed: 'https://x.jp/feed' }, { name: 'こわれた集め先', feed: 'https://down.jp/feed' }], settings: { autoPublish: true, maxPerRun: 5, lookbackDays: 7, keepArticles: 300 }, now: new Date('2026-12-24T22:00:00Z'), log: () => {} });
const item = (n, d) => `<item><title>記事${n}</title><link>https://x.jp/${n}</link><pubDate>${d}</pubDate></item>`;
const get = async u => { if (u.includes('down')) throw new Error('HTTP 503'); return { url: u, text: u.endsWith('feed') ? `<rss>${item(101, 'Thu, 24 Dec 2026 01:00:00 +0000')}${item('old', 'Thu, 24 Dec 2026 01:00:00 +0000')}${item(7, 'Tue, 01 Dec 2026 01:00:00 +0000')}</rss>` : `<article>${SRC}</article>` }; };

test('新しい記事だけを足し、2回目は増えない', async () => {
  const c = base(); const r = await collect({ ...c, get, write: async () => GOOD });
  assert.equal(r.added.length, 1); assert.equal(c.data.articles[0].url, 'https://x.jp/101'); assert.equal(c.data.updated, '2026-12-25T07:00'); assert.deepEqual(checkArticles(c.data).filter(e => !e.startsWith('old')), []);
  assert.equal((await collect({ ...c, get, write: async () => GOOD })).added.length, 0);
});
test('不合格なら1度だけ書き直させ、だめなら載せない', async () => {
  const bad = { ...GOOD, title: '長岡高専の99チームが企業の課題に挑む' }; let n = 0, c = base();
  assert.equal((await collect({ ...c, get, write: async () => (n++ ? GOOD : bad) })).added.length, 1);
  c = base(); assert.equal((await collect({ ...c, get, write: async () => bad })).added.length, 0); assert.match(Object.values(c.seen)[0], /不合格/);
});
test('AI のエラーは記録せず、次回やり直す', async () => { const c = base(); await collect({ ...c, get, write: async () => { throw new Error('x'); } }); assert.deepEqual(c.seen, {}); });
test('autoPublish が false なら下書きに入る', async () => { const c = base(); c.settings.autoPublish = false; await collect({ ...c, get, write: async () => GOOD }); assert.equal(c.drafts.length, 1); assert.equal(c.data.articles.length, 1); });
test('robots.txt で禁止なら取得しない', async () => {
  const f = async u => ({ ok: true, status: 200, url: u, text: async () => (u.endsWith('robots.txt') ? 'User-agent: *\nDisallow: /no' : 'ok') });
  await assert.rejects(makeGet(f, 0)('https://x.jp/no/1'), /禁止/); assert.equal((await makeGet(f, 0)('https://x.jp/yes')).text, 'ok');
});
