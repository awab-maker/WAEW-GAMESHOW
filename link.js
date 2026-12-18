// The link between the laptop/TV screen and the phone remote.
// Three routes run at the same time, and every message goes over all that work:
//  1. BroadcastChannel: two windows in the same browser.
//  2. Internet relay: small public MQTT servers over secure WebSockets. Works on any network (Wi-Fi, 4G/5G,
//     office firewalls), because it is ordinary HTTPS-style traffic. Messages are encrypted with the PIN.
//  3. PeerJS (WebRTC): a direct phone-to-laptop line when the network allows it.
// Each message carries a number so the other side ignores the copies.
window.WAEWLink = (() => {
  const CFG = window.WAEW_CONFIG || {};
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' },
    ...(CFG.iceServers || [])];
  const OPTS = { config: { iceServers: ICE } };
  const BROKERS = CFG.relays || [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://test.mosquitto.org:8081/mqtt',
  ];
  const USE_PEER = CFG.directLink !== false;
  const idFor = pin => 'waew-gameshow-' + pin;
  const chan = pin => { try { return new BroadcastChannel('waew-' + pin); } catch (e) { return null; } };
  const enc = new TextEncoder(), dec = new TextDecoder();

  // ---------- encryption (AES-GCM, key from the PIN) ----------
  async function crypt(pin) {
    const sub = window.crypto && crypto.subtle; if (!sub) return null;
    const base = await sub.importKey('raw', enc.encode('waew-link:' + pin), 'PBKDF2', false, ['deriveKey', 'deriveBits']);
    const key = await sub.deriveKey({ name: 'PBKDF2', salt: enc.encode('waew-gameshow-relay-v1'), iterations: 60000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const tb = new Uint8Array(await sub.deriveBits({ name: 'PBKDF2', salt: enc.encode('waew-gameshow-topic-v1'), iterations: 2000, hash: 'SHA-256' }, base, 128));
    const topic = 'waew-gs1/' + Array.from(tb, b => b.toString(16).padStart(2, '0')).join('');
    return {
      topic,
      async seal(obj) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const ct = new Uint8Array(await sub.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj))));
        const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out;
      },
      async open(bytes) {
        const pt = await sub.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12));
        return JSON.parse(dec.decode(pt));
      },
    };
  }

  // ---------- tiny MQTT 3.1.1 client over WebSocket (QoS 0 only) ----------
  function mqtt(url, subs, onMsg, onState) {
    let ws = null, buf = new Uint8Array(0), up = false, pingT = null, wait = 2000, pid = 1, dead = false;
    const str = s => { const b = enc.encode(s); const o = new Uint8Array(2 + b.length); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; };
    const cat = (...a) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
    const len = n => { const o = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; o.push(d); } while (n > 0); return new Uint8Array(o); };
    const pkt = (h, body) => cat(new Uint8Array([h]), len(body.length), body);
    const raw = p => { try { if (ws && ws.readyState === 1) ws.send(p); } catch (e) { } };
    function open() {
      let w;
      try { w = ws = new WebSocket(url, 'mqtt'); } catch (e) { return later(); }
      w.binaryType = 'arraybuffer'; buf = new Uint8Array(0);
      const giveUp = setTimeout(() => { if (!up) try { w.close(); } catch (e) { } }, 8000);
      w.onopen = () => raw(pkt(0x10, cat(str('MQTT'), new Uint8Array([4, 2, 0, 45]), str('waew' + Math.random().toString(36).slice(2, 12)))));
      w.onmessage = e => { if (w === ws) { buf = cat(buf, new Uint8Array(e.data)); parse(); } };
      w.onclose = w.onerror = () => {
        clearTimeout(giveUp); if (w !== ws) return; ws = null; clearInterval(pingT);
        if (up) { up = false; onState(false); }
        later();
      };
    }
    function later() { if (dead) return; setTimeout(open, wait); wait = Math.min(wait * 1.6, 6000); }
    function parse() {
      for (;;) {
        if (buf.length < 2) return;
        let mul = 1, n = 0, i = 1, b;
        do { if (i >= buf.length) return; b = buf[i++]; n += (b & 127) * mul; mul *= 128; } while (b & 128);
        if (buf.length < i + n) return;
        const type = buf[0] >> 4, qos = (buf[0] >> 1) & 3, body = buf.slice(i, i + n); buf = buf.slice(i + n);
        if (type === 2) { // CONNACK
          if (body[1] !== 0) { try { ws.close(); } catch (e) { } return; }
          up = true; wait = 2000;
          for (const t of subs) { pid = pid % 60000 + 1; raw(pkt(0x82, cat(new Uint8Array([pid >> 8, pid & 255]), str(t), new Uint8Array([0])))); }
          clearInterval(pingT); pingT = setInterval(() => raw(new Uint8Array([0xC0, 0])), 20000);
          onState(true);
        } else if (type === 3) { // PUBLISH
          const tl = (body[0] << 8) | body[1]; const p = 2 + tl + (qos ? 2 : 0);
          onMsg(dec.decode(body.slice(2, 2 + tl)), body.slice(p));
        }
      }
    }
    open();
    return {
      get up() { return up; },
      pub(topic, payload) { if (up) raw(pkt(0x30, cat(str(topic), payload))); },
      stop() { dead = true; clearInterval(pingT); try { ws && ws.close(); } catch (e) { } },
    };
  }

  // relay over every broker at once; topics are under a secret name made from the PIN
  function relay(pin, subsOf, onMsg, onState) {
    let c = null; const conns = [], queue = [];
    crypt(pin).then(cr => {
      c = cr; if (!c) return;
      const subs = subsOf(c.topic);
      for (const url of BROKERS) conns.push(mqtt(url, subs,
        async (t, bytes) => { let m; try { m = await c.open(bytes); } catch (e) { return; } onMsg(t.slice(c.topic.length + 1), m); },
        () => { onState(conns.some(x => x.up)); queue.splice(0).forEach(([t, m]) => pub(t, m)); }));
    }).catch(() => { });
    async function pub(t, m) {
      if (!c || !conns.some(x => x.up)) { if (queue.length < 3 && m && m.msg && m.msg.t === 'hello') queue.push([t, m]); return; }
      let bytes; try { bytes = await c.seal(m); } catch (e) { return; }
      conns.forEach(x => x.pub(c.topic + '/' + t, bytes));
    }
    return { pub, get up() { return conns.some(x => x.up); }, close() { conns.forEach(x => x.stop()); } };
  }

  // numbering so copies arriving on several routes count once
  function deduper() {
    const seen = new Map();
    return (from, n) => {
      if (n == null) return true;
      let s = seen.get(from); if (!s) seen.set(from, s = new Set());
      if (s.has(n)) return false;
      s.add(n); if (s.size > 500) s.delete(s.values().next().value);
      return true;
    };
  }

  // ---------- SCREEN side ----------
  function host(pin, h) {
    const remotes = new Map(); // id -> {seen, routes: {name: fn}}
    let peer = null, peerOn = false, relayOn = false, error = null, n = 0;
    const sid = Math.random().toString(36).slice(2, 10); // new id each page load, so phones don't mistake fresh messages for repeats
    const fresh = deduper();
    const emit = () => h.onStatus({ count: remotes.size, online: peerOn || relayOn, error: (peerOn || relayOn) ? null : error });
    const drop = id => { if (remotes.delete(id)) emit(); };
    const incoming = (env, route, fn, fallbackId) => {
      if (!env) return;
      const id = env.from || fallbackId, msg = env.msg !== undefined ? env.msg : env;
      if (!msg || !msg.t) return;
      if (env.to && env.to !== sid) return; // meant for another laptop tab with the same PIN
      if (msg.t === 'bye') return drop(id);
      const isNew = !remotes.has(id);
      const r = remotes.get(id) || { routes: {} };
      r.seen = Date.now(); r.routes[route] = fn; remotes.set(id, r);
      if (isNew) emit();
      if (!fresh(id, env.n)) return;
      if (isNew && msg.t !== 'hello') h.onMessage({ t: 'hello' }, id); // a phone back from sleep: give it the current state
      h.onMessage(msg, id);
    };
    const bc = chan(pin);
    if (bc) bc.onmessage = e => { const m = e.data; if (!m || m.dir !== 'up') return; incoming(m, 'bc', x => bc.postMessage({ dir: 'down', to: m.from, ...x })); };

    const rl = relay(pin, t => [t + '/up'], (sub, env) => {
      if (sub === 'up' && env && env.from) incoming(env, 'relay', x => rl.pub('dn/' + env.from, x));
    }, on => { relayOn = on; emit(); });

    function start() {
      if (!USE_PEER) return;
      if (!window.Peer) { error = 'link-library-missing'; emit(); return; }
      peer = new Peer(idFor(pin), OPTS);
      peer.on('open', () => { peerOn = true; error = null; emit(); });
      peer.on('connection', c => {
        const fn = x => { if (c.open) c.send(x); };
        c.on('data', d => incoming(d, 'peer', fn, c.peer));
        c.on('error', () => { });
      });
      peer.on('disconnected', () => { peerOn = false; emit(); setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) { } }, 2000); });
      peer.on('error', e => {
        if (e.type === 'peer-unavailable') return;
        error = e.type; peerOn = false; emit();
        setTimeout(() => { try { peer.destroy(); } catch (_) { } start(); }, e.type === 'unavailable-id' ? 3000 : 5000);
      });
    }
    start();
    setInterval(() => { const now = Date.now(); for (const [id, r] of remotes) if (now - r.seen > 15000) drop(id); }, 5000);
    const deliver = (r, env) => { for (const k in r.routes) try { r.routes[k](env); } catch (e) { } };
    return {
      send: m => { const env = { s: sid, n: ++n, msg: m }; remotes.forEach(r => deliver(r, env)); },
      sendTo: (id, m) => { const r = remotes.get(id); if (r) deliver(r, { s: sid, n: ++n, msg: m }); },
      get count() { return remotes.size; },
    };
  }

  // ---------- PHONE side ----------
  function remote(pin, h) {
    const me = 'r' + Math.random().toString(36).slice(2, 9);
    let peer = null, conn = null, last = 0, retryT = null, openT = null, n = 0, connected = false, bcSeen = false, relayUp = false, hostSid = null, closed = false, hostAt = 0, stateN = 0;
    const fresh = deduper();
    const got = env => {
      if (closed || !env || !env.msg) return;
      if (env.s && env.s !== hostSid) {
        if (hostSid && Date.now() - hostAt < 7000) return; // another laptop tab with the same PIN: stay with the first one
        const was = hostSid; hostSid = env.s; stateN = 0; if (was) send({ t: 'hello' });
      }
      last = hostAt = Date.now();
      if (!connected) { connected = true; h.onStatus('connected'); }
      if (!fresh('host:' + (env.s || ''), env.n)) return;
      if (env.msg.t === 'state') { if (env.n != null && env.n < stateN) return; stateN = env.n || stateN; } // an older copy arriving late
      h.onMessage(env.msg);
    };

    const bc = chan(pin);
    if (bc) bc.onmessage = e => { const m = e.data; if (m && m.dir === 'down' && m.to === me) { bcSeen = true; got(m); } };

    const rl = relay(pin, t => [t + '/dn/' + me], (sub, env) => { if (sub === 'dn/' + me) got(env); },
      on => { const was = relayUp; relayUp = on; if (on && !was) send({ t: 'hello' }); });

    function send(m) {
      const env = { from: me, to: hostSid || undefined, n: ++n, msg: m };
      if (bc) bc.postMessage({ dir: 'up', ...env });
      if (bcSeen) return; // same browser: nothing else needed
      rl.pub('up', env);
      if (conn && conn.open) try { conn.send(env); } catch (e) { }
    }

    // direct line: a bonus when the network allows it
    function startPeer() {
      if (closed || !USE_PEER || bcSeen || !window.Peer) return;
      peer = new Peer(OPTS);
      peer.on('open', connect);
      peer.on('error', e => retry(e.type !== 'peer-unavailable'));
      clearTimeout(openT); openT = setTimeout(() => { if (!peer.open) retry(true); }, 10000);
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
    }
    function connect() {
      try { conn && conn.close(); } catch (e) { }
      conn = peer.connect(idFor(pin), { reliable: true });
      const c = conn;
      clearTimeout(openT); openT = setTimeout(() => { if (c === conn && !c.open) retry(true); }, 9000);
      conn.on('open', () => { clearTimeout(openT); send({ t: 'hello' }); });
      conn.on('data', got);
      conn.on('close', () => { if (c === conn) retry(); });
      conn.on('error', () => { if (c === conn) retry(); });
    }
    function retry(freshPeer) {
      clearTimeout(retryT);
      retryT = setTimeout(() => {
        if (!freshPeer && peer && !peer.destroyed && peer.open) connect();
        else { try { peer && peer.destroy(); } catch (e) { } startPeer(); }
      }, 5000);
    }

    h.onStatus('connecting');
    send({ t: 'hello' });
    setTimeout(startPeer, bc ? 700 : 0);
    const born = Date.now();
    const tick = setInterval(() => {
      send(connected ? { t: 'ping' } : { t: 'hello' });
      const quiet = Date.now() - (last || born);
      if (connected && quiet > 12000) { connected = false; h.onStatus('lost'); }
      else if (!connected && quiet > 12000) { last = Date.now(); h.onStatus('lost', relayUp ? 'noreply' : 'server'); }
    }, 3000);
    const bye = () => send({ t: 'bye' });
    addEventListener('pagehide', bye);
    const back = e => { if (e.persisted && !closed) send({ t: 'hello' }); }; // iOS back/forward cache
    addEventListener('pageshow', back);
    return {
      send: m => { if (!closed) send(m); },
      close() {
        if (closed) return; bye(); closed = true; clearInterval(tick); clearTimeout(retryT); clearTimeout(openT);
        removeEventListener('pagehide', bye); removeEventListener('pageshow', back); rl.close();
        try { bc && bc.close(); } catch (e) { } try { peer && peer.destroy(); } catch (e) { }
      },
    };
  }
  return { host, remote };
})();
