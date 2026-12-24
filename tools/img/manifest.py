"""Collect the checked sets into data/images.js and img/CREDITS.txt. Rejected files are listed in reject-<set>.txt (one answer per line)."""
import os, sys, json
sys.path.insert(0, os.path.dirname(__file__)); import commons as C
OUT = {}; credits = []
def rejects(name):
    p = os.path.join(os.path.dirname(__file__), 'reject-' + name + '.txt')
    return {l.strip().lower() for l in open(p, encoding='utf8')} if os.path.exists(p) else set()
def ok(rel): return os.path.exists(os.path.join(C.ROOT, rel)) and os.path.getsize(os.path.join(C.ROOT, rel)) > 300
def clean(a):
    for x, y in [('New York (state)', 'New York State'), ('Washington (state)', 'Washington State'), ('Georgia (US state)', 'Georgia (US state)'), ('Victoria (Australia)', 'Victoria')]:
        if a == x: return y
    return a
# flags
p = os.path.join(C.CACHE, 'flags.json')
if os.path.exists(p):
    j = json.load(open(p)); rj = rejects('flags')
    for s, lvl, a, rel in j['man']:
        if a.lower() in rj or not ok(rel): continue
        k = 'flags' if s == 'countries' else 'flagsMore'
        if any(x[1] == clean(a) for v in OUT.values() for x in v): continue
        OUT.setdefault(k, []).append([lvl, clean(a), rel])
    credits += j['credits']
# logos
p = os.path.join(C.CACHE, 'logos.json')
if os.path.exists(p):
    rj = rejects('logos')
    for lvl, a, rel, src in json.load(open(p)):
        if a.lower() in rj or not ok(rel): continue
        OUT.setdefault('logos', []).append([lvl, a, rel]); credits.append([rel, src, ''])
# people-style sets: [lvl, answer, rel, extra, desc, file, license]
for name in ('marvel', 'celebs', 'arabStars', 'footballers', 'clubs', 'food', 'landmarks'):
    p = os.path.join(C.CACHE, name + '.json')
    if not os.path.exists(p): continue
    rj = rejects(name); rows = json.load(open(p))
    for i, r in enumerate(rows):
        lvl, a, rel, extra = r[0], r[1], r[2], r[3]
        if a.lower() in rj or str(extra).lower() in rj or not ok(rel): continue
        if name == 'marvel': OUT.setdefault(name, []).append([lvl, a, rel, 'Played by ' + extra, 'doom' if r[7] else ''])
        elif extra: OUT.setdefault(name, []).append([lvl, a, rel, extra])
        else: OUT.setdefault(name, []).append([lvl, a, rel])
        credits.append([rel, r[5], r[6]])
# car brands for the tier list: [lvl, answer, rel, '', tag]  (tools/img/cars_render.js)
p = os.path.join(C.CACHE, 'cars.json')
if os.path.exists(p):
    for lvl, a, rel, sub, tag in json.load(open(p)):
        if ok(rel): OUT.setdefault('cars', []).append([lvl, a, rel, sub, tag])
    credits.append(['img/cars/', 'Car brand marks: Simple Icons (CC0) or plain name tiles. Logos are trademarks of their owners.', ''])
# Marvel films for the Marvel poster / frame games
p = os.path.join(C.CACHE, 'mcu.json')
if os.path.exists(p):
    for lvl, t, rel, sub, tag, kind in json.load(open(p)):
        if ok(rel): OUT.setdefault('marvelPoster' if kind == 'poster' else 'marvelScene', []).append([lvl, t, rel, sub, tag])
# movies: [lvl, title, rel, year, tag, kind]
p = os.path.join(C.CACHE, 'movies.json')
if os.path.exists(p):
    rj = rejects('movies'); sets = {'poster': 'moviePoster', 'scene': 'movieScene', 'cast': 'movieCast'}
    for lvl, a, rel, sub, tag, kind in json.load(open(p)):
        if a.lower() in rj or not ok(rel): continue
        OUT.setdefault(sets[kind], []).append([lvl, a, rel, sub, tag])
    credits.append(['img/movies/', 'Posters, stills and actor photos: The Movie Database (TMDB), themoviedb.org. This product uses the TMDB API but is not endorsed or certified by TMDB.', ''])
# auto-zoom face points (focus.py): added as a 6th column [.., extra, tag, [x, y]]
p = os.path.join(C.CACHE, 'focus.json')
if os.path.exists(p):
    fo = json.load(open(p))
    for rows in OUT.values():
        for r in rows:
            if r[2] in fo:
                while len(r) < 5: r.append('')
                r.append(fo[r[2]])
with open(os.path.join(C.ROOT, 'data', 'images.js'), 'w', encoding='utf8') as f:
    f.write('// Checked image library, built by tools/img/manifest.py. [level, answer, file, extra]\nwindow.WAEW_IMG = ' + json.dumps(OUT, ensure_ascii=False, separators=(',', ':')).replace('],[', '],\n[') + ';\n')
with open(os.path.join(C.ROOT, 'img', 'CREDITS.txt'), 'w', encoding='utf8') as f:
    f.write('Image sources. Photos and flags: Wikimedia Commons (file name and licence below). Logos: Simple Icons (CC0) or Wikimedia Commons.\nLogos and crests are trademarks of their owners.\n\n')
    for rel, src, lic in credits: f.write(f'{rel}\t{src}\t{lic}\n')
print({k: len(v) for k, v in OUT.items()})
