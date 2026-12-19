const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const KEY = 'kia-v2';
const PER_ROUND = 10;
const CATS = {
  'Wereld': ['🌍', '#7cc8ff'], 'Wetenschap': ['🚀', '#8ce0c4'], 'Geschiedenis': ['🏛️', '#f9bb78'], 'Kunst & cultuur': ['🎨', '#ff9ec4'],
  'Geld & maatschappij': ['💸', '#c3e66e'], 'Natuur & dieren': ['🦊', '#86dd8a'], 'Mens & gedrag': ['🧠', '#c9b3ff'],
  'Sport': ['⚽', '#ffa285'], 'Muziek, film & games': ['🎧', '#ffd23f'], 'Actualiteit & trends': ['📱', '#9fe3f2'],
};
const cats = Object.keys(CATS);
const fresh = () => ({ played: 0, correct: 0, best: 0, byCat: {}, rounds: {}, review: [], players: [] });
const pick = a => a[Math.floor(Math.random() * a.length)];

let state = load();
let packs = [];        // dagpakketten, nieuwste eerst
let chosen = '';       // gekozen dag op home; leeg = nieuwste
let loadedAt = 0;
let game = null;

function load() {
  try { const s = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; s.review = s.review.filter(id => !id.startsWith('2026-W')); return s; } catch { return fresh(); }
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
function goHome() { refreshHome(); show('home'); }
function goStats() { refreshStats(); show('stats'); }

/* ---------- vragen laden ---------- */
async function loadPacks() {
  try {
    const { days } = await (await fetch('dagen/index.json')).json();
    const get = d => packs.find(p => p.day === d) || fetch(`dagen/${d}.json`).then(r => r.ok ? r.json() : null).catch(() => null);
    const recent = days.slice(0, 30), first = await get(recent[0]);
    // De nieuwste dag meteen tonen, de rest komt erachteraan.
    if (first && !packs.length) { packs = [first]; refreshHome(); }
    packs = (await Promise.all(recent.map(get))).filter(Boolean);
    loadedAt = Date.now();
  } catch { /* geen verbinding: houd wat er al is */ }
  refreshHome();
}
const activePack = () => packs.find(p => p.day === chosen) || packs[0];
const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function dayLabel(day) {
  const now = new Date(), yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (day === isoDay(now)) return 'Vandaag';
  if (day === isoDay(yesterday)) return 'Gisteren';
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' });
}
const roundsDone = pack => Math.min(state.rounds[pack.day] || 0, dayRounds(pack).length);
const allQuestions = () => [...packs.flatMap(p => p.questions), ...window.QUESTIONS];

// Verdeelt een dag in vaste rondes: elke ronde half algemeen, half actueel, van makkelijk naar moeilijk.
function dayRounds(pack) {
  const n = Math.ceil(pack.questions.length / PER_ROUND), rounds = Array.from({ length: n }, () => []);
  for (const type of ['algemeen', 'actueel'])
    pack.questions.filter(q => q.type === type).sort(byLevel).forEach((q, i) => rounds[i % n].push(q));
  return rounds.map(r => r.sort(byLevel));
}

/* ---------- home en statistieken ---------- */
const percent = (c, p) => p ? Math.round(c / p * 100) + '%' : '—';
function refreshHome() {
  const pack = activePack(), btn = $('#dayStart');
  if (pack) {
    const total = dayRounds(pack).length, done = roundsDone(pack), newest = pack === packs[0];
    $('#dayPill').textContent = dayLabel(pack.day);
    $('#dayTitle').textContent = done === total ? 'Uitgespeeld!' : 'De dagquiz';
    $('#dayText').textContent = done === total ? (newest ? 'Morgen staan er nieuwe vragen klaar.' : 'Deze dag heb je helemaal gespeeld.') : done ? `Nog ${total - done} ${total - done === 1 ? 'ronde' : 'rondes'} te gaan.` : `${pack.questions.length} vragen, in ${total} korte rondes.`;
    $('#dayDots').replaceChildren(...Array.from({ length: total }, (_, i) => el('i', i < done ? 'done' : i === done ? 'now' : '')));
    $('#dayDots').setAttribute('aria-label', `${done} van ${total} rondes gespeeld`);
    btn.textContent = done === total ? 'Speel opnieuw' : `Speel ronde ${done + 1}`;
  }
  btn.disabled = !pack;
  $('#daysWrap').classList.toggle('hidden', packs.length < 2);
  $('#days').replaceChildren(...packs.slice(0, 7).map(p => {
    const full = roundsDone(p) === dayRounds(p).length, b = el('button', 'chip', dayLabel(p.day) + (full ? ' ✓' : ''));
    b.setAttribute('aria-pressed', p === pack);
    b.onclick = () => { chosen = p === packs[0] ? '' : p.day; refreshHome(); };
    return b;
  }));
  $('#reviewStart').classList.toggle('hidden', !state.review.length);
  $('#reviewCount').textContent = `${state.review.length} ${state.review.length === 1 ? 'vraag' : 'vragen'} die je eerder miste`;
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
let setupMode = 'solo', setupWhat = 'recent', setupCount = 5;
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
function setup(mode) {
  setupMode = mode; setupWhat = 'recent'; setupCount = 5;
  const group = mode === 'group';
  $('#setupTitle').textContent = group ? 'Met vrienden' : 'Kies een onderwerp';
  $('#playersWrap').classList.toggle('hidden', !group);
  $('#playerList').replaceChildren();
  (state.players.length > 1 ? state.players : ['', '']).forEach(n => addPlayer(n));
  $('#countLabel').textContent = group ? 'Vragen per speler' : 'Hoeveel vragen?';
  chips('#topics', [['recent', '🔥 Van deze week'], ['all', '🎲 Alles door elkaar'], ['actueel', '🗞️ Alleen actueel'], ['algemeen', '💡 Alleen algemeen'], ...cats.map(c => [c, `${CATS[c][0]} ${c}`])], setupWhat, v => setupWhat = v);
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
  const recent = packs.slice(0, 7).flatMap(p => p.questions);
  const pool = what === 'recent' && recent.length ? recent
    : what === 'recent' || what === 'all' ? allQuestions()
    : what === 'algemeen' ? allQuestions().filter(q => q.type !== 'actueel')
    : what === 'actueel' ? packs.flatMap(p => p.questions).filter(q => q.type === 'actueel')
    : allQuestions().filter(q => q.cat === what);
  // Iedere speler krijgt evenveel vragen.
  const each = Math.min(setupCount, Math.floor(pool.length / players.length));
  if (!each) return toast('Hier zijn nog niet genoeg vragen voor.');
  if (each < setupCount) toast(`Hier zijn ${each} vragen${group ? ' per speler' : ''} beschikbaar.`);
  startGame({ mode: setupMode, deck: shuffle(pool).slice(0, each * players.length).sort(byLevel), players });
}
function startDay() {
  const pack = activePack(); if (!pack) return;
  const rounds = dayRounds(pack);
  if (roundsDone(pack) >= rounds.length) { state.rounds[pack.day] = 0; save(); }
  startGame({ mode: 'day', day: pack.day, deck: rounds[state.rounds[pack.day] || 0], players: [''] });
}
function startReview() {
  const ids = new Set(state.review), deck = allQuestions().filter(q => ids.has(q.id));
  if (!deck.length) { state.review = []; save(); refreshHome(); return; }
  startGame({ mode: 'review', deck: shuffle(deck).slice(0, PER_ROUND).sort(byLevel), players: [''] });
}

/* ---------- spelen ---------- */
function startGame({ mode, day, deck, players }) {
  game = { mode, day, deck, pos: 0, streak: 0, bestStreak: 0, answered: false, players: players.map(name => ({ name, score: 0, correct: 0, fifty: true })) };
  nextTurn();
}
const current = () => game.players[game.pos % game.players.length];
const isGroup = () => game.mode === 'group';

function nextTurn() {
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
  $('#roundLabel').textContent = isGroup() ? p.name : `Vraag ${game.pos + 1} van ${game.deck.length}`;
  $('#scoreLabel').textContent = `${p.score} ${p.score === 1 ? 'punt' : 'punten'}`;
  $('#progressBar').style.width = `${game.pos / game.deck.length * 100}%`;
  $('#questionIcon').textContent = CATS[q.cat][0];
  $('#questionCat').textContent = q.cat;
  $('#questionType').classList.toggle('hidden', q.type !== 'actueel');
  $('#questionText').textContent = q.q;
  $('#answerList').replaceChildren(...shuffle(q.opts.map((text, i) => ({ text, ok: i === q.a }))).map(o => {
    const b = el('button', 'answer'); b.append(el('span', '', o.text), el('span', 'mark'));
    b.dataset.ok = o.ok ? '1' : ''; b.onclick = () => choose(b); return b;
  }));
  $('#hintText').classList.add('hidden');
  $('#helpRow').classList.remove('hidden');
  $('#hintBtn').classList.toggle('hidden', !q.hint); $('#hintBtn').disabled = false;
  $('#fiftyBtn').disabled = !p.fifty; $('#fiftyBtn').textContent = p.fifty ? '✂️ 50/50' : '50/50 is op';
  $('#explanation').classList.add('hidden');
}
function useHint() {
  if (game.answered) return;
  game.helped = true; $('#hintBtn').disabled = true;
  $('#hintText').textContent = game.deck[game.pos].hint; $('#hintText').classList.remove('hidden');
}
function useFifty() {
  const p = current(); if (game.answered || !p.fifty) return;
  p.fifty = false; game.helped = true;
  shuffle($$('.answer').filter(b => !b.dataset.ok)).slice(0, 2).forEach(b => { b.disabled = true; b.classList.add('gone'); });
  $('#fiftyBtn').disabled = true; $('#fiftyBtn').textContent = '50/50 is op';
}
function choose(btn) {
  if (game.answered) return;
  game.answered = true;
  const q = game.deck[game.pos], p = current(), ok = !!btn.dataset.ok;
  $$('.answer').forEach(b => { b.disabled = true; if (b.dataset.ok) { b.classList.add('correct'); b.querySelector('.mark').textContent = '✓'; } });
  $('#game').classList.add('answered');
  if (ok) {
    const pts = game.helped ? 5 : 10;
    p.score += pts; p.correct++; game.streak++; game.bestStreak = Math.max(game.bestStreak, game.streak);
    $('#feedback').textContent = !isGroup() && game.streak >= 3 ? `${game.streak} op rij! 🔥 +${pts}` : `${pick(['Goed!', 'Lekker!', 'Klopt!', 'Yes!'])} +${pts}`;
    confetti(24);
  } else {
    btn.classList.add('wrong'); btn.querySelector('.mark').textContent = '✕'; game.streak = 0;
    $('#feedback').textContent = pick(['Net niet.', 'Deze was het niet.', 'Weer iets geleerd.']);
  }
  $('#scoreLabel').textContent = `${p.score} ${p.score === 1 ? 'punt' : 'punten'}`;
  $('#helpRow').classList.add('hidden');
  $('#hintText').classList.add('hidden');
  $('#explanationText').textContent = q.why;
  const src = $('#sourceLink'), safe = /^https:\/\//.test(q.source?.url || '');
  src.classList.toggle('hidden', !safe);
  if (safe) { src.href = q.source.url; src.textContent = `Bron: ${q.source.name} ↗`; } else src.removeAttribute('href');
  $('#explanation').classList.remove('hidden');
  $('#nextQuestion').textContent = game.pos === game.deck.length - 1 ? 'Bekijk de uitslag' : 'Volgende';
  $('#explanation').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  // Met vrienden telt niet mee voor je eigen voortgang.
  if (!isGroup()) {
    const c = state.byCat[q.cat] ||= { played: 0, correct: 0 };
    c.played++; state.played++; if (ok) { c.correct++; state.correct++; }
    state.review = state.review.filter(id => id !== q.id);
    if (!ok) state.review = [...state.review, q.id].slice(-100);
    save();
  }
}
function next() {
  if (!game?.answered) return;
  if (++game.pos < game.deck.length) nextTurn(); else finish();
}
function finish() {
  const total = game.deck.length, group = isGroup(), me = game.players[0];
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
    if (game.mode === 'day') state.rounds[game.day] = (state.rounds[game.day] || 0) + 1;
    save();
    $('#resultTitle').textContent = me.correct === total ? 'Alles goed!' : me.correct >= total * .7 ? 'Sterk gespeeld!' : 'Lekker bezig!';
    $('#resultCopy').textContent = record ? 'Een nieuw persoonlijk record.' : me.correct === total ? 'Geen enkele fout. Knap gedaan.' : 'De vragen die je miste, kun je straks nog eens proberen.';
    $('#finalScore').textContent = me.score;
    $('#resultCorrect').textContent = `${me.correct}/${total}`;
    $('#resultStreak').textContent = game.bestStreak;
    $('#resultBest').textContent = state.best;
  }
  $('#resultIcon').textContent = group ? '🏆' : me.correct === total ? '🤩' : me.correct >= total * .7 ? '🔥' : '🙌';
  refreshHome();
  const dayPack = game.mode === 'day' && packs.find(p => p.day === game.day);
  const roundsLeft = dayPack && roundsDone(dayPack) < dayRounds(dayPack).length;
  $('#playAgain').textContent = roundsLeft ? 'Volgende ronde' : group ? 'Revanche!' : 'Nog een keer';
  $('#playAgain').onclick = roundsLeft ? startDay : () => setup(group ? 'group' : 'solo');
  show('result');
  if (group || me.correct >= total * .7) confetti(90);
}
async function share() {
  const url = location.origin + location.pathname;
  const text = isGroup() ? `${$('#resultTitle').textContent} Doe jij de volgende keer mee met KNOW IT ALL?` : `Ik had ${game.players[0].correct} van de ${game.deck.length} goed bij KNOW IT ALL. Kun jij dat beter?`;
  if (navigator.share) { try { await navigator.share({ text, url }); } catch { /* delen geannuleerd */ } return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast('Gekopieerd. Plak het in een appje.'); } catch { toast(url); }
}

/* ---------- knoppen ---------- */
$$('[data-mode]').forEach(b => b.onclick = () => setup(b.dataset.mode));
$$('[data-back]').forEach(b => b.onclick = goHome);
$$('[data-home]').forEach(b => b.onclick = e => { e.preventDefault(); goHome(); });
$('#dayStart').onclick = startDay;
$('#reviewStart').onclick = startReview;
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

// Blijft de app open staan, haal dan bij terugkomst de nieuwe dag op.
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - loadedAt > 30 * 60e3) loadPacks(); });
refreshHome();
loadPacks();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
