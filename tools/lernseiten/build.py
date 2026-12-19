#!/usr/bin/env python3
"""Baut die Lernseiten: src/<k>.html (Inhalt) -> out/lernen/wirtschaft/<k>.html"""
import json, os, re, sys, html
SRC = os.path.join(os.path.dirname(__file__), 'src')
OUT = sys.argv[2]
data = json.load(open(sys.argv[1]))
lbs = {l['n']: l for l in data['lbs']}

RED = ["1.0.1","1.1.0","1.2.3","1.3.1","2.4.1","2.4.2","2.5.1","2.5.2","4.1.1","4.1.3","4.3.0","4.3.1","4.3.2",
       "6.0.0","6.0.1","6.0.2","6.1.0","6.1.1","6.1.2","6.1.3","6.1.4","6.2.0","6.2.1","6.3.0","6.3.1","6.3.2","6.3.3","6.3.4"]

def item(k):
    n, b, i = map(int, k.split('.'))
    l = lbs[n]; blk = l['blocks'][b]; it = blk['items'][i]
    return l, blk, it

avail = sorted((f[:-5] for f in os.listdir(SRC) if f.endswith('.html')), key=lambda k: tuple(map(int, k.split('.'))))

def more(cur):
    out = []
    for n in sorted({int(k.split('.')[0]) for k in avail}):
        links = ''.join(f'<a href="{k}.html"{" class=\"cur\" aria-current=\"page\"" if k == cur else ""}>{html.escape(item(k)[2]["n"])}</a>' for k in avail if k.startswith(f'{n}.'))
        out.append(f'<h3>LB {n} {html.escape(lbs[n]["title"])}</h3><div class="more">{links}</div>')
    return ''.join(out)

TPL = '''<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>{title} · Lernseite Wirtschaft</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../lern.css">
</head>
<body>
<nav class="top" aria-label="Navigation"><a href="../../index.html#/f/wirtschaft/lb/{lb}">‹ Zurück zur App</a><span></span><a href="#mehr">Alle Lernseiten</a></nav>
<header class="band hero"><div class="in">
<div class="crumb">Wirtschaft · LB {lb} {lbt} · {blk}</div>
<h1>{title}</h1>
<p class="lead">{lead}</p>
<div>{tags}</div>
</div></header>
{body}
<section class="band" id="mehr"><div class="in">
<h2>Geschafft?</h2>
<p>{ampel}</p>
<label class="chk"><input type="checkbox" id="ok"> Das kann ich jetzt erklären (merkt sich nur dieses Gerät)</label>
<p style="margin-top:14px"><a href="../../index.html#/f/wirtschaft/lb/{lb}">Zurück zu LB {lb} in der App</a></p>
<h2 style="margin-top:28px">Alle Lernseiten</h2>
{more}
</div></section>
<script src="../lern.js"></script>
{script}
</body>
</html>
'''

os.makedirs(os.path.join(OUT, 'lernen', 'wirtschaft'), exist_ok=True)
index = {}
for k in avail:
    raw = open(os.path.join(SRC, k + '.html'), encoding='utf-8').read()
    lead = re.search(r'<!--lead:(.*?)-->', raw, re.S).group(1).strip()
    tags = re.search(r'<!--tags:(.*?)-->', raw, re.S)
    tags = [t.strip() for t in tags.group(1).split('|')] if tags else []
    m = re.search(r'<script>.*</script>\s*$', raw, re.S)
    script = m.group(0) if m else '<script>L.init()</script>'
    body = raw[:m.start()] if m else raw
    body = re.sub(r'<!--(lead|tags):.*?-->', '', body, flags=re.S).strip()
    l, blk, it = item(k)
    t = ''.join(f'<span class="tag{" fs" if x.startswith("Formelsammlung") else ""}">{html.escape(x)}</span>' for x in tags)
    page = TPL.format(title=html.escape(it['n']), lb=l['n'], lbt=html.escape(l['title']), blk=html.escape(blk['name']),
                      lead=lead, tags=t, ampel=('Wenn du das Thema jemandem erklären könntest, stell die Lernampel in der App von Rot auf Gelb. Grün wird es, sobald du eine passende Abi-Aufgabe sauber gelöst hast.' if k in RED else 'Grün wird das Thema in der Lernampel, sobald du eine passende Abi-Aufgabe aus der App sauber gelöst hast. Die Teilaufgaben findest du beim Thema in der App.'), body=body, more=more(k), script=script)
    open(os.path.join(OUT, 'lernen', 'wirtschaft', k + '.html'), 'w', encoding='utf-8').write(page)
    index[k] = f'lernen/wirtschaft/{k}.html'
json.dump(index, open(os.path.join(OUT, 'data', 'lernen-wirtschaft.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(index), 'Seiten')
