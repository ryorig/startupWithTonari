// お問い合わせを自分の Gmail に届ける。https://script.google.com に貼って「ウェブアプリ」として公開する
const TO = 'nakamotoryoke@gmail.com';

function doPost(e) {
  try {
    const m = JSON.parse(e.postData.contents);
    MailApp.sendEmail({ to: TO, replyTo: String(m.replyTo), subject: String(m.subject).slice(0, 250), body: String(m.text).slice(0, 10000), name: '隣の高専生 お問い合わせ' });
    return reply({ ok: true });
  } catch (err) {
    console.error(err);
    return reply({ ok: false });
  }
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// 最初に1回だけ実行して、メール送信を許可する
function test() {
  MailApp.sendEmail(TO, 'お問い合わせフォームのテスト', 'この設定で届きます。');
}
