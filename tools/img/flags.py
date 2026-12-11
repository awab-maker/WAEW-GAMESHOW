"""Build the flag image set from Wikimedia Commons. Run: python3 tools/img/flags.py"""
import os, re, json, subprocess, sys
sys.path.insert(0, os.path.dirname(__file__)); import commons as C
OUT = os.path.join(C.ROOT, 'img', 'flags'); RAW = os.path.join(C.CACHE, 'raw-flags')
js = subprocess.run(['node', '-e', "global.window={};global.WAEW_DATA={};window.WAEW_DATA=WAEW_DATA;require('" + C.ROOT + "/data/flags.js');console.log(JSON.stringify(WAEW_DATA))"], capture_output=True, text=True).stdout
D = json.loads(js)
def rows(k):
    for l in D[k].split('\n'):
        l = l.strip()
        if not l: continue
        m = re.match(r'([123])\|\s*(.*)', l); lvl, rest = int(m.group(1)), m.group(2)
        yield lvl, [x.strip() for x in rest.split('::')]
items = []  # (set, lvl, answer, commons file title)
for k in ('flagsEasy', 'flagsHard'):
    for lvl, r in rows(k):
        a = r[0]; items.append(('countries', lvl, re.sub(r'^the ', '', a).replace(' (country)', ''), 'File:Flag of ' + a + '.svg'))
for lvl, r in rows('flagsMore'):
    items.append(('more', lvl, r[1], 'File:' + r[0] + '.svg'))
EXTRA = """
2|Baden-Württemberg|Flag of Baden-Württemberg
2|Berlin|Flag of Berlin
3|Brandenburg|Flag of Brandenburg
3|Bremen|Flag of Bremen
1|Hamburg|Flag of Hamburg
3|Hesse|Flag of Hesse
3|Lower Saxony|Flag of Lower Saxony
3|Saxony|Flag of Saxony
3|Schleswig-Holstein|Flag of Schleswig-Holstein
3|North Rhine-Westphalia|Flag of North Rhine-Westphalia
2|Basque Country|Flag of the Basque Country
2|Galicia (Spain)|Flag of Galicia
2|Andalusia|Flag of Andalucía
2|Valencia (region)|Flag of the Valencian Community (2x3)
3|Canary Islands|Flag of the Canary Islands
3|Balearic Islands|Flag of the Balearic Islands
2|Madrid (region)|Flag of the Community of Madrid
3|Aragon|Flag of Aragon
3|Navarre|Flag of Navarre
2|Flanders|Flag of Flanders
3|Wallonia|Flag of Wallonia
3|Normandy|Flag of Normandy
2|Venice|Flag of Veneto
3|Lombardy|Flag of Lombardy
2|Zürich (canton)|Flag of Canton of Zürich
2|Bern (canton)|Flag of Canton of Bern
2|Geneva (canton)|Flag of Canton of Geneva
3|Ticino|Flag of Canton of Ticino
3|Valais|Flag of Canton of Valais
3|Lucerne (canton)|Flag of Canton of Lucerne
3|Vienna|Flag of Vienna
3|Tyrol|Flag of Tyrol
2|São Paulo (state)|Bandeira do estado de São Paulo
2|Rio de Janeiro (state)|Bandeira do estado do Rio de Janeiro
3|Bahia|Bandeira da Bahia
3|Minas Gerais|Bandeira de Minas Gerais
3|Rio Grande do Sul|Bandeira do Rio Grande do Sul
3|Amazonas (Brazil)|Bandeira do Amazonas
2|Tokyo|Flag of Tokyo Metropolis
3|Osaka (prefecture)|Flag of Osaka Prefecture
3|Hokkaido|Flag of Hokkaido Prefecture
3|Okinawa|Flag of Okinawa Prefecture
1|Texas|Flag of Texas
1|Abu Dhabi|Flag of Abu Dhabi
2|Dubai (and Ajman)|Flag of Dubai
2|Sharjah (and Ras Al Khaimah)|Flag of Sharjah
3|Umm Al Quwain|Flag of Umm al-Qaiwain
2|Guernsey|Flag of Guernsey
2|British Virgin Islands|Flag of the British Virgin Islands
3|Anguilla|Flag of Anguilla
3|Turks and Caicos Islands|Flag of the Turks and Caicos Islands
3|Montserrat|Flag of Montserrat
3|US Virgin Islands|Flag of the United States Virgin Islands
3|Northern Mariana Islands|Flag of the Northern Mariana Islands
2|New Caledonia|Flag of FLNKS
3|Saint Helena|Flag of Saint Helena
2|Western Sahara|Flag of the Sahrawi Arab Democratic Republic
1|NATO|Flag of NATO
2|Arab League|Flag of the Arab League
2|Gulf Cooperation Council|Flag of the Gulf Cooperation Council
3|ASEAN|Flag of ASEAN
1|Red Cross|Flag of the Red Cross
2|Red Crescent|Flag of the Red Crescent
1|Pirates (Jolly Roger)|Pirate Flag of Jack Rackham
2|Austria-Hungary|Flag of Austria-Hungary (1869-1918)
2|Prussia|Flag of Prussia (1892-1918)
2|Kingdom of Hawaii|Flag of Hawaii (1845)
2|Republic of Texas|Flag of the Republic of Texas
2|Qing dynasty (China)|Flag of the Qing dynasty (1889–1912)
2|Kingdom of Egypt|Flag of Egypt (1922–1958)
2|Iran before 1979|State flag of Iran (1964–1980)
1|Libya under Gaddafi|Flag of Libya (1977–2011)
2|Zaire|Flag of Zaire
3|Burma (before 2010)|Flag of Myanmar (1974–2010)
3|South Yemen|Flag of South Yemen
3|North Yemen|Flag of North Yemen
2|United Arab Republic|Flag of the United Arab Republic (1958–1971)
2|Kingdom of Hejaz|Flag of Hejaz 1917
2|Muscat and Oman (old Oman)|Flag of Muscat
3|Trucial States|Flag of the Trucial States Council
2|Republic of Venice|Flag of Most Serene Republic of Venice
2|Kingdom of Iraq|Flag of Iraq (1924–1959)
2|Ottoman Egypt / Khedivate|Flag of Egypt (1882–1922)
1|New York City|Flag of New York City
1|Chicago|Flag of Chicago, Illinois
2|Los Angeles|Flag of Los Angeles, California
2|San Francisco|Flag of San Francisco
1|Amsterdam|Flag of Amsterdam
2|Paris|Flag of Paris with coat of arms
2|Seoul|Flag of Seoul
3|Madrid (city)|Flag of Madrid
2|Barcelona (city)|Bandera de Barcelona
3|Munich|Flag of Munich (striped)
3|Milan|Flag of Milan
3|Prague|Flag of Prague
3|Rome|Flag of Rome
2|Rio de Janeiro (city)|Flag of Rio de Janeiro (city)
3|Mexico City|Flag of Mexico City
3|Buenos Aires|Flag of the City of Buenos Aires
3|Kyiv|Flag of Kyiv Kurovskyi
2|City of London|Flag of the City of London
3|Toronto|Flag of Toronto, Canada
"""
for l in EXTRA.strip().split('\n'):
    lvl, a, f = l.split('|'); items.append(('more', int(lvl), a, 'File:' + f + '.svg'))
info = C.fileinfo([t for *_, t in items], width=960)
miss = []
for s, lvl, a, t in items:
    if t not in info:
        cands = [x for x in C.search(t[5:-4] + ' flag', n=8) if x.lower().endswith('.svg') and 'flag' in x.lower()]
        if cands:
            r = C.fileinfo(cands[:1], width=960)
            if r: info[t] = list(r.values())[0]; print('search', a, '->', cands[0])
    if t not in info: miss.append((a, t))
print('missing', len(miss), miss)
man, sheet, credits, jobs = [], [], [], []
for s, lvl, a, t in items:
    i = info.get(t)
    if not i: continue
    rel = 'img/flags/' + C.slug(a) + '.png'; dst = os.path.join(C.ROOT, rel)
    old = os.path.join(RAW, C.slug(a) + '.png')
    if os.path.exists(old) and os.path.getsize(old) > 200: C.save_image(old, dst, 800, 'PNG')
    else:
        raw = C.fetch_original(i, os.path.join(RAW, C.slug(a)))
        if not raw: print('download fail', a); continue
        if raw.endswith('.svg'): jobs.append((raw, dst, 800, None))
        else: C.save_image(raw, dst, 800, 'PNG')
    man.append([s, lvl, a, rel]); sheet.append((dst, a)); credits.append([rel, i['title'], i['license']])
os.makedirs(OUT, exist_ok=True)
C.render_svgs(jobs)
json.dump({'man': man, 'credits': credits}, open(os.path.join(C.CACHE, 'flags.json'), 'w'), ensure_ascii=False)
for k in range(0, len(sheet), 48): C.sheet(sheet[k:k+48], os.path.join(C.CACHE, f'sheet-flags-{k//48}.jpg'), cols=8, tile=170)
print('done', len(man))
