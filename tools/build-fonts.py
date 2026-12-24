#!/usr/bin/env python3
"""サイトで使う文字だけを収めた軽いフォントを作り直す。

ページの文章を変えたら実行する:  python3 tools/build-fonts.py
（収録されていない漢字は、端末の標準ゴシック体で表示される）
フォント: Noto Sans JP / Inter / Kumbh Sans（SIL Open Font License 1.1）を Google Fonts から取得。
"""
import html
import pathlib
import re
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/lp/fonts'
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
ASCII = ''.join(map(chr, range(0x21, 0x7F)))
KANA = ''.join(map(chr, [*range(0x3041, 0x3097), *range(0x30A1, 0x30FD)]))
MARKS = '、。・「」『』（）［］【】〈〉《》！？：；／〜～－―—–…‥※→←↑↓↗›×○●◎△▲▼■□◆￥％＆＋＝〒々ー’‘“”©'

LEAD = 330  # 下層ページで先読みする冒頭の文字数


def visible(text):
    text = re.sub(r'<(script|style)\b.*?</\1>|<!--.*?-->', '', text, flags=re.S)
    text += ' '.join(re.findall(r'(?:data-items|placeholder|title)="([^"]*)"', text))
    return html.unescape(re.sub(r'<[^>]+>', '', text))


def fetch(family, chars, name):
    # Google Fonts は文字数が多いと指定を無視して全体を返すので、1ファイルだけ返ることを確かめる
    url = f'https://fonts.googleapis.com/css2?family={family}&text={urllib.parse.quote("".join(chars))}'
    get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA})).read()
    urls = re.findall(r'url\(([^)]+)\)', get(url).decode())
    assert len(urls) == 1, f'{name}: 文字数が多すぎます（{len(chars)}字）'
    data = get(urls[0])
    assert data[:4] == b'wOF2', name
    (OUT / name).write_bytes(data)
    print(f'{name}: {len(chars)}字 {len(data) // 1024}KB')


def face(family, name, weight, chars):
    codes = sorted(map(ord, chars))
    spans, start = [], codes[0]
    for a, b in zip(codes, codes[1:] + [None]):
        if b != a + 1:
            spans.append(f'U+{start:x}' + (f'-{a:x}' if a > start else ''))
            start = b
    return (f'@font-face {{ font-family: "{family}"; src: url("assets/lp/fonts/{name}") format("woff2"); '
            f'font-weight: {weight}; font-display: swap; unicode-range: {", ".join(spans)}; }}')


def uniq(text):
    return list(dict.fromkeys(c for c in text if not c.isspace()))


pages = {p.name: p.read_text(encoding='utf-8') for p in ROOT.glob('*.html') if p.name != 'news.html'}
news = visible((ROOT / 'news.html').read_text(encoding='utf-8')) + ''.join(
    (ROOT / f).read_text(encoding='utf-8') for f in ('news.js', 'news/articles.json', 'news/photos.json'))
main = [pages.pop('index.html'), pages.pop('company.html')]
first = uniq(''.join(visible(t[t.index('<header'):t.index('</section>')]) for t in main) + 'ニュース0123456789')
script = re.sub(r'//.*', '', (ROOT / 'company.js').read_text(encoding='utf-8'))
rest = uniq(''.join(map(visible, main)) + script + KANA + ASCII + MARKS + ''.join(map(visible, pages.values())))
# 下層ページの冒頭の文章。各ページで先読みする
lead = uniq(''.join(visible(t[t.index('<main'):])[:LEAD] for t in pages.values()))
lead = [c for c in lead if c not in set(first)]
rest = [c for c in rest if c not in set(first + lead)]
news = [c for c in uniq(news) if c not in set(first + lead + rest) and ord(c) >= 0x3000]  # ニュースだけで使う文字
SIZE = 180
groups = [first, lead] + [rest[i:i + SIZE] for i in range(0, len(rest), SIZE)] + [news[i:i + SIZE] for i in range(0, len(news), SIZE)]

for old in OUT.glob('tonari-jp-*.woff2'):
    old.unlink()
css = []
for n, chars in enumerate(groups):
    fetch('Noto+Sans+JP:wght@400..900', chars, f'tonari-jp-{n}.woff2')
    css.append(face('Tonari JP', f'tonari-jp-{n}.woff2', '400 900', chars))
latin = uniq(ASCII + '©')
for family, axis, weight, name in (('Inter', '400..800', '400 800', 'inter-latin.woff2'), ('Kumbh+Sans', '400..500', '400 500', 'kumbh-sans-latin.woff2')):
    fetch(f'{family}:wght@{axis}', latin, name)
    css.append(face(family.replace('+', ' '), name, weight, latin))

# 全ページで最初に要る分（0番と英字）は lp.css へ、残りは後から読む fonts.css へ。
# 1番（下層ページの冒頭）は、使うページの <style> にも書いて先に読む
late = css[1:len(groups)]
css = css[:1] + css[len(groups):]
(ROOT / 'fonts.css').write_text('/* tools/build-fonts.py が書き出す。表示を待たせないよう、後から読み込む */\n' + '\n'.join(late) + '\n', encoding='utf-8')
for name in pages:
    page = ROOT / name
    text = page.read_text(encoding='utf-8')
    if 'tonari-jp-1.woff2" as="font"' not in text:
        continue
    text = re.sub(r'  <style data-fonts>.*?</style>\n', '', text)
    text = text.replace('  <link rel="stylesheet" href="lp.css', f'  <style data-fonts>{late[0]}</style>\n  <link rel="stylesheet" href="lp.css', 1)
    page.write_text(text, encoding='utf-8')
path = ROOT / 'lp.css'
block = '/* fonts:start（tools/build-fonts.py が書き出す） */\n' + '\n'.join(css) + '\n/* fonts:end */'
path.write_text(re.sub(r'/\* fonts:start.*?fonts:end \*/', lambda _: block, path.read_text(encoding='utf-8'), flags=re.S), encoding='utf-8')
