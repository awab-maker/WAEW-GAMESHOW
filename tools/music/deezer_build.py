#!/usr/bin/env python3
"""Build the per-genre music library from Deezer's public API.

For every artist in artists.txt: their most played songs (Deezer "rank" = popularity, 0..1,000,000),
and the albums those songs come from. Only well-known songs are kept (the relevance check),
titles that aren't brand safe are dropped, then everything is written to data/music_dz.js.
Album covers are saved to img/covers/.

  python3 tools/music/deezer_build.py            (cache in tools/music/.cache)
"""
import json, os, re, ssl, sys, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CACHE = os.path.join(HERE, '.cache'); os.makedirs(CACHE, exist_ok=True)
COVERS = os.path.join(ROOT, 'img', 'covers'); os.makedirs(COVERS, exist_ok=True)
CA = '/root/.ccr/ca-bundle.crt'
CTX = ssl.create_default_context(cafile=CA) if os.path.exists(CA) else ssl.create_default_context()
UA = {'User-Agent': 'GameShowImageCurator/1.0 (internal tool)'}

# a song must be at least this popular to be used. Deezer is weaker in some genres, so each has its own bar
SONG_MIN = {'pop': 520000, 'rap': 520000, 'hiphop': 450000, 'rnb': 450000, 'afro': 360000, 'country': 330000, 'metal': 300000}
SONGS_PER_ARTIST = 5
ALBUMS_PER_ARTIST = 2
ALBUMS_PER_GENRE = 45

# brand safe: no alcohol, explicit words, sex, drugs or religion in titles shown on the TV
BLOCK = re.compile(r"\b(gangsta\w*|boujee|mask off|xo tour|rockstar|pimp\w*|drink\w*|drunk|drank|beer\w*|whiske?y|tequila|wine|vodka|champagne|bourbon|liquor|alcohol|shots?|bar ?room|"
                   r"sex\w*|naked|strip\w*|f+u+c+k\w*|shit\w*|bitch\w*|hoes?|nigg\w*|pussy|dick|ass|wap|thot|"
                   r"weed|high|molly|percocet|xans?|codeine|lean|cocaine|blunt|smok\w*|kush|pills?|"
                   r"satan\w*|lucifer|devil\w*|demons?|antichrist|jesus|christ|church|god|lord|pray\w*|heaven|hell|sin|sinner|bible|allah|"
                   r"kill\w*|murder\w*|gun\w*|glock|pistol|shoot\w*|dead|death|suicide|blood\w*|"
                   r"christmas|xmas|santa|mistletoe|sleigh|reindeer|jingle|navidad|noel|holiday|snowman|ho ho|holy|ave maria|hallelujah|amen|drummer boy|only wish|arab money|silent night|winter wonderland|let it snow|"
                   r"wet|cum|horny|freak\w*|booty|thong|nasty|candy shop|one minute man|fuku\w*|bartender|tipsy|bar song|wasted|hangover|margarita|cocktail)\b", re.I)

def get(path, params=None):
    q = ('?' + urllib.parse.urlencode(params)) if params else ''
    url = 'https://api.deezer.com/' + path + q
    key = re.sub(r'[^\w.-]+', '_', path + q)[:180]
    f = os.path.join(CACHE, key + '.json')
    if os.path.exists(f):
        return json.load(open(f))
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), context=CTX, timeout=20) as r:
                d = json.loads(r.read())
            if isinstance(d, dict) and d.get('error', {}).get('code') == 4:   # quota: wait and retry
                time.sleep(5); continue
            json.dump(d, open(f, 'w')); time.sleep(0.13); return d
        except Exception as e:
            print('  retry', path, e, file=sys.stderr); time.sleep(2 + attempt * 2)
    return {}

def norm(s):
    s = re.sub(r'\s*[\(\[].*?[\)\]]', '', s)                       # (feat. ...), [Remastered]
    s = re.sub(r'\s+-\s+.*$', '', s)                                 # - Remastered 2011
    return re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()

def clean_title(s):
    s = re.sub(r'\s*\((Spider-Man[^)]*|League of Legends[^)]*|Heroes & Villains|[^)]* X [^)]*|[^)]*Freestyle|\d{4}|Dirty|EXTENDED|Revisited)\)', '', s, flags=re.I)
    s = re.sub(r'\s*[\(\[][^)\]]*(remaster|version|edit\b|mix\b|mono|stereo|live|deluxe|edition|expanded|main\b|bonus)[^)\]]*[\)\]]', '', s, flags=re.I)
    s = re.sub(r'\s*\((feat|ft|with|from)\.?[^)]*\)', '', s, flags=re.I)
    s = re.sub(r'\s+(featuring|feat\.?|ft\.)\s.*$', '', s, flags=re.I)
    s = re.sub(r'\s*\((Single Mix|Original|Main Version|Album Edit|Mono Version|Stereo)\)', '', s, flags=re.I)
    s = re.sub(r'\s*\[[^\]]*\]', '', s)
    s = re.sub(r'\s+-\s+(\d{4} )?(Remaster\w*|Live|Single Version|Radio Edit|Edit|Mono|Stereo|Original Mix|Remix|Version).*$', '', s, flags=re.I)
    s = re.sub(r'\s*\((\d{4} )?(Remaster\w*|Single Version|Radio Edit|Edit|Clean|Album Version|Original Version|Explicit)[^)]*\)', '', s, flags=re.I)
    return s.strip()

COMPILATION = re.compile(r"greatest|best of|hits|collection|essential|anthology|gold|platinum|live|deluxe edition|anniversary|"
                         r"remaster|edition|playlist|ultimate|definitive|icon|number ones|#1|the very|years|complete|story|"
                         r"christmas|holiday|soundtrack|motion picture|this is it|karaoke|instrumental|remix|acoustic|sessions|unplugged", re.I)

def read_artists():
    out, g = {}, None
    for line in open(os.path.join(HERE, 'artists.txt'), encoding='utf-8'):
        line = line.strip()
        if not line or line.startswith('#'): continue
        m = re.match(r'\[(\w+)\]', line)
        if m: g = m.group(1); out[g] = []; continue
        out[g] += [a.strip() for a in line.split(';') if a.strip()]
    for g in out:  # dedupe, keep order
        seen = set(); out[g] = [a for a in out[g] if not (a.lower() in seen or seen.add(a.lower()))]
    return out

def find_artist(name):
    d = get('search/artist', {'q': name, 'limit': 5})
    cands = d.get('data', [])
    n = norm(name)
    close = [a for a in cands if norm(a['name']) == n] or [a for a in cands if n and (n in norm(a['name']) or norm(a['name']) in n)]
    pick = max(close or cands[:1], key=lambda a: a.get('nb_fan', 0), default=None)
    return pick

def level(rank):
    return 1 if rank >= 850000 else 2 if rank >= 700000 else 3

def main():
    rejs = {int(l.split('#')[0]) for l in open(os.path.join(HERE, 'reject-songs.txt')) if l.split('#')[0].strip()}
    rej = {int(l.split('#')[0]) for l in open(os.path.join(HERE, 'reject-albums.txt')) if l.split('#')[0].strip()}
    artists = read_artists()
    songs, albums, seen_song = [], [], set()
    album_info = {}
    for g, names in artists.items():
        g_albums = []
        for name in names:
            a = find_artist(name)
            if not a: print('  no artist', g, name); continue
            top = get(f"artist/{a['id']}/top", {'limit': 25}).get('data', [])
            kept = 0; alb_ids = []
            top_rank = max([t.get('rank', 0) for t in top] or [0])
            for t in sorted(top, key=lambda t: -t.get('rank', 0)):
                if t.get('rank', 0) < max(SONG_MIN[g], top_rank * .45) or not t.get('readable', True): continue
                title = clean_title(t['title'])
                if t['id'] in rejs: continue
                if t['artist']['id'] != a['id']: continue                  # only songs where they're the main artist
                if not title or '*' in t['title'] or BLOCK.search(title) or BLOCK.search(t['title']): continue
                if BLOCK.search((t.get('album') or {}).get('title', '')) and re.search(r'christmas|xmas|holiday|noel|navidad', t['album']['title'], re.I): continue
                if re.search(r'remix|live|acoustic|sped up|slowed|instrumental|karaoke|version', t['title'], re.I): continue
                k = (norm(title), norm(t['artist']['name']))
                if k in seen_song or (norm(title), '') in seen_song: continue
                seen_song.add(k); seen_song.add((norm(title), ''))
                art = name
                songs.append([0, g, title, art, t['id'], t['rank'], a.get('nb_fan', 0), kept])
                kept += 1
                alb = t.get('album') or {}
                if alb.get('id') and alb['id'] not in alb_ids: alb_ids.append(alb['id'])
                if kept >= SONGS_PER_ARTIST: break
            # albums those hits come from: real studio albums only
            ka = 0
            for aid in alb_ids:
                if ka >= ALBUMS_PER_ARTIST: break
                info = album_info.get(aid) or get(f'album/{aid}')
                album_info[aid] = info
                if aid in rej: continue
                if not info or info.get('record_type') != 'album' or info.get('nb_tracks', 0) < 7: continue
                t = clean_title(info['title'])
                if COMPILATION.search(info['title']) or BLOCK.search(t): continue
                year = (info.get('release_date') or '')[:4]
                if info['artist']['id'] != a['id']: continue
                g_albums.append([info.get('fans', 0), g, t, name, year, aid, info.get('cover_big') or ''])
                ka += 1
            print(f'{g:8} {name:28} songs {kept} albums {ka}')
        g_albums.sort(key=lambda x: -x[0])
        seen_alb = set()
        for fans, g2, t, art, year, aid, cover in g_albums:
            k = (norm(t), norm(art))
            if k in seen_alb: continue
            seen_alb.add(k)
            if len([x for x in albums if x[1] == g]) >= ALBUMS_PER_GENRE: break
            albums.append([0, g, t, art, year, aid, cover, fans])
        # album level by fan count within the genre
        ga = [x for x in albums if x[1] == g]
        for i, x in enumerate(ga):
            x[0] = 1 if i < len(ga) * .34 else 2 if i < len(ga) * .7 else 3
    # level by popularity inside each genre: top third easy, middle medium, rest hard
    for g in artists:
        # artist fame decides how easy their songs are (biggest artists' top 2 songs are easy),
        # and how many of their songs are kept: lesser-known artists only keep their biggest hits
        fans = sorted({x[6] for x in songs if x[1] == g}, reverse=True)
        def cap(f): p = fans.index(f) / max(1, len(fans)); return 5 if p < .3 else 3 if p < .7 else 2
        songs[:] = [x for x in songs if x[1] != g or x[7] < cap(x[6])]
        for x in songs:
            if x[1] != g: continue
            pos = fans.index(x[6]) / max(1, len(fans))
            base = 1 if pos < .4 else 2 if pos < .75 else 3
            x[0] = min(3, base + (1 if x[7] >= 2 else 0))
    # covers
    for x in albums:
        aid, url = x[5], x[6]
        f = os.path.join(COVERS, f'{aid}.jpg')
        if url and not os.path.exists(f):
            url = url.replace('500x500-000000-80-0-0', '400x400-000000-80-0-0')
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=UA), context=CTX, timeout=20) as r:
                    open(f, 'wb').write(r.read())
                time.sleep(0.05)
            except Exception as e:
                print('  cover fail', x[2], e)
        x[6] = f'img/covers/{aid}.jpg' if os.path.exists(f) else ''
    out = os.path.join(ROOT, 'data', 'music_dz.js')
    with open(out, 'w', encoding='utf-8') as fh:
        fh.write('// Built by tools/music/deezer_build.py from Deezer (popularity-checked). Do not edit by hand.\n')
        fh.write('// songs: [level, genre, title, artist, deezerTrackId]  albums: [level, genre, title, artist, year, deezerAlbumId, cover]\n')
        fh.write('window.WAEW_DATA = window.WAEW_DATA || {};\n')
        fh.write('WAEW_DATA.dzSongs = ' + json.dumps([s[:5] for s in songs], ensure_ascii=False, separators=(',', ':')) + ';\n')
        fh.write('WAEW_DATA.dzBadCovers = ' + json.dumps(sorted(rej)) + ';  // never show these covers\n')
        fh.write('WAEW_DATA.dzAlbums = ' + json.dumps([a[:7] for a in albums], ensure_ascii=False, separators=(',', ':')) + ';\n')
    from collections import Counter
    print('songs', Counter(s[1] for s in songs)); print('albums', Counter(a[1] for a in albums))

if __name__ == '__main__':
    main()
