// The link between the laptop/TV screen and the phone remote.
// Uses PeerJS (WebRTC) so a phone can join with a PIN, like Kahoot.
// Two windows in the same browser also talk directly over BroadcastChannel.
window.WAEWLink = (() => {
  const OPTS = { config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] } };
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
        if (e.type !== 'unavailable-id' && e.type !== 'peer-unavailable') setTimeout(() => { try { peer.destroy(); } catch (_) { } start(); }, 5000);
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
    let mode = null, peer = null, conn = null, last = 0, retryT = null;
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
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
    }
    function connect() {
      try { conn && conn.close(); } catch (e) { }
      conn = peer.connect(idFor(pin), { reliable: true });
      conn.on('open', () => send({ t: 'hello' }));
      conn.on('data', got);
      conn.on('close', () => { h.onStatus('lost'); retry(); });
      conn.on('error', () => { h.onStatus('lost'); retry(); });
    }
    function retry() {
      clearTimeout(retryT);
      retryT = setTimeout(() => {
        if (peer && !peer.destroyed && peer.open) connect();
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
