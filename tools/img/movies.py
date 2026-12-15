"""Build the movie sets from a picked TMDB list (see TheDiscDb/data tmdb.json files).
usage: python3 -I movies.py pick.json[,pick2.json] <downloaded image dir> <font.ttf>
Writes img/movies/{p,s,c}<id>.jpg and .cache/movies.json rows [lvl, title, rel, sub, tag, kind]."""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageOps
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
pick = [x for f in sys.argv[1].split(',') for x in json.load(open(f))]; src = sys.argv[2]; font = sys.argv[3]
OUTD = os.path.join(ROOT, 'img', 'movies'); os.makedirs(OUTD, exist_ok=True)
# scenes with text on them, or not a clear scene -> use the next backdrop / drop
NOSCENE = {'Fury', 'Creed', 'Click', 'It Follows', 'Project X', 'Naruto'}
DROP = {'Black Mirror', 'BlacKkKlansman', 'American Pie', 'American Reunion', 'American Pie 2', 'American Wedding', 'Fifty Shades of Grey', 'Fifty Shades Darker', 'Fifty Shades Freed'}
def F(sz, w='Bold'):
    f = ImageFont.truetype(font, sz); f.set_variation_by_name(w); return f
def save(im, rel, q=80):
    im.convert('RGB').save(os.path.join(ROOT, rel), 'JPEG', quality=q, optimize=True, progressive=True)
def cast_card(x, rel):
    W, H = 1600, 900; card = Image.new('RGB', (W, H), '#fff9ec'); d = ImageDraw.Draw(card)
    cast = [c for c in x['cast'] if c[2]][:4]; n = len(cast); pw, ph = 330, 495; gap = 40
    x0 = (W - (n * pw + (n - 1) * gap)) // 2; y0 = 150
    for k, c in enumerate(cast):
        p = os.path.join(src, f"C{x['id']}_{k}.jpg")
        if not os.path.exists(p): p = os.path.join(src, f"c{x['id']}_{k}.jpg")
        im = ImageOps.fit(Image.open(p).convert('RGB'), (pw, ph), centering=(.5, .3))
        px = x0 + k * (pw + gap); card.paste(im, (px, y0))
        d.rectangle((px - 5, y0 - 5, px + pw + 4, y0 + ph + 4), outline='#161616', width=6)
        name = c[0]; f = F(34)
        while d.textlength(name, font=f) > pw + 30 and f.size > 20: f = F(f.size - 2)
        d.text((px + pw / 2, y0 + ph + 48), name, font=f, fill='#161616', anchor='mm')
    save(card, rel, 72)
rows = []
for x in pick:
    if x['title'] in DROP: continue
    i = x['id']; sub = x['year']
    tv = x.get('kind') == 'tv'
    tag = ' '.join(t for t, ok in [('tv', tv), ('anim', 'Animation' in x.get('genres', [])), ('old', x['year'] < '2000'), ('new', x['year'] >= '2010'), ('newest', not tv and x['year'] >= '2024')] if ok)
    # poster
    p = os.path.join(src, f'p{i}.jpg')
    if os.path.exists(p):
        im = Image.open(p); im.thumbnail((780, 1170)); rel = f'img/movies/p{i}.jpg'; save(im, rel, 76)
        rows.append([x['lvl'], x['title'], rel, sub, tag, 'poster'])
    # scene: main backdrop unless it has text, else first alternative
    cand = [f'b{i}.jpg'] if x['title'] not in NOSCENE else []
    for c in cand:
        p = os.path.join(src, c)
        if os.path.exists(p):
            im = Image.open(p); im.thumbnail((1280, 720)); rel = f'img/movies/s{i}.jpg'; save(im, rel, 74)
            rows.append([x['lvl'], x['title'], rel, sub, tag, 'scene']); break
    if len([c for c in x['cast'] if c[2]]) >= 4:
        rel = f'img/movies/c{i}.jpg'; cast_card(x, rel); rows.append([x['lvl'], x['title'], rel, sub, tag, 'cast'])
os.makedirs(os.path.join(HERE, '.cache'), exist_ok=True)
json.dump(rows, open(os.path.join(HERE, '.cache', 'movies.json'), 'w'), ensure_ascii=False)
from collections import Counter; print(Counter(r[5] for r in rows))
