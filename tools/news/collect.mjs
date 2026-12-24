// ニュースを集めて news/articles.json に足す
//   node tools/news/collect.mjs            集めて書き込む（API キーが必要）
//   node tools/news/collect.mjs --dry-run  候補を並べるだけ。AI は使わず、何も書き込まない
import { readFile, writeFile, appendFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { BLOCKED, checkArticles, jstDate, pageText, parseFeed, robotsAllows, stringify, urlKey, verify } from './lib.mjs';
import { makeWriter } from './ai.mjs';

const BOT = 'tonari-news-bot', UA = `${BOT}/1.0 (+https://tonari.ac/news.html)`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** robots.txt を守り、同じサイトには2秒あけて取りに行く */
export function makeGet(fetchImpl = fetch, wait = 2000) {
  const robots = new Map(), last = new Map();
  const raw = async (u, host) => {
    const d = (last.get(host) ?? 0) + wait - Date.now(); if (d > 0) await sleep(d);
    last.set(host, Date.now());
    return fetchImpl(u, { headers: { 'user-agent': UA, 'accept-language': 'ja' }, signal: AbortSignal.timeout(20_000) });
  };
  return async function get(url, hop = 0) {
    const u = new URL(url);
    if (!robots.has(u.host)) {
      const r = await raw(`${u.origin}/robots.txt`, u.host);
      if (r.status >= 500) throw new Error(`robots.txt を確認できない（${r.status}）`);
      robots.set(u.host, r.ok ? await r.text() : '');
    }
    if (!robotsAllows(robots.get(u.host), BOT, u.pathname + u.search)) throw new Error('robots.txt で禁止されている');
    const r = await raw(url, u.host);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    // 別のサイトへ移った場合は、移った先の robots.txt も確かめる
    if (r.url && new URL(r.url).host !== u.host && hop < 2) return get(r.url, hop + 1);
    return { url: (r.url || url).replace(/^http:/, 'https:'), text: await r.text() };
  };
}

export async function collect({ data, drafts, seen, sources, settings, get, write, now = new Date(), log = console.log }) {
  const known = new Set([...data.articles, ...drafts].map(a => urlKey(a.url)).concat(Object.keys(seen)));
  const since = now.getTime() - settings.lookbackDays * 864e5, found = [], lines = [];
  let feeds = 0;
  for (const s of sources) {
    try {
      const items = parseFeed((await get(s.feed)).text); if (!items.length) throw new Error('記事の一覧を読み取れない');
      feeds++;
      const fresh = items.filter(i => i.date.getTime() >= since && i.date <= now && !known.has(urlKey(i.url)));
      log(`${s.name}: ${items.length}件中、新しい候補 ${fresh.length}件`);
      for (const i of fresh) { known.add(urlKey(i.url)); found.push({ ...i, source: s.name }); }
    } catch (e) { log(`${s.name}: 取得できませんでした（${e.message}）`); lines.push(`${s.name}: 取得できず（${e.message}）`); }
  }
  if (!feeds) throw new Error('どの集め先からも取得できませんでした');
  found.sort((a, b) => b.date - a.date);
  if (!write) { for (const i of found) log(`  候補 ${jstDate(i.date)} ${i.title}`); return { added: [], found, lines }; }
  const added = [];
  for (const i of found) {
    if (added.length >= settings.maxPerRun) break;
    const key = urlKey(i.url), skip = why => { seen[key] = `${jstDate(now)} ${why}`; log(`見送り: ${i.title}（${why}）`); };
    let page;
    try { page = await get(i.url); } catch (e) { log(`開けませんでした: ${i.title}（${e.message}）。次回もう一度試します`); continue; }
    const text = pageText(page.text);
    if (text.length < 200) { skip('本文を読み取れない'); continue; }
    if (!/高専|高等専門学校/.test(text)) { skip('高専の話題ではない'); continue; }
    if (BLOCKED.test(i.title)) { skip('自動では載せない話題'); continue; }
    const recent = [...data.articles, ...drafts].slice(0, 40).map(a => `- ${a.title}`).join('\n');
    const messages = [{ role: 'user', content: `<既存の記事>\n${recent}\n</既存の記事>\n\n<元記事 出典="${i.source}">\n${i.title}\n${text.slice(0, 7000)}\n</元記事>` }];
    let a, errs;
    try {
      for (let n = 0; n < 2; n++) {
        a = await write(messages); if (!a.publish) break;
        errs = verify(a, `${i.title}\n${text}`); if (!errs.length) break;
        messages.push({ role: 'assistant', content: JSON.stringify(a) }, { role: 'user', content: `次の点を直して、同じ形の JSON だけで返してください。\n- ${errs.join('\n- ')}` });
      }
    } catch (e) { log(`記事にできませんでした: ${i.title}（${e.message}）。次回もう一度試します`); lines.push(`AIのエラー: ${e.message}`); continue; }
    if (!a.publish) { skip(`対象外: ${String(a.reason ?? '').slice(0, 60)}`); continue; }
    if (errs.length) { skip(`確認で不合格: ${errs[0]}`); continue; }
    const date = jstDate(i.date), host = new URL(page.url).hostname.split('.').slice(-3)[0].replace(/[^a-z0-9]/gi, '').toLowerCase();
    const num = key.match(/\d{3,}/)?.[0].replace(/^0+/, '') || Math.random().toString(36).slice(2, 7);
    let id = `${date.replaceAll('-', '')}-${host}-${num}`, k = 2; while ([...data.articles, ...drafts].some(x => x.id === id)) id = `${id.replace(/-r\d+$/, '')}-r${k++}`;
    const art = { id, date, title: a.title, summary: a.summary, schools: a.schools, category: a.category, source: i.source, url: page.url };
    (settings.autoPublish ? data.articles : drafts).unshift(art); added.push(art); log(`追加: ${art.title}`);
  }
  if (added.length && settings.autoPublish) {
    data.articles.sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0)); data.articles.length = Math.min(data.articles.length, settings.keepArticles);
    data.updated = new Date(now.getTime() + 9 * 3600e3).toISOString().slice(0, 16);
  }
  return { added, found, lines };
}

async function main() {
  const dry = process.argv.includes('--dry-run'), P = f => new URL(`../../news/${f}`, import.meta.url), J = async f => JSON.parse(await readFile(P(f), 'utf8'));
  const [data, drafts, seen, sources, settings, photos] = await Promise.all(['articles.json', 'drafts.json', 'seen.json', 'sources.json', 'settings.json', 'photos.json'].map(J));
  const write = dry ? null : makeWriter();
  if (!dry && !write) throw new Error('API キーがありません。リポジトリの Secrets に ANTHROPIC_API_KEY か OPENAI_API_KEY を登録してください（news/README.md）');
  const r = await collect({ data, drafts, seen, sources, settings, get: makeGet(), write });
  const sum = dry ? `候補 ${r.found.length}件（確認だけ）` : `${settings.autoPublish ? '公開' : '下書き'} ${r.added.length}件 / 候補 ${r.found.length}件`;
  console.log(sum);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `### ${sum}\n${[...r.added.map(a => `- ${a.title}`), ...r.lines.map(l => `- 注意: ${l}`)].join('\n')}\n`);
  if (dry) return;
  const errs = checkArticles(data, photos); if (errs.length) throw new Error(`書き込みを中止しました:\n${errs.join('\n')}`);
  await writeFile(P('articles.json'), stringify(data));
  await writeFile(P('drafts.json'), `[\n${drafts.map(a => JSON.stringify(a)).join(',\n')}${drafts.length ? '\n' : ''}]\n`);
  await writeFile(P('seen.json'), JSON.stringify(Object.fromEntries(Object.entries(seen).slice(-600)), null, 1) + '\n');
  if (!r.added.length && r.lines.some(l => l.startsWith('AIのエラー'))) process.exitCode = 1;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main().catch(e => { console.error(e.message); process.exitCode = 1; });
