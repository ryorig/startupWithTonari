// ニュース収集の部品。外部のライブラリは使わない
export const CATEGORIES = ['コンテスト', '研究・開発', '起業', '地域・教育', '進路・制度', '隣の高専生'];
// news.js の地図と同じ表記。値は本文での探し方
const SPECIAL = {
  鳥羽商船: ['鳥羽商船'], 広島商船: ['広島商船'], 大島商船: ['大島商船'], 弓削商船: ['弓削商船'],
  都立産技: ['東京都立産業技術高', '都立産技高専', '都立高専', '産技高専'], 大阪公大: ['大阪公立大学工業高等専門学校', '大阪公立大学高専', '大阪公大高専'],
  神戸市立: ['神戸市立工業高等専門学校', '神戸市立高専', '神戸高専'], サレジオ: ['サレジオ'], 国際: ['国際高等専門学校', '国際高専'],
  近大: ['近畿大学工業高等専門学校', '近大高専'], 神山まるごと: ['神山まるごと'],
};
const PLAIN = '函館 苫小牧 釧路 旭川 八戸 一関 仙台 秋田 鶴岡 福島 茨城 小山 群馬 木更津 東京 長岡 富山 石川 福井 長野 岐阜 沼津 豊田 鈴鹿 舞鶴 明石 奈良 和歌山 米子 松江 津山 呉 徳山 宇部 阿南 香川 新居浜 高知 久留米 有明 北九州 佐世保 熊本 大分 都城 鹿児島 沖縄'.split(' ');
export const SCHOOLS = Object.fromEntries([...PLAIN.map(n => [n, [`${n}工業高等専門学校`, `${n}高等専門学校`, `${n}高専`]]), ...Object.entries(SPECIAL)]);
export const BLOCKED = /逮捕|書類送検|死亡|自殺|ハラスメント|懲戒|不祥事|わいせつ|被告|容疑/;

/** 全角の英数字を半角に、桁区切りを外す */
export const norm = s => String(s).normalize('NFKC').replace(/(\d),(?=\d{3})/g, '$1');

export function decode(s) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’' };
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] !== '#') return named[e.toLowerCase()] ?? m;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
}

/** 同じ記事かどうかを比べるための鍵。PR TIMES は .jp と .com が同じ記事を指す */
export function urlKey(u) {
  const x = new URL(u);
  const host = x.hostname.replace(/^www\./, '').replace(/^prtimes\.(jp|com)$/, 'prtimes');
  for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/.test(k)) x.searchParams.delete(k);
  return host + x.pathname.replace(/\/$/, '') + x.search;
}

/** 日本時間の YYYY-MM-DD */
export const jstDate = d => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);

/** RSS 2.0 / RSS 1.0 / Atom から見出し、リンク、日付を取り出す */
export function parseFeed(xml) {
  const out = [];
  for (const [, , body] of xml.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/g)) {
    const tag = n => { const m = body.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`)); return m ? decode(m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).trim() : ''; };
    const link = tag('link') || decode(body.match(/<link[^>]*href="([^"]+)"/)?.[1] ?? '');
    const date = new Date(tag('pubDate') || tag('dc:date') || tag('published') || tag('updated'));
    if (/^https?:\/\//.test(link) && !Number.isNaN(date.getTime())) out.push({ title: tag('title'), url: link, date });
  }
  return out;
}

/** ページの本文を文字だけにする。article → main → body の順で範囲を決める */
export function pageText(html) {
  const h = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1>/gi, '');
  const pick = t => { const m = h.match(new RegExp(`<${t}\\b[^>]*>([\\s\\S]*)</${t}>`, 'i')); return m?.[1]; };
  const clean = s => decode(s.replace(/<(nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t\u3000]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  for (const t of ['article', 'main', 'body']) { const p = pick(t); if (p) { const c = clean(p); if (c.length >= 200) return c; } }
  return clean(h);
}

/** robots.txt で、その場所の取得が許されているか（長く一致した規則を優先） */
export function robotsAllows(txt, bot, path) {
  const groups = []; let g = null, agent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const m = raw.replace(/#.*$/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2];
    if (k === 'user-agent') { if (!agent) groups.push(g = { a: [], r: [] }); g.a.push(v.toLowerCase()); agent = true; continue; }
    agent = false;
    if (g && v && (k === 'allow' || k === 'disallow')) g.r.push({ ok: k === 'allow', v });
  }
  const own = groups.filter(x => x.a.some(a => a !== '*' && a && bot.toLowerCase().includes(a)));
  let best = null;
  for (const r of (own.length ? own : groups.filter(x => x.a.includes('*'))).flatMap(x => x.r)) {
    const end = r.v.endsWith('$'), b = end ? r.v.slice(0, -1) : r.v;
    const re = new RegExp('^' + b.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + (end ? '$' : ''));
    if (re.test(path) && (!best || r.v.length > best.v.length || (r.v.length === best.v.length && r.ok))) best = r;
  }
  return best ? best.ok : true;
}

/** 本文に出てくる人の名前（「さん」などの前）。記事に残っていないかを確かめるために使う */
export function namesIn(text) {
  const s = new Set();
  for (const m of text.matchAll(/([一-龠々ヶ]{1,4})[ \u3000]?([一-龠々ぁ-んァ-ヶー]{1,5}?)?(?=さん|くん|氏(?![名は])|（[^）]{0,20}[年科]）)/g)) {
    if (/^(学生|生徒|皆|子|高専|代表|委員|参加|来場)/.test(m[1])) continue;
    const full = m[1] + (m[2] ?? ''); if (full.length >= 2) s.add(full); if (m[1].length >= 2 && m[2]) s.add(m[1]);
  }
  return [...s];
}

/** AI が書いた記事を、元のページと照らし合わせる。問題の一覧を返す（空なら合格） */
export function verify(a, source) {
  const e = [], t = norm(source), body = norm(`${a.title} ${a.summary}`), flat = t.replace(/\s/g, '');
  if (typeof a.title !== 'string' || a.title.length < 8 || a.title.length > 45) e.push('見出しは8〜45字にする');
  if (typeof a.summary !== 'string' || a.summary.length < 40 || a.summary.length > 150) e.push('要約は40〜150字にする');
  if (!CATEGORIES.includes(a.category)) e.push('分野が決められた一覧にない');
  if (!Array.isArray(a.schools) || a.schools.length > 6) e.push('学校の指定がおかしい');
  else for (const s of a.schools) if (!SCHOOLS[s]?.some(n => flat.includes(n))) e.push(`学校「${s}」が本文に見つからない`);
  const nums = new Set(t.match(/\d+(?:\.\d+)?/g) ?? []);
  for (const m of t.matchAll(/令和(\d+)年/g)) nums.add(String(2018 + Number(m[1])));
  for (const n of new Set(body.match(/\d+(?:\.\d+)?/g) ?? [])) if (!nums.has(n)) e.push(`数字「${n}」が本文に見つからない`);
  for (const n of namesIn(source)) if (body.replace(/\s/g, '').includes(norm(n))) e.push(`個人の名前「${n}」が入っている`);
  if (/(?<!皆|学生|生徒|子ども)さん|[一-龠]氏/.test(body)) e.push('個人を指す書き方が入っている');
  if (BLOCKED.test(body)) e.push('自動では載せない話題');
  const mine = body.replace(/\s/g, '');
  for (let i = 0; i + 25 <= mine.length; i++) if (flat.includes(mine.slice(i, i + 25))) { e.push('元の文章をそのまま写している'); break; }
  return e;
}

/** articles.json の形を確かめる */
export function checkArticles(data, photos = {}) {
  const e = [], ids = new Set(), keys = new Set();
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(data.updated ?? '')) e.push('updated は YYYY-MM-DDTHH:MM で書く');
  for (const a of data.articles ?? []) {
    const p = m => e.push(`${a.id ?? '(idなし)'}: ${m}`);
    if (!/^[a-z0-9-]+$/.test(a.id ?? '') || ids.has(a.id)) p('id がない、または重複している'); ids.add(a.id);
    if (!/^\d{4}-\d\d-\d\d$/.test(a.date ?? '') || Number.isNaN(Date.parse(a.date))) p('date は YYYY-MM-DD で書く');
    for (const k of ['title', 'summary', 'source']) if (typeof a[k] !== 'string' || !a[k].trim()) p(`${k} がない`);
    if (!/^https:\/\//.test(a.url ?? '')) p('url は https:// で始める'); else { const k = urlKey(a.url); if (keys.has(k)) p('同じ記事がすでにある'); keys.add(k); }
    if (!CATEGORIES.includes(a.category)) p('category が一覧にない');
    if (!Array.isArray(a.schools) || a.schools.some(s => !SCHOOLS[s])) p('schools の表記が一覧にない');
    if (a.photo && !photos[a.photo]) p('photo が photos.json にない');
  }
  if (!data.articles?.length) e.push('記事が1本もない');
  return e;
}

export const stringify = d => `{"updated":${JSON.stringify(d.updated)},\n"articles":[\n${d.articles.map(a => JSON.stringify(a)).join(',\n')}\n]}\n`;
