# Cloudflare での公開とお問い合わせフォーム

- サイト本体: リポジトリの中身をそのまま配信する（公開しないものは `.assetsignore`）
- お問い合わせ: `company.html` のフォーム → `/api/contact`（`worker/index.js`）→ メール。内容は保存しない
- 設定: `wrangler.jsonc`

## 初回の設定（tonari.ac を管理している Cloudflare アカウントで）

1. Workers & Pages → Create → Import a repository で `ryorig/startupWithTonari` を選ぶ。名前は `tonari-site`、ブランチは `main`、Deploy command は `npx wrangler deploy`。以後は `main` に入るたびに自動で公開される
2. Email の設定で、`tonari.ac` を送信用に登録し、通知先のアドレスを「確認済みの宛先」にする（届いた確認メールを開く）。Google の MX レコードは、会社のメールが届かなくなるので変えない
3. 発行された `workers.dev` の住所でフォームを送り、メールが届くか確かめる
4. 今の `tonari.ac` の A レコード（216.198.79.65、64.29.17.65）を控えてから消し、`tonari-site` の Settings → Domains & Routes に `tonari.ac` を足す

元に戻すときは、`tonari.ac` を `tonari-site` から外し、控えた A レコードを入れ直す。
`news.tonari.ac` と `kosen.tonari.ac` の設定には触らない。

## 通知先を変える

`wrangler.jsonc` の `destination_address` と `MAIL_TO` を同じアドレスにする。新しいアドレスも 2 の確認が必要。

## 手元で試す

    npx wrangler dev
    node --test worker/contact.test.mjs
