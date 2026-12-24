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
const listText = k => D[k] ?? '';
const parseList = k => {
  const seen = new Set();
  return listText(k).split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//')).map(l => {
    const m = l.match(/^([123])\s*\|\s*/); const r = (m ? l.slice(m[0].length) : l).split(/\s*::\s*/); r.lvl = m ? +m[1] : 0; return r;
  }).filter(r => { const key = r[0].toLowerCase(); if (!key || seen.has(key)) return false; seen.add(key); return true; });
};
// every row carries a difficulty: 1 easy, 2 medium, 3 hard (lines start with "1| ", "2| " or "3| "; no prefix = the list's default)
const flagRows = (k, def) => parseList(k).map(r => ({ wiki: 'Flag of ' + r[0], answer: r[0].replace(/^the /, '').replace(/ \(country\)$/, ''), lvl: r.lvl || def }));
const peopleRows = k => parseList(k).map(r => ({ wiki: r[0], answer: r[1] || r[0], lvl: r.lvl || 2 }));
const wikiRows = k => parseList(k).map(r => ({ wiki: r[0], answer: r[1] || r[0], sub: r[2], lvl: r.lvl || 2 }));
// checked image library (data/images.js): [level, answer, file, extra]. When a set exists there, the game uses it instead of Wikipedia.
const IMG = () => window.WAEW_IMG || {};
const imgRows = set => (IMG()[set] || []).map(([lvl, answer, file, sub, tag, focus]) => ({ wiki: file, img: file, answer, sub, lvl, tag, focus }));
const hasImg = set => (IMG()[set] || []).length > 0;
const stored = (set, fallback) => hasImg(set) ? imgRows(set) : fallback();
const LOGO_FILE = /\.svg$|logo|symbol|emblem|icon|badge|crest|wordmark|monogram|coat_of_arms/i;

const TOPIC = { key: 'topic', label: 'Topic', def: 'all', ch: [['all', 'Everything'], ['general', 'General'], ['movies', 'Movies & TV']] };
const topicRows = (gen, mov, t) => [...(t !== 'movies' ? parseList(gen) : []), ...(t !== 'general' ? parseList(mov) : [])];
const EMOJI_SET = { key: 'set', label: 'Which', def: 'movies', ch: [['movies', 'Movies'], ['tv', 'TV shows'], ['all', 'Both']] };
const MOVIE_SET = { key: 'set', label: 'Which', def: 'all', ch: [['all', 'All movies'], ['newest', 'New (2024 on)'], ['anim', 'Animated'], ['old', 'Before 2000'], ['tv', 'TV shows']] };
const movieRows = (k, set) => imgRows(k).filter(r => { const t = (r.tag || '').split(' '); return set === 'tv' ? t.includes('tv') : !t.includes('tv') && (!set || set === 'all' || t.includes(set)); });
const GENRES = [['all', 'Mix (all genres)'], ['pop', 'Pop'], ['rap', 'Rap'], ['hiphop', 'Hip-hop classics'], ['rnb', 'R&B'], ['afro', 'Afrobeats'], ['country', 'Country'], ['metal', 'Rock & metal'], ['arab', 'Arabic']];
const MUSIC_GENRE = { key: 'genre', label: 'Genre', def: 'all', ch: GENRES };
const LYRIC_GENRE = { key: 'genre', label: 'Genre', def: 'all', ch: GENRES.filter(c => c[0] !== 'arab') };
const CLIP_LEN = { key: 'len', label: 'Clip length', def: '5', ch: [['1', '1 second'], ['3', '3 seconds'], ['5', '5 seconds'], ['15', '15 seconds'], ['30', 'Full clip (30 s)']] };
const FORMATS = [
  // tier lists: one thing at a time, the host puts it in S, A, B, C or D and the TV builds the list
  { id: 'tierfun', g: 'Tier lists', title: 'Random tier list', blurb: 'A surprise topic every game: excuses for being late, WhatsApp messages, things mums say… Argue, then rank it.', type: 'text', c: 'c4', scoring: false, tier: true,
    label: 'Where does this go?', textRows: async () => { const all = WAEW_DATA.tierTopics || []; const [tp] = await pickFresh('tierTopic', all, 1, x => x.t); if (tp) markUsed('tierTopic', [tp.t]);
      const rows = tp ? tp.items.map(x => Object.assign([x], { lvl: 2 })) : []; rows.title = tp ? 'Tier list: ' + tp.t : ''; return rows; } },
  { id: 'tieralbums', g: 'Tier lists', title: 'Tier list: albums', blurb: 'Album covers come up one by one. Put each in S, A, B, C or D. The TV builds the tier list.', type: 'wiki', c: 'c0', scoring: false, tier: true,
    opts: [MUSIC_GENRE], rows: o => albumCoverRows(o.genre) },
  { id: 'tiermusic', g: 'Tier lists', title: 'Tier list: songs', blurb: 'Songs come up one by one. Put each in S, A, B, C or D. The TV builds the tier list.', type: 'text', c: 'c3', scoring: false, tier: true,
    opts: [MUSIC_GENRE], label: 'Tier it', textRows: o => songRows(o.genre) },
  { id: 'mtier', g: 'Tier lists', title: 'Tier list: movies & shows', blurb: 'Posters come up one by one. Argue, then put each one in S, A, B, C or D. The TV builds the tier list.', type: 'wiki', c: 'c1', scoring: false, tier: true,
    opts: [MOVIE_SET], rows: o => movieRows('moviePoster', o.set) },
  { id: 'tiercars', g: 'Tier lists', title: 'Tier list: car brands', blurb: 'Car logos come up one by one. Put each one in S, A, B, C or D. The TV builds the tier list.', type: 'wiki', c: 'c2', scoring: false, tier: true,
    opts: [{ key: 'which', label: 'Which', def: 'all', ch: [['all', 'All brands'], ['lux', 'Luxury & supercars'], ['day', 'Everyday cars']] }],
    rows: o => imgRows('cars').filter(r => !o.which || o.which === 'all' || r.tag === o.which) },
  { id: 'tiermarvel', g: 'Tier lists', title: 'Tier list: Marvel characters', blurb: 'Characters come up one by one. Put each one in S, A, B, C or D. The TV builds the tier list.', type: 'wiki', c: 'c3', scoring: false, tier: true,
    opts: [{ key: 'who', label: 'Who', def: 'all', ch: [['all', 'All of Marvel'], ['doom', 'Avengers: Doomsday cast']] }],
    rows: o => imgRows('marvel').filter(r => o.who === 'all' || r.tag === 'doom') },
  // photo games (checked images stored with the site)
  { id: 'flag', g: 'Photo games', title: 'Guess the flag', blurb: 'Country flags, plus states, regions and old flags.', type: 'wiki', c: 'c1',
    opts: [{ key: 'set', label: 'Which flags', def: 'countries', ch: [['countries', 'Countries'], ['more', 'States & old flags'], ['all', 'Everything']] }], zoomable: true,
    rows: o => {
      const c = hasImg('flags') ? imgRows('flags') : [...flagRows('flagsEasy', 1), ...flagRows('flagsHard', 3)];
      const m = hasImg('flagsMore') ? imgRows('flagsMore') : wikiRows('flagsMore');
      return o.set === 'more' ? m : o.set === 'all' ? [...c, ...m] : c;
    } },
  { id: 'who', g: 'Photo games', title: 'Guess who', blurb: 'Photos of famous people. Zoom in first for a harder round.', type: 'wiki', c: 'c2', zoomable: true,
    opts: [{ key: 'cat', label: 'Who', def: 'celebs', ch: [['celebs', 'Celebrities'], ['arabStars', 'Arab stars'], ['footballers', 'Footballers'], ['all', 'Everyone']] }],
    rows: o => { const p = k => stored(k, () => peopleRows(k)); return o.cat === 'all' ? [...p('celebs'), ...p('arabStars'), ...p('footballers')] : p(o.cat); } },
  { id: 'hair', g: 'Photo games', title: 'Guess the footballer from the hair', blurb: 'Starts zoomed on the hair, reveal zooms out to the full photo.', type: 'wiki', c: 'c0', zoomable: true, zoomOn: true, zoom: { x: .5, y: .2, z: 2.6 },
    rows: () => stored('footballers', () => peopleRows('footballers')) },
  { id: 'food', g: 'Photo games', title: 'Guess the country from the food', blurb: 'Dish photos, the country is the answer.', type: 'wiki', c: 'c3', zoomable: true,
    rows: () => stored('food', () => wikiRows('food')) },
  { id: 'landmark', g: 'Photo games', title: 'Guess the place', blurb: 'Famous landmarks. Say the city or country.', type: 'wiki', c: 'c1', zoomable: true,
    rows: () => stored('landmarks', () => wikiRows('landmarks')) },
  { id: 'logo', g: 'Photo games', title: 'Guess the logo', blurb: 'Clean brand logos, no names. Zoom in to make it harder.', type: 'wiki', c: 'c4', zoomable: true, fileFilter: LOGO_FILE,
    rows: () => stored('logos', () => wikiRows('logos')) },
  { id: 'club', g: 'Photo games', title: 'Guess the football club', blurb: 'Club crests, mostly the big European clubs.', type: 'wiki', c: 'c2', zoomable: true, fileFilter: LOGO_FILE,
    rows: () => stored('clubs', () => wikiRows('clubs')) },
  // Marvel
  { id: 'marvelwho', g: 'Marvel', title: 'Guess the Marvel character', blurb: 'An actor comes up. Name the Marvel character they play.', type: 'wiki', c: 'c2', zoomable: true,
    opts: [{ key: 'who', label: 'Who', def: 'all', ch: [['all', 'All of Marvel'], ['doom', 'Avengers: Doomsday cast']] }],
    rows: o => imgRows('marvel').filter(r => o.who !== 'doom' || r.tag === 'doom') },
  { id: 'marvelposter', g: 'Marvel', title: 'Guess the Marvel film from the poster', blurb: 'Starts zoomed in so the title is hidden. Reveal shows the whole poster.', type: 'wiki', c: 'c1', zoomable: true, zoomOn: true, focusBand: [.2, .7],
    rows: () => imgRows('marvelPoster') },
  { id: 'marvelframe', g: 'Marvel', title: 'Guess the Marvel film from the frame', blurb: 'A frame from the film. Turn on zoom to make it harder.', type: 'wiki', c: 'c3', zoomable: true,
    rows: () => imgRows('marvelScene') },
  { id: 'marvelquote', g: 'Marvel', title: 'Who said it?', blurb: 'A famous Marvel line. Name the character.', type: 'text', c: 'c4', list: 'marvelQuotes', label: 'Who said it?' },
  { id: 'marvelemoji', g: 'Marvel', title: 'Emoji Marvel', blurb: 'Emoji clues for heroes, villains and films.', type: 'text', c: 'c0', list: 'marvelEmoji', emoji: true, label: 'Guess the Marvel character or film' },
  { id: 'marveltrivia', g: 'Marvel', title: 'Marvel quiz', blurb: 'Quick Marvel questions, from easy to proper fan level.', type: 'text', c: 'c2', list: 'marvelTrivia', label: 'Marvel question' },
  { id: 'marveldraft', g: 'Marvel', title: 'Draft your Marvel team', blurb: 'Draft heroes to beat a villain, then argue whose team wins.', type: 'text', c: 'c1', list: 'marvelDraft', label: 'Draft', scoring: false, timer: 60 },
  { id: 'marvelvs', g: 'Marvel', title: 'Who would win?', blurb: 'Two Marvel characters, one fight. Pick a side and argue it.', type: 'text', c: 'c3', list: 'marvelVs', label: 'Who would win?', scoring: false, timer: 30 },
  { id: 'marvelhot', g: 'Marvel', title: 'Marvel hot takes', blurb: 'Marvel opinions to argue about on the couch.', type: 'text', c: 'c4', list: 'marvelHot', label: 'Hot take', scoring: false },
  // movies (posters, stills and cast photos from TMDB, stored with the site)
  { id: 'mposter', g: 'Movies', title: 'Guess the movie from the poster', blurb: 'Starts zoomed in on the poster, so the title is hidden. Reveal shows the whole poster.', type: 'wiki', c: 'c1', zoomable: true, zoomOn: true, focusBand: [.2, .7],
    opts: [MOVIE_SET], rows: o => movieRows('moviePoster', o.set) },
  { id: 'mscene', g: 'Movies', title: 'Guess the movie from the frame', blurb: 'One frame from the film. Turn on zoom to make it harder.', type: 'wiki', c: 'c3', zoomable: true,
    opts: [MOVIE_SET], rows: o => movieRows('movieScene', o.set) },
  { id: 'mcast', g: 'Movies', title: 'Guess the movie from the cast', blurb: 'Four of the main actors come up. Name the film they were all in.', type: 'wiki', c: 'c4',
    opts: [MOVIE_SET], rows: o => movieRows('movieCast', o.set) },
  { id: 'mtheme', g: 'Movies', title: 'Guess the movie from the music', blurb: 'The laptop plays a famous theme or song from a film or show. Name the film.', type: 'text', c: 'c0',
    opts: [CLIP_LEN], label: 'Which film is this from?', cardText: '🎬', textRows: () => themeRows(),
    prepare: (items, su, g, want) => clipItems(items, su, g, want), prepareFail: "Couldn't load the music clips. Check the laptop's internet and try again." },
  { id: 'movie', g: 'Movies', title: 'Emoji movies & shows', blurb: 'The film or show in emojis. Name it.', type: 'text', c: 'c2', emoji: true,
    opts: [EMOJI_SET], label: o => o.set === 'tv' ? 'Guess the TV show' : o.set === 'all' ? 'Guess the movie or show' : 'Guess the movie',
    textRows: o => [...(o.set !== 'tv' ? [...parseList('movieEmoji'), ...parseList('movieEmojiNew')] : []), ...(o.set !== 'movies' ? parseList('tvEmoji') : [])] },
  { id: 'mquote', g: 'Movies', title: 'Movie & TV quotes', blurb: 'A famous line. Name the movie or show it\'s from.', type: 'text', c: 'c0', list: 'movieQuotes', label: 'Which movie or show?' },
  { id: 'mrate', g: 'Movies', title: 'Rate it: movies & shows', blurb: 'A poster comes up. Rate it out of 10, or call it overrated or underrated.', type: 'wiki', c: 'c3', scoring: false, instant: true,
    opts: [{ key: 'mode', label: 'How', def: 'rate', ch: [['rate', 'Out of 10'], ['over', 'Overrated or underrated']] }, MOVIE_SET],
    ask: o => o.mode === 'over' ? 'Overrated or underrated?' : 'Rate it out of 10', rows: o => movieRows('moviePoster', o.set) },
  { id: 'mhot', g: 'Movies', title: 'Movie & TV hot takes', blurb: 'Hot takes about films and shows to argue about.', type: 'text', c: 'c4', list: 'movieHotTakes', label: 'Hot take', scoring: false },
  { id: 'mwyr', g: 'Movies', title: 'Movie & TV would you rather', blurb: 'Would you rather, film and TV edition.', type: 'text', c: 'c2', list: 'movieWyr', label: 'Would you rather', scoring: false },
  // quiz cards
  // music
  { id: 'songplay', g: 'Music', title: 'Guess the song', blurb: 'The laptop plays a clip of the song, from 1 second to 30. Players name it. Pick a genre or mix them all.', type: 'text', c: 'c1',
    opts: [MUSIC_GENRE, { key: 'clue', label: 'Clue', def: 'clip', ch: [['clip', 'Laptop plays the clip'], ['speaker', 'You play it on your speaker'], ['emoji', 'Emoji clue on the TV']] }, CLIP_LEN],
    label: o => o.clue === 'emoji' ? 'Guess the song' : 'Name the song when you hear it', emoji: true,
    cardText: o => o.clue === 'emoji' ? null : '🎧', hostNote: o => o.clue === 'speaker' ? 'Play this song on the speaker now, then reveal' : '',
    textRows: o => o.clue === 'emoji' ? parseList('songEmoji') : songPool(o),
    prepare: (items, su, g, want) => su.o.clue === 'clip' ? clipItems(items, su, g, want) : items, prepareFail: "Couldn't load the song clips. Check the laptop's internet and try again." },
  { id: 'albumcover', g: 'Music', title: 'Guess the album from the cover', blurb: 'Starts zoomed in on the album cover, so any writing is hidden. Name the album and the artist.', type: 'wiki', c: 'c3', zoomable: true, zoomOn: true, focusBand: [.25, .75],
    opts: [MUSIC_GENRE], rows: o => albumCoverRows(o.genre) },
  { id: 'lyric', g: 'Music', title: 'Finish the lyric', blurb: 'A famous line with the end missing. Finish it, name the song for a bonus.', type: 'text', c: 'c4',
    opts: [LYRIC_GENRE], label: 'Finish the lyric', textRows: o => musicRows('musicLyrics', o.genre) },
  { id: 'rateit', g: 'Music', title: 'Rate it', blurb: 'An album or song comes up. Rate it out of 10, or call it overrated or underrated.', type: 'text', c: 'c2', scoring: false,
    opts: [{ key: 'mode', label: 'How', def: 'rate', ch: [['rate', 'Out of 10'], ['over', 'Overrated or underrated']] },
      { key: 'what', label: 'What', def: 'both', ch: [['both', 'Albums & songs'], ['albums', 'Albums'], ['songs', 'Songs']] }, MUSIC_GENRE],
    label: o => o.mode === 'over' ? 'Overrated or underrated?' : 'Rate it out of 10',
    textRows: async o => [...(o.what !== 'songs' ? albumRows(o.genre) : []), ...(o.what !== 'albums' ? await songPool(o) : [])] },
  { id: 'trivia', g: 'Quiz cards', title: 'Question / torture challenge', blurb: 'Quick-fire trivia. Wrong answer = torture prop.', type: 'text', c: 'c1', list: 'trivia', label: 'Question' },
  { id: 'tf', g: 'Quiz cards', title: 'True or false', blurb: 'Surprising facts and myths.', type: 'text', c: 'c3', list: 'trueFalse', label: 'True or false?' },
  { id: 'capital', g: 'Quiz cards', title: 'Name the capital', blurb: 'A country comes up, name its capital.', type: 'text', c: 'c0', list: 'capitals', label: "What's the capital of" },
  // talk shows (no winners needed)
  { id: 'debater', g: 'Talk & debate', title: 'Master debater', blurb: 'A debate question and a countdown. No players, no points.', type: 'text', c: 'c2', list: 'debater', label: 'Debate', scoring: false, timer: 60 },
  { id: 'hot', g: 'Talk & debate', title: 'Hot takes on the couch', blurb: 'Hot take cards to argue about.', type: 'text', c: 'c3', list: 'hotTakes', label: 'Hot take', scoring: false,
    opts: [TOPIC], textRows: o => topicRows('hotTakes', 'movieHotTakes', o.topic) },
  { id: 'wyr', g: 'Talk & debate', title: 'Would you rather', blurb: 'Question cards, one at a time.', type: 'text', c: 'c1', list: 'wyr', label: 'Would you rather', scoring: false,
    opts: [TOPIC], textRows: o => topicRows('wyr', 'movieWyr', o.topic) },
  { id: 'pitch', g: 'Talk & debate', title: 'Pitch battle', blurb: 'A random product to pitch. Points for the best pitch.', type: 'text', c: 'c0', list: 'pitch', label: 'Your product', timer: 30 },
  { id: 'roast', g: 'Talk & debate', title: 'Roast battle', blurb: 'Random roast prompts.', type: 'text', c: 'c4', list: 'roast', label: 'Roast', scoring: false, timer: 30 },
];
const scoring = f => f.scoring !== false;
// music lists: "level|genre| text :: answer"
const musicRows = (k, g) => parseList(k).map(r => {
  const m = r[0].match(/^(\w+)\|\s*(.*)$/); const x = [m ? m[2] : r[0], r[1]]; x.lvl = r.lvl; x.genre = m ? m[1] : ''; return x;
}).filter(r => !g || g === 'all' || r.genre === g);
// ---- music library: hand-picked lists + the Deezer-built library (tools/music/deezer_build.py), merged per genre
const normKey = s => String(s || '').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
const splitSong = t => { const m = String(t).match(/^(.*?)\s+—\s+(.*?)(?:\s+\((\d{4})\))?$/); return m ? { title: m[1], artist: m[2] } : { title: t, artist: '' }; };
const songKey = (title, artist) => normKey(title) + '|' + normKey(artist).split(' ')[0];
function mergeRows(lists) {
  const seen = new Map(), out = [];
  for (const r of lists.flat()) {
    const k = songKey(r.title, r.artist);
    if (seen.has(k)) { const o = seen.get(k); if (!o.dz && r.dz) o.dz = r.dz; continue; }
    seen.set(k, r); out.push(r);
  }
  return out;
}
const fromList = (k, g) => musicRows(k, g).map(r => Object.assign(r, splitSong(r[0])));
const dzRow = (title, artist, lvl, genre, extra) => Object.assign([`${title} — ${artist}`], { title, artist, lvl, genre }, extra);
const dzSongs = g => (WAEW_DATA.dzSongs || []).filter(x => !g || g === 'all' || x[1] === g).map(([lvl, genre, t, a, id]) => dzRow(t, a, lvl, genre, { dz: id }));
const dzAlbums = g => (WAEW_DATA.dzAlbums || []).filter(x => !g || g === 'all' || x[1] === g).map(([lvl, genre, t, a, , id, cover]) => dzRow(t, a, lvl, genre, { album: id, cover }));
const songRows = (g, live = []) => mergeRows([fromList('musicSongs', g), dzSongs(g), live]);
const themeRows = () => (WAEW_DATA.movieThemes || []).map(([lvl, movie, t, a, id]) => Object.assign([movie], { title: t, artist: a, lvl, dz: id, exact: true, subText: `${t} — ${a}` }));
const albumRows = g => mergeRows([fromList('musicAlbums', g), dzAlbums(g)]);
const albumCoverRows = g => dzAlbums(g).filter(r => r.cover).map(r => ({ wiki: r.cover, img: r.cover, answer: r.title, sub: r.artist, lvl: r.lvl, tag: r.genre }));
// Deezer's public API, called with JSONP (it has no CORS headers for normal requests)
let dzN = 0;
function dzApi(path) {
  return new Promise((res, rej) => {
    const cb = '__dz' + (++dzN) + '_' + Date.now(), s = document.createElement('script');
    const done = () => { clearTimeout(t); delete window[cb]; s.remove(); };
    const t = setTimeout(() => { done(); rej(new Error('Deezer did not answer')); }, 9000);
    window[cb] = d => { done(); d && d.error ? rej(new Error(d.error.message || 'Deezer error')) : res(d); };
    s.onerror = () => { done(); rej(new Error('Could not reach Deezer')); };
    s.src = 'https://api.deezer.com/' + path + (path.includes('?') ? '&' : '?') + 'output=jsonp&callback=' + cb;
    document.head.append(s);
  });
}
// RELEVANCE CHECK: at the start of a music game, today's genre charts are checked and the songs that are
// popular enough (Deezer popularity score) and brand safe are added to the pool automatically
const DZ_CHART = { pop: 132, rap: 116, rnb: 165, afro: 2, country: 84, metal: 464 };
const DZ_MIN = { pop: 520000, rap: 520000, rnb: 450000, afro: 360000, country: 330000, metal: 300000 };
const DZ_BLOCK = /\b(gangsta\w*|boujee|mask off|xo tour|rockstar|pimp\w*|drink\w*|drunk|drank|beer\w*|whiske?y|tequila|wine|vodka|champagne|bourbon|liquor|alcohol|shots?|bartender|tipsy|bar song|wasted|hangover|margarita|cocktail|sex\w*|naked|strip\w*|f+u+c+k\w*|fuku\w*|shit\w*|bitch\w*|hoes?|nigg\w*|pussy|dick|ass|wap|thot|wet|cum|horny|freak\w*|booty|thong|nasty|weed|high|molly|percocet|xans?|codeine|lean|cocaine|blunt|smok\w*|kush|pills?|satan\w*|lucifer|devil\w*|demons?|antichrist|jesus|christ|church|god|lord|pray\w*|heaven|hell|sin|sinner|bible|allah|holy|hallelujah|amen|kill\w*|murder\w*|gun\w*|glock|pistol|shoot\w*|dead|death|suicide|blood\w*|christmas|xmas|santa|mistletoe|sleigh|reindeer|jingle|navidad|noel|holiday|snowman|ho ho|ave maria|drummer boy|silent night|winter wonderland|let it snow|only wish|arab money)\b/i;
const DZ_ARTIST_BLOCK = /kanye|^ye$|xxxtentacion|chris brown|r\. kelly|diddy|puff daddy|tory lanez|sexyy red|marilyn manson|ghost$/i;
const cleanTitle = t => String(t).replace(/\s*\((feat|ft|with|from)\.?[^)]*\)/ig, '').replace(/\s*[\(\[][^)\]]*(remaster|version|edit\b|mix\b|mono|stereo|live|deluxe|edition|bonus)[^)\]]*[\)\]]/ig, '').replace(/\s+-\s+.*$/, '').trim();
async function liveHits(g) {
  const gs = g === 'all' || !g ? Object.keys(DZ_CHART) : DZ_CHART[g] ? [g] : [];
  const lists = await Promise.all(gs.map(k => dzApi(`chart/${DZ_CHART[k]}/tracks?limit=100`).then(d => (d.data || [])
    .filter(t => t.rank >= DZ_MIN[k] && t.readable !== false && !String(t.title).includes('*') && !DZ_BLOCK.test(t.title) && !DZ_BLOCK.test((t.album || {}).title || '')
      && !DZ_ARTIST_BLOCK.test(t.artist.name) && !/remix|live|acoustic|sped up|slowed|instrumental|karaoke|version/i.test(t.title))
    .map(t => dzRow(cleanTitle(t.title), t.artist.name, t.rank >= 850000 ? 1 : t.rank >= 700000 ? 2 : 3, k, { dz: t.id, live: true })))
    .catch(() => [])));
  return lists.flat();
}
async function songPool(o, g) {
  const base = songRows(o.genre);
  const live = await liveHits(o.genre);
  const pool = songRows(o.genre, live);
  const added = pool.length - base.length;
  if (added > 0) toast(`Checked today's charts: ${added} new hit${added === 1 ? '' : 's'} added`);
  return pool;
}
// turn picked songs into playable clips: find each song on Deezer (clean version if there is one),
// download its 30 second preview and album cover so nothing depends on the internet mid-game
async function findTrack(r) {
  const want = normKey(r.artist).split(' ')[0];
  const ok = t => t && t.preview && normKey(t.artist && t.artist.name).includes(want);
  if (r.exact && r.dz) { try { const t = await dzApi('track/' + r.dz); if (t && t.preview) return t; } catch (e) { } }
  // strict search first, then a plain one (Deezer's strict search misses some famous songs)
  for (const q of [`artist:"${r.artist.split(' & ')[0]}" track:"${r.title}"`, `${r.artist.split(' & ')[0]} ${r.title}`]) {
    try {
      const d = await dzApi('search?q=' + encodeURIComponent(q) + '&limit=15');
      const hits = (d.data || []).filter(t => ok(t) && normKey(cleanTitle(t.title)) === normKey(r.title));
      const pick = hits.find(t => !t.explicit_lyrics) || hits[0];
      if (pick) return pick;
    } catch (e) { }
  }
  if (r.dz) { try { const t = await dzApi('track/' + r.dz); if (ok(t)) return t; } catch (e) { } }
  return null;
}
async function clipItems(items, su, g, want, answerOf) {
  const out = []; let i = 0, n = 0;
  const len = +(su.o.len || 5);
  async function one(it) {
    const r = it.row; if (!r) return null;
    const t = r.preview ? r : await findTrack(r); if (!t || G !== g) return null;
    try {
      const res = await fetch(t.preview); if (!res.ok) return null;
      const blob = await res.blob(); const buffer = await audioCtx().decodeAudioData(await blob.arrayBuffer());
      const key = 'a' + g.id + '_' + (n++);
      g.media.set(key, { blob, url: URL.createObjectURL(blob), buffer, name: it.answer });
      // songs reveal the artist's photo; movie themes reveal the soundtrack cover (unless it's on the blocked list)
      const bad = new Set((window.WAEW_DATA && WAEW_DATA.dzBadCovers) || []);
      let revealKey = null;
      const cover = r.exact ? (t.album && !bad.has(t.album.id) && (t.album.cover_big || t.album.cover_medium))
        : (t.artist && (t.artist.picture_big || t.artist.picture_medium));
      if (cover) { const m = await grab(cover); if (m.blob) { revealKey = key + 'c'; g.media.set(revealKey, { ...m, name: it.answer }); } }
      return { ukey: it.ukey, kind: 'audio', mediaKey: key, revealKey, mediaType: 'audio/mpeg', answer: answerOf ? answerOf(it) : it.answer, sub: it.sub || r.subText || '', lvl: it.lvl, start: 0, end: Math.min(buffer.duration, len) };
    } catch (e) { return null; }
  }
  while (i < items.length && out.length < want) {
    const batch = items.slice(i, i + Math.min(4, want - out.length + 1)); i += batch.length;
    g.loadMsg = `Loading song clips… ${out.length} of ${Math.min(want, items.length)}`; g.loadPct = out.length / want; renderGame();
    const got = await Promise.all(batch.map(one)); if (G !== g) return out;
    for (const x of got) if (x && out.length < want) out.push(x);
  }
  markUsed(g.usedKey, items.slice(0, i).filter(it => !out.some(o => o.ukey === it.ukey)).map(it => it.ukey)); // no clip: rotate it out
  return out;
}
const SPICY = new Set(['debater', 'hot', 'wyr', 'roast', 'mhot', 'mwyr', 'marvelhot']);
// difficulty option, added to every built-in game
const diffOpt = f => SPICY.has(f.id) ? { key: 'diff', label: 'Spice level', def: 'mix', ch: [['mix', 'Mix'], ['1', 'Mild'], ['2', 'Spicy'], ['3', 'Extra spicy']] }
  : { key: 'diff', label: 'Difficulty', def: 'mix', ch: [['mix', 'Mix'], ['1', 'Easy'], ['2', 'Medium'], ['3', 'Hard']] };
const fmtOpts = f => f.type === 'pack' || !f.id || f.tier ? (f.opts || []) : [diffOpt(f), ...(f.opts || [])]; // no difficulty for tier lists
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
function toast(msg) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.append(t); } t.textContent = msg; clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 2600); try { if (!SCREEN && LINK && LINK.count) LINK.send({ t: 'toast', text: msg }); } catch (e) { } } // the host on the phone sees it too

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
  const placed = st.tier ? st.tier.map(r => r.items.map(x => x.key).join(',')).join('|') : '';
  const scene = (st.phase === 'intro' ? 'intro' : st.phase === 'end' ? 'end' : 'item-' + st.round + '-' + (it ? it.key : '')) + (st.tier ? '#' + placed : '');
  root.className = 'stage t' + (st.theme || 0) + (st.phase === 'ready' ? ' ready' : '') + (st.phase === 'revealed' ? ' revealed' : '') + (st.playing ? ' playing' : '');
  if (root.dataset.scene !== scene) {
    root.dataset.scene = scene; root.dataset.award = st.award ? st.award.ts : ''; root.dataset.flash = st.flashTs || '';
    let h = '';
    if (st.tier && st.phase !== 'intro') {
      const tile = x => x.mediaKey ? `<span class="tt"><img src="${esc(url(x.mediaKey))}" alt=""><i>${esc(x.name)}</i></span>` : `<span class="tt txt">${esc(x.name)}</span>`;
      const board = `<div class="tierboard">${st.tier.map(r => `<div class="trow"><b class="tl tl-${r.t}">${r.t}</b><div class="tits">${r.items.map(tile).join('')}</div></div>`).join('')}</div>`;
      h += st.phase === 'end' ? `<div class="tierwrap end"><span class="sticker red kick">${esc(st.title)}</span>${board}</div>`
        : `<div class="tierwrap"><div class="tiercur"><span class="sticker ink">${esc(st.title)} · ${st.round}/${st.total}</span><div class="tiermedia">${mediaHTML(it, url)}</div>${it.kind === 'image' ? `<div class="tiername">${esc(it.name)}</div>` : ''}</div>${board}</div>`;
    } else if (st.phase === 'intro') {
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
      if (it.ask) h += `<span class="sticker red asktag">${esc(it.ask)}</span>`;
      const [ab, as] = ansParts(it);
      if (ab && it.kind !== 'text') h += `<div class="reveal-banner"><b>${esc(ab)}</b>${as ? `<span>${esc(as)}</span>` : ''}</div>`;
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
// "Monster — Skillet" shows as a big "Monster" with "Skillet" under it
function ansParts(it) {
  const a = it.answer || '', sub = it.sub || '';
  if (!a) return [sub, ''];
  const i = a.indexOf(' — ');
  if (i > 0 && !sub) return [a.slice(0, i), a.slice(i + 3)];
  return [a, sub];
}
function mediaHTML(it, url) {
  if (it.kind === 'text') {
    const [ab, as] = ansParts(it);
    return `<div class="cardtext ${it.emoji ? 'emoji' : ''}"><div><small>${esc(it.label || '')}</small><p>${esc(it.text)}</p>${ab ? `<div class="ctans"><b>${esc(ab)}</b>${as ? `<span>${esc(as)}</span>` : ''}</div>` : ''}</div></div>`;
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
  document.title = 'Game Show — Player screen';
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
  const t = G && G.timer; if (!t || !(G.phase === 'shown' || G.phase === 'revealed')) return;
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
    item: it ? { key: it.key, kind: it.kind, text: it.text, emoji: it.emoji, label: it.label, answer: it.answer, sub: it.sub, mediaKey: it.mediaKey, revealKey: it.revealKey, mediaType: it.mediaType, crop: it.crop, ask: it.ask, name: it.name } : null,
    tier: G.tier ? TIERS.map(t => ({ t, items: G.items.filter(x => x.tier === t).map(x => ({ key: x.key, mediaKey: x.mediaKey, name: x.name || x.text })) })) : null,
  };
}
const gameURL = k => k ? (G.media.get(k)?.url || URLS.get(k) || '') : '';
function pushStage() {
  const st = stageState();
  const el = $('#stage'); if (el) renderStage(el, st, gameURL);
  if (screenWin && !screenWin.closed) {
    const media = {};
    const keys = [st.item?.mediaKey, st.item?.revealKey, ...st.players.map(p => p.photoId), ...(st.tier || []).flatMap(r => r.items.map(x => x.mediaKey))].filter(Boolean);
    for (const k of keys) if (!sentToScreen.has(k)) {
      const m = G.media.get(k);
      if (m) { media[k] = m.blob || m.url; sentToScreen.add(k); }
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
// all times count from the moment Start was pressed (0:00)
const baseTime = () => G.startedAt;
function vidTime(t, g = G) { const s = Math.round((t - g.startedAt) / 1000), a = Math.abs(s); return (s < 0 ? '-' : '') + Math.floor(a / 60) + ':' + pad(a % 60); }

function beep() {
  try { const c = audioCtx(); c.resume(); const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 1000; g.gain.value = .25; o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + .15); } catch (e) { }
}
// browsers keep sound off until the page is clicked once; the full screen click does it
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { try { if (!SCREEN) audioCtx().resume(); } catch (e) { } }, { once: true, capture: true }));
function marker() { if (!G || G.phase === 'end') return; log('mark', 'Marker'); toast('Marker added'); renderGame(); }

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
const liveAudio = () => { const it = G && G.items[G.idx]; return !!(it && it.kind === 'audio' && (G.phase === 'shown' || G.phase === 'revealed')); };
// the TV has to be full screen (or the console / second window) before anything moves on
const tvReady = () => S.console || !!document.fullscreenElement || !!(screenWin && !screenWin.closed);
function mainAction() {
  if (!G) return;
  const now = Date.now(); if (now - (G.lastMain || 0) < 450) return; G.lastMain = now; // ignore double taps
  const it = G.items[G.idx];
  if (G.tier && G.phase === 'shown') return toast('Pick a tier: S, A, B, C or D');
  if (G.phase === 'intro') { G.idx = 0; G.phase = G.roundCards ? 'ready' : 'shown'; if (G.phase === 'shown') onShow(); }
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
  log('show', `Round ${G.idx + 1} shown — answer: ${it.answer || it.text}`).key = it.key;
  if (it.kind === 'audio') playClip(it);
  if (G.instant) G.phase = 'revealed'; // rate-it games: the name shows straight away
}
// TIER LIST: the host puts the item on screen into a tier, the next one comes up
const TIERS = ['S', 'A', 'B', 'C', 'D'];
function placeTier(t) {
  if (!G || !G.tier || G.phase !== 'shown' || !TIERS.includes(t)) return;
  const now = Date.now(); if (now - (G.lastMain || 0) < 450) return; G.lastMain = now;
  const it = G.items[G.idx]; it.tier = t;
  log('tier', `${it.name || it.text} → ${t}`).key = it.key;
  if (G.idx >= G.items.length - 1) { G.phase = 'revealed'; pushStage(); renderGame(); return; } // last one: wait for Finish so it can still be undone
  G.idx++; onShow(); pushStage(); renderGame();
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
  if (G.phase === 'shown' && G.autoReveal && !G.tier) { G.phase = 'revealed'; log('reveal', `Revealed: ${it.answer || it.text}`); }
  pushStage(); renderGame();
}
function wrong(i) { const p = G.players[i]; if (!p || G.phase === 'end') return; log('wrong', `${p.name} answered wrong`); toast(`${p.name}: wrong answer logged`); renderGame(); }
function undo() {
  if (G.phase === 'end') return toast('The game is over, so scores are locked');
  const now = Date.now(); if (now - (G.lastUndo || 0) < 600) return; G.lastUndo = now; // ignore double taps
  if (G.tier) {
    const e = [...G.events].reverse().find(x => x.type === 'tier' && !x.undone); if (!e) return toast('Nothing to undo');
    e.undone = true; const i = G.items.findIndex(x => x.key === e.key); if (i < 0) return;
    G.items[i].tier = null; G.idx = i; G.phase = 'shown';
    log('undo', `Undo: ${G.items[i].name || G.items[i].text} back out of the tier list`); pushStage(); renderGame(); return;
  }
  const e = [...G.events].reverse().find(x => x.type === 'award' && !x.undone); if (!e) return toast('Nothing to undo');
  e.undone = true; const p = G.players[e.pi]; const name = p ? p.name : '?';
  if (p) p.score -= G.points; const it = G.items.find(x => x.got && x.got.includes(e.pi) && G.items.indexOf(x) === e.round - 1);
  if (it) it.got.splice(it.got.lastIndexOf(e.pi), 1);
  log('undo', `Undo: ${name} −${G.points}`); pushStage(); renderGame();
}
const canSkip = () => !!G && (G.phase === 'ready' || G.phase === 'shown' || (G.instant && G.phase === 'revealed'));
function skip() {
  if (!canSkip()) return;
  const now = Date.now(); if (now - (G.lastSkip || 0) < 600) return; G.lastSkip = now; // ignore double taps
  stopAudio(); const it = G.items[G.idx];
  if (G.timer) { G.timer.endsAt = null; G.timer.left = G.timer.dur; G.timer.done = false; }
  if (G.spares.length) { const s = G.spares.shift(); G.items[G.idx] = s; log('skip', `Skipped "${it.answer || it.text}", swapped in a new one`); G.phase = 'ready'; if (!G.roundCards) { G.phase = 'shown'; onShow(); } }
  else { log('skip', `Skipped "${it.answer || it.text}"`); G.items.splice(G.idx, 1); if (G.idx >= G.items.length) return finish(); G.phase = G.roundCards ? 'ready' : 'shown'; if (G.phase === 'shown') onShow(); }
  pushStage(); renderGame();
}
async function finish() {
  stopAudio(); G.phase = 'end'; G.idx = Math.min(G.idx, G.items.length - 1);
  if (G.timer) G.timer.endsAt = null;
  log('end', G.players.length ? 'Game over — ' + G.players.map(p => `${p.name} ${p.score}`).join(', ') : 'Game over');
  pushStage(); renderGame();
  const g = G;
  try {
    const zip = await buildExport(g);
    g.zip = zip;
    const rec = { id: g.id, date: g.startedAt, title: g.title, players: g.players.map(p => ({ name: p.name, score: p.score })), zip, name: g.zipName };
    await DB.put('sessions', g.id, rec);
    download(zip, g.zipName); g.saved = true;
    if (G === g) renderGame(); toast('Zip downloaded, and saved in History.');
  } catch (e) { console.error(e); toast('Export failed: ' + e.message); g.saved = true; if (G === g) renderGame(); }
}

/* ---------- loading a game ---------- */
// a crop is the 16:9 window shown on the TV: centre x,y (0-1 of the frame) and zoom z (window = 1/z of the frame)
function clampCrop(c) {
  const z = Math.max(1.2, Math.min(8, +c.z || 2)), h = 0.5 / z;
  return { x: Math.max(h, Math.min(1 - h, +c.x)), y: Math.max(h, Math.min(1 - h, +c.y)), z };
}
const defaultCrop = (fmt, z) => clampCrop({ ...(fmt.zoom || { x: .5, y: .35 }), z: z || 2.6 });
// AUTO ZOOM. Built-in photos come with a face point (found ahead of time). For anything else the busiest, most
// colourful, most skin-toned part of the photo wins. band = [top, bottom] limits the search (posters: away from the title).
async function autoFocus(img, band) {
  const N = 48, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, N, N);
  const d = x.getImageData(0, 0, N, N).data, L = new Float32Array(N * N), V = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], a = d[i * 4 + 3] / 255;
    L[i] = (r * .3 + g * .59 + b * .11) * a;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), skin = r > 95 && g > 40 && b > 20 && r > g && r > b && r - mn > 15 && Math.abs(r - g) > 15;
    V[i] = a * ((mx - mn) * .35 + (skin ? 45 : 0));
  }
  for (let y = 1; y < N - 1; y++) for (let k = 1; k < N - 1; k++) { const i = y * N + k; V[i] += Math.abs(L[i + 1] - L[i - 1]) + Math.abs(L[i + N] - L[i - N]); }
  const w = Math.round(N / 3), y0 = Math.round((band ? band[0] : 0) * N), y1 = Math.round((band ? band[1] : 1) * N);
  let best = -1, bx = .5, by = .5;
  for (let y = y0; y + w <= Math.max(y0 + w, y1); y += 2) for (let k = 0; k + w <= N; k += 2) {
    let s = 0; for (let j = y; j < Math.min(N, y + w); j++) for (let m = k; m < k + w; m++) s += V[j * N + m];
    const cx = (k + w / 2) / N, cy = (y + w / 2) / N; s *= 1 - .35 * Math.hypot(cx - .5, cy - .5); // gentle pull to the middle
    if (s > best) { best = s; bx = cx; by = cy; }
  }
  return { x: bx, y: by };
}
// image point (0-1 of the photo) -> TV crop. z is how close, measured on the photo itself, so tall posters zoom as much as wide stills.
function cropAt(f, ar, z) {
  const FR = 16 / 9; z = z || 2.6;
  if (ar <= FR) { const zz = Math.min(8, z * FR / ar), w = FR / ar / zz, h = 1 / zz; const fx = Math.max(w / 2, Math.min(1 - w / 2, f.x)), fy = Math.max(h / 2, Math.min(1 - h / 2, f.y)); return clampCrop({ x: .5 + (fx - .5) * ar / FR, y: fy, z: zz }); }
  const w = 1 / z, h = ar / FR / z; const fx = Math.max(w / 2, Math.min(1 - w / 2, f.x)), fy = Math.max(h / 2, Math.min(1 - h / 2, f.y));
  return clampCrop({ x: fx, y: .5 + (fy - .5) * FR / ar, z });
}
async function autoCrop(url, fmt, focus, z) {
  try {
    if (fmt.zoom) return clampCrop({ ...fmt.zoom, z: z || fmt.zoom.z }); // a fixed spot, like the hair game
    const img = await loadImg(url), ar = img.naturalWidth / img.naturalHeight || 1;
    const f = focus ? { x: focus[0], y: focus[1] } : await autoFocus(img, fmt.focusBand);
    return cropAt(f, ar, z);
  } catch (e) { return defaultCrop(fmt, z); }
}
// Wikipedia article -> its main image. "File:..." lines -> that exact file. fileFilter keeps only matching file names (logos, crests).
async function wikiThumbs(titles, fileFilter) {
  const out = new Map();
  const API = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1';
  const files = titles.filter(t => /^(File|Image):/i.test(t)), pagesT = titles.filter(t => !files.includes(t));
  const run = async (list, q, pick) => {
    for (let i = 0; i < list.length; i += 40) {
      const chunk = list.slice(i, i + 40);
      const j = await (await fetch(API + q + '&titles=' + encodeURIComponent(chunk.join('|')))).json();
      const follow = t => { for (const n of (j.query.normalized || [])) if (n.from === t) t = n.to; for (const r of (j.query.redirects || [])) if (r.from === t) t = r.to; return t; };
      const pages = Object.values(j.query.pages || {});
      for (const t of chunk) { const real = follow(t); const p = pages.find(x => x.title === real); const src = p && pick(p); if (src) out.set(t, src); }
    }
  };
  await run(pagesT, '&prop=pageimages&piprop=thumbnail|name&pithumbsize=1280&pilicense=any',
    p => p.thumbnail && (!fileFilter || fileFilter.test(p.pageimage || '')) ? p.thumbnail.source : null);
  await run(files, '&prop=imageinfo&iiprop=url&iiurlwidth=1280', p => p.imageinfo && p.imageinfo[0] && (p.imageinfo[0].thumburl || p.imageinfo[0].url));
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
  if (fresh.length < n) { // this pool is played out: start it over (other levels keep their memory)
    const pool = new Set(rows.map(keyOf)); USED[listKey] = (USED[listKey] || []).filter(k => !pool.has(k));
    fresh = [...fresh, ...sh.filter(r => used.has(keyOf(r)))];
  }
  return fresh.slice(0, n);
}
// pick n rows of the chosen difficulty; if that level runs short, fill from the nearest level
async function pickLevel(listKey, rows, n, keyOf, diff) {
  if (!diff || diff === 'mix') return pickFresh(listKey, rows, n, keyOf);
  const L = +diff, lv = r => r.lvl || 2;
  const out = await pickFresh(listKey, rows.filter(r => lv(r) === L), n, keyOf);
  for (const d of [1, 2]) {
    if (out.length >= n) break;
    out.push(...await pickFresh(listKey, rows.filter(r => Math.abs(lv(r) - L) === d), n - out.length, keyOf));
  }
  return out;
}
async function markUsed(listKey, keys) {
  if (!listKey || !keys.length) return;
  USED[listKey] = [...new Set([...(USED[listKey] || []), ...keys])].slice(-3000);
  try { await DB.put('kv', 'used', USED); } catch (e) { }
}
// a finished game's photos (downloaded for that game only) are let go when the next one starts
let PREV_G = null;
function dropGame(old) {
  for (const [k, m] of old.media) if (k.startsWith('w') && m.url && m.url.startsWith('blob:')) { URL.revokeObjectURL(m.url); THUMBS.delete(k); SENT_THUMBS.delete(k); }
}
async function startGame() {
  const su = S.setup; const fmt = su.fmt;
  const withPlayers = scoring(fmt) || su.keepScore;
  const players = withPlayers ? su.players.map((p, i) => ({ ...p, score: 0, color: p.color || PCOLORS[i % PCOLORS.length] })) : [];
  if (withPlayers && !players.length) return toast('Add at least one player');
  if (G && G.phase === 'loading') return; // a game is already loading (double click on Start / Play again)
  LAST_PLAYERS = su.players.filter(p => !p.guest).map(p => p.id); DB.put('kv', 'lastPlayers', LAST_PLAYERS).catch(() => { });
  if (PREV_G) dropGame(PREV_G);
  const g = G = {
    id: uid(), title: su.title, kicker: su.kicker, fmtId: fmt.id || su.packId, items: [], spares: [], idx: -1, phase: 'loading',
    players, events: [], points: +su.points || 1, autoReveal: su.autoReveal, roundCards: fmt.tier ? false : su.roundCards, tier: !!fmt.tier, instant: !!fmt.instant,
    noScore: !withPlayers, timer: su.timer ? { dur: su.timer * 1000, left: su.timer * 1000, endsAt: null, done: false } : null,
    usedKey: fmt.type === 'pack' ? 'pack:' + su.packId : fmt.list || 'img:' + fmt.id, lastMain: 0, media: new Map(), startedAt: Date.now(), loadMsg: 'Getting things ready…', loadPct: 0,
  };
  PREV_G = g;
  for (const p of players) if (p.photoId) { const b = await DB.get('blobs', p.photoId); if (G !== g) return; if (b) g.media.set(p.photoId, { blob: b, url: urlForBlob(p.photoId, b) }); }
  S.view = 'game'; S.console = false; render();
  try {
    const want = su.count, spares = 4;
    let items = [];
    if (fmt.type === 'text') {
      const src = fmt.textRows ? await fmt.textRows(su.o) : parseList(fmt.list);
      if (G !== g) return;
      if (src.title) { g.title = src.title; } // e.g. the random tier list's topic
      const fn = v => typeof v === 'function' ? v(su.o) : v;
      const label = fn(fmt.label), cardText = fn(fmt.cardText), note = fn(fmt.hostNote) || '';
      const emoji = !!fmt.emoji;
      items = (await pickLevel(g.usedKey, src, fmt.prepare ? want * 2 + 6 : want + spares, r => r[0], su.o.diff)).map(r => Object.assign(fmt.tier
        ? { kind: 'text', text: r[0], answer: '', label, ukey: r[0], lvl: r.lvl, name: r[0] }
        : cardText
        ? { kind: 'text', text: cardText, answer: r[0], label, emoji: true, ukey: r[0], lvl: r.lvl, note }
        : { kind: 'text', text: r[0], answer: r[1] || '', label, emoji, ukey: r[0], lvl: r.lvl }, fmt.prepare ? { row: r } : {}));
      if (!items.length) throw new Error('Nothing in this list for those options. Try another genre.');
      if (fmt.prepare) { items = await fmt.prepare(items, su, g, want + 2); if (G !== g) return; if (!items.length) throw new Error(fmt.prepareFail || 'Could not load anything for this game. Check the internet and try again.'); }
    } else if (fmt.type === 'wiki') {
      const rows = await pickLevel(g.usedKey, fmt.rows(su.o), Math.ceil(want * (fmt.fileFilter ? 2.2 : 1.6)) + spares + 6, r => r.wiki, su.o.diff);
      g.loadMsg = 'Getting the photos…'; renderGame();
      if (!rows.length) throw new Error('Nothing matches those options. Try another one.');
      let thumbs;
      try { thumbs = rows.every(r => r.img) ? new Map(rows.map(r => [r.wiki, r.img])) : await wikiThumbs(rows.map(r => r.wiki), fmt.fileFilter); }
      catch (e) { throw new Error("Couldn't reach Wikipedia for the photos. Check the laptop's internet and try again."); }
      if (G !== g) return;
      markUsed(g.usedKey, rows.filter(r => !thumbs.get(r.wiki)).map(r => r.wiki)); // no usable photo: rotate it out so it doesn't block the no-repeat pool
      let n = 0;
      for (const r of rows) {
        if (items.length >= want + spares) break;
        const src = thumbs.get(r.wiki); if (!src) continue;
        g.loadMsg = `Downloading photo ${items.length + 1} of ${want}…`; g.loadPct = Math.min(1, items.length / want); renderGame();
        const m = await grab(src); if (G !== g) return; const key = 'w' + g.id + '_' + (n++);
        g.media.set(key, { ...m, name: r.answer });
        const auto = fmt.zoomable ? await autoCrop(m.url, fmt, r.focus, su.zoomLevel) : null;
        items.push({ ukey: r.wiki, kind: 'image', mediaKey: key, mediaType: m.blob?.type || 'image/jpeg', answer: r.answer, sub: r.sub, lvl: r.lvl, auto, crop: su.zoom ? auto : null,
          name: r.answer, ask: fmt.ask ? fmt.ask(su.o) : '' });
      }
      if (!items.length) throw new Error('Could not get any photos. Is the laptop online?');
    } else if (fmt.type === 'pack') {
      const pack = S.packs.find(p => p.id === su.packId);
      const chosen = await pickFresh(g.usedKey, pack.items.filter(i => i.mediaId), want + spares, i => i.id);
      let k = 0;
      for (const it of chosen) {
        g.loadMsg = `Loading ${++k} of ${chosen.length}…`; g.loadPct = k / chosen.length; renderGame();
        const b = await DB.get('blobs', it.mediaId); if (G !== g) return; if (!b) continue;
        const m = { blob: b, url: urlForBlob(it.mediaId, b), name: it.answer };
        if (pack.mode === 'audio' || (b.type || '').startsWith('audio')) {
          try { m.buffer = await audioCtx().decodeAudioData(await b.arrayBuffer()); } catch (e) { console.warn('decode', e); }
        }
        g.media.set(it.mediaId, m);
        if (it.revealId) { const rb = await DB.get('blobs', it.revealId); if (rb) g.media.set(it.revealId, { blob: rb, url: urlForBlob(it.revealId, rb) }); }
        const isAudio = (b.type || '').startsWith('audio');
        const auto = isAudio ? null : it.cx != null ? clampCrop({ x: it.cx, y: it.cy ?? .5, z: su.zoomLevel }) : await autoCrop(m.url, fmt, null, su.zoomLevel);
        items.push({ ukey: it.id, kind: isAudio ? 'audio' : 'image', mediaKey: it.mediaId, revealKey: it.revealId && g.media.has(it.revealId) ? it.revealId : null, mediaType: b.type, answer: it.answer, sub: it.note, start: it.start, end: it.end, auto, crop: (!isAudio && su.zoom) ? auto : null });
      }
    }
    items.forEach((it, i) => it.key = 'k' + i + uid());
    g.items = items.slice(0, want); g.spares = items.slice(want);
    if (!g.items.length) throw new Error('No items to play. Add some to this pack first.');
    g.phase = 'intro';
    if (g.items.length < want) setTimeout(() => toast(`Only ${g.items.length} match these options, so this game has ${g.items.length}.`), 400);
  } catch (e) {
    if (G !== g) return; console.error(e); g.phase = 'error'; g.loadMsg = e.message || String(e);
  }
  if (G !== g) return; renderGame(); pushStage();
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
  const u = URL.createObjectURL(blob); const img = await loadImg(u).finally(() => setTimeout(() => URL.revokeObjectURL(u), 1000));
  return canvasCard((x, W, H) => {
    x.fillStyle = '#fff9ec'; x.fillRect(0, 0, W, H);
    const s = Math.min(W / img.naturalWidth, H / img.naturalHeight); const w = img.naturalWidth * s, h = img.naturalHeight * s;
    x.translate(W / 2, H / 2); x.scale(crop.z, crop.z); x.translate(-crop.x * W, -crop.y * H);
    x.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  });
}
async function scorePNG(g = G) {
  const ps = g.players.slice().sort((a, b) => b.score - a.score);
  return canvasCard((x, W, H) => {
    x.fillStyle = '#f3c33b'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = '#161616';
    x.font = '110px "Bowlby One", Impact, sans-serif'; x.fillText(g.title.toUpperCase().slice(0, 28), W / 2, 200);
    x.font = '700 40px Montserrat, sans-serif'; x.fillText(ps.length ? 'FINAL SCORES' : "THAT'S A WRAP", W / 2, 270);
    const rowH = Math.min(120, 640 / Math.max(1, ps.length));
    ps.forEach((p, i) => {
      const y = 330 + i * rowH; x.fillStyle = i === 0 ? '#c1262f' : '#fff9ec'; roundRect(x, 460, y, 1000, rowH - 20, 20); x.fill();
      x.lineWidth = 6; x.strokeStyle = '#161616'; x.stroke(); x.fillStyle = i === 0 ? '#fff9ec' : '#161616';
      x.font = `${Math.round(rowH * .45)}px "Bowlby One", Impact, sans-serif`; x.textAlign = 'left'; x.fillText(p.name, 500, y + rowH * .58);
      x.textAlign = 'right'; x.fillText(String(p.score), 1420, y + rowH * .58); x.textAlign = 'center';
    });
  });
}
// the finished tier list as one picture
const TIER_COL = { S: '#c1262f', A: '#e3692f', B: '#f3c33b', C: '#1c8c7a', D: '#2456b1' };
async function tierPNG(g = G) {
  const imgs = new Map();
  for (const it of g.items) if (it.tier && it.mediaKey) { const m = g.media.get(it.mediaKey); if (m && m.url) try { imgs.set(it.key, await loadImg(m.url)); } catch (e) { } }
  return canvasCard((x, W, H) => {
    x.fillStyle = '#fff9ec'; x.fillRect(0, 0, W, H); x.fillStyle = '#161616'; x.textAlign = 'center';
    x.font = '72px "Bowlby One", Impact, sans-serif'; x.fillText(g.title.toUpperCase().slice(0, 34), W / 2, 100);
    const top = 140, rh = (H - top - 30) / 5;
    TIERS.forEach((t, r) => {
      const y = top + r * rh; x.fillStyle = TIER_COL[t]; x.fillRect(40, y, 150, rh - 10);
      x.fillStyle = t === 'B' ? '#161616' : '#fff9ec'; x.font = `${Math.round(rh * .5)}px "Bowlby One", Impact, sans-serif`; x.textAlign = 'center'; x.fillText(t, 115, y + rh * .66);
      x.fillStyle = '#f2e6cc'; x.fillRect(200, y, W - 240, rh - 10);
      let cx = 210; const th = rh - 30;
      for (const it of g.items.filter(i => i.tier === t)) {
        const im = imgs.get(it.key); const name = it.name || it.text;
        if (im) { const w = Math.min(th * im.naturalWidth / im.naturalHeight, th * 1.8); if (cx + w > W - 50) break; x.drawImage(im, cx, y + 10, w, th); cx += w + 10; }
        else {
          x.font = '700 26px Montserrat, sans-serif'; const lines = wrapText(x, name, 260).slice(0, 3); const w = 280; if (cx + w > W - 50) break;
          x.fillStyle = '#fff9ec'; roundRect(x, cx, y + 10, w, th, 12); x.fill(); x.strokeStyle = '#161616'; x.lineWidth = 3; x.stroke();
          x.fillStyle = '#161616'; x.textAlign = 'center'; lines.forEach((l, k) => x.fillText(l, cx + w / 2, y + 10 + th / 2 + (k - (lines.length - 1) / 2) * 30 + 9)); cx += w + 10;
        }
      }
    });
  });
}
const extOf = t => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' }[t] || 'bin');
// the zip: the images that were on screen, the final card, and a timeline PNG in video time
async function buildExport(g = G) {
  const files = [];
  const add = async (name, blob) => files.push({ name, data: new Uint8Array(await blob.arrayBuffer()) });
  const d = new Date(g.startedAt); const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const folder = `${day}_${slug(g.title)}_${pad(d.getHours())}${pad(d.getMinutes())}`;
  g.zipName = folder + '.zip';
  const used = g.items.filter(it => it.shown);
  for (let i = 0; i < used.length; i++) {
    const it = used[i]; const shownAt = g.events.find(e => e.type === 'show' && e.key === it.key);
    const nm = `${pad(i + 1)}_${shownAt ? vidTime(shownAt.t, g).replace(':', 'm').replace('-', 'minus') + 's_' : ''}${slug(it.answer || it.text)}`;
    if (it.kind === 'text') { await add(`${nm}.png`, await textCardPNG(it, i)); continue; }
    const m = g.media.get(it.mediaKey);
    if (m && m.blob) {
      if (it.crop) try { await add(`${nm}_1_zoomed.png`, await zoomPNG(m.blob, it.crop)); } catch (e) { }
      if (it.kind !== 'audio') await add(`${nm}${it.crop ? '_2_full' : ''}.${extOf(m.blob.type)}`, m.blob);
    }
    const r = it.revealKey && g.media.get(it.revealKey);
    if (r && r.blob) await add(`${nm}_reveal.${extOf(r.blob.type)}`, r.blob);
  }
  if (g.tier) await add('tier_list.png', await tierPNG(g)); else await add('final_card.png', await scorePNG(g));
  await add('timeline.png', await timelinePNG(g));
  return WAEWZip.makeZip(files.map(f => ({ ...f, name: folder + '/' + f.name })));
}
const EV_STYLE = { show: ['ON SCREEN', '#e3692f', '#161616'], reveal: ['REVEAL', '#f3c33b', '#161616'],
  award: ['POINT', '#1c8c7a', '#fff9ec'], wrong: ['WRONG', '#c1262f', '#fff9ec'], skip: ['SKIPPED', '#888', '#fff9ec'], mark: ['MARKER', '#f7d6de', '#161616'],
  tier: ['TIER', '#2456b1', '#fff9ec'], timer: ["TIME'S UP", '#c1262f', '#fff9ec'], replay: ['REPLAY', '#9cc3ff', '#161616'], end: ['END', '#161616', '#f3c33b'] };
async function timelinePNG(g = G) {
  const evs = g.events.filter(e => !e.undone && EV_STYLE[e.type] && (e.type !== 'timer' || e.text === "Time's up"));
  const W = 1600, top = 300, rowH = 74, H = top + Math.max(1, evs.length) * rowH + 120;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  try { await document.fonts.load('80px "Bowlby One"'); await document.fonts.load('800 30px Montserrat'); } catch (e) { }
  x.fillStyle = '#fff9ec'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#f3c33b'; x.fillRect(0, 0, W, top - 40); x.fillStyle = '#161616'; x.fillRect(0, top - 46, W, 6);
  x.fillStyle = '#161616'; x.font = '84px "Bowlby One", Impact, sans-serif'; x.textAlign = 'left'; x.fillText(g.title.slice(0, 26), 60, 120);
  x.font = '700 30px Montserrat, sans-serif';
  x.fillText(new Date(g.startedAt).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + (g.players.length ? '   ·   ' + g.players.map(p => `${p.name} ${p.score}`).join('  ·  ') : ''), 60, 175);
  x.font = '800 26px Montserrat, sans-serif'; x.fillStyle = '#161616';
  x.fillText('Times count from when Start was pressed (0:00).', 60, 225);
  evs.forEach((e, i) => {
    const y = top + i * rowH; const [tag, bg, fg] = EV_STYLE[e.type];
    if (i % 2) { x.fillStyle = '#f6ecd6'; x.fillRect(0, y, W, rowH); }
    x.fillStyle = '#161616'; x.font = '44px "Bowlby One", Impact, sans-serif'; x.fillText(vidTime(e.t, g), 60, y + 54);
    x.font = '800 22px Montserrat, sans-serif'; const tw = x.measureText(tag).width + 36;
    x.fillStyle = bg; roundRect(x, 250, y + 16, tw, 42, 21); x.fill(); x.fillStyle = fg; x.fillText(tag, 268, y + 45);
    x.fillStyle = '#161616'; x.font = '600 28px Montserrat, sans-serif';
    const txt = (e.round ? `#${e.round}  ` : '') + e.text.replace(/^Round \d+ shown — answer: /, '').replace(/^Revealed: /, '');
    x.fillText(txt.length > 70 ? txt.slice(0, 68) + '…' : txt, 250 + tw + 24, y + 47);
  });
  return new Promise(r => c.toBlob(r, 'image/png'));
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
  return `<header class="top"><nav class="nav">${t('home', 'Games')}${t('players', 'Players')}${t('library', 'Library')}${t('history', 'History')}</nav><span class="grow"></span>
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
    ${[...new Set(FORMATS.map(f => f.g))].map(g => `<section class="sec"><h2>${esc(g)}</h2><div class="grid">${FORMATS.filter(f => f.g === g).map(f => `<button class="fmt ${f.c}" data-act="setup" data-fmt="${f.id}"><h3>${esc(f.title)}</h3><p>${esc(f.blurb)}</p><span class="tag">${f.type === 'wiki' ? (scoring(f) ? 'Pictures · points' : 'Pictures · no points') : f.prepare ? 'Audio clips · points' : scoring(f) ? 'Cards · points' : 'Cards · no points'}${f.timer ? ' · timer' : ''}</span></button>`).join('')}</div></section>`).join('')}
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
    <div><b>How many items</b>${seg('count', [[5, '5'], [8, '8'], [10, '10'], [15, '15'], [20, '20']], su.count)}</div>
    ${fmtOpts(f).map(o => `<div><b>${esc(o.label)}</b>${seg('o.' + o.key, o.ch, su.o[o.key])}</div>`).join('')}
    ${f.type === 'text' ? `<div><b>Countdown timer</b> <span class="muted">starts when each card is shown</span>${seg('timer', [[0, 'Off'], [30, '30s'], [45, '45s'], [60, '1 min'], [90, '1:30'], [120, '2 min']], su.timer)}</div>` : ''}
    <button class="btn w sm moreopts" data-act="moreopts">${su.more ? 'Hide extra options ▲' : 'More options ▼'}</button>
    ${su.more ? `<label class="f">Title on screen<input type="text" data-bind="title" value="${esc(su.title)}"></label>` : ''}
    ${su.more && !scoring(f) ? `<div><b>Keep score?</b> <span class="muted">off = no players, just the cards</span>${seg('keepScore', [[0, 'No'], [1, 'Yes']], su.keepScore ? 1 : 0)}</div>` : ''}
    ${su.more && withPlayers(su) ? `<div><b>Points per correct answer</b>${seg('points', [[1, '1'], [2, '2'], [5, '5'], [10, '10']], su.points)}</div>` : ''}
    ${zoomOK ? `<div><b>Start zoomed in</b> <span class="muted">reveal zooms out. On your phone you can move and resize the zoom box, or turn it off, for each photo before it goes on screen.</span>${seg('zoom', [[0, 'Off'], [1, 'On']], su.zoom ? 1 : 0)}
      ${su.zoom ? seg('zoomLevel', [[1.8, 'A bit'], [2.6, 'Close'], [4, 'Very close']], su.zoomLevel) : ''}</div>` : ''}
    ${su.more ? `<div><b>Round cards</b> <span class="muted">"Round 3" screen between items, while you read the answer</span>${seg('roundCards', [[1, 'On'], [0, 'Off']], su.roundCards ? 1 : 0)}</div>` : ''}
    ${su.more && withPlayers(su) ? `<div><b>Tapping a player also reveals the answer</b>${seg('autoReveal', [[1, 'Yes'], [0, 'No']], su.autoReveal ? 1 : 0)}</div>` : ''}
  </div>
  <div class="card opts">${withPlayers(su) ? `<b>Who's playing? <span class="muted">(tap in seat order, left to right — keys 1–9)</span></b>
    <div class="row">${S.players.map(p => `<button class="chip ${chosen.has(p.id) ? 'on' : ''}" data-act="toggleP" data-id="${esc(p.id)}">${avHTML(p, URLS.get(p.photoId), 'avatar')}${esc(p.name)}${chosen.has(p.id) ? `<span class="n">${su.players.findIndex(x => x.id === p.id) + 1}</span>` : ''}</button>`).join('') || '<span class="muted">No saved players yet.</span>'}</div>
    <form class="row" data-form="guest"><input type="text" name="g" placeholder="Add a guest name" style="flex:1"><button class="btn sm" type="submit">Add guest</button></form>
    ${su.players.filter(p => p.guest).length ? `<div class="row">${su.players.filter(p => p.guest).map(p => `<button class="chip on" data-act="dropGuest" data-id="${esc(p.id)}">${esc(p.name)} <span class="n">${su.players.indexOf(p) + 1}</span> ✕</button>`).join('')}</div>` : ''}` : '<b>No players needed</b><p class="muted">Just the cards and the timer. Want winners? Open "More options" and turn on "Keep score".</p>'}
    <button class="btn y big" data-act="start">Start the game</button>
  </div></div>`;
}
function libraryView() {
  return `<section class="hero"><span class="pill">The library</span><h1>Your packs</h1><p>Packs are your own photos and audio clips: baby photos, Dubai close-ups, car sounds, songs and so on.</p></section>
  <section class="sec"><h2>Make a pack</h2><div class="grid">${PACK_IDEAS.map(([t, m, d], i) => `<button class="fmt c${i % 5}" data-act="newpack" data-t="${esc(t)}" data-m="${m}"><h3>${esc(t)}</h3><p>${esc(d)}</p><span class="tag">${m === 'audio' ? 'Audio pack' : 'Image pack'}</span></button>`).join('')}
    <button class="fmt c0" data-act="newpack" data-t="New pack" data-m="image"><h3>Blank pack</h3><p>Anything else.</p><span class="tag">Image pack</span></button></div></section>
  ${S.packs.length ? `<section class="sec"><h2>Your packs</h2><div class="card"><table class="tbl">${S.packs.map(p => `<tr><td><b>${esc(p.title)}</b></td><td>${p.items.length} items</td><td style="text-align:right"><button class="btn sm w" data-act="editpack" data-id="${esc(p.id)}">Edit</button> <button class="btn sm" data-act="setup" data-pack="${esc(p.id)}">Play</button></td></tr>`).join('')}</table></div></section>` : ''}`;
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
  return { intro: G.roundCards ? 'Start: show "Round 1"' : G.noScore ? 'Start: show the first card' : 'Start: show item 1', ready: `Show item ${G.idx + 1}`,
    shown: G.tier ? 'Pick a tier below' : hasAnswer(it) ? 'Reveal' : (last ? 'Finish' : 'Next card'), revealed: last ? 'Finish game' : 'Next item', end: '' };
};
// the photo the host can still set the zoom for: the one about to go on screen (or the one on screen, live, before its reveal)
function zoomTarget() {
  const it = curNextItem(); if (!it || it.kind !== 'image' || G.phase === 'end') return null;
  if (it === G.items[G.idx] && G.phase === 'revealed') return null;
  return it;
}
function setCrop(c) {
  const it = zoomTarget(); if (!it) return;
  it.crop = c ? clampCrop({ ...(it.crop || it.auto || defaultCrop(S.setup?.fmt || {}, S.setup?.zoomLevel)), ...c }) : null;
  renderGame(); if (it === G.items[G.idx]) pushStage(); else syncRemote();
}
const zboxStyle = c => `left:${(c.x - .5 / c.z) * 100}%;top:${(c.y - .5 / c.z) * 100}%;width:${100 / c.z}%;height:${100 / c.z}%`;
function setPeek(x, y) { const it = zoomTarget(); if (it && it.crop) setCrop({ x, y }); }
document.addEventListener('fullscreenchange', () => { if (G && S.view === 'game' && !S.console) fillShowbar(); if (G) syncRemote(); });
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
      ${G.phase === 'loading' ? `<div class="progress" style="max-width:600px;margin:0 auto"><i style="width:${Math.round(G.loadPct * 100)}%"></i></div>` : `<p style="text-align:center"><button class="btn" data-act="errback">Back</button></p>`}</main>`;
    syncRemote(); return;
  }
  const mode = S.console ? 'console' : 'show';
  if (!$('#stage') || app.dataset.mode !== mode) {
    app.dataset.mode = mode;
    app.innerHTML = mode === 'console'
      ? topBar() + `<div class="game"><div><div class="stagebox"><div id="stage" class="stage"></div></div><div class="awardbar" id="awardbar"></div>
      <p class="keys" style="margin-top:12px"><kbd>Space</kbd> next step · <kbd>1</kbd>–<kbd>9</kbd> point to player · <kbd>U</kbd> undo · <kbd>R</kbd> replay audio · <kbd>S</kbd> skip · <kbd>M</kbd> marker · <kbd>F</kbd> full screen · <kbd>H</kbd> hide controls</p></div>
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
    ${G.phase !== 'end' && !tvReady() ? `<span class="sb-warn">Click the screen to go full screen. ${G.phase === 'intro' ? 'Nothing moves on until you press Start on the phone.' : 'The game is paused until then.'}</span>` : ''}
    ${G.phase === 'end' ? `<div class="sb-mid"><button class="btn y sm" data-act="dl" ${G.zip ? '' : 'disabled'}>Download zip again</button><button class="btn w sm" data-act="again">Play again</button><button class="btn w sm" data-act="nav" data-v="home" ${G.saved ? '' : 'disabled'}>New game</button></div>`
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
  const peekIt = zoomTarget();
  const recent = G.events.slice(-40).reverse();
  $('#host').innerHTML = `
    ${G.phase === 'end' ? `<div class="card"><h2 style="font-size:28px">Game over</h2><p>${G.zip ? 'Zip downloaded and saved to History.' : 'Building your export…'}</p>
      <div class="row"><button class="btn y" data-act="dl" ${G.zip ? '' : 'disabled'}>Download zip</button><button class="btn w" data-act="again">Play again</button><button class="btn w" data-act="nav" data-v="home" ${G.saved ? '' : 'disabled'}>New game</button></div></div>` : `
    <div class="answer"><small>${G.phase === 'intro' ? 'First up' : G.phase === 'revealed' ? 'Up next' : 'Answer · round ' + (G.idx + 1) + ' of ' + G.items.length}</small>
      ${nextIt ? `<div class="a">${esc(nextIt.answer || nextIt.text)}</div>${nextIt.sub ? `<div class="s">${esc(nextIt.sub)}</div>` : ''}${nextIt.kind === 'text' && nextIt.answer ? `<div class="s">Q: ${esc(nextIt.text)}</div>` : ''}` : '<div class="a">That was the last one</div>'}
      ${peekIt ? `<div class="peek" data-act="peek" title="${peekIt.crop ? 'Click to move the zoom point' : ''}"><img src="${esc(gameURL(peekIt.mediaKey))}" alt="">${peekIt.crop ? `<span class="zbox" style="${zboxStyle(peekIt.crop)}"></span>` : ''}</div>` : ''}
    </div>
    ${G.tier && G.phase === 'shown' ? `<div class="tierbtns">${TIERS.map((t, i) => `<button class="btn tl-${t}" data-act="tier" data-sub="${t}">${t} <small>key ${i + 1}</small></button>`).join('')}</div>` : `<button class="btn y big" data-act="main">${MAIN_LABELS()[G.phase]}</button>`}
    <div class="row"><button class="btn w sm" data-act="replay" ${liveAudio() ? '' : 'disabled'}>Replay audio</button>
      <button class="btn w sm" data-act="skip" ${G.phase === 'ready' || G.phase === 'shown' ? '' : 'disabled'}>Skip item</button>
      <button class="btn w sm" data-act="undo">Undo point</button><button class="btn w sm" data-act="marker">Add marker</button></div>
    ${G.timer ? `<div class="row"><b>Timer</b><button class="btn b sm" data-act="timer" data-sub="toggle">${G.timer.endsAt ? 'Pause' : 'Start'}</button><button class="btn w sm" data-act="timer" data-sub="plus">+15s</button><button class="btn w sm" data-act="timer" data-sub="reset">Reset</button></div>` : ''}
    <div class="row"><button class="btn b sm" data-act="console">Hide controls</button><button class="btn b sm" data-act="screen">Open player screen</button><button class="btn b sm" data-act="fs">Full-screen stage</button>
      <button class="btn r sm" data-act="endnow">End game now</button></div>`}
    <div class="card"><b>Timeline</b> <span class="muted">time since Start</span>
      <div class="log">${recent.map(e => `<div><time>${vidTime(e.t)}</time><span>${e.undone ? '<s>' : ''}${esc(e.text)}${e.undone ? '</s>' : ''}</span></div>`).join('') || '<p class="muted">Nothing yet.</p>'}</div></div>`;
}

/* ---------- phone remote link (laptop side) ---------- */
let PIN = '', LINK = null, syncT = null;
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
  if (l.error === 'unavailable-id') return '<span class="r-dot lost"></span> This PIN is busy: the game is open in another tab, or the page was just reloaded. Close other tabs; it retries by itself.';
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
  const it = G.items[G.idx]; const nx = curNextItem(); const zt = zoomTarget();
  const live = (G.phase === 'shown' || G.phase === 'revealed') && it;
  const rev = G.phase === 'revealed';
  // what the TV is showing right now, so the phone can mirror it
  const tv = G.phase === 'intro' ? { mode: 'title', text: 'Title card: "' + G.title + '". Nothing shown yet.' }
    : G.phase === 'ready' ? { mode: 'card', text: `"Round ${G.idx + 1}" card. Item hidden.` }
    : live ? { mode: it.kind, text: it.kind === 'text' ? it.text : it.kind === 'audio' ? (rev ? 'Answer revealed' : 'Listen! Audio playing') : '', emoji: it.emoji,
      thumbKey: it.kind === 'image' ? it.mediaKey : null, crop: !rev && it.crop ? it.crop : null, revealed: rev, answer: rev ? (it.answer || '') : '' } : { mode: 'none', text: '' };
  const showNow = live && !rev; // host is looking at the item that is on screen
  const ans = showNow ? it : nx;
  return {
    phase: G.phase, title: G.title, round: G.idx + 1, total: G.items.length, mainLabel: MAIN_LABELS()[G.phase] || '', tv,
    answerLabel: showNow && G.tier ? `On screen now · ${G.idx + 1}/${G.items.length}` : showNow ? (hasAnswer(it) ? `Answer · on screen now · ${G.idx + 1}/${G.items.length}` : `Card ${G.idx + 1}/${G.items.length}`) : ans ? `Up next · not on screen yet · ${G.items.indexOf(ans) + 1}/${G.items.length}` : 'That was the last one',
    answer: ans ? (ans.answer || ans.name || ans.text) : 'That was the last one', sub: ans ? ans.sub || '' : '', question: ans && ans.kind === 'text' && ans.answer ? ans.text : '',
    zoom: zt ? { thumbKey: zt.mediaKey, crop: zt.crop, live: zt === it && G.phase === 'shown' } : null,
    players: G.players.map(p => ({ name: p.name, color: p.color, score: p.score, av: p.photoId })),
    elapsed: Date.now() - baseTime(),
    canSkip: canSkip(), canReplay: liveAudio(), canAward: G.phase === 'shown' || G.phase === 'revealed', needFs: G.phase !== 'end' && !tvReady(),
    timer: timerView(), hasTimer: !!G.timer,
    tier: G.tier ? { canPlace: G.phase === 'shown', counts: Object.fromEntries(TIERS.map(t => [t, G.items.filter(x => x.tier === t).length])) } : null,
    note: ans && ans.note && (showNow || G.phase === 'intro' || G.phase === 'revealed' || G.phase === 'ready') ? ans.note : '',
    recent: G.events.slice(-4).reverse().map(e => ({ time: vidTime(e.t), text: (e.undone ? '(undone) ' : '') + e.text })), saved: !!G.saved,
  };
}
function remoteMsg() {
  const base = { t: 'state' };
  if (G && (G.phase === 'loading' || G.phase === 'error')) return { ...base, view: G.phase, title: G.title, loadMsg: G.loadMsg, loadPct: G.loadPct };
  if (G) return { ...base, view: 'game', game: phoneGame() };
  return {
    ...base, view: 'lobby', catalog: {
      formats: FORMATS.map(f => ({ id: f.id, g: f.g, title: f.title, c: f.c, opts: fmtOpts(f), zoomable: !!f.zoomable, zoomOn: !!f.zoomOn, scoring: scoring(f), timer: f.timer || 0, text: f.type === 'text' })),
      packs: S.packs.map(p => ({ id: p.id, title: p.title, mode: p.mode, n: p.items.length })),
      players: S.players.map(p => ({ id: p.id, name: p.name, color: p.color, av: p.photoId })), last: LAST_PLAYERS,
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
const SENT_THUMBS = new Set();
const msgThumbKeys = msg => msg.game ? [msg.game.tv && msg.game.tv.thumbKey, msg.game.zoom && msg.game.zoom.thumbKey].filter(Boolean) : [];
function syncRemote() {
  if (!LINK || !LINK.count) return;
  clearTimeout(syncT);
  syncT = setTimeout(async () => {
    const msg = remoteMsg(); LINK.send(msg);
    for (const k of msgThumbKeys(msg)) if (!SENT_THUMBS.has(k)) { const d = await thumbFor(k); if (d) { SENT_THUMBS.add(k); LINK.send({ t: 'thumb', key: k, data: d }); } }
  }, 30);
}
async function onRemote(m, rid) {
  if (!m || !m.t) return;
  if (m.t === 'ping') return LINK.sendTo(rid, { t: 'pong' });
  if (m.t === 'hello') {
    SENT_THUMBS.clear();
    LINK.sendTo(rid, { t: 'avatars', map: AVS }); const msg = remoteMsg(); LINK.sendTo(rid, msg);
    for (const k of msgThumbKeys(msg)) { const d = await thumbFor(k); if (d) LINK.sendTo(rid, { t: 'thumb', key: k, data: d }); }
    return;
  }
  if (m.t === 'start') {
    if (G && !['end', 'error'].includes(G.phase)) return;
    if (G && G.phase === 'end' && !G.saved) return;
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
  if (a === 'exit') { if (G && !['end', 'error'].includes(G.phase)) return; if (G && G.phase === 'end' && !G.saved) return; stopAudio(); G = null; S.view = 'home'; render(); return; }
  if (!G || G.phase === 'loading' || G.phase === 'error') return;
  if (S.view !== 'game') { S.view = 'game'; render(); }
  if (['main', 'skip', 'tier', 'award', 'wrong'].includes(a) && G.phase !== 'end' && !tvReady()) { toast('Click the laptop screen to go full screen first'); fillShowbar(); syncRemote(); return; }
  if (a === 'main') { if (G.phase !== 'end') mainAction(); }
  else if (a === 'award') award(+m.i);
  else if (a === 'wrong') wrong(+m.i);
  else if (a === 'undo') undo();
  else if (a === 'skip') skip();
  else if (a === 'marker') marker();
  else if (a === 'replay') { if (liveAudio()) { playClip(G.items[G.idx]); log('replay', 'Audio replayed'); pushStage(); renderGame(); } }
  else if (a === 'endnow') { if (G.phase !== 'end') finish(); }
  else if (a === 'peek') setPeek(+m.x, +m.y);
  else if (a === 'crop') setCrop({ x: +m.x, y: +m.y, z: +m.z });
  else if (a === 'zoom') setCrop(m.on ? {} : null);
  else if (a === 'timer') timerCmd(m.sub);
  else if (a === 'tier') placeTier(m.sub);
  else if (a === 'again') { if (G.phase === 'end') { if (!G.saved) return toast('Still saving the zip, one second…'); G = null; startGame(); } }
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
    zoom: !!fmt.zoomOn, zoomLevel: 2.6, timer: fmt.timer || 0, keepScore: false, roundCards: scoring(fmt), o: Object.fromEntries(fmtOpts(fmt).map(o => [o.key, o.def])),
    players: prevPlayers.length ? prevPlayers : S.players.filter(p => LAST_PLAYERS.includes(p.id)).map(p => ({ ...p })),
  };
  S.view = 'setup'; render(); scrollTo(0, 0);
}

document.addEventListener('click', async e => {
  if (SCREEN) return;
  if (S.view === 'game' && !S.console && e.target.closest('#show .stagebox') && !document.fullscreenElement) { toggleFS(); return; }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act;
  if (el.tagName === 'INPUT') return; // file inputs handled on change
  if (ADMIN_ACTS.has(a) && !S.admin) return toast('Only admins can do that. Use the Admin button in the top bar.');
  if (a === 'admin') { if (S.admin) { S.admin = false; try { sessionStorage.removeItem('waew-admin'); } catch (e) { } document.body.classList.remove('admin'); render(); toast('Admin mode off'); } else openAdminModal(); return; }
  if (a === 'nav') { stopAudio(); if (G && (G.phase === 'error' || (G.phase === 'end' && G.saved))) { G = null; syncRemote(); } S.view = el.dataset.v; render(); scrollTo(0, 0); }
  else if (a === 'setup') openSetup(el.dataset.fmt, el.dataset.pack);
  else if (a === 'errback') { G = null; S.view = 'home'; render(); }
  else if (a === 'moreopts') { S.setup.more = !S.setup.more; render(); }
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
  else if (a === 'start') {
    if (G && G.phase === 'loading') return toast('A game is still loading');
    if (G && G.phase === 'end' && !G.saved) return toast('Still saving the last game, one second…');
    if (G && !['end', 'error'].includes(G.phase)) { if (!el.dataset.confirm) { el.dataset.confirm = 1; el.textContent = 'A game is running. Tap again to end it without saving'; return; } stopAudio(); }
    if (scoring(S.setup.fmt) || S.setup.keepScore) { if (!S.setup.players.length) return toast('Add at least one player'); }
    G = null; audioCtx().resume(); if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); startGame(); }
  else if (a === 'delplayer') { if (!el.dataset.confirm) { el.dataset.confirm = 1; el.textContent = 'Sure?'; return; } const gone = S.players.find(p => p.id === el.dataset.id); if (gone && gone.team) { REMOVED = [...new Set([...REMOVED, gone.name.toLowerCase()])]; await DB.put('kv', 'removedTeam', REMOVED); } S.players = S.players.filter(p => p.id !== el.dataset.id); await savePlayers(); render(); }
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
  else if (a === 'replay') { if (liveAudio()) { playClip(G.items[G.idx]); log('replay', 'Audio replayed'); pushStage(); renderGame(); } }
  else if (a === 'screen') openScreen();
  else if (a === 'fs') toggleFS();
  else if (a === 'console') { S.console = !S.console; renderGame(); }
  else if (a === 'timer') timerCmd(el.dataset.sub);
  else if (a === 'tier') placeTier(el.dataset.sub);
  else if (a === 'exitgame') { if (!el.dataset.confirm) { el.dataset.confirm = 1; el.textContent = 'Tap again to leave'; return; } stopAudio(); G = null; S.view = 'home'; render(); }
  else if (a === 'endnow') { if (!el.dataset.confirm) { el.dataset.confirm = 1; el.textContent = 'Tap again to end'; return; } finish(); }
  else if (a === 'dl') { if (G.zip) download(G.zip, G.zipName); }
  else if (a === 'again') { if (G && G.phase === 'end' && !G.saved) return toast('Still saving the zip, one second…'); const su = S.setup; G = null; S.setup = su; startGame(); }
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
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const k = e.key.toLowerCase();
  if (G.phase !== 'end' && !tvReady() && /^[ 1-9su]$|^enter$/.test(k)) { e.preventDefault(); toggleFS(); return; } // a key press is allowed to go full screen
  if (k === ' ' || k === 'enter') { e.preventDefault(); if (G.phase !== 'end') mainAction(); }
  else if (G.tier && /^[1-5]$/.test(k)) placeTier(TIERS[+k - 1]);
  else if (/^[1-9]$/.test(k)) award(+k - 1);
  else if (k === 'u') undo();
  else if (k === 'm') marker();
  else if (k === 's') skip();
  else if (k === 'r') { if (liveAudio()) { playClip(G.items[G.idx]); pushStage(); } }
  else if (k === 'f') toggleFS();
  else if (k === 'h') { S.console = !S.console; renderGame(); }
  else if (k === 't') timerCmd('toggle');
});
window.addEventListener('beforeunload', e => { if (G && G.phase !== 'end' && G.phase !== 'error' && G.events.length) { e.preventDefault(); e.returnValue = ''; } });

/* ================= boot ================= */
// The team roster (team.js) is added to the players on every laptop automatically.
let REMOVED = [], LAST_PLAYERS = [];
async function seedTeam() {
  REMOVED = (await DB.get('kv', 'removedTeam')) || [];
  let changed = false;
  for (const t of (window.WAEW_TEAM || [])) {
    let p = S.players.find(x => x.name.toLowerCase() === t.name.toLowerCase());
    if (!p && REMOVED.includes(t.name.toLowerCase())) continue;
    if (!p) { p = { id: uid(), name: t.name, color: PCOLORS[S.players.length % PCOLORS.length], team: true }; S.players.push(p); changed = true; }
    if (t.photo && !p.teamPhoto) {
      let b; try { b = await (await fetch(t.photo)).blob(); } catch (e) { continue; }
      p.photoId = 'ph_' + p.id + uid(); p.teamPhoto = true;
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
  LAST_PLAYERS = (await DB.get('kv', 'lastPlayers')) || [];
  for (const p of S.players) await blobURL(p.photoId);
  PIN = (await DB.get('kv', 'pin')) || String(Math.floor(100000 + Math.random() * 900000));
  await DB.put('kv', 'pin', PIN);
  render();
  startLink();
  if (!DB.db) toast('Heads up: this browser is not saving data. Use Chrome.');
})();
}
}
