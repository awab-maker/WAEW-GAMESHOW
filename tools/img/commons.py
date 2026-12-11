"""Small Wikimedia Commons helper used to build the checked image library (run offline, results are committed)."""
import json, os, time, urllib.parse, urllib.request, hashlib
UA = 'GameShowImageCurator/1.0 (internal tool)'
API = 'https://commons.wikimedia.org/w/api.php'
CACHE = os.path.join(os.path.dirname(__file__), '.cache'); os.makedirs(CACHE, exist_ok=True)

def get(url, binary=False, tries=5):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                d = r.read()
                return d if binary else json.loads(d)
        except urllib.error.HTTPError as e:
            if e.code in (429, 503, 502): time.sleep(5 * (i + 1)); continue
            if e.code == 404: return None
            raise
        except Exception:
            time.sleep(3 * (i + 1))
    return None

def api(**p):
    p.update(format='json', formatversion=2)
    key = hashlib.md5(json.dumps(p, sort_keys=True).encode()).hexdigest()
    cf = os.path.join(CACHE, key + '.json')
    if os.path.exists(cf): return json.load(open(cf))
    time.sleep(0.4)
    j = get(API + '?' + urllib.parse.urlencode(p))
    if j is not None: json.dump(j, open(cf, 'w'))
    return j

def fileinfo(titles, width=960):
    """titles like 'File:Flag of France.svg' -> {title: {url, thumb, w, h, mime, desc, artist, license}} (follows redirects)."""
    out = {}
    for i in range(0, len(titles), 40):
        chunk = titles[i:i+40]
        j = api(action='query', titles='|'.join(chunk), prop='imageinfo', iiprop='url|size|mime|extmetadata', iiurlwidth=width, redirects=1)
        if not j: continue
        q = j.get('query', {})
        m = {}
        for n in q.get('normalized', []): m[n['from']] = n['to']
        red = {r['from']: r['to'] for r in q.get('redirects', [])}
        pages = {p['title']: p for p in q.get('pages', [])}
        for t in chunk:
            r = m.get(t, t); r = red.get(r, r); p = pages.get(r)
            if not p or 'imageinfo' not in p: continue
            ii = p['imageinfo'][0]; em = ii.get('extmetadata', {})
            v = lambda k: (em.get(k) or {}).get('value', '')
            out[t] = dict(title=r, url=ii['url'], thumb=ii.get('thumburl', ii['url']), w=ii.get('width'), h=ii.get('height'), mime=ii.get('mime'),
                          desc=v('ImageDescription')[:300], artist=v('Artist')[:200], license=v('LicenseShortName'))
    return out

def search(q, n=12, ns=6):
    j = api(action='query', list='search', srsearch=q, srnamespace=ns, srlimit=n)
    return [x['title'] for x in (j or {}).get('query', {}).get('search', [])]

def category_files(cat, n=60):
    j = api(action='query', list='categorymembers', cmtitle='Category:' + cat, cmtype='file', cmlimit=n)
    return [x['title'] for x in (j or {}).get('query', {}).get('categorymembers', [])]

def download(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 500: return True
    time.sleep(0.25)
    d = get(url, binary=True)
    if not d: return False
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'wb').write(d); return True

# ---------- local helpers ----------
import re, unicodedata
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:60] or 'x'

def save_image(src_bytes_path, out_path, max_side=960, fmt=None, quality=82):
    """Normalise to JPEG (photos) or PNG (flags/logos), longest side <= max_side."""
    from PIL import Image
    im = Image.open(src_bytes_path)
    if im.mode in ('P', 'LA', 'RGBA') and (fmt or '').upper() != 'PNG':
        bg = Image.new('RGB', im.size, 'white'); im = im.convert('RGBA'); bg.paste(im, mask=im.split()[-1]); im = bg
    elif fmt == 'PNG' and im.mode not in ('RGB', 'RGBA'): im = im.convert('RGBA')
    elif im.mode not in ('RGB', 'RGBA'): im = im.convert('RGB')
    s = max_side / max(im.size)
    if s < 1: im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    if fmt == 'PNG': im.save(out_path, 'PNG', optimize=True)
    else: im.convert('RGB').save(out_path, 'JPEG', quality=quality, optimize=True, progressive=True)
    return im.size

def sheet(items, out, cols=6, tile=230, label_h=34):
    """items: [(image_path, label)] -> one labelled contact sheet for checking by eye."""
    from PIL import Image, ImageDraw, ImageFont
    rows = (len(items) + cols - 1) // cols
    W, H = cols * tile, rows * (tile + label_h)
    S = Image.new('RGB', (W, H), (235, 235, 235)); d = ImageDraw.Draw(S)
    try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
    except Exception: f = ImageFont.load_default()
    for i, (p, lab) in enumerate(items):
        x, y = (i % cols) * tile, (i // cols) * (tile + label_h)
        try:
            im = Image.open(p).convert('RGB'); im.thumbnail((tile - 8, tile - 8))
            S.paste(im, (x + (tile - im.width) // 2, y + (tile - im.height) // 2))
        except Exception: d.rectangle([x + 4, y + 4, x + tile - 4, y + tile - 4], outline='red', width=3)
        d.text((x + 4, y + tile + 2), f'{i}. {lab}'[:34], fill='black', font=f)
    S.save(out, 'JPEG', quality=80)
