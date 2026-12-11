// node svg2png.js jobs.json   jobs: [[svgPath, pngPath, maxSide]]  (renders with transparent-free white bg off; keeps aspect)
const fs = require('fs'); const { chromium } = require('playwright');
(async () => {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2]));
  const b = await chromium.launch(); const p = await b.newPage();
  for (const [src, out, max, bg] of jobs) {
    try {
      const svg = fs.readFileSync(src, 'utf8');
      await p.setViewportSize({ width: 1400, height: 1400 });
      await p.setContent(`<body style="margin:0;background:${bg || 'transparent'}"><img id="i" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body>`);
      const dim = await p.evaluate(() => new Promise(r => { const i = document.getElementById('i'); const go = () => r([i.naturalWidth, i.naturalHeight]); i.complete ? go() : i.onload = go; i.onerror = () => r([0, 0]); }));
      if (!dim[0]) { console.log('FAIL', src); continue; }
      const s = max / Math.max(dim[0], dim[1]); const w = Math.round(dim[0] * s), h = Math.round(dim[1] * s);
      await p.evaluate(([w, h]) => { const i = document.getElementById('i'); i.style.width = w + 'px'; i.style.height = h + 'px'; i.style.display = 'block'; }, [w, h]);
      await p.setViewportSize({ width: Math.max(w, 10), height: Math.max(h, 10) });
      await (await p.$('#i')).screenshot({ path: out, omitBackground: !bg });
    } catch (e) { console.log('FAIL', src, e.message); }
  }
  await b.close();
})();
