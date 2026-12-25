"""発表資料の PDF から、サイトに載せるスライド画像と HTML を作り直す: python3 tools/deck/build.py
PDF を差し替えたら TITLES を合わせて実行する（pdftoppm と Pillow が必要）"""
import re, subprocess, tempfile, hashlib, html
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parents[2]
PDF, OUT = ROOT / 'assets/pitch-deck.pdf', ROOT / 'assets/deck'
TITLES = ['表紙', '隣の高専生', '高等専門学校とは', '高専生のコンテスト', '高専生の課題', '評価されて終わり', '隣の高専生が解決する', '地域・スタートアップと高専生をつなぐ', 'アプリの画面', 'AI BPOプラットフォーム', '3つのフェーズ', 'サービスの全体像', 'タカノメ診断', '競合優位性', '採用', '案件受託フロー', '開発資産のモジュール化', '実績と参加高専', 'おわりに']
with tempfile.TemporaryDirectory() as d:
    subprocess.run(['pdftoppm', '-r', '80', '-png', str(PDF), f'{d}/s'], check=True)
    pages = sorted(Path(d).glob('s*.png'))
    assert len(pages) == len(TITLES), f'PDF は {len(pages)}枚、TITLES は {len(TITLES)}個'
    OUT.mkdir(exist_ok=True)
    for f in OUT.glob('*.webp'): f.unlink()
    for i, p in enumerate(pages, 1):
        im = Image.open(p).convert('RGB')
        im.resize((1600, 900), Image.LANCZOS).save(OUT / f'{i:02}.webp', quality=80, method=6)
        im.resize((224, 126), Image.LANCZOS).save(OUT / f't{i:02}.webp', quality=70, method=6)
v = hashlib.sha256(PDF.read_bytes()).hexdigest()[:8]
n = len(TITLES)
slides = '\n'.join(f'            <li class="deck__slide" id="deck-{i}"><img src="assets/deck/{i:02}.webp?v={v}" alt="{i}枚目：{html.escape(t)}" width="1600" height="900" loading="lazy" decoding="async"></li>' for i, t in enumerate(TITLES, 1))
thumbs = '\n'.join(f'          <li><button type="button" data-deck-to="{i-1}" aria-label="{i}枚目：{html.escape(t)}"><img src="assets/deck/t{i:02}.webp?v={v}" alt="" width="224" height="126" loading="lazy" decoding="async"></button></li>' for i, t in enumerate(TITLES, 1))
block = f'''<!-- deck:start（tools/deck/build.py が作る） -->
      <div class="pitch__viewer deck" data-deck role="region" aria-roledescription="スライド" aria-label="隣の高専生 発表資料">
        <div class="deck__stage">
          <ul class="deck__track" tabindex="0" aria-label="スライド（左右の矢印キーでも動かせます）">
{slides}
          </ul>
          <button type="button" class="deck__nav deck__nav--prev" data-deck-prev aria-label="前のスライド" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
          <button type="button" class="deck__nav deck__nav--next" data-deck-next aria-label="次のスライド" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
        </div>
        <div class="deck__bar">
          <p class="deck__now" aria-live="polite"><b data-deck-num>1</b> / {n}<span data-deck-title>{TITLES[0]}</span></p>
          <button type="button" class="deck__act" data-deck-full hidden>全画面で見る</button>
          <a class="deck__act" href="assets/pitch-deck.pdf?v={v}" target="_blank" rel="noopener noreferrer">PDFを開く</a>
        </div>
        <ul class="deck__thumbs" aria-label="スライド一覧">
{thumbs}
        </ul>
      </div>
      <!-- deck:end -->'''
for f in ('index.html', 'company.html'):
    s = (ROOT / f).read_text(encoding='utf8')
    s, c = re.subn(r'<!-- deck:start.*?<!-- deck:end -->|<div class="pitch__viewer">.*?</div>', lambda m: block, s, count=1, flags=re.S)
    assert c == 1, f
    (ROOT / f).write_text(s, encoding='utf8')
print(n, '枚', sum(p.stat().st_size for p in OUT.glob('[0-9]*.webp')) // 1024, 'KB')
