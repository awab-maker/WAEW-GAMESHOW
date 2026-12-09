{
'use strict';
if (!location.hash.startsWith('#remote')) {
const D = window.WAEW_DATA;
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const slug = s => String(s || 'item').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'item';
const pad = n => String(n).padStart(2, '0');
const initials = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const PCOLORS = ['#f3c33b', '#2456b1', '#c1262f', '#e3692f', '#f7d6de', '#1c8c7a', '#fff9ec', '#9cc3ff', '#ffb08a'];
const SCREEN = location.hash === '#screen';

/* ================= storage (IndexedDB, falls back to memory) ================= */
const DB = {
  db: null, mem: { kv: new Map(), blobs: new Map(), sessions: new Map() },
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('waew-gameshow', 1);
        r.onupgradeneeded = () => ['kv', 'blobs', 'sessions'].forEach(n => r.result.createObjectStore(n));
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
    } catch (e) { this.db = null; console.warn('IndexedDB unavailable, data will not be saved', e); }
  },
  req(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode); const r = fn(t.objectStore(store));
      t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error);
    });
  },
  async get(s, k) { return this.db ? this.req(s, 'readonly', o => o.get(k)) : this.mem[s].get(k); },
  async put(s, k, v) { return this.db ? this.req(s, 'readwrite', o => o.put(v, k)) : this.mem[s].set(k, v); },
  async del(s, k) { return this.db ? this.req(s, 'readwrite', o => o.delete(k)) : this.mem[s].delete(k); },
  async keys(s) { return this.db ? this.req(s, 'readonly', o => o.getAllKeys()) : [...this.mem[s].keys()]; },
};

/* ================= lists & formats ================= */
const LISTS = {
  flagsEasy: 'Flags (easy)', flagsHard: 'Flags (hard)', food: 'Food → country', celebs: 'Celebrities',
  arabStars: 'Arab stars', footballers: 'Footballers', movieEmoji: 'Movie emoji clues', trivia: 'Trivia questions',
  hotTakes: 'Hot takes', wyr: 'Would you rather', pitch: 'Pitch products', roast: 'Roast prompts',
  debater: 'Master debater questions', songEmoji: 'Song emoji clues', trueFalse: 'True or false', capitals: 'Capitals',
  landmarks: 'Landmarks', logos: 'Logos', clubs: 'Football club crests', flagsMore: 'Flags (states & more)',
};
const S = { players: [], packs: [], lists: {}, view: 'home', fmtId: null, packId: null, listKey: null, setup: null };
const listText = k => S.lists[k] ?? D[k] ?? '';
const parseList = k => {
  const seen = new Set();
  return listText(k).split('\n').map(l => l.trim()).filter(Boolean).map(l => l.split(/\s*::\s*/))
    .filter(r => { const key = r[0].toLowerCase(); if (seen.has(key)) return false; seen.add(key); return true; });
};
const flagRows = k => parseList(k).map(([n]) => ({ wiki: 'Flag of ' + n, answer: n.replace(/^the /, '').replace(/ \(country\)$/, '') }));
const peopleRows = k => parseList(k).map(([w, a]) => ({ wiki: w, answer: a || w }));
const wikiRows = k => parseList(k).map(([w, a, s]) => ({ wiki: w, answer: a || w, sub: s }));

const FORMATS = [
  // photo games (Wikipedia)
  { id: 'flag', g: 'Photo games', title: 'Guess the flag', blurb: 'Flags pulled from Wikipedia. Easy, hard, states and old flags.', type: 'wiki', c: 'c1',
    opts: [{ key: 'level', label: 'Which flags', def: 'mixed', ch: [['easy', 'Easy'], ['mixed', 'All countries'], ['hard', 'Hard'], ['more', 'States & old flags'], ['all', 'Everything']] }],
    rows: o => o.level === 'easy' ? flagRows('flagsEasy') : o.level === 'hard' ? flagRows('flagsHard') : o.level === 'more' ? wikiRows('flagsMore')
      : o.level === 'all' ? [...flagRows('flagsEasy'), ...flagRows('flagsHard'), ...wikiRows('flagsMore')] : [...flagRows('flagsEasy'), ...flagRows('flagsHard')] },
  { id: 'who', g: 'Photo games', title: 'Guess who', blurb: 'Photos of famous people. Zoom in first for a harder round.', type: 'wiki', c: 'c2', zoomable: true,
    opts: [{ key: 'cat', label: 'Who', def: 'celebs', ch: [['celebs', 'Celebrities'], ['arabStars', 'Arab stars'], ['footballers', 'Footballers'], ['all', 'Everyone']] }],
    rows: o => o.cat === 'all' ? [...peopleRows('celebs'), ...peopleRows('arabStars'), ...peopleRows('footballers')] : peopleRows(o.cat) },
  { id: 'hair', g: 'Photo games', title: 'Guess the footballer from the hair', blurb: 'Starts zoomed on the hair, reveal zooms out to the full photo.', type: 'wiki', c: 'c0', zoomable: true, zoom: { x: .5, y: .2, z: 2.6 },
    rows: () => peopleRows('footballers') },
  { id: 'food', g: 'Photo games', title: 'Guess the country from the food', blurb: 'Dish photos, the country is the answer.', type: 'wiki', c: 'c3',
    rows: () => wikiRows('food') },
  { id: 'landmark', g: 'Photo games', title: 'Guess the place', blurb: 'Famous landmarks. Say the city or country.', type: 'wiki', c: 'c1', zoomable: true,
    rows: () => wikiRows('landmarks') },
  { id: 'logo', g: 'Photo games', title: 'Guess the logo', blurb: 'Brand logos. Zoom in to make it harder.', type: 'wiki', c: 'c4', zoomable: true, zoom: { x: .5, y: .5, z: 2.6 },
    rows: () => wikiRows('logos') },
  { id: 'club', g: 'Photo games', title: 'Guess the football club', blurb: 'Club crests from around the world.', type: 'wiki', c: 'c2', zoomable: true,
    rows: () => wikiRows('clubs') },
  // quiz cards
  { id: 'trivia', g: 'Quiz cards', title: 'Question / torture challenge', blurb: 'Quick-fire trivia. Wrong answer = torture prop.', type: 'text', c: 'c1', list: 'trivia', label: 'Question' },
  { id: 'tf', g: 'Quiz cards', title: 'True or false', blurb: 'Surprising facts and myths.', type: 'text', c: 'c3', list: 'trueFalse', label: 'True or false?' },
  { id: 'capital', g: 'Quiz cards', title: 'Name the capital', blurb: 'A country comes up, name its capital.', type: 'text', c: 'c0', list: 'capitals', label: "What's the capital of" },
  { id: 'movie', g: 'Quiz cards', title: 'Guess the movie', blurb: 'Emoji clues on a big card.', type: 'text', c: 'c4', list: 'movieEmoji', emoji: true, label: 'Guess the movie' },
  { id: 'song', g: 'Quiz cards', title: 'Guess the song', blurb: 'Emoji clues for big songs.', type: 'text', c: 'c2', list: 'songEmoji', emoji: true, label: 'Guess the song' },
  // talk shows (no winners needed)
  { id: 'debater', g: 'Talk & debate', title: 'Master debater', blurb: 'A debate question and a countdown. No players, no points.', type: 'text', c: 'c2', list: 'debater', label: 'Debate', scoring: false, timer: 60 },
  { id: 'hot', g: 'Talk & debate', title: 'Hot takes on the couch', blurb: 'Hot take cards to argue about.', type: 'text', c: 'c3', list: 'hotTakes', label: 'Hot take', scoring: false },
  { id: 'wyr', g: 'Talk & debate', title: 'Would you rather', blurb: 'Question cards, one at a time.', type: 'text', c: 'c1', list: 'wyr', label: 'Would you rather', scoring: false },
  { id: 'pitch', g: 'Talk & debate', title: 'Pitch battle', blurb: 'A random product to pitch. Points for the best pitch.', type: 'text', c: 'c0', list: 'pitch', label: 'Your product', timer: 30 },
  { id: 'roast', g: 'Talk & debate', title: 'Roast battle', blurb: 'Random roast prompts.', type: 'text', c: 'c4', list: 'roast', label: 'Roast', scoring: false, timer: 30 },
];
const scoring = f => f.scoring !== false;
const PACK_IDEAS = [
  ['Guess the head', 'image', 'Upload head crops, and full photos named "<name>_reveal".'],
  ['Guess the celebrity from their baby photo', 'image', 'Baby photo, plus a current photo named "<name>_reveal".'],
  ['Guess the price', 'image', 'Product photos. Name each file with the price, or type it after uploading.'],
  ['Guess the Dubai location', 'image', 'Close-ups, plus the wide shot named "<place>_reveal". Or use zoom.'],
  ['Guess the year', 'image', 'Old photos named with the year.'],
  ['Fix my problem', 'image', 'Screenshots of follower DMs.'],
  ['Worst ad ever', 'image', 'The original ad, as a video or an image.'],
  ['Guess the car sound', 'audio', 'Engine sound clips, plus a car photo named "<car>_reveal".'],
  ['Guess the song in 1 second', 'audio', 'Songs. Set where the 1-second clip starts.'],
  ['Finish the lyric', 'audio', 'Songs. Set the clip to stop right before the line.'],
];

/* ================= media cache ================= */
const URLS = new Map(); // blobId/key -> objectURL
const urlForBlob = (key, blob) => { if (!URLS.has(key)) URLS.set(key, URL.createObjectURL(blob)); return URLS.get(key); };
async function blobURL(id) { if (!id) return ''; if (URLS.has(id)) return URLS.get(id); const b = await DB.get('blobs', id); return b ? urlForBlob(id, b) : ''; }
async function preloadPackThumbs(pack) { for (const it of pack.items) { await blobURL(it.mediaId); await blobURL(it.revealId); } }

async function squarePhoto(file, size = 400) {
  const img = await loadImg(URL.createObjectURL(file));
  const c = document.createElement('canvas'); c.width = c.height = size;
  const s = Math.min(img.naturalWidth, img.naturalHeight);
  c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
  return new Promise(r => c.toBlob(r, 'image/jpeg', .88));
}
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; }); }

/* ================= toast ================= */
let toastT;
function toast(msg) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.append(t); } t.textContent = msg; clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 2600); }

/* ================= STAGE renderer (used in console + player window) ================= */
function avHTML(p, url, cls = 'av') {
  return `<span class="${cls}" style="background:${esc(p.color)}">${url ? `<img src="${esc(url)}" alt="">` : esc(initials(p.name))}</span>`;
}
function cropStyle(c) {
  if (!c) return '';
  return `transform-origin:${c.x * 100}% ${c.y * 100}%;transform:translate(${(0.5 - c.x) * 100}%,${(0.5 - c.y) * 100}%) scale(${c.z})`;
}
// st = plain object; url(key) -> url string
function renderStage(root, st, url) {
  if (!st) return;
  const it = st.item;
  const scene = st.phase === 'intro' ? 'intro' : st.phase === 'end' ? 'end' : 'item-' + st.round + '-' + (it ? it.key : '');
  root.className = 'stage t' + (st.theme || 0) + (st.phase === 'ready' ? ' ready' : '') + (st.phase === 'revealed' ? ' revealed' : '') + (st.playing ? ' playing' : '');
  if (root.dataset.scene !== scene) {
    root.dataset.scene = scene; root.dataset.award = st.award ? st.award.ts : ''; root.dataset.flash = st.flashTs || '';
    let h = `<div class="brand">WAEW.</div>`;
    if (st.phase === 'intro') {
      h += `<div class="st-title"><span class="sticker red kick">${esc(st.kicker || 'Game on')}</span><h1>${esc(st.title)}</h1>
        <div class="st-players">${st.players.map(p => `<span class="sticker">${esc(p.name)}</span>`).join('')}</div></div>`;
    } else if (st.phase === 'end') {
      const sorted = st.players.slice().sort((a, b) => b.score - a.score);
      const top = sorted.length ? sorted[0].score : 0;
      const winners = sorted.filter(p => p.score === top && top > 0);
      h += `<div class="st-end"><span class="sticker red kick" style="justify-self:center">${esc(st.title)}</span>
        <h1>${winners.length ? esc(winners.map(w => w.name).join(' & ')) + (winners.length > 1 ? ' tie!' : ' wins!') : st.players.length ? 'Game over' : "That's a wrap!"}</h1>
        <div class="podium">${sorted.map(p => `<span class="bp ${p.score === top && top > 0 ? 'win' : ''}">${avHTML(p, url(p.photoId))}${esc(p.name)}<span class="pts">${p.score}</span></span>`).join('')}</div></div>`;
    } else {
      h += `<span class="sticker ink roundtag">${esc(st.title)} · ${st.round}/${st.total}</span>`;
      h += `<div class="media">${mediaHTML(it, url)}</div>`;
      if (it.answer || it.sub) h += `<div class="reveal-banner"><b>${esc(it.answer || it.sub)}</b>${it.answer && it.sub ? `<span>${esc(it.sub)}</span>` : ''}</div>`;
      h += `<div class="cover"><span class="sticker red" style="justify-self:center">${esc(st.title)}</span><h1>${st.round === st.total ? 'Last one!' : 'Round ' + st.round}</h1><span class="sticker" style="justify-self:center">${st.round} of ${st.total}</span></div>`;
    }
    h += `<div class="board"></div>`;
    root.innerHTML = h;
  }
  // countdown timer
  let tm = root.querySelector('.timer');
  if (st.timer && st.phase !== 'intro' && st.phase !== 'end') {
    if (!tm) { tm = document.createElement('div'); tm.className = 'timer sticker'; root.append(tm); }
    const s = st.timer.sec; tm.textContent = st.timer.done ? "Time's up!" : `${Math.floor(s / 60)}:${pad(s % 60)}`;
    tm.classList.toggle('low', !st.timer.done && s <= 10 && st.timer.running); tm.classList.toggle('done', !!st.timer.done);
  } else if (tm) tm.remove();
  // zoom state (transition on reveal)
  const main = root.querySelector('.frame .main');
  if (main && it) main.style.cssText = (st.phase === 'revealed' || !it.crop) ? '' : cropStyle(it.crop);
  // scoreboard
  const board = root.querySelector('.board');
  if (board) {
    if (st.phase === 'end' || st.hideBoard) board.innerHTML = '';
    else {
      const prev = JSON.parse(root.dataset.scores || '{}');
      board.innerHTML = st.players.map(p => `<span class="bp ${st.phase !== 'intro' && prev[p.id] !== undefined && prev[p.id] !== p.score ? 'pop' : ''}">${avHTML(p, url(p.photoId))}${esc(p.name)}${st.noScore ? '' : `<span class="pts">${p.score}</span>`}</span>`).join('');
    }
    root.dataset.scores = JSON.stringify(Object.fromEntries(st.players.map(p => [p.id, p.score])));
  }
  // award burst
  if (st.award && String(st.award.ts) !== root.dataset.award) {
    root.dataset.award = st.award.ts;
    if (Date.now() - st.award.ts < 3000) {
      const b = document.createElement('div'); b.className = 'burst';
      b.innerHTML = `<b>${esc(st.award.name)}</b><span>${esc(st.award.label)}</span>`;
      root.append(b); setTimeout(() => b.remove(), 2000);
    }
  }
  if (st.flashTs && String(st.flashTs) !== root.dataset.flash) {
    root.dataset.flash = st.flashTs;
    if (Date.now() - st.flashTs < 2000) { const f = document.createElement('div'); f.className = 'flash'; root.append(f); setTimeout(() => f.remove(), 400); }
  }
}
function mediaHTML(it, url) {
  if (it.kind === 'text') {
    return `<div class="cardtext ${it.emoji ? 'emoji' : ''}"><div><small>${esc(it.label || '')}</small><p>${esc(it.text)}</p></div></div>`;
  }
  if (it.kind === 'audio') {
    const rev = it.revealKey ? `<div class="frame" style="position:absolute;inset:0;opacity:0;transition:opacity .6s" data-revframe><img class="rev" style="opacity:1" src="${esc(url(it.revealKey))}" alt=""></div>` : '';
    return `<div class="listen"><h2>Listen!</h2><div class="eq"><i></i><i></i><i></i><i></i><i></i></div></div>${rev}<style>.stage.revealed [data-revframe]{opacity:1!important}</style>`;
  }
  const isVid = it.mediaType && it.mediaType.startsWith('video');
  const main = isVid ? `<video class="main" src="${esc(url(it.mediaKey))}" playsinline muted loop autoplay></video>`
    : `<img class="main ${it.revealKey ? 'hasrev' : ''}" src="${esc(url(it.mediaKey))}" alt="">`;
  const rev = it.revealKey ? `<img class="rev" src="${esc(url(it.revealKey))}" alt="">` : '';
  return `<div class="frame">${main}${rev}</div>`;
}

/* ================= PLAYER SCREEN WINDOW ================= */
if (SCREEN) {
  document.body.className = 'screen';
  document.title = 'WAEW — Player screen';
  const root = document.createElement('div'); root.className = 'stage';
  document.getElementById('app').replaceWith(root);
  const urls = new Map();
  window.addEventListener('message', e => {
    if (e.source !== window.opener || !e.data || e.data.t !== 'state') return;
    for (const [k, v] of Object.entries(e.data.media || {})) if (!urls.has(k)) urls.set(k, typeof v === 'string' ? v : URL.createObjectURL(v));
    renderStage(root, e.data.st, k => urls.get(k) || '');
  });
  root.addEventListener('dblclick', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));
  if (window.opener) window.opener.postMessage({ t: 'screen-ready' }, '*');
  else root.innerHTML = '<div class="st-title"><h1>Open this from the host console</h1></div>';
}

/* ================= GAME ENGINE ================= */
let G = null;           // current game
let screenWin = null;   // player window
const sentToScreen = new Set();
let actx = null;
const audioCtx = () => (actx ||= new (window.AudioContext || window.webkitAudioContext)());
let playingSrc = null;

function timerLeft() { const t = G.timer; if (!t) return 0; return t.endsAt ? Math.max(0, t.endsAt - Date.now()) : t.left; }
function timerView() {
  const t = G && G.timer; if (!t || !(G.phase === 'shown' || G.phase === 'revealed')) return null;
  return { sec: Math.ceil(timerLeft() / 1000), running: !!t.endsAt, done: t.done };
}
function timerCmd(a) {
  const t = G && G.timer; if (!t) return;
  if (a === 'toggle') { if (t.endsAt) { t.left = timerLeft(); t.endsAt = null; } else { if (t.done || t.left <= 0) t.left = t.dur; t.done = false; t.endsAt = Date.now() + t.left; } }
  if (a === 'reset') { t.left = t.dur; t.done = false; t.endsAt = null; }
  if (a === 'plus') { if (t.endsAt) t.endsAt += 15000; else t.left += 15000; t.done = false; }
  log('timer', a === 'toggle' ? (t.endsAt ? 'Timer started' : 'Timer paused') : a === 'reset' ? 'Timer reset' : 'Timer +15s');
  pushStage(); renderGame();
}
let lastTimerSec = null;
setInterval(() => {
  if (!G || !G.timer || !G.timer.endsAt) return;
  const left = timerLeft(), sec = Math.ceil(left / 1000);
  if (left <= 0) { G.timer.endsAt = null; G.timer.left = 0; G.timer.done = true; log('timer', "Time's up"); beep(); setTimeout(beep, 250); setTimeout(beep, 500); pushStage(); renderGame(); return; }
  if (sec !== lastTimerSec) { lastTimerSec = sec; pushStage(); }
}, 200);
function stageState() {
  const it = G.items[G.idx];
  return {
    title: G.title, kicker: G.kicker, phase: G.phase, round: G.idx + 1, total: G.items.length, theme: G.phase === 'intro' || G.phase === 'end' ? 0 : (G.idx % 4),
    noScore: G.noScore, playing: !!playingSrc, award: G.award, flashTs: G.flashTs, timer: timerView(),
    players: G.players.map(p => ({ id: p.id, name: p.name, color: p.color, photoId: p.photoId, score: p.score })),
    item: it ? { key: it.key, kind: it.kind, text: it.text, emoji: it.emoji, label: it.label, answer: it.answer, sub: it.sub, mediaKey: it.mediaKey, revealKey: it.revealKey, mediaType: it.mediaType, crop: it.crop } : null,
  };
}
const gameURL = k => k ? (G.media.get(k)?.url || URLS.get(k) || '') : '';
function pushStage() {
  const st = stageState();
  const el = $('#stage'); if (el) renderStage(el, st, gameURL);
  if (screenWin && !screenWin.closed) {
    const media = {};
    const keys = [st.item?.mediaKey, st.item?.revealKey, ...st.players.map(p => p.photoId)].filter(Boolean);
    for (const k of keys) if (!sentToScreen.has(k)) {
      const m = G.media.get(k);
      if (m) media[k] = m.blob || m.url;
      sentToScreen.add(k);
    }
    try { screenWin.postMessage({ t: 'state', st, media }, '*'); } catch (e) { console.warn(e); }
  }
  syncRemote();
}
window.addEventListener('message', e => {
  if (SCREEN || !e.data || e.data.t !== 'screen-ready' || e.source !== screenWin) return;
  sentToScreen.clear(); if (G) pushStage();
});
function openScreen() {
  screenWin = window.open(location.href.split('#')[0] + '#screen', 'waew-screen', 'popup,width=1280,height=760');
  if (!screenWin) toast('Your browser blocked the window. Allow pop-ups for this page.');
  else toast('Drag the new window to the TV, then double-click it for full screen');
}

function log(type, text) {
  const e = { t: Date.now(), type, text, round: G.phase === 'intro' ? 0 : G.idx + 1 };
  G.events.push(e); return e;
}
function relTime(t, base) { if (base == null) return '—'; const s = Math.max(0, (t - base) / 1000); return `${pad(Math.floor(s / 60))}:${pad(Math.floor(s % 60))}.${Math.floor((s % 1) * 10)}`; }
const baseTime = () => G.marks.camera ?? G.marks.game ?? G.events[0]?.t;

function beep() {
  try { const c = audioCtx(); const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 1000; g.gain.value = .25; o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + .15); } catch (e) { }
}
function markCamera() {
  G.marks.camera = Date.now(); G.flashTs = G.marks.camera; beep();
  log('camera', 'Camera rolling (sync flash + beep)'); pushStage(); renderGame();
}
function markGame() { G.marks.game = Date.now(); log('start', 'Game started'); renderGame(); }
function marker() { log('mark', 'Marker'); toast('Marker added'); renderGame(); }

function stopAudio() { if (playingSrc) { try { playingSrc.stop(); } catch (e) { } playingSrc = null; } }
function playClip(it) {
  stopAudio();
  const m = G.media.get(it.mediaKey); if (!m || !m.buffer) return toast('This audio could not be decoded');
  const c = audioCtx(); c.resume();
  const src = c.createBufferSource(); src.buffer = m.buffer; src.connect(c.destination);
  const start = +it.start || 0, end = it.end ? +it.end : m.buffer.duration;
  src.start(0, start, Math.max(.05, end - start));
  playingSrc = src; src.onended = () => { if (playingSrc === src) { playingSrc = null; pushStage(); } };
}

const hasAnswer = it => !!(it && (it.kind !== 'text' || it.answer));
function mainAction() {
  if (!G) return;
  const now = Date.now(); if (now - (G.lastMain || 0) < 450) return; G.lastMain = now; // ignore double taps
  const it = G.items[G.idx];
  if (G.phase === 'intro') { if (!G.marks.game) markGame(); G.idx = 0; G.phase = G.roundCards ? 'ready' : 'shown'; if (G.phase === 'shown') onShow(); }
  else if (G.phase === 'ready') { G.phase = 'shown'; onShow(); }
  else if (G.phase === 'shown' && hasAnswer(it)) { reveal(); return; }
  else if (G.phase === 'shown') { G.phase = 'revealed'; G.lastMain = 0; return mainAction(); } // cards with no answer: straight to the next one
  else if (G.phase === 'revealed') {
    stopAudio(); if (G.timer) G.timer.endsAt = null;
    if (G.idx >= G.items.length - 1) return finish();
    G.idx++; G.phase = G.roundCards ? 'ready' : 'shown'; if (G.phase === 'shown') onShow();
  }
  pushStage(); renderGame();
}
function onShow() {
  const it = G.items[G.idx];
  it.shown = true; if (it.ukey) markUsed(G.usedKey, [it.ukey]);
  if (G.timer) { G.timer.left = G.timer.dur; G.timer.done = false; G.timer.endsAt = Date.now() + G.timer.dur; }
  log('show', `Round ${G.idx + 1} shown — answer: ${it.answer || it.text}`);
  if (it.kind === 'audio') playClip(it);
}
function reveal() {
  const it = G.items[G.idx]; if (G.phase !== 'shown') return;
  G.phase = 'revealed'; log('reveal', `Revealed: ${it.answer || it.text}`); pushStage(); renderGame();
}
function award(i) {
  const p = G.players[i]; if (!p || !(G.phase === 'shown' || G.phase === 'revealed')) return;
  const it = G.items[G.idx];
  if ((it.got || []).includes(i)) return toast(`${p.name} already got this one. Undo if it was a mistake.`);
  p.score += G.points; it.got = [...(it.got || []), i];
  const ev = log('award', `${p.name} +${G.points} (now ${p.score})`); ev.pi = i;
  G.award = { ts: Date.now(), name: p.name, label: G.noScore ? 'Winner!' : `+${G.points} point${G.points > 1 ? 's' : ''}` };
  if (G.phase === 'shown' && G.autoReveal) { G.phase = 'revealed'; log('reveal', `Revealed: ${it.answer || it.text}`); }
  pushStage(); renderGame();
}
function wrong(i) { const p = G.players[i]; if (!p) return; log('wrong', `${p.name} answered wrong`); toast(`${p.name}: wrong answer logged`); renderGame(); }
function undo() {
  const e = [...G.events].reverse().find(x => x.type === 'award' && !x.undone); if (!e) return toast('Nothing to undo');
  e.undone = true; const p = G.players[e.pi]; const name = p ? p.name : '?';
  if (p) p.score -= G.points; const it = G.items.find(x => x.got && x.got.includes(e.pi) && G.items.indexOf(x) === e.round - 1);
  if (it) it.got.splice(it.got.lastIndexOf(e.pi), 1);
  log('undo', `Undo: ${name} −${G.points}`); pushStage(); renderGame();
}
function skip() {
  if (!(G.phase === 'ready' || G.phase === 'shown')) return;
  stopAudio(); const it = G.items[G.idx];
  if (G.spares.length) { const s = G.spares.shift(); G.items[G.idx] = s; log('skip', `Skipped "${it.answer || it.text}", swapped in a new one`); G.phase = 'ready'; if (!G.roundCards) { G.phase = 'shown'; onShow(); } }
  else { log('skip', `Skipped "${it.answer || it.text}"`); G.items.splice(G.idx, 1); if (G.idx >= G.items.length) return finish(); G.phase = G.roundCards ? 'ready' : 'shown'; if (G.phase === 'shown') onShow(); }
  pushStage(); renderGame();
}
async function finish() {
  stopAudio(); G.phase = 'end'; G.idx = Math.min(G.idx, G.items.length - 1);
  if (G.timer) G.timer.endsAt = null;
  log('end', G.players.length ? 'Game over — ' + G.players.map(p => `${p.name} ${p.score}`).join(', ') : 'Game over');
  pushStage(); renderGame();
  try {
    const zip = await buildExport();
    G.zip = zip;
    const rec = { id: G.id, date: G.startedAt, title: G.title, players: G.players.map(p => ({ name: p.name, score: p.score })), zip, name: G.zipName };
    await DB.put('sessions', G.id, rec);
    download(zip, G.zipName); G.saved = true;
    renderGame(); toast('Zip downloaded, and saved in History.');
  } catch (e) { console.error(e); toast('Export failed: ' + e.message); }
}

/* ---------- loading a game ---------- */
async function wikiThumbs(titles, onProg) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 40) {
    const chunk = titles.slice(i, i + 40);
    const u = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=1280&pilicense=any&titles=' + encodeURIComponent(chunk.join('|'));
    const j = await (await fetch(u)).json();
    const map = {}; chunk.forEach(t => map[t] = t);
    const follow = t => { for (const n of (j.query.normalized || [])) if (n.from === t) t = n.to; for (const r of (j.query.redirects || [])) if (r.from === t) t = r.to; return t; };
    const pages = Object.values(j.query.pages || {});
    for (const t of chunk) { const real = follow(t); const p = pages.find(x => x.title === real); if (p && p.thumbnail) out.set(t, p.thumbnail.source); }
    onProg && onProg(Math.min(titles.length, i + 40), titles.length);
  }
  return out;
}
async function grab(url) {
  try { const r = await fetch(url); if (!r.ok) throw 0; const b = await r.blob(); return { blob: b, url: URL.createObjectURL(b) }; }
  catch (e) { return { url }; } // fall back to remote URL (still shows, but not in the export)
}

// remember what was used so games don't repeat until most of a list has been played
let USED = {};
async function pickFresh(listKey, rows, n, keyOf) {
  const used = new Set(USED[listKey] || []);
  const sh = shuffle(rows);
  let fresh = sh.filter(r => !used.has(keyOf(r)));
  if (fresh.length < n) { USED[listKey] = []; fresh = [...fresh, ...sh.filter(r => used.has(keyOf(r)))]; } // whole list played: start over
  return fresh.slice(0, n);
}
async function markUsed(listKey, keys) {
  if (!listKey || !keys.length) return;
  USED[listKey] = [...new Set([...(USED[listKey] || []), ...keys])].slice(-3000);
  try { await DB.put('kv', 'used', USED); } catch (e) { }
}
async function startGame() {
  const su = S.setup; const fmt = su.fmt;
  const withPlayers = scoring(fmt) || su.keepScore;
  const players = withPlayers ? su.players.map((p, i) => ({ ...p, score: 0, color: p.color || PCOLORS[i % PCOLORS.length] })) : [];
  if (withPlayers && !players.length) return toast('Add at least one player');
  G = {
    id: uid(), title: su.title, kicker: su.kicker, fmtId: fmt.id || su.packId, items: [], spares: [], idx: -1, phase: 'loading',
    players, events: [], marks: { camera: null, game: null }, points: +su.points || 1, autoReveal: su.autoReveal, roundCards: su.roundCards,
    noScore: !withPlayers, timer: su.timer ? { dur: su.timer * 1000, left: su.timer * 1000, endsAt: null, done: false } : null,
    usedKey: fmt.type === 'pack' ? 'pack:' + su.packId : fmt.list || fmt.id + ':' + JSON.stringify(su.o || {}), lastMain: 0, media: new Map(), startedAt: Date.now(), loadMsg: 'Getting things ready…', loadPct: 0,
  };
  for (const p of players) if (p.photoId) { const b = await DB.get('blobs', p.photoId); if (b) G.media.set(p.photoId, { blob: b, url: urlForBlob(p.photoId, b) }); }
  S.view = 'game'; render();
  try {
    const want = su.count, spares = 4;
    let items = [];
    if (fmt.type === 'text') {
      items = (await pickFresh(G.usedKey, parseList(fmt.list), want + spares, r => r[0])).map(([t, a]) => ({ kind: 'text', text: t, answer: a || '', label: fmt.label, emoji: fmt.emoji, ukey: t }));
    } else if (fmt.type === 'wiki') {
      const rows = await pickFresh(G.usedKey, fmt.rows(su.o), Math.ceil(want * 1.6) + spares + 6, r => r.wiki);
      G.loadMsg = 'Finding photos on Wikipedia…'; renderGame();
      const thumbs = await wikiThumbs(rows.map(r => r.wiki));
      let n = 0;
      for (const r of rows) {
        if (items.length >= want + spares) break;
        const src = thumbs.get(r.wiki); if (!src) continue;
        G.loadMsg = `Downloading photo ${items.length + 1} of ${want}…`; G.loadPct = Math.min(1, items.length / want); renderGame();
        const m = await grab(src); const key = 'w' + (n++);
        G.media.set(key, { ...m, name: r.answer });
        items.push({ ukey: r.wiki, kind: 'image', mediaKey: key, mediaType: m.blob?.type || 'image/jpeg', answer: r.answer, sub: r.sub, crop: (su.zoom && fmt.zoomable) ? { ...(fmt.zoom || { x: .5, y: .3, z: 2.2 }), z: su.zoomLevel } : null });
      }
      if (!items.length) throw new Error('Could not get any photos. Is the laptop online?');
    } else if (fmt.type === 'pack') {
      const pack = S.packs.find(p => p.id === su.packId);
      const chosen = await pickFresh(G.usedKey, pack.items.filter(i => i.mediaId), want + spares, i => i.id);
      let k = 0;
      for (const it of chosen) {
        G.loadMsg = `Loading ${++k} of ${chosen.length}…`; G.loadPct = k / chosen.length; renderGame();
        const b = await DB.get('blobs', it.mediaId); if (!b) continue;
        const m = { blob: b, url: urlForBlob(it.mediaId, b), name: it.answer };
        if (pack.mode === 'audio' || (b.type || '').startsWith('audio')) {
          try { m.buffer = await audioCtx().decodeAudioData(await b.arrayBuffer()); } catch (e) { console.warn('decode', e); }
        }
        G.media.set(it.mediaId, m);
        if (it.revealId) { const rb = await DB.get('blobs', it.revealId); if (rb) G.media.set(it.revealId, { blob: rb, url: urlForBlob(it.revealId, rb) }); }
        const isAudio = (b.type || '').startsWith('audio');
        items.push({ ukey: it.id, kind: isAudio ? 'audio' : 'image', mediaKey: it.mediaId, revealKey: it.revealId && G.media.has(it.revealId) ? it.revealId : null, mediaType: b.type, answer: it.answer, sub: it.note, start: it.start, end: it.end, crop: (!isAudio && su.zoom) ? { x: it.cx ?? .5, y: it.cy ?? .5, z: su.zoomLevel } : null });
      }
    }
    items.forEach((it, i) => it.key = 'k' + i + uid());
    G.items = items.slice(0, want); G.spares = items.slice(want);
    if (!G.items.length) throw new Error('No items to play. Add some to this pack first.');
    G.phase = 'intro';
  } catch (e) {
    console.error(e); G.phase = 'error'; G.loadMsg = e.message || String(e);
  }
  renderGame(); pushStage();
}

/* ---------- export ---------- */
async function canvasCard(draw) {
  const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const x = c.getContext('2d');
  try { await document.fonts.load('80px "Bowlby One"'); } catch (e) { }
  await draw(x, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
function wrapText(x, text, maxW) {
  const words = String(text).split(/\s+/); const lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines;
}
const THEMES = [['#f3c33b', '#161616'], ['#2456b1', '#fff9ec'], ['#c1262f', '#fff9ec'], ['#e3692f', '#161616']];
async function textCardPNG(it, idx) {
  return canvasCard((x, W, H) => {
    x.fillStyle = THEMES[idx % 4][0]; x.fillRect(0, 0, W, H);
    x.fillStyle = '#161616'; roundRect(x, 150 + 14, 150 + 14, W - 300, H - 300, 30); x.fill();
    x.fillStyle = '#fff9ec'; roundRect(x, 150, 150, W - 300, H - 300, 30); x.fill(); x.lineWidth = 8; x.strokeStyle = '#161616'; x.stroke();
    x.fillStyle = '#c1262f'; x.font = '800 34px Montserrat, sans-serif'; x.textAlign = 'center'; x.fillText((it.label || '').toUpperCase(), W / 2, 240);
    x.fillStyle = '#161616'; const size = it.emoji ? 170 : 78;
    x.font = it.emoji ? `${size}px sans-serif` : `${size}px "Bowlby One", Impact, sans-serif`;
    const lines = wrapText(x, it.text, W - 420); const lh = size * 1.18; let y = H / 2 - (lines.length - 1) * lh / 2 + size / 3;
    for (const l of lines) { x.fillText(l, W / 2, y); y += lh; }
  });
}
function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
async function zoomPNG(blob, crop) {
  const img = await loadImg(URL.createObjectURL(blob));
  return canvasCard((x, W, H) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    const s = Math.min(W / img.naturalWidth, H / img.naturalHeight); const w = img.naturalWidth * s, h = img.naturalHeight * s;
    x.translate(W / 2, H / 2); x.scale(crop.z, crop.z); x.translate(-crop.x * W, -crop.y * H);
    x.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  });
}
async function scorePNG() {
  const ps = G.players.slice().sort((a, b) => b.score - a.score);
  return canvasCard((x, W, H) => {
    x.fillStyle = '#f3c33b'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = '#161616';
    x.font = '110px "Bowlby One", Impact, sans-serif'; x.fillText(G.title.toUpperCase().slice(0, 28), W / 2, 200);
    x.font = '700 40px Montserrat, sans-serif'; x.fillText('FINAL SCORES', W / 2, 270);
    const rowH = Math.min(120, 640 / Math.max(1, ps.length));
    ps.forEach((p, i) => {
      const y = 330 + i * rowH; x.fillStyle = i === 0 ? '#c1262f' : '#fff9ec'; roundRect(x, 460, y, 1000, rowH - 20, 20); x.fill();
      x.lineWidth = 6; x.strokeStyle = '#161616'; x.stroke(); x.fillStyle = i === 0 ? '#fff9ec' : '#161616';
      x.font = `${Math.round(rowH * .45)}px "Bowlby One", Impact, sans-serif`; x.textAlign = 'left'; x.fillText(p.name, 500, y + rowH * .58);
      x.textAlign = 'right'; x.fillText(String(p.score), 1420, y + rowH * .58); x.textAlign = 'center';
    });
    x.fillStyle = '#161616'; x.font = '60px "Bowlby One", Impact, sans-serif'; x.fillText('WAEW.', W / 2, H - 60);
  });
}
const extOf = t => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' }[t] || 'bin');
async function buildExport() {
  const files = []; const enc = new TextEncoder();
  const add = async (name, blob) => files.push({ name, data: new Uint8Array(await blob.arrayBuffer()) });
  const d = new Date(G.startedAt); const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const folder = `${day}_${slug(G.title)}_${pad(d.getHours())}${pad(d.getMinutes())}`;
  G.zipName = folder + '.zip';
  const used = G.items.filter(it => it.shown);
  for (let i = 0; i < used.length; i++) {
    const it = used[i]; const n = pad(G.items.indexOf(it) + 1); const nm = `${n}_${slug(it.answer || it.text)}`;
    if (it.kind === 'text') { await add(`media/${nm}.png`, await textCardPNG(it, i)); continue; }
    const m = G.media.get(it.mediaKey);
    if (m && m.blob) {
      await add(`media/${nm}.${extOf(m.blob.type)}`, m.blob);
      if (it.crop) try { await add(`media/${nm}_zoomed.png`, await zoomPNG(m.blob, it.crop)); } catch (e) { }
      if (it.kind === 'audio' && m.buffer && (it.start || it.end)) await add(`media/${nm}_clip.wav`, WAEWZip.wavFromBuffer(m.buffer, +it.start || 0, it.end ? +it.end : m.buffer.duration));
    } else if (m) files.push({ name: `media/${nm}_LINK.txt`, data: enc.encode(m.url) });
    const r = it.revealKey && G.media.get(it.revealKey);
    if (r && r.blob) await add(`media/${nm}_reveal.${extOf(r.blob.type)}`, r.blob);
  }
  if (G.players.length) await add('final_scores.png', await scorePNG());
  const cam = G.marks.camera, game = G.marks.game ?? G.events.find(e => e.type === 'show')?.t;
  const clock = t => new Date(t).toLocaleTimeString();
  const head = [`WAEW Game Show — ${G.title}`, `Date: ${d.toLocaleString()}`, `Players: ${G.players.map(p => p.name).join(', ')}`,
    `Final scores: ${G.players.slice().sort((a, b) => b.score - a.score).map(p => `${p.name} ${p.score}`).join(' · ')}`,
    cam ? `Camera mark at ${clock(cam)} (screen flashed white + beep on this frame).` : 'No camera mark was pressed. CAM times are blank, use GAME times.', ''];
  const lines = G.events.map(e => `[CAM ${relTime(e.t, cam)} | GAME ${relTime(e.t, game)}]  ${e.undone ? '(undone) ' : ''}${e.text}`);
  files.push({ name: 'timeline.txt', data: enc.encode(head.concat(lines).join('\n')) });
  const csvq = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
  files.push({ name: 'timeline.csv', data: enc.encode(['camera_time,game_time,clock,round,event,detail', ...G.events.map(e => [relTime(e.t, cam), relTime(e.t, game), clock(e.t), e.round, e.type, e.text].map(csvq).join(','))].join('\n')) });
  files.push({ name: 'items.csv', data: enc.encode(['round,answer,detail,shown,got_it', ...G.items.map((it, i) => [i + 1, it.answer || it.text, it.sub || '', it.shown ? 'yes' : 'no', (it.got || []).map(i => G.players[i]?.name).join(' & ')].map(csvq).join(','))].join('\n')) });
  const base = cam ?? game;
  const srtT = ms => { const s = Math.max(0, ms) / 1000; return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(Math.floor(s % 60))},${String(Math.floor((s % 1) * 1000)).padStart(3, '0')}`; };
  files.push({ name: `markers_${cam ? 'from_camera_mark' : 'from_game_start'}.srt`, data: enc.encode(G.events.filter(e => e.t >= base).map((e, i) => `${i + 1}\n${srtT(e.t - base)} --> ${srtT(e.t - base + 2000)}\n${e.text}\n`).join('\n')) });
  return WAEWZip.makeZip(files.map(f => ({ ...f, name: folder + '/' + f.name })));
}
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

/* ================= VIEWS ================= */
const app = document.getElementById('app');
const ADMIN_ACTS = new Set(['delplayer', 'delpack', 'delitem', 'delhist', 'editlist', 'savelist', 'resetlist']);
function openAdminModal() {
  $('.modal')?.remove();
  const m = document.createElement('div'); m.className = 'modal'; m.dataset.act = 'closemodal';
  m.innerHTML = `<div class="card modal-card" style="width:min(420px,100%)"><h2 style="font-size:28px">Admin</h2><p class="muted">Admins can delete players, packs, items and history, and edit the built-in lists.</p>
    <form data-form="admin" class="opts"><input type="password" name="pw" placeholder="Admin password" autocomplete="current-password" required>
    <div class="row"><button class="btn y" type="submit">Unlock</button><button class="btn w" type="button" data-act="closemodal">Cancel</button></div></form></div>`;
  document.body.append(m); m.querySelector('input').focus();
}
function topBar() {
  const t = (v, l) => `<button data-act="nav" data-v="${v}" class="${S.view === v ? 'on' : ''}">${l}</button>`;
  return `<header class="top"><div class="logo" data-act="nav" data-v="home" title="Home">WA<br>EW</div>
    <nav class="nav">${t('home', 'Games')}${t('players', 'Players')}${t('library', 'Library')}${t('history', 'History')}</nav><span class="grow"></span>
    <button class="btn sm ${S.admin ? 'y' : 'w'}" data-act="admin">${S.admin ? 'Admin on · lock' : 'Admin'}</button>
    ${linkButton()}
    ${G && G.phase !== 'end' && S.view !== 'game' ? `<button class="btn" data-act="nav" data-v="game">Back to game</button>` : ''}</header>`;
}
function render() {
  if (SCREEN) return;
  if (S.view === 'game') return renderGame();
  app.dataset.mode = '';
  let h = topBar() + '<main class="wrap">';
  if (S.view === 'home') h += homeView();
  if (S.view === 'players') h += playersView();
  if (S.view === 'setup') h += setupView();
  if (S.view === 'library') h += libraryView();
  if (S.view === 'pack') h += packView();
  if (S.view === 'list') h += listView();
  if (S.view === 'history') h += '<div id="hist"><p>Loading…</p></div>';
  app.innerHTML = h + '</main>';
  if (S.view === 'history') historyView();
  syncRemote();
}
function homeView() {
  const packs = S.packs.map((p, i) => `<button class="fmt c${(i + 1) % 5}" data-act="setup" data-pack="${esc(p.id)}"><h3>${esc(p.title)}</h3><p>${p.items.length} item${p.items.length === 1 ? '' : 's'} · ${p.mode === 'audio' ? 'audio' : 'images'}</p><span class="tag">Your pack</span></button>`).join('');
  return `<section class="hero"><span class="pill">The game show machine</span><h1>Pick a game. Hit start.</h1>
    <p>It picks the items at random. You tap whoever gets it right. At the end you get a zip of everything that was used, with a timeline for the edit.</p></section>
    ${[...new Set(FORMATS.map(f => f.g))].map(g => `<section class="sec"><h2>${esc(g)}</h2><div class="grid">${FORMATS.filter(f => f.g === g).map(f => `<button class="fmt ${f.c}" data-act="setup" data-fmt="${f.id}"><h3>${esc(f.title)}</h3><p>${esc(f.blurb)}</p><span class="tag">${f.type === 'wiki' ? 'Auto photos' : scoring(f) ? 'Cards · points' : 'Cards · no points'}${f.timer ? ' · timer' : ''}</span></button>`).join('')}</div></section>`).join('')}
    <section class="sec"><h2>Your packs</h2>${packs ? `<div class="grid">${packs}</div>` : ''}
    <p class="muted">${packs ? '' : 'No packs yet. '}Packs hold your own photos and clips: baby photos, Dubai close-ups, car sounds, songs and so on.</p>
    <button class="btn y" data-act="nav" data-v="library">Make a pack</button></section>`;
}
function playersView() {
  return `<section class="hero"><span class="pill">The roster</span><h1>The players</h1><p>Saved players come back every game. Guests can be added on the game setup screen.</p></section>
  <div class="card" style="margin-bottom:22px"><form class="row" data-form="addplayer">
    <label class="f" style="flex:1 1 220px">Name<input type="text" name="name" required placeholder="e.g. Shawn"></label>
    <label class="f">Photo (optional)<input type="file" name="photo" accept="image/*"></label>
    <button class="btn" type="submit" style="align-self:end">Add player</button></form></div>
  <div class="roster">${S.players.map(p => `<div class="card pcard">${avHTML(p, URLS.get(p.photoId), 'avatar')}<b>${esc(p.name)}</b>
    <label class="btn sm w" title="Change photo">Photo<input type="file" accept="image/*" hidden data-act="photo" data-id="${esc(p.id)}"></label>
    <button class="btn sm r adm" data-act="delplayer" data-id="${esc(p.id)}" aria-label="Delete ${esc(p.name)}">✕</button></div>`).join('') || '<p class="muted">No players yet.</p>'}</div>`;
}
const withPlayers = su => scoring(su.fmt) || su.keepScore;
function setupView() {
  const su = S.setup; const f = su.fmt;
  const seg = (key, ch, val) => `<div class="seg">${ch.map(([v, l]) => `<button data-act="opt" data-k="${key}" data-v="${v}" class="${String(val) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const chosen = new Set(su.players.map(p => p.id));
  const zoomOK = f.zoomable || (f.type === 'pack' && su.packMode !== 'audio');
  return `<section class="hero" style="padding-bottom:16px"><span class="pill">Game setup</span><h1>${esc(su.title)}</h1></section>
  <div class="setup"><div class="card opts">
    <label class="f">Title on screen<input type="text" data-bind="title" value="${esc(su.title)}"></label>
    <div><b>How many items</b>${seg('count', [[5, '5'], [8, '8'], [10, '10'], [15, '15'], [20, '20']], su.count)}</div>
    ${(f.opts || []).map(o => `<div><b>${esc(o.label)}</b>${seg('o.' + o.key, o.ch, su.o[o.key])}</div>`).join('')}
    ${f.type === 'text' ? `<div><b>Countdown timer</b> <span class="muted">starts when each card is shown</span>${seg('timer', [[0, 'Off'], [30, '30s'], [45, '45s'], [60, '1 min'], [90, '1:30'], [120, '2 min']], su.timer)}</div>` : ''}
    ${!scoring(f) ? `<div><b>Keep score?</b> <span class="muted">off = no players, just the cards</span>${seg('keepScore', [[0, 'No'], [1, 'Yes']], su.keepScore ? 1 : 0)}</div>` : ''}
    ${withPlayers(su) ? `<div><b>Points per correct answer</b>${seg('points', [[1, '1'], [2, '2'], [5, '5'], [10, '10']], su.points)}</div>` : ''}
    ${zoomOK ? `<div><b>Start zoomed in</b> <span class="muted">reveal zooms out. You can move the zoom point before each one.</span>${seg('zoom', [[0, 'Off'], [1, 'On']], su.zoom ? 1 : 0)}
      ${su.zoom ? seg('zoomLevel', [[1.8, 'A bit'], [2.6, 'Close'], [4, 'Very close']], su.zoomLevel) : ''}</div>` : ''}
    <div><b>Round cards</b> <span class="muted">"Round 3" screen between items, while you read the answer</span>${seg('roundCards', [[1, 'On'], [0, 'Off']], su.roundCards ? 1 : 0)}</div>
    ${withPlayers(su) ? `<div><b>Tapping a player also reveals the answer</b>${seg('autoReveal', [[1, 'Yes'], [0, 'No']], su.autoReveal ? 1 : 0)}</div>` : ''}
  </div>
  <div class="card opts">${withPlayers(su) ? `<b>Who's playing? <span class="muted">(tap in seat order, left to right — keys 1–9)</span></b>
    <div class="row">${S.players.map(p => `<button class="chip ${chosen.has(p.id) ? 'on' : ''}" data-act="toggleP" data-id="${esc(p.id)}">${avHTML(p, URLS.get(p.photoId), 'avatar')}${esc(p.name)}${chosen.has(p.id) ? `<span class="n">${su.players.findIndex(x => x.id === p.id) + 1}</span>` : ''}</button>`).join('') || '<span class="muted">No saved players yet.</span>'}</div>
    <form class="row" data-form="guest"><input type="text" name="g" placeholder="Add a guest name" style="flex:1"><button class="btn sm" type="submit">Add guest</button></form>
    ${su.players.filter(p => p.guest).length ? `<div class="row">${su.players.filter(p => p.guest).map(p => `<button class="chip on" data-act="dropGuest" data-id="${esc(p.id)}">${esc(p.name)} <span class="n">${su.players.indexOf(p) + 1}</span> ✕</button>`).join('')}</div>` : ''}` : '<b>No players needed</b><p class="muted">Just the cards and the timer. Turn on "Keep score" if you want winners.</p>'}
    <button class="btn y big" data-act="start">Start the game</button>
    <p class="muted">${f.type === 'wiki' ? 'Needs internet: photos come from Wikipedia when you press start.' : ''}</p></div></div>`;
}
function libraryView() {
  return `<section class="hero"><span class="pill">The library</span><h1>Your packs & lists</h1><p>Packs are your own photos and audio. Lists are the built-in questions, people and dishes, and you can edit all of them.</p></section>
  <section class="sec"><h2>Make a pack</h2><div class="grid">${PACK_IDEAS.map(([t, m, d], i) => `<button class="fmt c${i % 5}" data-act="newpack" data-t="${esc(t)}" data-m="${m}"><h3>${esc(t)}</h3><p>${esc(d)}</p><span class="tag">${m === 'audio' ? 'Audio pack' : 'Image pack'}</span></button>`).join('')}
    <button class="fmt c0" data-act="newpack" data-t="New pack" data-m="image"><h3>Blank pack</h3><p>Anything else.</p><span class="tag">Image pack</span></button></div></section>
  ${S.packs.length ? `<section class="sec"><h2>Your packs</h2><div class="card"><table class="tbl">${S.packs.map(p => `<tr><td><b>${esc(p.title)}</b></td><td>${p.items.length} items</td><td style="text-align:right"><button class="btn sm w" data-act="editpack" data-id="${esc(p.id)}">Edit</button> <button class="btn sm" data-act="setup" data-pack="${esc(p.id)}">Play</button></td></tr>`).join('')}</table></div></section>` : ''}
  <section class="sec"><h2>Built-in lists</h2><div class="card"><table class="tbl">${Object.entries(LISTS).map(([k, l]) => `<tr><td><b>${esc(l)}</b>${S.lists[k] != null ? ' <span class="muted">(edited)</span>' : ''}</td><td>${parseList(k).length} lines</td><td style="text-align:right"><button class="btn sm w adm" data-act="editlist" data-k="${k}">Edit list</button></td></tr>`).join('')}</table></div></section>`;
}
function packView() {
  const p = S.packs.find(x => x.id === S.packId); if (!p) return '<p>Pack not found.</p>';
  const audio = p.mode === 'audio';
  return `<section class="hero" style="padding-bottom:10px"><span class="pill">${audio ? 'Audio pack' : 'Image pack'}</span><h1>${esc(p.title)}</h1></section>
  <div class="card opts" style="margin-bottom:18px"><div class="row"><label class="f" style="flex:1 1 260px">Pack name<input type="text" data-pbind="title" value="${esc(p.title)}"></label>
    <label class="f">Type<select data-pbind="mode"><option value="image" ${!audio ? 'selected' : ''}>Images / videos</option><option value="audio" ${audio ? 'selected' : ''}>Audio clips</option></select></label></div>
    <label class="drop" data-drop>Drop ${audio ? 'audio files (and reveal photos)' : 'photos or videos'} here, or click to choose<br><span class="muted">The file name becomes the answer. Name a second file "&lt;same name&gt;_reveal" and it's used as that item's reveal. You can edit everything below.</span>
      <input type="file" multiple hidden data-act="upload" accept="${audio ? 'audio/*,image/*' : 'image/*,video/*'}"></label>
    <div class="row"><button class="btn y" data-act="setup" data-pack="${esc(p.id)}">Play this pack</button><button class="btn r sm adm" data-act="delpack">Delete pack</button></div></div>
  <div class="items">${p.items.map(it => itemRow(p, it)).join('') || '<p class="muted">No items yet.</p>'}</div>`;
}
function itemRow(p, it) {
  const audio = p.mode === 'audio';
  const thumb = URLS.get(audio ? it.revealId : it.mediaId);
  const isVid = it.mediaType && it.mediaType.startsWith('video');
  return `<div class="card it" data-item="${esc(it.id)}"><div class="th">${thumb && !isVid ? `<img src="${esc(thumb)}" alt="">` : (audio ? 'AUDIO' : isVid ? 'VIDEO' : '')}</div>
  <div class="fields"><input type="text" data-ibind="answer" value="${esc(it.answer)}" placeholder="Answer (what the host checks for)">
    <input type="text" data-ibind="note" value="${esc(it.note || '')}" placeholder="Extra line shown on reveal (optional)">
    ${audio ? `<div class="row"><label class="muted">Start (s) <input type="number" step="0.1" min="0" style="width:90px" data-ibind="start" value="${esc(it.start ?? 0)}"></label>
      <label class="muted">Stop at (s) <input type="number" step="0.1" min="0" style="width:90px" data-ibind="end" value="${esc(it.end ?? '')}" placeholder="end"></label>
      <button class="btn sm b" data-act="preview">Play clip</button><button class="btn sm w" data-act="oneSec">1 sec</button></div>` : ''}</div>
  <div class="row" style="flex-direction:column;align-items:stretch"><label class="btn sm w">${it.revealId ? 'Change reveal' : 'Add reveal'}<input type="file" hidden accept="image/*" data-act="reveal"></label><button class="btn sm r adm" data-act="delitem">Remove</button></div></div>`;
}
function listView() {
  const k = S.listKey;
  return `<section class="hero" style="padding-bottom:10px"><span class="pill">Edit list</span><h1>${esc(LISTS[k])}</h1><p>One per line. Use <b>::</b> to split parts, for example <code>question :: answer</code>. People and food use <code>Wikipedia page title :: answer</code>.</p></section>
  <div class="card"><textarea data-listtext spellcheck="false">${esc(listText(k).trim())}</textarea>
  <div class="row" style="margin-top:12px"><button class="btn y" data-act="savelist">Save</button><button class="btn w" data-act="resetlist">Reset to default</button><button class="btn w" data-act="nav" data-v="library">Back</button></div></div>`;
}
async function historyView() {
  const keys = await DB.keys('sessions'); const recs = [];
  for (const k of keys) { const r = await DB.get('sessions', k); if (r) recs.push(r); }
  recs.sort((a, b) => b.date - a.date);
  const el = $('#hist'); if (!el) return;
  el.innerHTML = `<section class="hero"><span class="pill">History</span><h1>Past games</h1><p>Every finished game is saved here with its media and timeline.</p></section>
  <div class="card">${recs.length ? `<table class="tbl">${recs.map(r => `<tr><td><b>${esc(r.title)}</b><br><span class="muted">${esc(new Date(r.date).toLocaleString())}</span></td>
  <td>${esc(r.players.map(p => `${p.name} ${p.score}`).join(' · '))}</td><td style="text-align:right;white-space:nowrap"><button class="btn sm" data-act="dlhist" data-id="${esc(r.id)}">Download</button> <button class="btn sm r adm" data-act="delhist" data-id="${esc(r.id)}" aria-label="Delete">✕</button></td></tr>`).join('')}</table>` : '<p class="muted">No games yet.</p>'}</div>`;
}

/* ---------- game view (laptop) ---------- */
// "show" mode: the laptop is only the screen everyone sees; the phone is the host remote.
// "console" mode (press H): the old layout with host controls beside the stage.
function curNextItem() {
  if (!G || !G.items.length) return null;
  const it = G.items[G.idx];
  return G.phase === 'intro' ? G.items[0] : (G.phase === 'revealed' ? G.items[G.idx + 1] : it);
}
const MAIN_LABELS = () => {
  const last = G.idx >= G.items.length - 1, it = G.items[G.idx];
  return { intro: G.noScore && !G.roundCards ? 'Show the first card' : 'Go to item 1', ready: 'Show it',
    shown: hasAnswer(it) ? 'Reveal' : (last ? 'Finish' : 'Next card'), revealed: last ? 'Finish game' : 'Next item', end: '' };
};
function setPeek(x, y) {
  const it = curNextItem(); if (!it || !it.crop) return;
  it.crop = { ...it.crop, x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) };
  renderGame(); if (it === G.items[G.idx]) pushStage();
}
function toggleFS() {
  if (document.fullscreenElement) return document.exitFullscreen();
  const el = S.console ? $('.stagebox') : document.documentElement;
  el && el.requestFullscreen && el.requestFullscreen().catch(() => toast('Full screen not allowed'));
}
function renderGame() {
  if (S.view !== 'game' || !G) return;
  if (G.phase === 'loading' || G.phase === 'error') {
    app.dataset.mode = 'load';
    app.innerHTML = topBar() + `<main class="wrap"><section class="hero"><span class="pill">${G.phase === 'error' ? 'Problem' : 'Loading'}</span><h1>${esc(G.title)}</h1><p>${esc(G.loadMsg)}</p></section>
      ${G.phase === 'loading' ? `<div class="progress" style="max-width:600px;margin:0 auto"><i style="width:${Math.round(G.loadPct * 100)}%"></i></div>` : `<p style="text-align:center"><button class="btn" data-act="nav" data-v="home">Back</button></p>`}</main>`;
    syncRemote(); return;
  }
  const mode = S.console ? 'console' : 'show';
  if (!$('#stage') || app.dataset.mode !== mode) {
    app.dataset.mode = mode;
    app.innerHTML = mode === 'console'
      ? topBar() + `<div class="game"><div><div class="stagebox"><div id="stage" class="stage"></div></div><div class="awardbar" id="awardbar"></div>
      <p class="keys" style="margin-top:12px"><kbd>Space</kbd> next step · <kbd>1</kbd>–<kbd>9</kbd> point to player · <kbd>U</kbd> undo · <kbd>R</kbd> replay audio · <kbd>S</kbd> skip · <kbd>M</kbd> marker · <kbd>C</kbd> camera mark · <kbd>F</kbd> full screen · <kbd>H</kbd> hide controls</p></div>
      <aside class="host" id="host"></aside></div>`
      : `<div class="show" id="show"><div class="stagebox"><div id="stage" class="stage"></div></div><div class="showbar" id="showbar"></div></div>`;
    pushStage();
  }
  if (mode === 'console') fillConsole(); else fillShowbar();
  syncRemote();
}
function fillShowbar() {
  const bar = $('#showbar'); if (!bar) return;
  const n = (S.link && S.link.count) || 0;
  const needSound = G.items.some(i => i.kind === 'audio') && (!actx || actx.state !== 'running');
  bar.innerHTML = `<div class="sb-left">${n ? `<span class="sb-ok"><span class="r-dot connected"></span>Phone remote connected</span>` : `<button class="btn y sm" data-act="linkmodal">Connect your phone · PIN ${esc(PIN)}</button>`}
      ${needSound ? '<span class="sb-warn">Click this screen once so the sound can play</span>' : ''}</div>
    ${G.phase === 'end' ? `<div class="sb-mid"><button class="btn y sm" data-act="dl" ${G.zip ? '' : 'disabled'}>Download zip again</button><button class="btn w sm" data-act="again">Play again</button><button class="btn w sm" data-act="nav" data-v="home">New game</button></div>`
      : `<span class="sb-keys"><kbd>Space</kbd> next · <kbd>1</kbd>–<kbd>9</kbd> point · <kbd>U</kbd> undo · <kbd>F</kbd> full screen</span>`}
    <div class="sb-right"><button class="btn w sm" data-act="console">Host controls here</button><button class="btn w sm" data-act="fs">Full screen</button>${G.phase === 'end' ? '' : '<button class="btn r sm" data-act="exitgame">Exit</button>'}</div>`;
  $('#show').classList.toggle('linked', n > 0);
}
let idleT = null;
document.addEventListener('mousemove', () => {
  const sh = $('#show'); if (!sh) return;
  sh.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => sh.classList.add('idle'), 2500);
});
document.addEventListener('pointerdown', () => { if (!SCREEN) { const c = audioCtx(); if (c.state !== 'running') c.resume().then(() => { if (G && S.view === 'game') renderGame(); }); } }, true);

function fillConsole() {
  const it = G.items[G.idx]; const nextIt = curNextItem();
  const ab = $('#awardbar');
  ab.innerHTML = G.players.map((p, i) => `<div class="pbtn" data-act="award" data-i="${i}" role="button" tabindex="0">${avHTML(p, gameURL(p.photoId), 'avatar')}<div><div class="nm">${esc(p.name)}</div><div class="key">key ${i + 1}</div></div><div class="sc">${p.score}</div>
    <button class="wrong" data-act="wrong" data-i="${i}">Wrong answer</button></div>`).join('');
  const peekIt = nextIt && nextIt.kind === 'image' && G.phase !== 'end' ? nextIt : null;
  const recent = G.events.slice(-40).reverse();
  $('#host').innerHTML = `
    <div class="marks"><button class="mark ${G.marks.camera ? 'set' : ''}" data-act="cam">Camera rolling<span>${G.marks.camera ? 'Marked ' + new Date(G.marks.camera).toLocaleTimeString() + ' · tap to re-mark' : 'Tap when you hit record (screen flashes)'}</span></button>
      <button class="mark ${G.marks.game ? 'set' : ''}" data-act="gamemark">Game started<span>${G.marks.game ? 'Marked ' + new Date(G.marks.game).toLocaleTimeString() : 'Tap when you actually begin'}</span></button></div>
    ${G.phase === 'end' ? `<div class="card"><h2 style="font-size:28px">Game over</h2><p>${G.zip ? 'Zip downloaded and saved to History.' : 'Building your export…'}</p>
      <div class="row"><button class="btn y" data-act="dl" ${G.zip ? '' : 'disabled'}>Download zip</button><button class="btn w" data-act="again">Play again</button><button class="btn w" data-act="nav" data-v="home">New game</button></div></div>` : `
    <div class="answer"><small>${G.phase === 'intro' ? 'First up' : G.phase === 'revealed' ? 'Up next' : 'Answer · round ' + (G.idx + 1) + ' of ' + G.items.length}</small>
      ${nextIt ? `<div class="a">${esc(nextIt.answer || nextIt.text)}</div>${nextIt.sub ? `<div class="s">${esc(nextIt.sub)}</div>` : ''}${nextIt.kind === 'text' && nextIt.answer ? `<div class="s">Q: ${esc(nextIt.text)}</div>` : ''}` : '<div class="a">That was the last one</div>'}
      ${peekIt ? `<div class="peek" data-act="peek" title="${peekIt.crop ? 'Click to move the zoom point' : ''}"><img src="${esc(gameURL(peekIt.mediaKey))}" alt="">${peekIt.crop ? `<span class="dot" style="left:${peekIt.crop.x * 100}%;top:${peekIt.crop.y * 100}%"></span>` : ''}</div>` : ''}
    </div>
    <button class="btn y big" data-act="main">${MAIN_LABELS()[G.phase]}</button>
    <div class="row"><button class="btn w sm" data-act="replay" ${it && it.kind === 'audio' && G.phase !== 'intro' ? '' : 'disabled'}>Replay audio</button>
      <button class="btn w sm" data-act="skip" ${G.phase === 'ready' || G.phase === 'shown' ? '' : 'disabled'}>Skip item</button>
      <button class="btn w sm" data-act="undo">Undo point</button><button class="btn w sm" data-act="marker">Add marker</button></div>
    ${G.timer ? `<div class="row"><b>Timer</b><button class="btn b sm" data-act="timer" data-sub="toggle">${G.timer.endsAt ? 'Pause' : 'Start'}</button><button class="btn w sm" data-act="timer" data-sub="plus">+15s</button><button class="btn w sm" data-act="timer" data-sub="reset">Reset</button></div>` : ''}
    <div class="row"><button class="btn b sm" data-act="console">Hide controls</button><button class="btn b sm" data-act="screen">Open player screen</button><button class="btn b sm" data-act="fs">Full-screen stage</button>
      <button class="btn r sm" data-act="endnow">End game now</button></div>`}
    <div class="card"><b>Timeline</b> <span class="muted">${G.marks.camera ? 'times from camera mark' : 'times from first event'}</span>
      <div class="log">${recent.map(e => `<div><time>${relTime(e.t, baseTime())}</time><span>${e.undone ? '<s>' : ''}${esc(e.text)}${e.undone ? '</s>' : ''}</span></div>`).join('') || '<p class="muted">Nothing yet.</p>'}</div></div>`;
}

/* ---------- phone remote link (laptop side) ---------- */
let PIN = '', LINK = null, syncT = null, lastThumbKey = null;
const AVS = {}; const THUMBS = new Map();
async function toDataURL(blob, max) {
  const u = URL.createObjectURL(blob);
  try {
    const img = await loadImg(u); const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .78);
  } finally { URL.revokeObjectURL(u); }
}
async function buildAvatars() { for (const p of S.players) if (p.photoId && !AVS[p.photoId]) { const b = await DB.get('blobs', p.photoId); if (b) try { AVS[p.photoId] = await toDataURL(b, 112); } catch (e) { } } }
async function sendAvatars() { await buildAvatars(); if (LINK) LINK.send({ t: 'avatars', map: AVS }); syncRemote(); }
function startLink() {
  if (!window.WAEWLink) return;
  LINK = WAEWLink.host(PIN, {
    onStatus: s => { const before = S.link && S.link.count; S.link = s; updateLinkUI(); if (s.count > (before || 0)) toast('Phone remote connected'); },
    onMessage: onRemote,
  });
  buildAvatars();
}
function linkState() { const l = S.link || {}; return l.count ? 'connected' : l.online ? 'connecting' : l.error ? 'lost' : 'connecting'; }
function linkButton() { return PIN ? `<button class="btn sm w linkbtn" data-act="linkmodal"><span class="r-dot ${linkState()}"></span>${S.link && S.link.count ? 'Phone connected' : 'Phone remote'} · PIN ${esc(PIN)}</button>` : ''; }
function updateLinkUI() {
  const b = $('.linkbtn'); if (b) b.outerHTML = linkButton();
  const st = $('#linkstatus'); if (st) st.innerHTML = linkStatusText();
  if (S.view === 'game' && G && app.dataset.mode === 'show') fillShowbar();
}
function linkStatusText() {
  const l = S.link || {};
  if (l.count) return `<span class="r-dot connected"></span> ${l.count} phone${l.count > 1 ? 's' : ''} connected`;
  if (l.error === 'unavailable-id') return '<span class="r-dot lost"></span> This PIN is already open in another tab or window. Close the other one.';
  if (l.error === 'link-library-missing') return '<span class="r-dot lost"></span> The link library did not load.';
  if (l.online) return '<span class="r-dot connecting"></span> Ready. Waiting for your phone…';
  if (l.error) return '<span class="r-dot lost"></span> Can\'t reach the link server yet. Check the internet. Retrying…';
  return '<span class="r-dot connecting"></span> Starting the link…';
}
function openLinkModal() {
  $('.modal')?.remove();
  const url = location.href.split('#')[0] + '#remote-' + PIN;
  let qr = '';
  try { const q = qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); } catch (e) { }
  const local = location.protocol === 'file:';
  const m = document.createElement('div'); m.className = 'modal'; m.dataset.act = 'closemodal';
  m.innerHTML = `<div class="card modal-card"><div class="row" style="justify-content:space-between"><h2 style="font-size:30px">Connect your phone</h2><button class="btn sm w" data-act="closemodal">Close</button></div>
    <div class="link-grid"><div class="qr">${qr}</div><div>
      <p><b>1.</b> Scan the code with your phone camera, or open this link on the phone:</p><p class="linkurl">${esc(url)}</p>
      <p><b>2.</b> If it asks, type the game PIN:</p><p class="bigpin">${esc(PIN.slice(0, 3))} ${esc(PIN.slice(3))}</p>
      <p id="linkstatus" class="linkstatus">${linkStatusText()}</p>
      <p class="muted">The PIN stays the same on this laptop, so the phone reconnects by itself. The laptop and phone both need internet.</p></div></div>
    ${local ? '<p class="warnbox"><b>This copy is opened from a file on the laptop, so your phone can\'t open it.</b> Put the folder online first (see "HOW TO USE", step 1), then open that online link on the laptop as well.</p>' : ''}</div>`;
  document.body.append(m);
}
function phoneGame() {
  const it = G.items[G.idx]; const nx = curNextItem();
  const peek = nx && nx.kind === 'image' && G.phase !== 'end' ? nx : null;
  const onScreen = { intro: 'Title card', ready: G.roundCards ? `"Round ${G.idx + 1}" card` : 'The question', shown: it && it.kind === 'audio' ? 'Listen! (audio playing)' : 'The question', revealed: 'The answer', end: 'The winner' }[G.phase];
  return {
    phase: G.phase, title: G.title, round: G.idx + 1, total: G.items.length, mainLabel: MAIN_LABELS()[G.phase] || '', onScreen,
    answerLabel: G.phase === 'intro' ? 'First up' : G.phase === 'revealed' ? (nx ? 'Up next' : 'Last one done') : hasAnswer(nx) ? `Answer · round ${G.idx + 1} of ${G.items.length}` : `On screen · card ${G.idx + 1} of ${G.items.length}`,
    answer: nx ? (nx.answer || nx.text) : 'That was the last one', sub: nx ? nx.sub || '' : '', question: nx && nx.kind === 'text' && nx.answer ? nx.text : '',
    thumbKey: peek ? peek.mediaKey : null, crop: peek ? peek.crop : null,
    players: G.players.map(p => ({ name: p.name, color: p.color, score: p.score, av: p.photoId })),
    marks: { camera: G.marks.camera ? new Date(G.marks.camera).toLocaleTimeString() : '', game: G.marks.game ? new Date(G.marks.game).toLocaleTimeString() : '' },
    canSkip: G.phase === 'ready' || G.phase === 'shown', canReplay: !!(it && it.kind === 'audio' && G.phase !== 'intro' && G.phase !== 'end'),
    timer: timerView(), hasTimer: !!G.timer,
    recent: G.events.slice(-4).reverse().map(e => ({ time: relTime(e.t, baseTime()), text: (e.undone ? '(undone) ' : '') + e.text })), saved: !!G.saved,
  };
}
function remoteMsg() {
  const base = { t: 'state' };
  if (G && (G.phase === 'loading' || G.phase === 'error')) return { ...base, view: G.phase, title: G.title, loadMsg: G.loadMsg, loadPct: G.loadPct };
  if (G) return { ...base, view: 'game', game: phoneGame() };
  return {
    ...base, view: 'lobby', catalog: {
      formats: FORMATS.map(f => ({ id: f.id, g: f.g, title: f.title, c: f.c, opts: f.opts || [], zoomable: !!f.zoomable, scoring: scoring(f), timer: f.timer || 0, text: f.type === 'text' })),
      packs: S.packs.map(p => ({ id: p.id, title: p.title, mode: p.mode, n: p.items.length })),
      players: S.players.map(p => ({ id: p.id, name: p.name, color: p.color, av: p.photoId })),
    },
  };
}
async function thumbFor(key) {
  if (THUMBS.has(key)) return THUMBS.get(key);
  const m = G && G.media.get(key); if (!m) return null;
  let data = null;
  try { data = m.blob ? await toDataURL(m.blob, 640) : null; } catch (e) { }
  if (data) THUMBS.set(key, data); return data;
}
function syncRemote() {
  if (!LINK || !LINK.count) return;
  clearTimeout(syncT);
  syncT = setTimeout(async () => {
    const msg = remoteMsg(); LINK.send(msg);
    const k = msg.game && msg.game.thumbKey;
    if (k && k !== lastThumbKey) { const d = await thumbFor(k); if (d) { lastThumbKey = k; LINK.send({ t: 'thumb', key: k, data: d }); } }
  }, 30);
}
async function onRemote(m, rid) {
  if (!m || !m.t) return;
  if (m.t === 'ping') return LINK.sendTo(rid, { t: 'pong' });
  if (m.t === 'hello') {
    LINK.sendTo(rid, { t: 'avatars', map: AVS }); const msg = remoteMsg(); LINK.sendTo(rid, msg);
    const k = msg.game && msg.game.thumbKey; if (k) { const d = await thumbFor(k); if (d) LINK.sendTo(rid, { t: 'thumb', key: k, data: d }); }
    return;
  }
  if (m.t === 'start') {
    if (G && !['end', 'error'].includes(G.phase)) return;
    const c = m.setup || {};
    if (c.pack ? !S.packs.some(p => p.id === c.pack) : !FORMATS.some(f => f.id === c.fmt)) return;
    $('.modal')?.remove();
    openSetup(c.fmt, c.pack);
    const su = S.setup; su.count = +c.count || 10; su.points = +c.points || 1; su.zoom = !!c.zoom; Object.assign(su.o, c.o || {});
    if (c.timer != null) su.timer = +c.timer || 0; su.keepScore = !!c.keepScore;
    su.players = [...(c.players || []).map(id => S.players.find(p => p.id === id)).filter(Boolean).map(p => ({ ...p })),
      ...(c.guests || []).map((n, i) => ({ id: 'g' + uid(), name: String(n).slice(0, 40), guest: true, color: PCOLORS[(i + 5) % PCOLORS.length] }))];
    G = null; return startGame();
  }
  if (m.t !== 'cmd') return;
  const a = m.a;
  if (a === 'exit') { if (G && !['end', 'error'].includes(G.phase)) return; stopAudio(); G = null; S.view = 'home'; render(); return; }
  if (!G || G.phase === 'loading' || G.phase === 'error') return;
  if (S.view !== 'game') { S.view = 'game'; render(); }
  if (a === 'main') { if (G.phase !== 'end') mainAction(); }
  else if (a === 'award') award(+m.i);
  else if (a === 'wrong') wrong(+m.i);
  else if (a === 'undo') undo();
  else if (a === 'skip') skip();
  else if (a === 'marker') marker();
  else if (a === 'cam') markCamera();
  else if (a === 'gamemark') markGame();
  else if (a === 'replay') { const it = G.items[G.idx]; if (it && it.kind === 'audio' && G.phase !== 'intro') { playClip(it); log('replay', 'Audio replayed'); pushStage(); renderGame(); } }
  else if (a === 'endnow') { if (G.phase !== 'end') finish(); }
  else if (a === 'peek') setPeek(+m.x, +m.y);
  else if (a === 'timer') timerCmd(m.sub);
  else if (a === 'again') { if (G.phase === 'end') { G = null; startGame(); } }
}

/* ================= EVENTS ================= */
async function savePlayers() { await DB.put('kv', 'players', S.players); sendAvatars(); }
async function savePacks() { await DB.put('kv', 'packs', S.packs); syncRemote(); }
const curPack = () => S.packs.find(x => x.id === S.packId);

function openSetup(fmtId, packId) {
  let fmt, title;
  if (packId) { const p = S.packs.find(x => x.id === packId); fmt = { type: 'pack', zoomable: p.mode !== 'audio', noScore: false }; title = p.title; }
  else { fmt = FORMATS.find(f => f.id === fmtId); title = fmt.title; }
  const prevPlayers = S.setup?.players?.filter(p => !p.guest && S.players.some(x => x.id === p.id)) || [];
  S.setup = {
    fmt, packId, packMode: packId ? S.packs.find(x => x.id === packId).mode : null, title, count: 10, points: 1, autoReveal: true,
    zoom: fmt.id === 'hair', zoomLevel: 2.6, timer: fmt.timer || 0, keepScore: false, roundCards: scoring(fmt), o: Object.fromEntries((fmt.opts || []).map(o => [o.key, o.def])),
    players: prevPlayers.length ? prevPlayers : S.players.slice(0, 4).map(p => ({ ...p })),
  };
  S.view = 'setup'; render(); scrollTo(0, 0);
}

document.addEventListener('click', async e => {
  if (SCREEN) return;
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act;
  if (el.tagName === 'INPUT') return; // file inputs handled on change
  if (ADMIN_ACTS.has(a) && !S.admin) return toast('Only admins can do that. Use the Admin button in the top bar.');
  if (a === 'admin') { if (S.admin) { S.admin = false; try { sessionStorage.removeItem('waew-admin'); } catch (e) { } document.body.classList.remove('admin'); render(); toast('Admin mode off'); } else openAdminModal(); return; }
  if (a === 'nav') { stopAudio(); S.view = el.dataset.v; render(); scrollTo(0, 0); }
  else if (a === 'setup') openSetup(el.dataset.fmt, el.dataset.pack);
  else if (a === 'opt') {
    const k = el.dataset.k, v = el.dataset.v, su = S.setup;
    if (k.startsWith('o.')) su.o[k.slice(2)] = v;
    else if (['zoom', 'roundCards', 'autoReveal', 'keepScore'].includes(k)) su[k] = v === '1';
    else su[k] = +v;
    render();
  }
  else if (a === 'toggleP') {
    const su = S.setup, id = el.dataset.id, i = su.players.findIndex(p => p.id === id);
    if (i > -1) su.players.splice(i, 1); else su.players.push({ ...S.players.find(p => p.id === id) });
    render();
  }
  else if (a === 'dropGuest') { S.setup.players = S.setup.players.filter(p => p.id !== el.dataset.id); render(); }
  else if (a === 'start') { audioCtx().resume(); startGame(); }
  else if (a === 'delplayer') { if (!el.dataset.confirm) { el.dataset.confirm = 1; el.textContent = 'Sure?'; return; } S.players = S.players.filter(p => p.id !== el.dataset.id); await savePlayers(); render(); }
  else if (a === 'newpack') {
    const p = { id: uid(), title: el.dataset.t, mode: el.dataset.m, items: [] };
    S.packs.push(p); await savePacks(); S.packId = p.id; S.view = 'pack'; render(); scrollTo(0, 0);
  }
  else if (a === 'editpack') { S.packId = el.dataset.id; await preloadPackThumbs(curPack()); S.view = 'pack'; render(); }
  else if (a === 'delpack') {
    if (!el.dataset.confirm) { el.dataset.confirm = 1; el.textContent = 'Tap again to delete'; return; }
    const p = curPack(); for (const it of p.items) { if (it.mediaId) DB.del('blobs', it.mediaId); if (it.revealId) DB.del('blobs', it.revealId); }
    S.packs = S.packs.filter(x => x !== p); await savePacks(); S.view = 'library'; render();
  }
  else if (a === 'delitem') {
    const p = curPack(), id = el.closest('[data-item]').dataset.item, it = p.items.find(x => x.id === id);
    if (it.mediaId) DB.del('blobs', it.mediaId); if (it.revealId) DB.del('blobs', it.revealId);
    p.items = p.items.filter(x => x !== it); await savePacks(); render();
  }
  else if (a === 'preview' || a === 'oneSec') {
    const p = curPack(), it = p.items.find(x => x.id === el.closest('[data-item]').dataset.item);
    if (a === 'oneSec') { it.end = Math.round(((+it.start || 0) + 1) * 10) / 10; await savePacks(); render(); return; }
    const b = await DB.get('blobs', it.mediaId); if (!b) return;
    try {
      const buf = await audioCtx().decodeAudioData(await b.arrayBuffer()); stopAudio();
      const s = audioCtx().createBufferSource(); s.buffer = buf; s.connect(audioCtx().destination);
      const st = +it.start || 0, en = it.end ? +it.end : buf.duration; s.start(0, st, Math.max(.05, en - st)); playingSrc = s;
    } catch (err) { toast('Could not play this file'); }
  }
  else if (a === 'editlist') { S.listKey = el.dataset.k; S.view = 'list'; render(); scrollTo(0, 0); }
  else if (a === 'savelist') { S.lists[S.listKey] = $('[data-listtext]').value; await DB.put('kv', 'lists', S.lists); toast('Saved'); S.view = 'library'; render(); }
  else if (a === 'resetlist') { delete S.lists[S.listKey]; await DB.put('kv', 'lists', S.lists); render(); toast('Back to the default list'); }
  else if (a === 'dlhist') { const r = await DB.get('sessions', el.dataset.id); if (r) download(r.zip, r.name || 'game.zip'); }
  else if (a === 'delhist') { if (!el.dataset.confirm) { el.dataset.confirm = 1; el.textContent = 'Sure?'; return; } await DB.del('sessions', el.dataset.id); historyView(); }
  else if (a === 'linkmodal') openLinkModal();
  else if (a === 'closemodal') { if (e.target === el || el.tagName === 'BUTTON') $('.modal')?.remove(); }
  // game
  else if (!G) return;
  else if (a === 'main') mainAction();
  else if (a === 'award') { if (e.target.closest('.wrong')) return; award(+el.dataset.i); }
  else if (a === 'wrong') wrong(+el.dataset.i);
  else if (a === 'undo') undo();
  else if (a === 'skip') skip();
  else if (a === 'marker') marker();
  else if (a === 'replay') { const it = G.items[G.idx]; if (it && it.kind === 'audio') { playClip(it); log('replay', 'Audio replayed'); pushStage(); renderGame(); } }
  else if (a === 'cam') markCamera();
  else if (a === 'gamemark') markGame();
  else if (a === 'screen') openScreen();
  else if (a === 'fs') toggleFS();
  else if (a === 'console') { S.console = !S.console; renderGame(); }
  else if (a === 'timer') timerCmd(el.dataset.sub);
  else if (a === 'exitgame') { if (!el.dataset.confirm) { el.dataset.confirm = 1; el.textContent = 'Tap again to leave'; return; } stopAudio(); G = null; S.view = 'home'; render(); }
  else if (a === 'endnow') { if (!el.dataset.confirm) { el.dataset.confirm = 1; el.textContent = 'Tap again to end'; return; } finish(); }
  else if (a === 'dl') { if (G.zip) download(G.zip, G.zipName); }
  else if (a === 'again') { const su = S.setup; G = null; S.setup = su; startGame(); }
  else if (a === 'peek') { const r = el.getBoundingClientRect(); setPeek((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }

});
// keep the playing-indicator in sync
setInterval(() => { if (G && S.view === 'game' && G.phase === 'shown') { const el = $('#stage'); if (el && el.classList.contains('playing') !== !!playingSrc) pushStage(); } }, 300);

document.addEventListener('submit', async e => {
  const f = e.target; e.preventDefault();
  if (f.dataset.form === 'admin') {
    if (f.pw.value === (window.WAEW_CONFIG || {}).adminPassword) { S.admin = true; try { sessionStorage.setItem('waew-admin', '1'); } catch (er) { } document.body.classList.add('admin'); $('.modal')?.remove(); render(); toast('Admin mode on'); }
    else { f.pw.value = ''; toast('Wrong password'); }
    return;
  }
  if (f.dataset.form === 'addplayer') {
    const name = f.name.value.trim(); if (!name) return;
    const p = { id: uid(), name, color: PCOLORS[S.players.length % PCOLORS.length] };
    const file = f.photo.files[0];
    if (file) { const b = await squarePhoto(file); p.photoId = 'ph_' + p.id; await DB.put('blobs', p.photoId, b); urlForBlob(p.photoId, b); }
    S.players.push(p); await savePlayers(); render();
  }
  if (f.dataset.form === 'guest') {
    const name = f.g.value.trim(); if (!name) return;
    S.setup.players.push({ id: 'g' + uid(), name, guest: true, color: PCOLORS[(S.setup.players.length + 3) % PCOLORS.length] }); render();
  }
});

document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.act === 'photo') {
    const p = S.players.find(x => x.id === el.dataset.id); const b = await squarePhoto(el.files[0]);
    p.photoId = 'ph_' + p.id + uid(); await DB.put('blobs', p.photoId, b); urlForBlob(p.photoId, b); await savePlayers(); render();
  }
  if (el.dataset.act === 'upload') { await addFiles([...el.files]); }
  if (el.dataset.act === 'reveal') {
    const p = curPack(), it = p.items.find(x => x.id === el.closest('[data-item]').dataset.item);
    const id = 'b' + uid(); await DB.put('blobs', id, el.files[0]); urlForBlob(id, el.files[0]); it.revealId = id; await savePacks(); render();
  }
  if (el.dataset.pbind) { const p = curPack(); p[el.dataset.pbind] = el.value; await savePacks(); if (el.dataset.pbind === 'mode') render(); }
  if (el.dataset.ibind) {
    const p = curPack(), it = p.items.find(x => x.id === el.closest('[data-item]').dataset.item);
    const k = el.dataset.ibind; it[k] = (k === 'start' || k === 'end') ? (el.value === '' ? null : +el.value) : el.value; await savePacks();
  }
});
document.addEventListener('input', e => { if (e.target.dataset.bind && S.setup) S.setup[e.target.dataset.bind] = e.target.value; });

async function addFiles(files) {
  const p = curPack(); if (!p) return;
  const base = n => n.replace(/\.[^.]+$/, '');
  const isRev = n => /[ _-](reveal|full|answer)$/i.test(base(n));
  const clean = n => base(n).replace(/[ _-](reveal|full|answer)$/i, '').replace(/[_]+/g, ' ').trim();
  const main = files.filter(f => !isRev(f.name) && !(p.mode === 'audio' && f.type.startsWith('image')));
  const revs = files.filter(f => !main.includes(f));
  toast(`Adding ${files.length} file${files.length > 1 ? 's' : ''}…`);
  for (const f of main) {
    const id = 'b' + uid(); await DB.put('blobs', id, f); urlForBlob(id, f);
    p.items.push({ id: uid(), answer: clean(f.name), note: '', mediaId: id, mediaType: f.type, start: 0, end: null });
  }
  for (const f of revs) {
    const it = p.items.find(x => x.answer.toLowerCase() === clean(f.name).toLowerCase());
    const id = 'b' + uid(); await DB.put('blobs', id, f); urlForBlob(id, f);
    if (it) it.revealId = id;
    else p.items.push({ id: uid(), answer: clean(f.name), note: '', mediaId: p.mode === 'audio' ? null : id, revealId: p.mode === 'audio' ? id : null, mediaType: f.type });
  }
  await savePacks(); render();
}
document.addEventListener('dragover', e => { const d = e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.add('over'); } });
document.addEventListener('dragleave', e => { const d = e.target.closest('[data-drop]'); if (d) d.classList.remove('over'); });
document.addEventListener('drop', e => { const d = e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.remove('over'); addFiles([...e.dataTransfer.files]); } });

document.addEventListener('keydown', e => {
  if (SCREEN || S.view !== 'game' || !G || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') { e.preventDefault(); if (G.phase !== 'end') mainAction(); }
  else if (/^[1-9]$/.test(k)) award(+k - 1);
  else if (k === 'u') undo();
  else if (k === 'm') marker();
  else if (k === 's') skip();
  else if (k === 'c') markCamera();
  else if (k === 'g') markGame();
  else if (k === 'r') { const it = G.items[G.idx]; if (it && it.kind === 'audio' && G.phase !== 'intro') { playClip(it); pushStage(); } }
  else if (k === 'f') toggleFS();
  else if (k === 'h') { S.console = !S.console; renderGame(); }
  else if (k === 't') timerCmd('toggle');
});
window.addEventListener('beforeunload', e => { if (G && G.phase !== 'end' && G.phase !== 'error' && G.events.length) { e.preventDefault(); e.returnValue = ''; } });

/* ================= boot ================= */
// The team roster (team.js) is added to the players on every laptop automatically.
async function seedTeam() {
  let changed = false;
  for (const t of (window.WAEW_TEAM || [])) {
    let p = S.players.find(x => x.name.toLowerCase() === t.name.toLowerCase());
    if (!p) { p = { id: uid(), name: t.name, color: PCOLORS[S.players.length % PCOLORS.length], team: true }; S.players.push(p); changed = true; }
    if (t.photo && !p.teamPhoto) {
      const b = await (await fetch(t.photo)).blob(); p.photoId = 'ph_' + p.id + uid(); p.teamPhoto = true;
      await DB.put('blobs', p.photoId, b); changed = true;
    }
  }
  if (changed) await DB.put('kv', 'players', S.players);
}
(async () => {
  if (SCREEN) return;
  await DB.open();
  S.players = (await DB.get('kv', 'players')) || [];
  S.packs = (await DB.get('kv', 'packs')) || [];
  S.lists = (await DB.get('kv', 'lists')) || {};
  USED = (await DB.get('kv', 'used')) || {};
  try { S.admin = sessionStorage.getItem('waew-admin') === '1'; } catch (e) { }
  document.body.classList.toggle('admin', !!S.admin);
  await seedTeam();
  for (const p of S.players) await blobURL(p.photoId);
  PIN = (await DB.get('kv', 'pin')) || String(Math.floor(100000 + Math.random() * 900000));
  await DB.put('kv', 'pin', PIN);
  render();
  startLink();
  if (!DB.db) toast('Heads up: this browser is not saving data. Use Chrome.');
})();
}
}
