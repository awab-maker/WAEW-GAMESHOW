// PHONE REMOTE — the host's controller. Opened at index.html#remote (or #remote-123456).
if (location.hash.startsWith('#remote')) {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const initials = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };

  document.body.className = 'remote';
  document.title = 'Game Show — Host remote';
  const app = $('#app');
  const R = { pin: (location.hash.match(/#remote-(\d{6})/) || [])[1] || store.get('waew-pin') || '', status: 'idle', st: null, thumbs: {}, avs: {}, cfg: null, link: null, confirm: null, lastHTML: '' };

  function connect(pin) {
    R.pin = pin; store.set('waew-pin', pin); R.status = 'connecting';
    history.replaceState(null, '', '#remote-' + pin);
    try { R.link && R.link.close(); } catch (e) { }
    R.link = WAEWLink.remote(pin, {
      onStatus: (s, why) => { if (s === 'connected') R.why = ''; else if (why) R.why = why; if (R.status !== s || why) { R.status = s; draw(); } },
      onMessage: m => {
        if (m.t === 'state') {
          if (m.view !== 'lobby') { R.cfg = null; R.starting = 0; }
          const ph = m.game && m.game.phase; if (ph !== R.phase) { if (ph === 'intro' || ph === 'end') { R.more = false; R.confirm = null; } R.phase = ph; }
          R.st = m; R.at = Date.now(); draw();
        }
        else if (m.t === 'toast') alertBox(m.text);
        else if (m.t === 'thumb') { R.thumbs[m.key] = m.data; draw(); }
        else if (m.t === 'avatars') { Object.assign(R.avs, m.map); draw(); }
      },
    });
    draw();
  }
  const send = (a, extra = {}) => { if (navigator.vibrate) navigator.vibrate(25); R.link && R.link.send({ t: 'cmd', a, ...extra }); wake(); };
  let wl = null;
  async function wake() { try { if (!wl && navigator.wakeLock) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => wl = null); } } catch (e) { } }

  const cropCSS = c => c ? `transform-origin:${c.x * 100}% ${c.y * 100}%;transform:translate(${(0.5 - c.x) * 100}%,${(0.5 - c.y) * 100}%) scale(${c.z})` : '';
  const zbox = c => `left:${(c.x - .5 / c.z) * 100}%;top:${(c.y - .5 / c.z) * 100}%;width:${100 / c.z}%;height:${100 / c.z}%`;
  const photoAR = () => { const i = document.querySelector('[data-zoom] img'); return i && i.naturalWidth ? i.naturalWidth / i.naturalHeight : 16 / 9; };
  const clampC = c => { // the box stays on the photo, not on the empty bars beside a tall photo
    const zz = Math.max(1.2, Math.min(8, c.z)), h = .5 / zz, ar = photoAR(), FR = 16 / 9;
    const iw = Math.min(1, ar / FR), ih = Math.min(1, FR / ar);
    const cl = (v, half) => half >= h ? Math.max(.5 - half + h, Math.min(.5 + half - h, v)) : .5;
    return { x: cl(c.x, iw / 2), y: cl(c.y, ih / 2), z: zz };
  };
  const fmtT = ms => { const s = Math.round(ms / 1000), a = Math.abs(s); return (s < 0 ? '-' : '') + Math.floor(a / 60) + ':' + String(a % 60).padStart(2, '0'); };
  setInterval(() => { const el = document.querySelector('[data-vt]'); const g = R.st && R.st.game; if (el && g) el.textContent = fmtT(g.elapsed + (Date.now() - R.at)); }, 500);
  // zoom box: drag on the photo to move it (sent to the laptop ~8 times a second)
  let lastSend = 0;
  const sendCrop = force => { const now = Date.now(); if (!force && now - lastSend < 120) return; lastSend = now; R.link && R.link.send({ t: 'cmd', a: 'crop', ...R.zc }); };
  const moveBox = e => {
    const box = document.querySelector('[data-zoom]'); if (!box || !R.zc) return;
    const r = box.getBoundingClientRect(); R.zc = clampC({ ...R.zc, x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
    const i = box.querySelector('.zbox'); if (i) i.setAttribute('style', zbox(R.zc)); sendCrop();
  };
  document.addEventListener('pointerdown', e => {
    const box = e.target.closest('[data-zoom]'); const z = R.st && R.st.game && R.st.game.zoom; if (!box || !z || !z.crop) return;
    e.preventDefault(); R.drag = true; R.zc = { ...z.crop }; box.setPointerCapture?.(e.pointerId); moveBox(e);
  });
  document.addEventListener('pointermove', e => { if (R.drag) { e.preventDefault(); moveBox(e); } });
  const endDrag = () => { if (!R.drag) return; R.drag = false; R.zcAt = Date.now(); sendCrop(true); R.lastHTML = ''; draw(); };
  document.addEventListener('pointerup', endDrag); document.addEventListener('pointercancel', endDrag);
  const av = p => `<span class="avatar" style="background:${esc(p.color)}">${R.avs[p.av] ? `<img src="${R.avs[p.av]}" alt="">` : esc(initials(p.name))}</span>`;
  const statusText = { idle: 'Not connected', connecting: 'Connecting…', connected: 'Connected', lost: 'Reconnecting…', noscreen: 'No screen with this PIN yet', error: 'Link failed' };

  function draw() {
    let h = `<header class="r-top"><span class="r-dot ${R.status}"></span><span>${statusText[R.status] || R.status}${R.pin ? ` · PIN <b>${esc(R.pin)}</b>` : ''}</span><span class="grow"></span>${R.pin ? '<button class="btn sm w" data-a="changepin">Change</button>' : ''}</header><main class="r-main">`;
    const help = { blocked: 'Found the laptop, but the phone can\'t reach it directly. Put the phone on the <b>same Wi-Fi</b> as the laptop (or both on your phone hotspot), and turn off any VPN.',
      server: 'Can\'t reach the link server. Check the phone has internet.', network: 'Can\'t reach the link server. Check the phone has internet.',
      noreply: 'No laptop answered with this PIN. Check the PIN matches the one on the laptop (top bar), and that the game page is open there.',
      'peer-unavailable': 'No laptop with this PIN right now. Check the PIN, and that the game is open on the laptop (it shows the PIN in the top bar).' }[R.why];
    if (R.st && R.status !== 'connected' && R.status !== 'idle') h += `<div class="r-warn"><b>Phone not connected.</b> Your taps won't reach the screen.${help ? '<br>' + help : ''}</div>`;
    else if (!R.st && help && R.status !== 'idle') h += `<div class="r-warn">${help}</div>`;
    if (!R.pin || R.status === 'idle') h += joinView();
    else if (!R.st) h += `<div class="r-card"><h2>Looking for the screen…</h2><p>Open the game on the laptop. The PIN is shown in its top bar under "Phone remote".</p>${R.status === 'noscreen' ? '<p><b>No screen found with this PIN.</b> Check the number, and check the laptop has internet.</p>' : ''}</div>`;
    else if (R.st.view === 'lobby') h += lobbyView();
    else if (R.st.view === 'loading') h += `<div class="r-card"><h2>${esc(R.st.title)}</h2><p>${esc(R.st.loadMsg)}</p><div class="progress"><i style="width:${Math.round((R.st.loadPct || 0) * 100)}%"></i></div></div>`;
    else if (R.st.view === 'error') h += `<div class="r-card"><h2>Problem</h2><p>${esc(R.st.loadMsg)}</p><button class="btn y big" data-a="exit">Back to games</button></div>`;
    else h += gameView();
    h += '</main>';
    if (R.drag) return; // don't redraw under the finger while the zoom box is being dragged
    if (h !== R.lastHTML) { R.lastHTML = h; patch(app, h); }
  }
  // update only what changed: buttons under a finger and a half-typed name are kept
  function patch(root, html) {
    const t = document.createElement('div'); t.innerHTML = html; morph(root, t);
  }
  const keyOf = n => n.nodeType === 1 ? n.nodeName + '|' + (n.dataset.a || '') + '|' + (n.dataset.f || '') + '|' + (n.dataset.i || '') + '|' + (n.dataset.sub || '') + '|' + (n.className.baseVal ?? n.className).split(' ')[0] : '#' + n.nodeType;
  function morph(a, b) {
    const bn = [...b.childNodes];
    for (let i = 0; i < bn.length; i++) {
      const y = bn[i], k = keyOf(y); let x = a.childNodes[i];
      if (x && keyOf(x) !== k) { // something was added or removed above: look ahead for the same element
        let j = i + 1; while (j < a.childNodes.length && keyOf(a.childNodes[j]) !== k) j++;
        if (j < a.childNodes.length) { x = a.childNodes[j]; a.insertBefore(x, a.childNodes[i]); } else x = null;
      }
      if (!x) { a.insertBefore(y.cloneNode(true), a.childNodes[i] || null); continue; }
      if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; continue; }
      for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
      for (const at of [...y.attributes]) if (x.getAttribute(at.name) !== at.value) { if (at.name === 'value' && x === document.activeElement) continue; x.setAttribute(at.name, at.value); }
      if (x.tagName === 'BUTTON') x.disabled = y.hasAttribute('disabled');
      if (x.tagName === 'INPUT') continue; // keep what is being typed
      morph(x, y);
    }
    while (a.childNodes.length > bn.length) a.removeChild(a.lastChild);
  }
  function joinView() {
    return `<div class="r-card r-join"><span class="pill">Host remote</span><h1>Enter the game PIN</h1>
      <p>It's in the top bar of the game on the laptop, under "Phone remote".</p>
      <form data-f="join"><input name="pin" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="off" placeholder="123456" value="${esc(R.pin)}" class="r-pin" required>
      <button class="btn y big" type="submit">Connect</button></form></div>`;
  }
  function lobbyView() {
    const c = R.st.catalog; const cfg = R.cfg;
    if (cfg) {
      const f = cfg.pack ? { title: c.packs.find(p => p.id === cfg.pack)?.title, opts: [], zoomable: c.packs.find(p => p.id === cfg.pack)?.mode !== 'audio' } : c.formats.find(x => x.id === cfg.fmt);
      const needPlayers = f.scoring !== false || cfg.keepScore;
      const seg = (k, ch, v) => `<div class="seg">${ch.map(([val, l]) => `<button data-a="cfg" data-k="${k}" data-v="${val}" class="${String(v) === String(val) ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;
      return `<div class="r-card"><button class="btn sm w" data-a="cfgback">← Games</button><h2 style="margin-top:12px">${esc(f.title)}</h2>
        <div class="r-opt"><b>How many</b>${seg('count', [[5, '5'], [8, '8'], [10, '10'], [15, '15'], [20, '20']], cfg.count)}</div>
        ${(f.opts || []).map(o => `<div class="r-opt"><b>${esc(o.label)}</b>${seg('o.' + o.key, o.ch, cfg.o[o.key])}</div>`).join('')}
        ${f.text ? `<div class="r-opt"><b>Countdown timer</b>${seg('timer', [[0, 'Off'], [30, '30s'], [45, '45s'], [60, '1m'], [90, '1:30'], [120, '2m']], cfg.timer)}</div>` : ''}
        ${f.scoring === false ? `<div class="r-opt"><b>Keep score?</b>${seg('keepScore', [[0, 'No'], [1, 'Yes']], cfg.keepScore ? 1 : 0)}</div>` : ''}
        ${needPlayers ? `<div class="r-opt"><b>Points</b>${seg('points', [[1, '1'], [2, '2'], [5, '5'], [10, '10']], cfg.points)}</div>` : ''}
        ${f.zoomable ? `<div class="r-opt"><b>Start zoomed in</b>${seg('zoom', [[0, 'Off'], [1, 'On']], cfg.zoom ? 1 : 0)}</div>` : ''}
        ${needPlayers ? `<div class="r-opt"><b>Players <span class="muted">(tap in seat order)</span></b><div class="r-chips">
          ${c.players.map(p => { const i = cfg.players.indexOf(p.id); return `<button class="chip ${i > -1 ? 'on' : ''}" data-a="cfgp" data-id="${esc(p.id)}">${av(p)}${esc(p.name)}${i > -1 ? `<span class="n">${i + 1}</span>` : ''}</button>`; }).join('')}
          ${cfg.guests.map((g, i) => `<button class="chip on" data-a="cfgg" data-i="${i}">${esc(g)} <span class="n">${cfg.players.length + i + 1}</span> ✕</button>`).join('')}</div>
          <form data-f="guest" class="row" style="margin-top:8px"><input name="g" type="text" placeholder="Add a guest" style="flex:1"><button class="btn sm" type="submit">Add</button></form></div>` : '<p class="muted">No players needed for this one.</p>'}
        <button class="btn y big r-wide" data-a="start" ${R.starting ? 'disabled' : ''}>${R.starting ? 'Starting on the screen…' : 'Start on the screen'}</button></div>`;
    }
    const groups = [...new Set(c.formats.map(f => f.g))];
    return `<h1 class="r-h">Pick a game</h1><div class="r-list">
      ${groups.map(g => `<h3 class="r-g">${esc(g)}</h3>` + c.formats.filter(f => f.g === g).map(f => `<button class="r-fmt ${f.c}" data-a="pick" data-fmt="${f.id}">${esc(f.title)}</button>`).join('')).join('')}
      ${c.packs.length ? '<h3 class="r-g">Your packs</h3>' : ''}${c.packs.map((p, i) => `<button class="r-fmt c${(i + 1) % 5}" data-a="pick" data-pack="${esc(p.id)}">${esc(p.title)} <small>${p.n} items</small></button>`).join('')}</div>
      <p class="muted" style="text-align:center">Add players and packs on the laptop.</p>`;
  }
  function gameView() {
    const g = R.st.game;
    if (g.phase === 'end') {
      const s = g.players.slice().sort((a, b) => b.score - a.score);
      const top = s.length && s[0].score > 0 ? s.filter(p => p.score === s[0].score) : [];
      const head = top.length > 1 ? top.map(p => p.name).join(' & ') + ' tie!' : top.length ? top[0].name + ' wins' : 'Game over';
      return `<div class="r-card"><span class="pill">Game over</span><h1 style="margin-top:10px">${esc(head)}</h1>
        <div class="r-scores">${s.map(p => `<div>${av(p)}<b>${esc(p.name)}</b><span>${p.score}</span></div>`).join('')}</div>
        <p>${g.saved ? 'Zip downloaded on the laptop, and saved in its History tab.' : 'Saving on the laptop…'}</p>
        ${g.saved ? `<div class="r-grid2"><button class="btn y big" data-a="again">Play again</button><button class="btn w big" data-a="exit">New game</button></div>` : ''}</div>`;
    }
    const tv = g.tv || {}; const z = g.zoom; const zc = R.drag || (R.zc && Date.now() - (R.zcAt || 0) < 1500) ? R.zc : z && z.crop; // keep showing where the finger left it until the laptop answers
    const tvImg = tv.thumbKey && R.thumbs[tv.thumbKey];
    // a small picture of what's on the TV, next to the answer
    const mini = tv.mode === 'image' ? `<div class="r-mini">${tvImg ? `<img src="${tvImg}" alt="" style="${cropCSS(tv.crop)}">` : ''}</div>`
      : tv.mode === 'text' ? `<div class="r-mini r-minitext ${tv.emoji ? 'emoji' : ''}"><span>${esc(tv.text)}</span></div>` : '';
    const zImg = z && R.thumbs[z.thumbKey];
    const zoomUI = z && zc ? `<div class="r-zoomcard ${z.live ? 'live' : ''}"><div class="r-zhead"><b>Zoom · ${z.live ? 'on the TV now' : 'next photo'}</b><span class="r-hint">drag to move</span></div>
        <div class="r-zoom" data-zoom>${zImg ? `<img src="${zImg}" alt="">` : '<span>Loading photo…</span>'}<i class="zbox" style="${zbox(zc)}"></i></div>
        <div class="r-zbtns"><button class="btn w sm" data-a="zout">− Wider</button><button class="btn w sm" data-a="zin">+ Closer</button><button class="btn w sm" data-a="zoff">Zoom off</button></div></div>` : '';
    const more = R.more ? `<div class="r-more">
        ${g.players.length ? `<div class="r-sub">Wrong answer</div><div class="r-wrongs">${g.players.map((p, i) => `<button class="btn w sm" data-a="wrong" data-i="${i}">${esc(p.name)}</button>`).join('')}</div>` : ''}
        <div class="r-tools"><button class="btn w sm" data-a="skip" ${g.canSkip ? '' : 'disabled'}>Skip item</button><button class="btn w sm" data-a="marker">Marker</button>
          ${z && !zc ? '<button class="btn w sm" data-a="zon">Zoom in</button>' : ''}</div>
        <div class="r-log">${g.recent.map(e => `<div><time>${esc(e.time)}</time> ${esc(e.text)}</div>`).join('')}</div>
        <button class="btn r sm r-wide" data-a="endnow">${R.confirm === 'endnow' ? 'Tap again to end the game' : 'End game now'}</button></div>` : '';
    return `<div class="r-now"><b>${esc(g.title)}</b><span>${g.phase === 'intro' ? '' : `${g.round}/${g.total}`}</span></div>
    <div class="answer r-ans ${/not on screen/.test(g.answerLabel) ? 'next' : ''}">${mini}<div class="r-anst"><small>${esc(g.answerLabel)}</small><div class="a">${esc(g.answer)}</div>${g.sub ? `<div class="s">${esc(g.sub)}</div>` : ''}${g.question && !g.note ? `<div class="s">Q: ${esc(g.question)}</div>` : ''}${g.note ? `<div class="r-note">${esc(g.note)}</div>` : ''}</div></div>
    ${g.needFs ? `<div class="r-warn">The laptop isn't full screen yet. Click the laptop screen once, then carry on.</div>` : ''}
    ${zoomUI}
    ${g.tier && g.tier.canPlace ? `<div class="r-sub">Put it in a tier</div><div class="r-tiers">${['S', 'A', 'B', 'C', 'D'].map(t => `<button class="r-tier tl-${t}" data-a="tier" data-sub="${t}">${t}<small>${g.tier.counts[t] || ''}</small></button>`).join('')}</div>`
      : `<button class="btn y r-main-btn" data-a="main">${esc(g.mainLabel)}</button>`}
    ${g.hasTimer ? `<div class="r-timer"><span class="r-time ${g.timer && g.timer.done ? 'done' : ''}">${g.timer ? (g.timer.done ? "Time's up" : Math.floor(g.timer.sec / 60) + ':' + String(g.timer.sec % 60).padStart(2, '0')) : 'Timer'}</span>
      <button class="btn b sm" data-a="timer" data-sub="toggle" ${g.timer ? '' : 'disabled'}>${g.timer && g.timer.running ? 'Pause' : 'Start'}</button><button class="btn w sm" data-a="timer" data-sub="plus" ${g.timer ? '' : 'disabled'}>+15s</button><button class="btn w sm" data-a="timer" data-sub="reset" ${g.timer ? '' : 'disabled'}>Reset</button></div>` : ''}
    ${g.players.length ? `<div class="r-sub">${g.canAward ? 'Tap a name to give the point' : 'Points open once the item is on screen'}</div><div class="r-pts">${g.players.map((p, i) => `<button class="r-pt" data-a="award" data-i="${i}" ${g.canAward ? '' : 'disabled'}><span>${esc(p.name)}</span><b>${p.score}</b></button>`).join('')}</div>` : ''}
    <div class="r-row">${g.canReplay ? '<button class="btn b sm" data-a="replay">▶ Play clip again</button>' : ''}${g.players.length || g.tier ? `<button class="btn w sm" data-a="undo">${g.tier ? 'Undo last tier' : 'Undo point'}</button>` : ''}<button class="btn w sm" data-a="more">${R.more ? 'Less ▲' : 'More ▼'}</button></div>
    ${more}`;
  }

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-a]'); if (!el) return;
    const a = el.dataset.a; const c = R.st && R.st.catalog;
    if (a === 'changepin') { try { R.link && R.link.close(); } catch (e) { } R.link = null; R.pin = ''; R.status = 'idle'; R.st = null; draw(); return; }
    if (a === 'pick') {
      const prev = JSON.parse(store.get('waew-cfg-players') || '[]').filter(id => c.players.some(p => p.id === id));
      const f = c.formats.find(x => x.id === el.dataset.fmt);
      R.cfg = { fmt: el.dataset.fmt, pack: el.dataset.pack, count: 10, points: 1, zoom: !!(f && f.zoomOn), timer: (f && f.timer) || 0, keepScore: false, o: Object.fromEntries(((f && f.opts) || []).map(o => [o.key, o.def])), players: prev.length ? prev : (c.last || []).filter(id => c.players.some(p => p.id === id)), guests: [] };
      draw(); scrollTo(0, 0); return;
    }
    if (a === 'cfgback') { R.cfg = null; draw(); return; }
    if (a === 'cfg') { const k = el.dataset.k, v = el.dataset.v; if (k.startsWith('o.')) R.cfg.o[k.slice(2)] = v; else if (k === 'zoom' || k === 'keepScore') R.cfg[k] = v === '1'; else R.cfg[k] = +v; draw(); return; }
    if (a === 'cfgp') { const i = R.cfg.players.indexOf(el.dataset.id); if (i > -1) R.cfg.players.splice(i, 1); else R.cfg.players.push(el.dataset.id); draw(); return; }
    if (a === 'cfgg') { R.cfg.guests.splice(+el.dataset.i, 1); draw(); return; }
    if (a === 'start') {
      if (!R.cfg) return;
      const ff = c.formats.find(x => x.id === R.cfg.fmt);
      if ((!ff || ff.scoring !== false || R.cfg.keepScore) && !R.cfg.players.length && !R.cfg.guests.length) return alertBox('Pick at least one player');
      if (R.status !== 'connected') return alertBox('Not connected to the laptop yet');
      if (R.starting && Date.now() - R.starting < 8000) return;
      store.set('waew-cfg-players', JSON.stringify(R.cfg.players));
      R.starting = Date.now(); R.link.send({ t: 'start', setup: R.cfg }); wake(); draw();
      setTimeout(() => { if (R.starting && Date.now() - R.starting >= 7900) { R.starting = 0; draw(); alertBox("The laptop didn't start the game. Try again."); } }, 8000);
      return;
    }
    if (a === 'endnow') { if (R.confirm !== 'endnow') { R.confirm = 'endnow'; draw(); setTimeout(() => { R.confirm = null; draw(); }, 3000); return; } R.confirm = null; }
    if (a === 'zin' || a === 'zout') { const z = R.st.game.zoom; if (z && z.crop) { const base = R.zc && Date.now() - (R.zcAt || 0) < 1500 ? R.zc : z.crop; R.zc = clampC({ ...base, z: base.z * (a === 'zin' ? 1.3 : 1 / 1.3) }); R.zcAt = Date.now(); sendCrop(true); draw(); setTimeout(draw, 1600); } return; }
    if (a === 'zon' || a === 'zoff') { send('zoom', { on: a === 'zon' }); return; }
    if (a === 'more') { R.more = !R.more; draw(); return; }
    if (a === 'exit') { R.cfg = null; R.more = false; }
    send(a, el.dataset.i != null ? { i: +el.dataset.i } : el.dataset.sub ? { sub: el.dataset.sub } : {});
  });
  function alertBox(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), 2200); }
  document.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target;
    if (f.dataset.f === 'join') { const pin = f.pin.value.replace(/\D/g, ''); if (pin.length === 6) connect(pin); }
    if (f.dataset.f === 'guest') { const g = f.g.value.trim(); if (g) { R.cfg.guests.push(g); f.g.value = ''; draw(); } }
  });
  if (R.pin) connect(R.pin); else draw();
}
