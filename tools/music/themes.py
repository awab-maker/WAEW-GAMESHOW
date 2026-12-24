#!/usr/bin/env python3
"""Find each movie theme in themes.txt on Deezer and write data/themes_dz.js: [level, answer, title, artist, trackId]."""
import importlib.util, json, os, re
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
spec = importlib.util.spec_from_file_location('b', os.path.join(HERE, 'deezer_build.py')); b = importlib.util.module_from_spec(spec); spec.loader.exec_module(b)
out = []
for line in open(os.path.join(HERE, 'themes.txt'), encoding='utf-8'):
    line = line.strip()
    if not line or line.startswith('#'): continue
    lvl, ans, title, artist = line.split('|')
    d = b.get('search', {'q': f'artist:"{artist}" track:"{title}"', 'limit': 15})
    hits = [t for t in d.get('data', []) if t.get('preview') and b.norm(title) in b.norm(t['title']) and b.norm(artist).split()[0] in b.norm(t['artist']['name'])]
    if not hits:
        d = b.get('search', {'q': f'{title} {artist}', 'limit': 15})
        hits = [t for t in d.get('data', []) if t.get('preview') and b.norm(title) in b.norm(t['title'])]
    hits.sort(key=lambda t: (-t.get('rank', 0)))
    if not hits: print('MISSING', ans, title, artist); continue
    t = hits[0]
    print(f"{ans:34} {t['title'][:34]:34} {t['artist']['name'][:16]:16} {t['rank']:7} | {t['album']['title'][:50]}")
    out.append([int(lvl), ans, b.clean_title(t['title']), t['artist']['name'], t['id']])
with open(os.path.join(ROOT, 'data', 'themes_dz.js'), 'w', encoding='utf-8') as f:
    f.write('// Built by tools/music/themes.py. [level, movie, track, artist, deezerTrackId]\nwindow.WAEW_DATA = window.WAEW_DATA || {};\n')
    f.write('WAEW_DATA.movieThemes = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(out))
