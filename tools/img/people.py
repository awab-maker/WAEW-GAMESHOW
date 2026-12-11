"""People photos: the Commons category's Wikidata infobox image (the curated main photo).
Usage: python3 people.py <list.txt> <set name>   list lines: level|answer|category name|extra"""
import os, sys, re, json, html
from urllib.parse import unquote as urllib_unquote
sys.path.insert(0, os.path.dirname(__file__)); import commons as C
src, name = sys.argv[1], sys.argv[2]
rows = [l.split('|') for l in open(src, encoding='utf8').read().split('\n') if l.strip() and not l.startswith('#')]
MUST = {'marvel': r'act(or|ress)', 'footballers': r'football|soccer'}.get(name)
def page_html(title):
    """the normal Commons page (cheap, cached by Wikimedia); the parse API is throttled for scripts"""
    import hashlib, urllib.parse, time
    cf = os.path.join(C.CACHE, 'page-' + hashlib.md5(title.encode()).hexdigest() + '.html')
    if os.path.exists(cf): return open(cf, encoding='utf8').read()
    time.sleep(1.2)
    d = C.get('https://commons.wikimedia.org/wiki/' + urllib.parse.quote(title.replace(' ', '_')), binary=True, tries=3)
    if d is None: return None
    t = d.decode('utf8', 'replace'); open(cf, 'w', encoding='utf8').write(t); return t
def infobox(cat, hop=0):
    t = page_html('Category:' + cat)
    if not t: return None, None
    if 'id="wdinfobox"' not in t and hop == 0:
        m = re.search(r'class="category-redirect.*?href="/wiki/Category:([^"#]+)"', t, re.S) or re.search(r'This category is located at.{0,200}?href="/wiki/Category:([^"#]+)"', t, re.S)
        if m: return infobox(urllib_unquote(m.group(1)).replace('_', ' '), 1)
    i = t.find('id="wdinfobox"')
    if i < 0: return None, None
    seg = t[i:i + 8000]
    m = re.search(r'href="/wiki/(File:[^"]+)"', seg)
    d = re.search(r'<td colspan="2"[^>]*><div>(.*?)</div>', seg)
    desc = html.unescape(re.sub('<[^>]+>', '', d.group(1))) if d else ''
    return (urllib_unquote(m.group(1)).replace('_', ' ') if m else None), desc
out, sheet, miss = [], [], []
for r in rows:
    lvl, ans, cat = r[0], r[1], r[2]; extra = r[3] if len(r) > 3 else ''
    f, desc = infobox(cat)
    if f and MUST and not re.search(MUST, desc, re.I): print('  wrong person?', ans, '|', desc); f = None
    if not f:
        # find the category by search
        for q in (cat, ans + ' ' + (sys.argv[3] if len(sys.argv) > 3 else '')):
            for c in C.search(q.strip(), n=4, ns=14):
                f, desc = infobox(c[9:])
                if f and MUST and not re.search(MUST, desc, re.I): f = None
                if f: break
            if f: break
    if not f: miss.append(ans); continue
    i = C.fileinfo([f], width=960).get(f)
    if not i: miss.append(ans); continue
    key = C.slug(extra if name in ('food', 'landmarks') else ans)
    raw = C.fetch_original(i, os.path.join(C.CACHE, 'raw-' + name, key))
    if not raw: miss.append(ans); continue
    rel = f'img/{name}/{key}.jpg'
    if os.path.exists(os.path.join(C.ROOT, rel)) and '--redo' not in sys.argv: pass
    try: C.save_image(raw, os.path.join(C.ROOT, rel), 960)
    except Exception as e: miss.append(ans); continue
    out.append([int(lvl), ans, rel, extra, desc, i['title'], i['license'], rows.index(r) < 28 and name == 'marvel'])
    sheet.append((os.path.join(C.ROOT, rel), f'{extra or ans} | {desc}'[:60]))
    print(len(out), ans, extra, '|', desc, flush=True)
json.dump(out, open(os.path.join(C.CACHE, name + '.json'), 'w'), ensure_ascii=False)
for k in range(0, len(sheet), 30): C.sheet(sheet[k:k+30], os.path.join(C.CACHE, f'sheet-{name}-{k//30}.jpg'), cols=6, tile=210)
print('MISSING', miss)
