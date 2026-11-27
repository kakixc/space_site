import sys, re, unicodedata

files = ['index.html', 'styles/main.css', 'styles/fonts.css', 'scripts/main.js', 'scripts/scene.js']
for f in files:
    raw = open(f, 'rb').read()
    try:
        t = raw.decode('utf-8')
    except UnicodeDecodeError as e:
        print(f, 'INVALID UTF-8:', e)
        continue
    ctrl = [c for c in t if 0x80 <= ord(c) <= 0x9f]
    repl = t.count('\ufffd')
    cyr = sum(1 for c in t if 'CYRILLIC' in unicodedata.name(c, ''))
    print(f'{f:22} len={len(t):6} cyrillic={cyr:5} ctrl={len(ctrl)} replacement={repl}')

t = open('index.html', encoding='utf-8').read()
print()
print('TITLE:', re.search(r'<title>(.*?)</title>', t).group(1))
print('GATE :', re.sub(r'\s+', ' ', re.search(r'gate__title">(.*?)</h1>', t, re.S).group(1)).strip())
print('BUTTONS:', re.findall(r'class="btn btn--\w+"[^>]*>\s*([^<\n]+)', t))
