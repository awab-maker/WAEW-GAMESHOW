// The link between the laptop/TV screen and the phone remote.
// Uses PeerJS (WebRTC) so a phone can join with a PIN, like Kahoot.
// Two windows in the same browser also talk directly over BroadcastChannel.
window.WAEWLink = (() => {
  // STUN finds a direct route; extra TURN servers (config.js -> iceServers) relay when phone and laptop are on very different networks
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' },
    ...(((window.WAEW_CONFIG || {}).iceServers) || [])];
  const OPTS = { config: { iceServers: ICE } };
  const idFor = pin => 'waew-gameshow-' + pin;
  const chan = pin => { try { return new BroadcastChannel('waew-' + pin); } catch (e) { return null; } };

  // ---------- SCREEN side ----------
  function host(pin, h) {
    const remotes = new Map(); // id -> {send, seen}
    let peer = null, online = false, error = null;
    const emit = () => h.onStatus({ count: remotes.size, online, error });
    const touch = (id, send) => {
      const isNew = !remotes.has(id);
      remotes.set(id, { send: send || remotes.get(id).send, seen: Date.now() });
      if (isNew) emit();
    };
    const drop = id => { if (remotes.delete(id)) emit(); };
    const bc = chan(pin);
    if (bc) bc.onmessage = e => {
      const m = e.data; if (!m || m.dir !== 'up') return;
      if (m.msg.t === 'bye') return drop(m.from);
      touch(m.from, x => bc.postMessage({ dir: 'down', to: m.from, msg: x }));
      h.onMessage(m.msg, m.from);
    };
    function start() {
      if (!window.Peer) { error = 'link-library-missing'; emit(); return; }
      peer = new Peer(idFor(pin), OPTS);
      peer.on('open', () => { online = true; error = null; emit(); });
      peer.on('connection', c => {
        c.on('open', () => { touch(c.peer, x => { if (c.open) c.send(x); }); });
        c.on('data', d => { if (!d) return; if (d.t === 'bye') return drop(c.peer); touch(c.peer, x => { if (c.open) c.send(x); }); h.onMessage(d, c.peer); });
        c.on('close', () => drop(c.peer)); c.on('error', () => drop(c.peer));
      });
      peer.on('disconnected', () => { online = false; emit(); setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) { } }, 2000); });
      peer.on('error', e => {
        error = e.type; online = false; emit();
        // unavailable-id: the PIN is still held by a page that was just closed or reloaded; it frees up within seconds, so keep trying
        if (e.type !== 'peer-unavailable') setTimeout(() => { try { peer.destroy(); } catch (_) { } start(); }, e.type === 'unavailable-id' ? 3000 : 5000);
      });
    }
    start();
    // forget phones that went quiet (screen locked, closed)
    setInterval(() => { const now = Date.now(); for (const [id, r] of remotes) if (now - r.seen > 15000) drop(id); }, 5000);
    return {
      send: m => remotes.forEach(r => { try { r.send(m); } catch (e) { } }),
      sendTo: (id, m) => { const r = remotes.get(id); if (r) try { r.send(m); } catch (e) { } },
      get count() { return remotes.size; },
    };
  }

  // ---------- PHONE side ----------
  function remote(pin, h) {
    const me = 'r' + Math.random().toString(36).slice(2, 9);
    let mode = null, peer = null, conn = null, last = 0, retryT = null, openT = null, fails = 0;
    const bc = chan(pin);
    const got = m => { last = Date.now(); h.onStatus('connected'); h.onMessage(m); };
    if (bc) bc.onmessage = e => { const m = e.data; if (m && m.dir === 'down' && m.to === me) { mode = 'bc'; got(m.msg); } };
    function send(m) {
      if (mode === 'bc') bc.postMessage({ dir: 'up', from: me, msg: m });
      else if (conn && conn.open) conn.send(m);
    }
    function startPeer() {
      if (mode === 'bc') return;
      mode = 'peer'; h.onStatus('connecting');
      if (!window.Peer) return h.onStatus('error', 'link-library-missing');
      peer = new Peer(OPTS);
      peer.on('open', connect);
      peer.on('error', e => { h.onStatus(e.type === 'peer-unavailable' ? 'noscreen' : 'lost', e.type); retry(); });
      clearTimeout(openT); openT = setTimeout(() => { if (!peer.open) { h.onStatus('lost', 'server'); retry(true); } }, 10000); // link server never answered
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
    }
    function connect() {
      try { conn && conn.close(); } catch (e) { }
      conn = peer.connect(idFor(pin), { reliable: true });
      const c = conn;
      clearTimeout(openT); openT = setTimeout(() => { if (c === conn && !c.open) { fails++; h.onStatus('lost', 'blocked'); retry(fails % 2 === 0); } }, 9000); // laptop found but no direct route
      conn.on('open', () => { clearTimeout(openT); fails = 0; send({ t: 'hello' }); });
      conn.on('data', got);
      conn.on('close', () => { h.onStatus('lost'); retry(); });
      conn.on('error', () => { h.onStatus('lost'); retry(); });
    }
    function retry(fresh) {
      clearTimeout(retryT);
      retryT = setTimeout(() => {
        if (!fresh && peer && !peer.destroyed && peer.open) connect();
        else { try { peer && peer.destroy(); } catch (e) { } mode = null; startPeer(); }
      }, 2500);
    }
    if (bc) bc.postMessage({ dir: 'up', from: me, msg: { t: 'hello' } });
    setTimeout(() => { if (!mode) startPeer(); }, bc ? 700 : 0);
    setInterval(() => {
      if (!mode) return;
      send({ t: 'ping' });
      if (last && Date.now() - last > 12000) { last = Date.now(); h.onStatus('lost'); if (mode === 'peer') retry(); }
    }, 4000);
    addEventListener('pagehide', () => send({ t: 'bye' }));
    return { send };
  }
  return { host, remote };
})();
