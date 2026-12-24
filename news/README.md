# ニュースの仕組み

`news.html` に出るニュースは、すべて `news/articles.json` の中身です。

## 毎日の自動更新

`.github/workflows/news-collect.yml` が毎日 6:49（日本時間）に動きます。

1. `news/sources.json` の RSS から、過去7日の新しい記事を探す
2. 元のページを開き、AI が見出しと要約を書く
3. 数字と学校名が元のページにあるか、個人の名前や丸写しがないかを機械で確かめる
4. 合格した記事だけを `articles.json` に足して公開する（1日5件まで。なければ増やさない）

### 始めるために必要なこと

GitHub のこのリポジトリで Settings → Secrets and variables → Actions → New repository secret を開き、どちらか1つを登録します。

| 名前 | 中身 |
|---|---|
| `ANTHROPIC_API_KEY` | Claude の API キー |
| `OPENAI_API_KEY` | OpenAI の API キー |

登録するまでは候補を調べるだけで、記事は増えません。AI の利用料は、登録したキーの持ち主にかかります。
モデルを変えるときは、同じ画面の Variables に `NEWS_AI_MODEL` を登録します。

すぐに試すときは、Actions → ニュースを集める → Run workflow を押します。

## 設定（`news/settings.json`）

| 項目 | 意味 |
|---|---|
| `autoPublish` | `true` なら自動で公開。`false` なら `news/drafts.json` に入るだけ |
| `maxPerRun` | 1回に足す記事の上限 |
| `lookbackDays` | 何日前の記事まで探すか |
| `keepArticles` | 残す記事の上限。超えたら古いものから消える |

集め先を増やすときは、`news/sources.json` に RSS の URL を足します。機械での取得を認めているサイトだけにしてください。

## 手で記事を足す、直す、消す

`news/articles.json` は1行が1記事です。GitHub の画面でも編集できます。

    {"id":"20261224-gunma-material","date":"2026-12-24","title":"見出し","summary":"要約","schools":["群馬"],"category":"コンテスト","source":"出典の名前","url":"https://…"}

- `category`: コンテスト、研究・開発、起業、地域・教育、進路・制度、隣の高専生
- `schools`: 「高専」を付けずに書く。該当がなければ `[]`
- 写真を足すときは、`assets/news/` に `名前.webp`（幅800px）と `名前-s.webp`（幅480px、一覧用）の2枚を置く
- `photo`: `news/photos.json` の名前。書かなければ、その学校の写真かイラストになる
- 消した記事は、元の記事の日付から7日を過ぎれば自動で戻ることはない。すぐ止めたいときは `news/seen.json` に URL の鍵を足す

書き方の確認: `node tools/news/check.mjs`

固定ページの文章を変えたときは、`python3 tools/build-fonts.py` でフォントを作り直します（記事だけの追加なら不要）。
