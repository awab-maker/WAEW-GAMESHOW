// Renders simple-icons brand marks to PNG (brand colour on white). Usage: node logos_render.js <simple-icons package dir> <out dir>
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const [pkg, out] = process.argv.slice(2);
const list = fs.readFileSync(path.join(__dirname, 'logos_list.txt'), 'utf8').split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split('|'));
let icons = JSON.parse(fs.readFileSync(path.join(pkg, 'data/simple-icons.json'))); icons = icons.icons || icons;
const byTitle = new Map(icons.map(i => [i.title.toLowerCase(), i]));
const slugOf = i => i.slug || i.title.toLowerCase().replace(/\+/g, 'plus').replace(/\./g, 'dot').replace(/&/g, 'and').normalize('NFD').replace(/[^a-z0-9]/g, '');
const slug = s => s.normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 900, height: 900 } });
  const done = [];
  for (const [lvl, answer, src] of list) {
    if (src.startsWith('File:')) continue;
    const ic = byTitle.get(src.toLowerCase()); if (!ic) { console.log('MISSING', src); continue; }
    const svg = fs.readFileSync(path.join(pkg, 'icons', slugOf(ic) + '.svg'), 'utf8');
    const hex = '#' + ic.hex; const r = parseInt(ic.hex.slice(0, 2), 16), g = parseInt(ic.hex.slice(2, 4), 16), bl = parseInt(ic.hex.slice(4, 6), 16);
    const light = (0.299 * r + 0.587 * g + 0.114 * bl) / 255 > 0.82;
    await p.setContent(`<body style="margin:0"><div id="b" style="width:800px;height:800px;display:grid;place-items:center;background:${light ? '#1d1d1d' : '#ffffff'}">
      <div style="width:560px;height:560px;color:${hex}">${svg.replace('<svg', `<svg fill="${hex}" width="560" height="560"`)}</div></div></body>`);
    const f = path.join(out, slug(answer) + '.png'); await (await p.$('#b')).screenshot({ path: f });
    done.push([+lvl, answer, 'img/logos/' + slug(answer) + '.png', 'simple-icons: ' + ic.title]);
  }
  fs.writeFileSync(path.join(out, '..', '..', 'tools/img/.cache/logos-si.json'), JSON.stringify(done));
  console.log('rendered', done.length); await b.close();
})();
