"""Auto-zoom points: finds the biggest face in each photo of the given folders and writes .cache/focus.json {file: [x, y]} (0-1 of the image).
usage: python3 -I focus.py img/marvel img/movies"""
import json, os, sys, glob, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
P = os.path.join(HERE, '.cache', 'focus.json'); out = json.load(open(P)) if os.path.exists(P) else {}
det = cv2.CascadeClassifier(os.path.join(cv2.data.haarcascades, 'haarcascade_frontalface_default.xml'))
alt = cv2.CascadeClassifier(os.path.join(cv2.data.haarcascades, 'haarcascade_frontalface_alt2.xml'))
n = 0
for d in sys.argv[1:]:
    for f in sorted(glob.glob(os.path.join(ROOT, d, '*.jpg')) + glob.glob(os.path.join(ROOT, d, '*.png'))):
        rel = os.path.relpath(f, ROOT).replace(os.sep, '/')
        if os.path.basename(f).startswith('c'): continue  # cast cards are never zoomed
        im = cv2.imread(f)
        if im is None: continue
        h, w = im.shape[:2]; g = cv2.equalizeHist(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)); mn = max(24, int(min(w, h) * .06))
        faces = list(det.detectMultiScale(g, 1.1, 6, minSize=(mn, mn)))
        # keep faces the second detector agrees with, to cut false hits on clothes and backgrounds
        good = [(x, y, a, b) for (x, y, a, b) in faces if len(alt.detectMultiScale(g[max(0, y - b // 4):y + b + b // 4, max(0, x - a // 4):x + a + a // 4], 1.1, 3)) > 0]
        if good:
            x, y, a, b = max(good, key=lambda r: r[2] * r[3]); out[rel] = [round((x + a / 2) / w, 3), round((y + b / 2) / h, 3)]; n += 1
        else: out.pop(rel, None)
json.dump(out, open(P, 'w')); print('faces found', n, 'total', len(out))
