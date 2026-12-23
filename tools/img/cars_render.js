// Car brand tiles for the tier list: simple-icons mark (brand colour on white) or a name tile. Usage: node cars_render.js <simple-icons package dir>
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const pkg = process.argv[2], ROOT = path.join(__dirname, '..', '..'), out = path.join(ROOT, 'img', 'cars');
const list = fs.readFileSync(path.join(__dirname, 'cars.txt'), 'utf8').split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split('|'));
let icons = JSON.parse(fs.readFileSync(path.join(pkg, 'data/simple-icons.json'))); icons = icons.icons || icons;
const byTitle = new Map(icons.map(i => [i.title.toLowerCase(), i]));
const slugOf = i => i.slug || i.title.toLowerCase().replace(/\+/g, 'plus').replace(/\./g, 'dot').replace(/&/g, 'and').normalize('NFD').replace(/[^a-z0-9]/g, '');
const slug = s => s.normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 900, height: 900 } });
  const done = [];
  for (const [lvl, answer, src, tag] of list) {
    const rel = 'img/cars/' + slug(answer) + '.png', f = path.join(ROOT, rel);
    if (src.startsWith('IMG:')) { fs.copyFileSync(path.join(ROOT, src.slice(4)), f); done.push([+lvl, answer, rel, '', tag]); continue; }
    let body;
    if (src.startsWith('TEXT:')) {
      const [, bg, fg] = src.split(':');
      const longest = Math.max(...answer.split(' ').map(w => w.length)), size = Math.min(170, Math.floor(660 / (longest * 0.9)));
      body = `<div id="b" style="width:800px;height:800px;display:grid;place-items:center;background:${bg}"><div style="font:900 ${size}px/1 'Arial Black',Arial,sans-serif;letter-spacing:4px;color:${fg};text-transform:uppercase;text-align:center;padding:40px">${answer}</div></div>`;
    } else {
      const ic = byTitle.get(src.toLowerCase()); if (!ic) { console.log('MISSING', src); continue; }
      const svg = fs.readFileSync(path.join(pkg, 'icons', slugOf(ic) + '.svg'), 'utf8');
      const hex = '#' + ic.hex; const r = parseInt(ic.hex.slice(0, 2), 16), g = parseInt(ic.hex.slice(2, 4), 16), bl = parseInt(ic.hex.slice(4, 6), 16);
      const light = (0.299 * r + 0.587 * g + 0.114 * bl) / 255 > 0.82;
      body = `<div id="b" style="width:800px;height:800px;display:grid;place-items:center;background:${light ? '#1d1d1d' : '#ffffff'}"><div style="width:560px;height:560px;color:${hex}">${svg.replace('<svg', `<svg fill="${hex}" width="560" height="560"`)}</div></div>`;
    }
    await p.setContent(`<body style="margin:0">${body}</body>`);
    await (await p.$('#b')).screenshot({ path: f });
    done.push([+lvl, answer, rel, '', tag]);
  }
  fs.writeFileSync(path.join(__dirname, '.cache', 'cars.json'), JSON.stringify(done));
  console.log('rendered', done.length); await b.close();
})();
