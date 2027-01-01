const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const KEY = 'kia-v2';
const PER_ROUND = 10;
const CATS = {
  'Wereld': ['🌍', '#7cc8ff'], 'Wetenschap': ['🚀', '#8ce0c4'], 'Geschiedenis': ['🏛️', '#f9bb78'], 'Kunst & cultuur': ['🎨', '#ff9ec4'],
  'Geld & maatschappij': ['💸', '#c3e66e'], 'Natuur & dieren': ['🦊', '#86dd8a'], 'Mens & gedrag': ['🧠', '#c9b3ff'],
  'Sport': ['⚽', '#ffa285'], 'Muziek, film & games': ['🎧', '#ffd23f'], 'Actualiteit & trends': ['📱', '#9fe3f2'],
  'Oranje & koningshuis': ['👑', '#ffb35c'], "Tv & BN'ers": ['📺', '#ff9ec4'], 'Topografie': ['🗺️', '#8ce0c4'], 'Politiek': ['🗳️', '#c9b3ff'], 'Ruimte & sterren': ['🪐', '#9fb8ff'],
  'Lichaam & gezondheid': ['🫀', '#ff9b8a'], 'Uitvindingen': ['💡', '#ffd23f'], 'Records': ['🏆', '#f9bb78'], 'Eten & drinken': ['🍕', '#ffa285'], 'Mode & beauty': ['👗', '#ffb3de'],
  'Jaren 90 & 2000': ['📼', '#9fe3f2'], 'Misdaad & mysterie': ['🕵️', '#c4cfdf'], 'Mythen & legendes': ['🐉', '#86dd8a'],
};
const cats = Object.keys(CATS);
// Soorten vragen die je los kunt kiezen; de naam is gelijk aan `vorm` in de vraag.
const SOORTEN = [['Showbizz', '⭐ Showbizz'], ['TikTok & internet', '📱 TikTok'], ['Straattaal', '🧢 Straattaal'], ['Spreekwoord', '🐒 Spreekwoorden'], ['Afkorting', '🔤 Afkortingen'], ['Quote of songtekst', '🎤 Quotes'], ['Bizar maar waar', '🤯 Bizar'], ['Emoji & emoticons', '😀 Emoji']];
const fresh = () => ({ played: 0, correct: 0, best: 0, byCat: {}, rounds: {}, review: [], players: [], skill: 2.5, seen: [], groupSeen: [], name: '', battles: {} });
const pick = a => a[Math.floor(Math.random() * a.length)];

let state = load();
let packs = [];        // weekpakketten, nieuwste eerst
let loadedAt = 0;
let chosen = '';       // gekozen week op home; leeg = nieuwste
let game = null;
let updateReady = false;   // nieuwe versie binnen: ververs zodra er geen ronde bezig is

function load() {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return fresh(); }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* privémodus: spelen kan gewoon door */ } }
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2400); }
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const byLevel = (a, b) => a.level - b.level;

function show(id, color) {
  $$('.screen').forEach(x => x.classList.toggle('active', x.id === id));
  document.body.dataset.screen = id;
  document.body.style.removeProperty('--bg');
  if (color) document.body.style.setProperty('--bg', color);
  $('meta[name=theme-color]').content = getComputedStyle(document.body).getPropertyValue('--bg').trim();
  $('#navHome').classList.toggle('active', id === 'home');
  $('#navStats').classList.toggle('active', id === 'stats');
  window.scrollTo(0, 0);
}
function confetti(n) {
  const box = $('#confetti');
  for (let i = 0; i < n; i++) {
    const c = el('i');
    c.style.cssText = `left:${Math.random() * 100}%;background:${pick(['#ff5c9a', '#ffffff', '#23123d', '#ffd23f', '#4fb2ff', '#4fd06a'])};--x:${Math.random() * 120 - 60}px;--r:${Math.random() * 1000 - 500}deg;animation-duration:${1.2 + Math.random() * 1.3}s;animation-delay:${Math.random() * .25}s`;
    c.onanimationend = () => c.remove();
    box.append(c);
  }
  setTimeout(() => box.replaceChildren(), 3500);
}
// Na een automatische update laat de app even weten dat hij bijgewerkt is.
function reloadNew() { try { sessionStorage.setItem('kia-nieuw', '1'); } catch { /* geen opslag */ } location.reload(); }
function goHome() { if (updateReady) return reloadNew(); refreshHome(); show('home'); }
function goStats() { refreshStats(); show('stats'); }

/* ---------- vragen laden ---------- */
async function loadPacks() {
  try {
    const { weeks } = await (await fetch('weeks/index.json')).json();
    const got = await Promise.all(weeks.slice(0, 12).map(w => fetch(`weeks/${w}.json`).then(r => r.ok ? r.json() : null).catch(() => null)));
    packs = got.filter(Boolean);
    loadedAt = Date.now();
  } catch { /* geen verbinding: houd wat er al is */ }
  refreshHome();
  readLink();   // een battle-link kan vragen uit een weekpakket bevatten, dus pas na het laden
}
const LAST_PACK = new Date(2027, 0, 18);   // op deze maandag komt de laatste set nieuwe vragen
const moreComing = () => new Date() < LAST_PACK;
const activePack = () => packs.find(p => p.week === chosen) || packs[0];
const weekLabel = pack => `Week ${Number(pack.week.slice(-2))}`;
const roundsDone = pack => Math.min(state.rounds[pack.week] || 0, roundCount(pack));
const allQuestions = () => [...packs.flatMap(p => p.questions), ...window.QUESTIONS];

const roundCount = pack => Math.ceil(pack.questions.length / PER_ROUND);

/* ---------- home en statistieken ---------- */
const percent = (c, p) => p ? Math.round(c / p * 100) + '%' : '—';
// Elke dag een andere quote op de homepage.
const QUOTES = [
  ['Kennis is macht.', 'Francis Bacon, filosoof'],
  ['Elk nadeel heb z’n voordeel.', 'Johan Cruijff, voetballer'],
  ['Verbeelding is belangrijker dan kennis.', 'Albert Einstein, natuurkundige'],
  ['Het leven is als fietsen. Om je evenwicht te bewaren, moet je blijven bewegen.', 'Albert Einstein, natuurkundige'],
  ['Onderwijs is het krachtigste wapen dat je kunt gebruiken om de wereld te veranderen.', 'Nelson Mandela, president van Zuid-Afrika'],
  ['Ik weet dat ik niets weet.', 'Socrates, filosoof'],
  ['Je gaat het pas zien als je het doorhebt.', 'Johan Cruijff, voetballer'],
];
function refreshQuote() {
  const now = new Date(), day = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(2027, 0, 1)) / 864e5);
  const [text, who] = QUOTES[((day % QUOTES.length) + QUOTES.length) % QUOTES.length];
  $('#quoteText').textContent = `“${text}”`; $('#quoteWho').textContent = who;
}
function refreshHome() {
  const pack = activePack(), btn = $('#weekStart');
  refreshQuote();
  if (pack) {
    const total = roundCount(pack), done = roundsDone(pack);
    $('#weekPill').textContent = weekLabel(pack);
    $('#weekTitle').textContent = done === total ? 'Uitgespeeld!' : 'De weekquiz';
    $('#weekText').textContent = done === total ? pack === packs[0] && moreComing() ? 'Alles gehad! Maandag staan er nieuwe vragen klaar.' : 'Alles gehad! Kies een andere week of een onderwerp.' : done ? `Nog ${total - done} ${total - done === 1 ? 'ronde' : 'rondes'} te gaan.` : `${pack.questions.length} vragen, in ${total} korte rondes.`;
    $('#weekDots').replaceChildren(...Array.from({ length: total }, (_, i) => el('i', i < done ? 'done' : i === done ? 'now' : '')));
    $('#weekDots').setAttribute('aria-label', `${done} van ${total} rondes gespeeld`);
    btn.textContent = done === total ? 'Speel opnieuw' : `Speel ronde ${done + 1}`;
  }
  btn.disabled = !pack;
  $('#weekNews').textContent = `✨ ${allQuestions().length} vragen${moreComing() ? ' · elke maandag +100' : ''}`;
  $('#weekNews').classList.toggle('hidden', !pack);
  $('#weeksWrap').classList.toggle('hidden', packs.length < 2);
  $('#weeks').replaceChildren(...packs.map(p => {
    const b = el('button', 'chip', weekLabel(p) + (roundsDone(p) === roundCount(p) ? ' ✓' : ''));
    b.setAttribute('aria-pressed', p === pack);
    b.onclick = () => { chosen = p === packs[0] ? '' : p.week; refreshHome(); };
    return b;
  }));
  const known = new Set(allQuestions().map(q => q.id)), missed = state.review.filter(id => known.has(id)).length;
  $('#reviewStart').classList.toggle('hidden', !missed);
  $('#reviewCount').textContent = `${missed} ${missed === 1 ? 'vraag' : 'vragen'} die je eerder miste`;
  const open = unseenQuestions().length;
  $('#unseenStart').classList.toggle('hidden', !open);
  $('#unseenCount').textContent = `${open} ${open === 1 ? 'vraag' : 'vragen'} die je nog nooit kreeg`;
}
function refreshStats() {
  $('#statPlayed').textContent = state.played;
  $('#statAccuracy').textContent = percent(state.correct, state.played);
  $('#statBest').textContent = state.best;
  $('#categoryStats').replaceChildren(...cats.map(c => {
    const x = state.byCat[c] || { played: 0, correct: 0 }, row = el('div', 'cat-stat'), bar = el('div', 'bar'), fill = el('span');
    fill.style.width = x.played ? percent(x.correct, x.played) : '0';
    bar.append(fill);
    row.append(el('span', '', CATS[c][0]), el('b', '', c), el('span', '', x.played ? `${percent(x.correct, x.played)} · ${x.played} ${x.played === 1 ? 'vraag' : 'vragen'}` : 'Nog niet gespeeld'), bar);
    return row;
  }));
}

/* ---------- spel kiezen ---------- */
let setupMode = 'solo', setupWhat = 'week', setupCount = 5;
function chips(box, items, value, onPick) {
  $(box).replaceChildren(...items.map(([v, label]) => {
    const b = el('button', 'chip', label); b.setAttribute('aria-pressed', v === value);
    b.onclick = () => { $$(`${box} .chip`).forEach(x => x.setAttribute('aria-pressed', x === b)); onPick(v); };
    return b;
  }));
}
function addPlayer(name = '') {
  const list = $('#playerList');
  if (list.children.length >= 8) return;
  const row = el('div', 'player-row'), input = el('input'), del = el('button', '', '✕');
  input.value = name; input.maxLength = 20; input.autocomplete = 'off'; input.enterKeyHint = 'done';
  input.placeholder = `Speler ${list.children.length + 1}`; input.setAttribute('aria-label', 'Naam van speler');
  del.setAttribute('aria-label', 'Speler weghalen');
  del.onclick = () => { if (list.children.length > 2) row.remove(); else input.value = ''; $('#addPlayer').classList.remove('hidden'); };
  row.append(input, del); list.append(row);
  $('#addPlayer').classList.toggle('hidden', list.children.length >= 8);
  return input;
}
function setup(mode, what = 'week') {
  setupMode = mode; setupWhat = what; setupCount = 5;
  const group = mode === 'group';
  $('#setupTitle').textContent = group ? 'Met vrienden' : 'Kies een onderwerp';
  $('#playersWrap').classList.toggle('hidden', !group);
  $('#playerList').replaceChildren();
  (state.players.length > 1 ? state.players : ['', '']).forEach(n => addPlayer(n));
  $('#countLabel').textContent = group ? 'Vragen per speler' : 'Hoeveel vragen?';
  chips('#topics', [['week', '🔥 Nieuwste vragen'], ['all', '🎲 Alles door elkaar'], ['actueel', '🗞️ Alleen actueel'], ['algemeen', '💡 Alleen algemeen'], ['jong', '⚡ Gen Z (19-23)'], ...SOORTEN, ...cats.map(c => [c, `${CATS[c][0]} ${c}`])], setupWhat, v => setupWhat = v);
  chips('#counts', (group ? [3, 5, 10] : [5, 10, 20]).map(n => [n, String(n)]), setupCount, v => setupCount = v);
  show('setup');
}
function startSetup() {
  const what = setupWhat, group = setupMode === 'group';
  let players = [''];
  if (group) {
    players = [...new Set($$('#playerList input').map(i => i.value.trim()).filter(Boolean))];
    if (players.length < 2) return toast('Vul minstens twee verschillende namen in.');
    state.players = players; save();
  }
  const week = packs[0]?.questions || [];
  const pool = what === 'week' && week.length ? week
    : what === 'week' || what === 'all' ? allQuestions()
    : what === 'algemeen' ? allQuestions().filter(q => q.type !== 'actueel')
    : what === 'actueel' ? allQuestions().filter(q => q.type === 'actueel')
    : what === 'jong' ? allQuestions().filter(q => q.jong)
    : SOORTEN.some(([v]) => v === what) ? allQuestions().filter(q => q.vorm === what)
    : allQuestions().filter(q => q.cat === what);
  // Iedere speler krijgt evenveel vragen.
  const each = Math.min(setupCount, Math.floor(pool.length / players.length));
  if (!each) return toast('Hier zijn nog niet genoeg vragen voor.');
  if (each < setupCount) toast(`Hier zijn ${each} vragen${group ? ' per speler' : ''} beschikbaar.`);
  startGame({ mode: setupMode, pool, total: each * players.length, players });
}
function startWeek() {
  const pack = activePack(); if (!pack) return;
  if (roundsDone(pack) >= roundCount(pack)) {
    const ids = new Set(pack.questions.map(q => q.id));
    state.rounds[pack.week] = 0; state.seen = state.seen.filter(id => !ids.has(id)); save();
  }
  startGame({ mode: 'week', week: pack.week, pool: [...pack.questions, ...window.QUESTIONS], total: PER_ROUND, players: [''] });
}
const unseenQuestions = () => { const seen = new Set(state.seen); return allQuestions().filter(q => !seen.has(q.id)); };
function startUnseen() {
  const pool = unseenQuestions(); if (!pool.length) return refreshHome();
  startGame({ mode: 'solo', pool, total: Math.min(PER_ROUND, pool.length), players: [''] });
}
/* ---------- battle op afstand ----------
   Wie een battle speelt, stuurt een link met de vragen en zijn score. Wie de link opent, krijgt dezelfde vragen.
   Er gaat niets naar een server: alles staat in de link en op de eigen telefoon. */
const BATTLE_LEVELS = [...Array(3).fill(1), ...Array(6).fill(2), ...Array(9).fill(3), ...Array(9).fill(4)];   // 27 vragen, voor 2027
// Snelheid telt zwaar mee: binnen 3 seconden 25 bonuspunten (evenveel als de moeilijkste vraag), daarna minder, na 20 seconden niets.
const SPEED_MAX = 25;
const speedBonus = s => Math.round(SPEED_MAX * Math.min(1, Math.max(0, (20 - s) / 17)));
const clock = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const better = (a, b) => b.score - a.score || (a.time ?? 1e9) - (b.time ?? 1e9);   // gelijke punten: de snelste wint
let invite = null;   // { ids, key, from, score, correct } uit een geopende link
const battleKey = ids => ids.join(',');
const cleanName = s => String(s || '').replace(/[~|]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
// Een uitslag-link (terugsturen) neemt de hele stand mee, zodat die ook klopt op een telefoon of browser waar je nog niet speelde.
function battleLink(ids, score, correct, time, others) {
  const p = new URLSearchParams({ battle: battleKey(ids), van: state.name, p: score, g: correct, t: Math.round(time) });
  if (others) { p.set('uitslag', '1'); p.set('r', standText(others)); }
  return `${location.origin}${location.pathname}#${p}`;
}
const standText = rows => Object.entries(rows).map(([n, r]) => [n, r.score, r.correct, r.time ?? ''].join('~')).join('|');
// Vanaf de stand nodig je nog iemand uit: de link bevat de hele stand, iedereen kan er nog bij.
let standKey = '';
async function inviteMore() {
  const b = state.battles[standKey]; if (!b) return;
  const rows = { ...b.others, ...(b.me && state.name ? { [state.name]: b.me } : {}) };
  const url = `${location.origin}${location.pathname}#${new URLSearchParams({ battle: standKey, uitslag: '1', r: standText(rows) })}`;
  const top = Object.entries(rows).sort((x, y) => better(x[1], y[1])).slice(0, 3).map(([n, r]) => `${n} ${r.score}`).join(', ');
  const text = `⚔️ Doe mee met onze KNOW IT ALL-battle! De stand: ${top}. Je krijgt dezelfde ${standKey.split(',').length} vragen:`;
  if (navigator.share) { try { await navigator.share({ text, url }); } catch { /* geannuleerd */ } return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast('Gekopieerd. Plak het in een appje.'); } catch { toast(url); }
}
function readLink() {
  if (!location.hash.startsWith('#battle=')) return;
  const p = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, '', location.pathname);
  const ids = (p.get('battle') || '').split(',').filter(Boolean).slice(0, 40), from = cleanName(p.get('van'));
  const score = Math.max(0, parseInt(p.get('p'), 10) || 0), correct = Math.max(0, parseInt(p.get('g'), 10) || 0), t = parseInt(p.get('t'), 10), time = t >= 0 ? t : undefined;
  if (!ids.length) return;
  const key = battleKey(ids), b = state.battles[key] ||= { at: Date.now(), others: {} };
  const num = v => { const n = parseInt(v, 10); return n >= 0 ? n : undefined; };
  for (const part of (p.get('r') || '').split('|').slice(0, 30)) {
    const [n, s, g, tt] = part.split('~'), name = cleanName(n);
    if (name && name !== state.name && !b.others[name]) b.others[name] = { score: num(s) || 0, correct: num(g) || 0, time: num(tt) };
  }
  if (from && from !== state.name) b.others[from] = { score, correct, time };
  save();
  invite = { ids, key, from, score, correct, time, result: p.get('uitslag') === '1' };
  openBattle();
}
function board(b) {
  const rows = [...(b.me ? [['Jij', b.me]] : []), ...Object.entries(b.others)].sort((x, y) => better(x[1], y[1]));
  return rows.map(([name, r]) => {
    const row = el('div', 'rank' + (!better(r, rows[0][1]) ? ' first' : ''));
    const who = el('b', '', name); who.append(el('small', '', `${r.correct} van de ${b.total || 27} goed${r.time !== undefined ? ` · ⏱️ ${clock(r.time)}` : ''}`));
    row.append(el('span', 'rank-pos', String(rows.findIndex(x => !better(x[1], r)) + 1)), who, el('strong', '', String(r.score)));
    return row;
  });
}
function openBattle() {
  const b = invite && state.battles[invite.key], played = !!b?.me, done = played || !!invite?.result;
  $('#battleName').value = state.name;
  $('#battleNameWrap').classList.toggle('hidden', played);
  $('#battleBoard').classList.toggle('hidden', !done);
  if (done) $('#battleBoard').replaceChildren(...board(b));
  standKey = done ? invite.key : '';
  $('#battleInvite').classList.toggle('hidden', !done);
  $('#battleTitle').textContent = done ? 'De stand' : invite?.from ? `${invite.from} daagt je uit!` : 'Battle 2027';
  $('#battleRules').classList.toggle('hidden', played);
  $('#battleCopy').textContent = played ? 'Wie de link nog opent, komt er ook bij te staan.'
    : done ? `Doe mee! Je krijgt dezelfde ${invite.ids.length} vragen en komt erbij in de stand.`
    : invite ? `${invite.from || 'Je vriend'} haalde ${invite.score} punten${invite.time !== undefined ? ` in ${clock(invite.time)}` : ''}. Jij krijgt precies dezelfde ${invite.ids.length} vragen. Lukt het je om dat te verslaan?`
    : 'Je speelt 27 vragen, voor 2027. Daarna stuur je een link. Wie hem opent, krijgt precies dezelfde vragen en ziet wie er wint.';
  $('#battleStart').textContent = played ? 'Nieuwe battle' : done ? 'Speel ook mee' : invite ? 'Accepteer de uitdaging' : 'Start de battle';
  if (played) invite = null;
  show('battle');
}
function startBattle() {
  const name = cleanName($('#battleName').value);
  if (!$('#battleNameWrap').classList.contains('hidden')) {
    if (!name) { $('#battleName').focus(); return toast('Vul eerst je naam in.'); }
    state.name = name; save();
  } else if (!invite) return (invite = null, openBattle());
  let deck;
  if (invite) {
    const byId = new Map(allQuestions().map(q => [q.id, q]));
    deck = invite.ids.map(id => byId.get(id)).filter(Boolean);
    if (deck.length < invite.ids.length) toast('Een paar vragen ontbreken. Ververs de app en probeer het nog eens.');
    if (!deck.length) return;
  } else {
    // Van makkelijk naar pittig, alleen met vragen die je zelf nog nooit kreeg. Pas als die op zijn, komen oude terug.
    const seen = new Set([...state.seen, ...state.groupSeen]), fresh = shuffle(allQuestions().filter(q => !seen.has(q.id)));
    const pool = fresh.length >= BATTLE_LEVELS.length ? fresh : [...fresh, ...shuffle(allQuestions().filter(q => seen.has(q.id)))], used = new Set(), cats = new Set();
    const fits = [(q, l) => q.level === l && !cats.has(q.cat), (q, l) => q.level === l, () => true];
    deck = BATTLE_LEVELS.map(l => { let q; for (const f of fits) if ((q = pool.find(x => !used.has(x.id) && f(x, l)))) break; used.add(q.id); cats.add(q.cat); return q; });
  }
  startGame({ mode: 'battle', deck, players: [''] });
  game.battle = invite ? invite.key : battleKey(deck.map(q => q.id));
  invite = null;
}
function finishBattle(me) {
  const b = state.battles[game.battle] ||= { others: {} };
  b.at = Date.now(); b.total = game.total; b.me = { score: me.score, correct: me.correct, time: Math.round(game.time) };
  // Bewaar alleen de laatste 20 battles.
  const keys = Object.keys(state.battles).sort((x, y) => state.battles[y].at - state.battles[x].at);
  keys.slice(20).forEach(k => delete state.battles[k]);
  save();
  const rivals = Object.entries(b.others);
  $('#ranking').classList.toggle('hidden', !rivals.length);
  if (rivals.length) {
    $('#ranking').replaceChildren(...board(b));
    const top = rivals.map(([, r]) => r).sort(better)[0], d = better(b.me, top);
    $('#resultTitle').textContent = d < 0 ? 'Jij wint! 🏆' : d === 0 ? 'Gelijkspel! 🤝' : 'Net verloren 😅';
    $('#resultCopy').textContent = `Je tijd: ${clock(game.time)}. Deel de stand met de groep of daag iemand nieuw uit. Wie nog niet speelde, krijgt dezelfde vragen.`;
  } else {
    $('#resultTitle').textContent = 'Nu de uitdaging sturen! ⚔️';
    $('#resultCopy').textContent = `Je tijd: ${clock(game.time)}. Stuur de link naar je vrienden. Zij krijgen precies dezelfde vragen.`;
  }
  $('#shareBtn').textContent = rivals.length ? '📤 Deel de stand en daag anderen uit' : '📤 Daag iemand uit';
  $('#playAgain').textContent = 'Nieuwe battle';
  $('#playAgain').onclick = () => { invite = null; openBattle(); };
}
function startReview() {
  const ids = new Set(state.review), deck = allQuestions().filter(q => ids.has(q.id));
  if (!deck.length) { state.review = []; save(); refreshHome(); return; }
  startGame({ mode: 'review', deck: shuffle(deck).slice(0, PER_ROUND).sort(byLevel), players: [''] });
}

/* ---------- spelen ---------- */
// Met een vaste deck (nog eens proberen) of met een pool waaruit per beurt een passende vraag komt.
function startGame({ mode, week, deck = [], pool = [], total = deck.length, players }) {
  const level = mode === 'group' ? 2.5 : Math.max(1.5, state.skill - .25);
  game = { mode, week, deck, pool, total, pos: 0, streak: 0, bestStreak: 0, answered: false, players: players.map(name => ({ name, score: 0, correct: 0, fifty: true, level })) };
  nextTurn();
}
const POINTS = [0, 10, 15, 20, 25];
// Kiest de vraag die het best past bij het niveau van de speler die aan de beurt is.
function drawQuestion() {
  if (game.deck[game.pos]) return;
  const week = game.mode === 'week', target = Math.round(current().level), last = game.deck.at(-1);
  const used = new Set(game.deck.map(q => q.id)), seen = new Set(isGroup() ? state.groupSeen : state.seen);
  const wanted = game.pos % 2 ? 'actueel' : 'algemeen';
  const cost = q => Math.abs(q.level - target)
    + (seen.has(q.id) ? (week ? 20 : 3) : 0)
    + (week && (q.type || 'algemeen') !== wanted ? 50 : 0)
    + (week && !q.id.startsWith(game.week) ? .5 : 0)                      // liever een vraag uit de week zelf
    + (last && last.cat === q.cat ? .3 : 0)
    + (last?.vorm && last.vorm === q.vorm ? .4 : 0);   // niet twee keer dezelfde soort vraag achter elkaar
  const options = shuffle(game.pool.filter(q => !used.has(q.id))).map(q => [cost(q), q]);
  game.deck.push(options.reduce((a, b) => b[0] < a[0] ? b : a)[1]);
}
const current = () => game.players[game.pos % game.players.length];
const isGroup = () => game.mode === 'group';

function nextTurn() {
  drawQuestion();
  if (!isGroup()) return renderQuestion();
  const p = current();
  $('#passName').textContent = p.name;
  $('#passScore').textContent = game.pos < game.players.length ? 'Jij bent aan de beurt.' : `Je hebt ${p.score} punten.`;
  show('pass', CATS[game.deck[game.pos].cat][1]);
}
function renderQuestion() {
  const q = game.deck[game.pos], p = current();
  game.answered = false; game.helped = false;
  show('game', CATS[q.cat][1]);
  $('#game').classList.remove('answered');
  $('#roundLabel').textContent = isGroup() ? p.name : `Vraag ${game.pos + 1} van ${game.total}`;
  $('#scoreLabel').textContent = `${p.score} ${p.score === 1 ? 'punt' : 'punten'}`;
  $('#progressBar').style.width = `${game.pos / game.total * 100}%`;
  $('#questionIcon').textContent = CATS[q.cat][0];
  $('#questionCat').textContent = q.vorm || q.cat;
  $('#questionType').classList.toggle('hidden', q.type !== 'actueel');
  $('#questionText').textContent = q.q;
  const two = q.opts.length === 2, opts = q.opts.map((text, i) => ({ text, ok: i === q.a }));   // twee: waar of niet waar
  $('#answerList').replaceChildren(...(two ? opts : shuffle(opts)).map(o => {
    const b = el('button', 'answer'); b.append(el('span', '', o.text), el('span', 'mark'));
    b.dataset.ok = o.ok ? '1' : ''; b.onclick = () => choose(b); return b;
  }));
  $('#hintText').classList.add('hidden');
  $('#helpRow').classList.toggle('hidden', two && !q.hint);
  $('#fiftyBtn').classList.toggle('hidden', two);
  $('#hintBtn').classList.toggle('hidden', !q.hint); $('#hintBtn').disabled = false;
  $('#fiftyBtn').disabled = !p.fifty; $('#fiftyBtn').textContent = p.fifty ? '✂️ 50/50' : '50/50 is op';
  $('#explanation').classList.add('hidden');
  const speed = game.mode === 'battle', bar = $('#speedBar');
  $('#speed').classList.toggle('hidden', !speed);
  bar.classList.remove('run'); void bar.offsetWidth; if (speed) bar.classList.add('run');
  game.t0 = performance.now();
  // Wat de vraag nu nog oplevert. In de battle telt de snelheidsbonus zichtbaar af.
  clearInterval(game.tick);
  game.showPoints = () => {
    const base = game.helped ? Math.ceil(POINTS[q.level] / 2) : POINTS[q.level];
    if (!speed) { $('#questionPoints').textContent = `${base} punten`; return; }
    const bonus = speedBonus((performance.now() - game.t0) / 1000);
    $('#questionPoints').textContent = `${base} + ⚡${bonus} punten`;
    $('#questionPoints').setAttribute('aria-label', `${base} punten plus ${bonus} snelheidspunten`);
  };
  game.showPoints();
  if (speed) game.tick = setInterval(() => game.answered || document.body.dataset.screen !== 'game' ? clearInterval(game.tick) : game.showPoints(), 200);
}
function useHint() {
  if (game.answered) return;
  game.helped = true; $('#hintBtn').disabled = true; game.showPoints();
  $('#hintText').textContent = game.deck[game.pos].hint; $('#hintText').classList.remove('hidden');
}
function useFifty() {
  const p = current(); if (game.answered || !p.fifty || $$('.answer').length < 4) return;
  p.fifty = false; game.helped = true; game.showPoints();
  shuffle($$('.answer').filter(b => !b.dataset.ok)).slice(0, 2).forEach(b => { b.disabled = true; b.classList.add('gone'); });
  $('#fiftyBtn').disabled = true; $('#fiftyBtn').textContent = '50/50 is op';
}
function choose(btn) {
  if (game.answered) return;
  game.answered = true;
  const q = game.deck[game.pos], p = current(), ok = !!btn.dataset.ok, secs = (performance.now() - game.t0) / 1000;
  game.time = (game.time || 0) + Math.min(secs, 120);   // een vergeten telefoon telt niet eindeloos door
  $$('.answer').forEach(b => { b.disabled = true; if (b.dataset.ok) { b.classList.add('correct'); b.querySelector('.mark').textContent = '✓'; } });
  $('#game').classList.add('answered');
  if (ok) {
    const pts = game.helped ? Math.ceil(POINTS[q.level] / 2) : POINTS[q.level];
    const fast = game.mode === 'battle' ? speedBonus(secs) : 0;
    p.score += pts + fast; p.correct++; game.streak++; game.bestStreak = Math.max(game.bestStreak, game.streak);
    $('#feedback').textContent = !isGroup() && game.streak >= 3 ? `${game.streak} op rij! 🔥 +${pts}` : `${pick(['Goed! ✨', 'Slay! 💅', 'Sheesh! 🔥', 'W! 🙌', 'Yes! 😎', 'Big brain! 🧠'])} +${pts}`;
    if (fast) $('#feedback').textContent += ` · ⚡ +${fast} snel`;
    confetti(24);
  } else {
    btn.classList.add('wrong'); btn.querySelector('.mark').textContent = '✕'; game.streak = 0;
    $('#feedback').textContent = pick(['Net niet 🫣', 'Oeps 💀', 'Bijna! 😅', 'Weer iets geleerd 🤓']);
  }
  // Goed: flink lastiger. Fout: een kleine stap terug. Met hulp blijft het niveau gelijk.
  if (game.mode !== 'review' && !(ok && game.helped)) {
    const before = Math.round(p.level);
    p.level = Math.min(4, Math.max(1, p.level + (ok ? .75 : -.5)));
    if (Math.round(p.level) > before && game.pos + game.players.length < game.total) $('#feedback').textContent += ' · Nu wat pittiger 🌶️';
    if (!isGroup()) state.skill = p.level;
  }
  if (isGroup()) { state.groupSeen = [...state.groupSeen, q.id].slice(-2000); save(); }
  $('#scoreLabel').textContent = `${p.score} ${p.score === 1 ? 'punt' : 'punten'}`;
  $('#helpRow').classList.add('hidden');
  $('#hintText').classList.add('hidden');
  $('#explanationText').textContent = q.why;
  const src = $('#sourceLink'), safe = /^https:\/\//.test(q.source?.url || '');
  src.classList.toggle('hidden', !safe);
  if (safe) { src.href = q.source.url; src.textContent = `Bron: ${q.source.name} ↗`; } else src.removeAttribute('href');
  $('#explanation').classList.remove('hidden');
  $('#nextQuestion').textContent = game.pos === game.total - 1 ? 'Bekijk de uitslag' : 'Volgende';
  $('#explanation').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  // Met vrienden telt niet mee voor je eigen voortgang.
  if (!isGroup()) {
    const c = state.byCat[q.cat] ||= { played: 0, correct: 0 };
    c.played++; state.played++; if (ok) { c.correct++; state.correct++; }
    state.review = state.review.filter(id => id !== q.id);
    if (!state.seen.includes(q.id)) state.seen = [...state.seen, q.id].slice(-5000);
    if (!ok) state.review = [...state.review, q.id].slice(-100);
    save();
  }
}
function next() {
  if (!game?.answered) return;
  if (++game.pos < game.total) nextTurn(); else finish();
}
function finish() {
  const total = game.total, group = isGroup(), me = game.players[0];
  $('#ranking').classList.toggle('hidden', !group);
  $('#soloResult').classList.toggle('hidden', group);
  if (group) {
    const ranked = [...game.players].sort((a, b) => b.score - a.score), top = ranked.filter(p => p.score === ranked[0].score);
    $('#resultTitle').textContent = top.length > 1 ? 'Gelijkspel!' : `${top[0].name} wint!`;
    $('#resultCopy').textContent = top.length > 1 ? `${top.map(p => p.name).join(' en ')} delen de eerste plaats.` : 'Tijd voor een revanche?';
    const each = total / game.players.length;
    $('#ranking').replaceChildren(...ranked.map(p => {
      const row = el('div', 'rank' + (p.score === ranked[0].score ? ' first' : ''));
      const name = el('b', '', p.name); name.append(el('small', '', `${p.correct} van de ${each} goed`));
      row.append(el('span', 'rank-pos', String(ranked.findIndex(x => x.score === p.score) + 1)), name, el('strong', '', `${p.score}`));
      return row;
    }));
  } else {
    const record = me.score > state.best;
    state.best = Math.max(state.best, me.score);
    if (game.mode === 'week') state.rounds[game.week] = (state.rounds[game.week] || 0) + 1;
    save();
    $('#resultTitle').textContent = me.correct === total ? 'Alles goed! 🐐' : me.correct >= total * .7 ? 'Sterk gespeeld! 🔥' : 'Lekker bezig! ✨';
    $('#resultCopy').textContent = record ? 'Een nieuw persoonlijk record.' : me.correct === total ? 'Geen enkele fout. Knap gedaan.' : 'De vragen die je miste, kun je straks nog eens proberen.';
    $('#finalScore').textContent = me.score;
    $('#resultCorrect').textContent = `${me.correct}/${total}`;
    $('#resultStreak').textContent = game.bestStreak;
    $('#resultBest').textContent = state.best;
  }
  $('#shareBtn').textContent = 'Deel met vrienden';
  if (game.mode === 'battle') finishBattle(me);
  $('#resultIcon').textContent = game.mode === 'battle' ? '⚔️' : group ? '🏆' : me.correct === total ? '🤩' : me.correct >= total * .7 ? '🔥' : '🙌';
  refreshHome();
  const weekPack = game.mode === 'week' && packs.find(p => p.week === game.week);
  const weekLeft = weekPack && roundsDone(weekPack) < roundCount(weekPack);
  if (game.mode !== 'battle') {
    $('#playAgain').textContent = weekLeft ? 'Volgende ronde' : group ? 'Revanche!' : 'Nog een keer';
    $('#playAgain').onclick = weekLeft ? startWeek : () => setup(group ? 'group' : 'solo');
  }
  show('result');
  if (group || me.correct >= total * .7) confetti(90);
}
async function share() {
  const me = game.players[0], battle = game.mode === 'battle';
  const others = battle && state.battles[game.battle]?.others, reply = others && Object.keys(others).length > 0;
  const url = battle ? battleLink(game.deck.map(q => q.id), me.score, me.correct, game.time, reply ? others : null) : location.origin + location.pathname;
  const stand = reply && [[state.name, { score: me.score, time: game.time }], ...Object.entries(others)].sort((x, y) => better(x[1], y[1])).slice(0, 4).map(([n, r]) => `${n} ${r.score}`).join(', ');
  const text = reply ? `⚔️ Ik haalde ${me.score} punten in de KNOW IT ALL-battle (${me.correct} van de ${game.total} goed, in ${clock(game.time)}). De stand: ${stand}. Doe mee, je krijgt dezelfde vragen:` : battle ? `⚔️ KNOW IT ALL-battle! ${state.name} haalde ${me.score} punten (${me.correct} van de ${game.total} goed, in ${clock(game.time)}). Kun jij dat verslaan? Je krijgt precies dezelfde vragen:` : isGroup() ? `${$('#resultTitle').textContent} Doe jij de volgende keer mee met KNOW IT ALL?` : `Ik had ${game.players[0].correct} van de ${game.total} goed bij KNOW IT ALL. Kun jij dat beter?`;
  if (navigator.share) { try { await navigator.share({ text, url }); } catch { /* delen geannuleerd */ } return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast('Gekopieerd. Plak het in een appje.'); } catch { toast(url); }
}

/* ---------- knoppen ---------- */
$$('[data-mode]').forEach(b => b.onclick = () => setup(b.dataset.mode, b.dataset.what));
$$('[data-back]').forEach(b => b.onclick = goHome);
$$('[data-home]').forEach(b => b.onclick = e => { e.preventDefault(); goHome(); });
$('#weekStart').onclick = startWeek;
$('#reviewStart').onclick = startReview;
$('#unseenStart').onclick = startUnseen;
$('#battleTile').onclick = () => { invite = null; openBattle(); };
$('#battleStart').onclick = startBattle;
$('#battleInvite').onclick = inviteMore;
$('#battleName').onkeydown = e => { if (e.key === 'Enter') startBattle(); };
$('#navPlay').onclick = () => setup('group');
$('#addPlayer').onclick = () => addPlayer()?.focus();
$('#passReady').onclick = renderQuestion;
$('#shareBtn').onclick = share;
$('#navStats').onclick = goStats;
$('#startGame').onclick = startSetup;
$('#hintBtn').onclick = useHint;
$('#fiftyBtn').onclick = useFifty;
$('#nextQuestion').onclick = next;
function quit() { if (confirm('Wil je deze ronde stoppen?')) goHome(); }
$('#quitGame').onclick = quit;
$('#resetStats').onclick = () => { if (confirm('Weet je zeker dat je al je voortgang wilt wissen?')) { state = fresh(); save(); refreshStats(); refreshHome(); toast('Voortgang gewist.'); } };

// Blijft de app open staan, haal dan bij terugkomst de nieuwe week op.
window.addEventListener('hashchange', readLink);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - loadedAt > 30 * 60e3) loadPacks(); });
refreshHome();
loadPacks();
try { if (sessionStorage.getItem('kia-nieuw')) { sessionStorage.removeItem('kia-nieuw'); setTimeout(() => toast('✨ Bijgewerkt naar de nieuwste versie'), 400); } } catch { /* geen opslag */ }
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker, hadVersion = !!sw.controller;
  window.addEventListener('load', () => sw.register('./sw.js').catch(() => {}));
  // Een telefoon houdt de app vaak open op de achtergrond. Kijk daarom bij terugkomst of er een nieuwe versie is.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sw.getRegistration().then(r => r?.update()).catch(() => {}); });
  sw.addEventListener('controllerchange', () => {
    if (!hadVersion || updateReady) return;
    updateReady = true;
    if (['home', 'stats'].includes(document.body.dataset.screen || 'home')) reloadNew();
  });
}
