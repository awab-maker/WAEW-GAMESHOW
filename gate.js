/* Site PIN. The PIN is never stored in the code: it unlocks the encrypted team file,
   so a wrong PIN simply fails to decrypt. Once entered it is remembered on that device. */
(() => {
  const SCRIPTS = ['lib/peerjs.min.js', 'lib/qrcode.js', 'config.js', 'link.js', 'data.js', 'data/people.js',
    'data/places.js', 'data/flags.js', 'data/cards.js', 'data/quiz.js', 'data/marvel.js', 'data/music.js', 'data/music_dz.js', 'data/movies.js', 'data/themes_dz.js', 'data/tiers.js', 'data/images.js', 'zip.js', 'app.js', 'remote.js'];
  const PHONE = ['lib/peerjs.min.js', 'config.js', 'link.js', 'remote.js']; // the phone remote needs only these
  const KEY = 'waew-site-pin';
  const b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function unlock(pin) {
    const E = window.WAEW_TEAM_ENC;
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b(E.salt), iterations: 200000, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(E.iv) }, key, b(E.data));
    return JSON.parse(new TextDecoder().decode(out));
  }
  const V = (document.currentScript && document.currentScript.src.split('?v=')[1]) || Date.now();
  const load = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src + '?v=' + V; s.onload = res; s.onerror = rej; document.body.appendChild(s); });
  let started = false;
  async function start(team) {
    if (started) return; started = true; // never load the app twice
    window.WAEW_TEAM = team;
    const app = document.getElementById('app');
    app.innerHTML = '<p style="padding:40px;font:700 18px sans-serif">Loading…</p>';
    const list = location.hash.startsWith('#remote') ? PHONE : SCRIPTS;
    for (const s of list) {
      let ok = false;
      for (let i = 0; i < 3 && !ok; i++) { try { await load(s); ok = true; } catch (e) { await new Promise(r => setTimeout(r, 800 * (i + 1))); } }
      if (!ok) { app.innerHTML = '<div style="padding:40px;font:700 18px sans-serif">Could not load the game (check the internet).<br><br><button class="btn" onclick="location.reload()">Try again</button></div>'; return; }
    }
  }
  function ask(msg) {
    const remote = location.hash.startsWith('#remote');
    document.getElementById('app').innerHTML = `
      <div class="gate${remote ? ' gate-phone' : ''}"><form class="gate-card">
        <h1>Team only</h1>
        <p>Enter the team PIN to open the game show.</p>
        <input type="password" inputmode="text" autocomplete="current-password" placeholder="Team PIN" autofocus>
        <div class="gate-err">${msg || ''}</div>
        <button class="btn" type="submit">Enter</button>
      </form></div>`;
    const f = document.querySelector('.gate-card'), inp = f.querySelector('input');
    inp.focus();
    let busy = false;
    f.onsubmit = async e => {
      e.preventDefault();
      const pin = inp.value.trim(); if (!pin || busy) return;
      busy = true; f.querySelector('button').disabled = true;
      f.querySelector('button').textContent = 'Checking…';
      try { const team = await unlock(pin); localStorage.setItem(KEY, pin); start(team); }
      catch { ask('Wrong PIN, try again.'); }
    };
  }
  (async () => {
    if (!window.crypto?.subtle) { document.getElementById('app').innerHTML = '<p style="padding:40px;font:700 18px sans-serif">Open this site in Chrome or Safari (https link).</p>'; return; }
    const saved = localStorage.getItem(KEY);
    if (saved) { try { return start(await unlock(saved)); } catch { localStorage.removeItem(KEY); } }
    ask();
  })();
})();
