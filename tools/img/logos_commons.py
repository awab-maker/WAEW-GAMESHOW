import os, sys, json
sys.path.insert(0, os.path.dirname(__file__)); import commons as C
REJECT = set('''Burger King|KFC|Porsche|Nissan|Peugeot|Fiat|Aston Martin|McLaren|Volvo|Chrysler|Mini|Ducati|Kia|BMW|Vespa|Emirates|Etihad Airways|KLM|Delta Air Lines|Uber|Monster Energy|Mozilla|NASA|DHL|FedEx|UPS|Airbus|Hilton|Uber Eats|IMDb|Lidl|Tesco|Coca-Cola|The North Face|Lenovo|Samsung|LG|Intel|AMD|Dell|HP|ASUS|DJI|JBL|Garmin|Epic Games|Visa|American Express|Zoom|Xiaomi|EA|Google|Gmail|Google Maps|Google Drive|Google Photos|Google Play|Google Chrome|Firefox|Instagram|Mastercard'''.split('|'))
COMMONS = '''1|Google|File:Google "G" logo.svg
2|Gmail|File:Gmail icon (2020).svg
2|Google Maps|File:Google Maps icon (2020).svg
3|Google Drive|File:Google Drive icon (2020).svg
3|Google Photos|File:Google Photos icon (2020).svg
2|Google Play|File:Google Play 2022 icon.svg
1|Google Chrome|File:Google Chrome icon (February 2022).svg
2|Firefox|File:Firefox logo, 2019.svg
1|Instagram|File:Instagram logo 2016.svg
1|Mercedes-Benz|File:Mercedes-Logo.svg
1|Pepsi|File:Pepsi logo 2014.svg
1|Microsoft Windows|File:Windows logo - 2012.svg
1|Xbox|File:Xbox one logo.svg
1|Chanel|File:Chanel logo interlocking cs.svg
2|Louis Vuitton|File:Louis Vuitton LV logo.png
1|Olympics|File:Olympic rings without rims.svg
1|Pokémon|File:Poké Ball icon.svg
1|ChatGPT|File:ChatGPT logo.svg
2|LinkedIn|File:LinkedIn icon.svg
2|Microsoft|File:Microsoft logo.svg
2|Microsoft Teams|File:Microsoft Office Teams (2018–present).svg
2|Microsoft Excel|File:Microsoft Office Excel (2019–present).svg
2|Microsoft Word|File:Microsoft Office Word (2019–present).svg
2|PowerPoint|File:Microsoft Office PowerPoint (2019–present).svg
2|Photoshop|File:Adobe Photoshop CC icon.svg
3|VS Code|File:Visual Studio Code 1.35 icon.svg
3|Slack|File:Slack icon 2019.svg
2|Mastercard|File:Mastercard-logo.svg
3|Figma|File:Figma-logo.svg
2|Air Jordan|File:Jumpman logo.svg'''.split('\n')
rows = [l.split('|') for l in COMMONS]
info = C.fileinfo([r[2] for r in rows], width=960)
out = []
for lvl, a, t in rows:
    i = info.get(t)
    if not i: print('MISSING', a, t); continue
    raw = os.path.join(C.CACHE, 'raw-logos', C.slug(a) + '.png')
    if not C.download(i['thumb'], raw): print('DL FAIL', a); continue
    # place on white square with padding
    from PIL import Image
    im = Image.open(raw).convert('RGBA'); im.thumbnail((560, 560))
    bg = Image.new('RGBA', (800, 800), 'white'); bg.paste(im, ((800 - im.width) // 2, (800 - im.height) // 2), im)
    rel = 'img/logos/' + C.slug(a) + '.png'; bg.convert('RGB').save(os.path.join(C.ROOT, rel), optimize=True)
    out.append([int(lvl), a, rel, i['title'] + ' (' + i['license'] + ')'])
si = [x for x in json.load(open(os.path.join(C.CACHE, 'logos-si.json'))) if x[1] not in REJECT]
names = {x[1] for x in out}
final = [x for x in si if x[1] not in names] + out
for x in si: pass
# delete rejected renders
for x in json.load(open(os.path.join(C.CACHE, 'logos-si.json'))):
    if x[1] in REJECT and x[1] not in names:
        try: os.remove(os.path.join(C.ROOT, x[2]))
        except FileNotFoundError: pass
json.dump(final, open(os.path.join(C.CACHE, 'logos.json'), 'w'), ensure_ascii=False)
C.sheet([(os.path.join(C.ROOT, x[2]), x[1]) for x in out], os.path.join(C.CACHE, 'sheet-logos-commons.jpg'), cols=8, tile=160)
print('final', len(final), 'commons', len(out))
