// news/articles.json の書き方を確かめる: node tools/news/check.mjs
import { access, readFile } from 'node:fs/promises';
import { checkArticles } from './lib.mjs';
const J = async f => JSON.parse(await readFile(new URL(`../../news/${f}`, import.meta.url), 'utf8'));
const data = await J('articles.json'), photos = await J('photos.json'), errs = checkArticles(data, photos);
for (const n of Object.keys(photos)) for (const f of [`${n}.webp`, `${n}-s.webp`])
  await access(new URL(`../../assets/news/${f}`, import.meta.url)).catch(() => errs.push(`写真がありません: assets/news/${f}`));
await Promise.all(['drafts.json', 'seen.json', 'sources.json', 'settings.json'].map(J));
if (errs.length) { console.error(errs.join('\n')); process.exitCode = 1; } else console.log(`記事 ${data.articles.length}本、問題ありません`);
