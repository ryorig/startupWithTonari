// news/articles.json の書き方を確かめる: node tools/news/check.mjs
import { readFile } from 'node:fs/promises';
import { checkArticles } from './lib.mjs';
const J = async f => JSON.parse(await readFile(new URL(`../../news/${f}`, import.meta.url), 'utf8'));
const data = await J('articles.json'), errs = checkArticles(data, await J('photos.json'));
await Promise.all(['drafts.json', 'seen.json', 'sources.json', 'settings.json'].map(J));
if (errs.length) { console.error(errs.join('\n')); process.exitCode = 1; } else console.log(`記事 ${data.articles.length}本、問題ありません`);
