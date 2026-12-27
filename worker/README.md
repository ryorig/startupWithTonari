# お問い合わせフォーム

`company.html` のフォーム → `/api/contact` → メール。内容は保存しない。
今の本番は Vercel で、`api/contact.mjs` が受け取り、Google Apps Script か Resend でメールを送る。両方あるときは Google を使う。

## A. Google Apps Script で送る

1. nakamotoryoke@gmail.com で https://script.google.com を開き、新しいプロジェクトに `worker/google-apps-script.gs` の中身を貼って保存する
2. 関数 `test` を実行し、メール送信を許可する。テストメールが届けば成功
3. デプロイ → 新しいデプロイ → ウェブアプリ。「次のユーザーとして実行」は自分、「アクセスできるユーザー」は全員
4. 出てきた `https://script.google.com/macros/s/…/exec` を、Vercel の環境変数 `CONTACT_WEBHOOK_URL`（Production）に入れて、もう一度デプロイする

URL を知っている人は誰でもこの Gmail あてに送れるので、外に出さない。

## B. Resend で送る

1. https://resend.com に nakamotoryoke@gmail.com で登録し、API キーを作る（権限は Sending access で足りる）
2. Vercel の startup-with-tonari → Settings → Environment Variables に `RESEND_API_KEY` を登録する（Production）
3. もう一度デプロイする

| 環境変数 | 意味 | 書かないとき |
|---|---|---|
| `RESEND_API_KEY` | Resend のキー | 送信できず、画面でメールの方法を案内する |
| `MAIL_TO` | 届け先 | nakamotoryoke@gmail.com |
| `MAIL_FROM` | 差出人 | onboarding@resend.dev（Resend に登録した本人あてにだけ送れる） |

別の届け先に送るときは、Resend で tonari.ac を確認済みにして `MAIL_FROM` を `no-reply@tonari.ac` などに変える。

---

# Cloudflare での公開とお問い合わせフォーム

- サイト本体: リポジトリの中身をそのまま配信する（公開しないものは `.assetsignore`）
- お問い合わせ: `company.html` のフォーム → `/api/contact`（`worker/index.js`）→ Google Apps Script → メール。内容は保存しない
- 設定: `wrangler.jsonc`

## 初回の設定（tonari.ac を管理している Cloudflare アカウントで）

1. Workers & Pages → Create → Import a repository で `ryorig/startupWithTonari` を選ぶ。名前は `tonari-site`、ブランチは `main`、Deploy command は `npx wrangler deploy`。以後は `main` に入るたびに自動で公開される
2. `tonari-site` の Settings → Variables and Secrets で、`CONTACT_WEBHOOK_URL` を種類 Secret で登録する。値は上の A の 4 の URL（Vercel に入れたものと同じ）
3. 発行された `workers.dev` の住所でフォームを送り、メールが届くか確かめる
4. `privacy.html` の「サイトの配信を行う Vercel Inc.（米国）」を Cloudflare, Inc.（米国）に直す
5. 今の `tonari.ac` の A レコード（216.198.79.65、64.29.17.65）を控えてから消し、`tonari-site` の Settings → Domains & Routes に `tonari.ac` を足す

元に戻すときは、`tonari.ac` を `tonari-site` から外し、控えた A レコードを入れ直す。
`news.tonari.ac` と `kosen.tonari.ac` の設定には触らない。

## 通知先を変える

Google Apps Script の `TO` を書き換えて、デプロイ → デプロイを管理 → 編集 → 新しいバージョンで公開し直す。URL は変わらない。

## 手元で試す

    npx wrangler dev
    node --test worker/contact.test.mjs
