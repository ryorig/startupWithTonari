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

# Cloudflare での公開

`wrangler.jsonc` の設定で、リポジトリの中身をそのまま配信する（公開しないものは `.assetsignore`）。
tonari.ac があるアカウント（Minecraftokayama）で、Workers の Admin 権限を持つ人が行う。

    npx wrangler@4.177.0 login
    npx wrangler@4.177.0 deploy
    npx wrangler@4.177.0 secret put CONTACT_WEBHOOK_URL   # 上の A で作った /exec の URL を貼る

1. 出てきた `workers.dev` の住所で、表示とフォームを確かめる
2. DNS の今の A レコード（216.198.79.65、64.29.17.65）を控えてから消し、`tonari-site` の Settings → Domains & Routes に `tonari.ac` を足す
3. Workers Builds でリポジトリの `main` をつなぐと、以後は自動で公開される

元に戻すときは、`tonari.ac` を `tonari-site` から外し、控えた A レコードを入れ直す。
MX（Google のメール）、`news.tonari.ac`、`kosen.tonari.ac` の設定には触らない。
