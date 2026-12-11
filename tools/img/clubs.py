"""Club crests from Commons search. Lines: level|answer|search name.  Output like people.py"""
import os, sys, re, json, unicodedata
sys.path.insert(0, os.path.dirname(__file__)); import commons as C
rows = [l.split('|') for l in open(sys.argv[1], encoding='utf8').read().split('\n') if l.strip()]
FIX = {}  # answer -> exact File: title, from reject review
fx = os.path.join(os.path.dirname(__file__), 'clubs_fix.txt')
if os.path.exists(fx):
    for l in open(fx, encoding='utf8'):
        if '|' in l: a, f = l.rstrip('\n').split('|', 1); FIX[a] = f
def norm(s): return unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
out, sheet, jobs, miss = [], [], [], []
for lvl, ans, q in rows:
    title = FIX.get(ans)
    if not title:
        toks = [t for t in re.split(r'[^a-z0-9]+', norm(ans)) if len(t) > 2] or [norm(ans)]
        cands = C.search(q + ' logo crest', n=15) + C.search(q + ' logo', n=15)
        good = [c for c in cands if re.search(r'\.(svg|png)$', c, re.I) and any(t in norm(c) for t in toks)
                and not re.search(r'kit|shirt|jersey|stadium|map|flag of|ultras|women|fem|youth|u19|u21|basket|handball|futsal|volley', c, re.I)]
        good.sort(key=lambda c: (0 if re.search(r'logo|crest|badge|emblem|escudo|wappen|stemma', c, re.I) else 1, 0 if c.lower().endswith('.svg') else 1, len(c)))
        title = good[0] if good else None
    if not title: miss.append(ans); continue
    i = C.fileinfo([title]).get(title)
    if not i: miss.append(ans); continue
    raw = C.fetch_original(i, os.path.join(C.CACHE, 'raw-clubs', C.slug(ans)))
    if not raw: miss.append(ans); continue
    rel = f'img/clubs/{C.slug(ans)}.png'; dst = os.path.join(C.ROOT, rel)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if raw.endswith('.svg'): jobs.append((raw, dst, 700, None))
    else: C.save_image(raw, dst, 700, 'PNG')
    out.append([int(lvl), ans, rel, '', '', i['title'], i['license'], False]); sheet.append((dst, f'{ans} | {i["title"][5:40]}'))
    print(len(out), ans, '->', i['title'], flush=True)
C.render_svgs(jobs)
json.dump(out, open(os.path.join(C.CACHE, 'clubs.json'), 'w'), ensure_ascii=False)
for k in range(0, len(sheet), 40): C.sheet(sheet[k:k+40], os.path.join(C.CACHE, f'sheet-clubs-{k//40}.jpg'), cols=8, tile=160)
print('MISSING', miss)
