# ニュースの仕組み

`news.html` に出るニュースは、すべて `news/articles.json` の中身です。

## 毎日の自動更新

Claude の定期タスク「tonari.ac ニュースの自動更新」が毎日 6:40（日本時間）に動きます。
`news/sources.json` の RSS と、RSS のない高専の一覧ページから新しい記事を探し、元のページと照らし合わせて、1日20件まで `articles.json` に足します（PR を作って main に merge）。
一覧ページの URL と書き方の決まりは、定期タスクの指示に書いてあります。

## GitHub だけで動かす場合（予備）

`.github/workflows/news-collect.yml` も毎日動きます。API キーを登録するまでは候補を調べるだけで、記事は増えません。
キーを登録すると両方が記事を足すので、そのときは Claude の定期タスクを止めてください。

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
| `lookbackDays` | 何日前の記事まで探すか（いまは14日） |
| `keepArticles` | 残す記事の上限。超えたら古いものから消える |

集め先を増やすときは、`news/sources.json` に RSS の URL を足します。機械での取得を認めているサイトだけにしてください。

## 手で記事を足す、直す、消す

`news/articles.json` は1行が1記事です。GitHub の画面でも編集できます。

    {"id":"20261224-gunma-material","date":"2026-12-24","title":"見出し","summary":"要約","schools":["群馬"],"category":"コンテスト","source":"出典の名前","url":"https://…"}

- `category`: コンテスト、研究・開発、起業、地域・教育、進路・制度、隣の高専生
  - 「隣の高専生」は、このサービス（隣の高専生、株式会社Yuuth）自体の話題だけに使う。高専生の活躍というだけでは使わない
  - 迷ったとき: 部活動の大会や表彰は「コンテスト」、留学・国際交流・校内行事は「地域・教育」、資格・検定・進路は「進路・制度」、独立や開業は「起業」
- `schools`: 「高専」を付けずに書く。該当がなければ `[]`
- 写真を足すときは、`assets/news/` に `名前.webp`（幅800px）と `名前-s.webp`（幅480px、一覧用）の2枚を置く
- `photo`: `news/photos.json` の名前。書かなければ、その学校の写真かイラストになる
- 消した記事は、元の記事の日付から14日を過ぎれば自動で戻ることはない。すぐ止めたいときは `news/seen.json` に URL の鍵を足す

書き方の確認: `node tools/news/check.mjs`

固定ページの文章を変えたときは、`python3 tools/build-fonts.py` でフォントを作り直します（記事だけの追加なら不要）。
