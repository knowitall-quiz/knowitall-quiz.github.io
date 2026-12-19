const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const KEY = 'kia-v2';
const PER_ROUND = 10;
const cats = ['Wereld', 'Wetenschap', 'Geschiedenis', 'Kunst & cultuur', 'Geld & maatschappij', 'Natuur & dieren', 'Mens & gedrag', 'Sport', 'Muziek, film & games', 'Actualiteit & trends'];
const fresh = () => ({ played: 0, correct: 0, best: 0, byCat: {}, rounds: {}, review: [], names: '' });
const pick = a => a[Math.floor(Math.random() * a.length)];

let state = load();
let packs = [];        // weekpakketten, nieuwste eerst
let game = null;

function load() {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return fresh(); }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* privémodus: spelen kan gewoon door */ } }
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2400); }
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const byLevel = (a, b) => a.level - b.level;

function show(id) {
  $$('.screen').forEach(x => x.classList.toggle('active', x.id === id));
  $('.bottom-nav').style.display = id === 'game' || id === 'setup' ? 'none' : 'flex';
  $('#navHome').classList.toggle('active', id === 'home');
  $('#navStats').classList.toggle('active', id === 'stats');
  window.scrollTo(0, 0);
}
function goHome() { refreshHome(); show('home'); }
function goStats() { refreshStats(); show('stats'); }

/* ---------- vragen laden ---------- */
async function loadPacks() {
  try {
    const { weeks } = await (await fetch('weeks/index.json')).json();
    const got = await Promise.all(weeks.slice(0, 12).map(w => fetch(`weeks/${w}.json`).then(r => r.ok ? r.json() : null).catch(() => null)));
    packs = got.filter(Boolean);
  } catch { packs = []; }
  refreshHome();
}
const allQuestions = () => [...packs.flatMap(p => p.questions), ...window.QUESTIONS];

// Verdeelt een week in vaste rondes: elke ronde half algemeen, half actueel, van makkelijk naar moeilijk.
function weekRounds(pack) {
  const n = Math.ceil(pack.questions.length / PER_ROUND), rounds = Array.from({ length: n }, () => []);
  for (const type of ['algemeen', 'actueel'])
    pack.questions.filter(q => q.type === type).sort(byLevel).forEach((q, i) => rounds[i % n].push(q));
  return rounds.map(r => r.sort(byLevel));
}

/* ---------- home en statistieken ---------- */
const percent = (c, p) => p ? Math.round(c / p * 100) + '%' : '—';
function refreshHome() {
  $('#homePlayed').textContent = state.played;
  $('#homeAccuracy').textContent = percent(state.correct, state.played);
  $('#homeBest').textContent = state.best;
  const pack = packs[0], btn = $('#weekStart');
  if (pack) {
    const total = weekRounds(pack).length, done = Math.min(state.rounds[pack.week] || 0, total);
    $('#weekPill').textContent = `WEEK ${Number(pack.week.slice(-2))}`;
    $('#weekNumber').textContent = pack.questions.length;
    $('#weekTitle').textContent = done === total ? 'Week uitgespeeld!' : done ? `${done} van ${total} rondes gespeeld` : 'Tien korte rondes';
    $('#weekText').textContent = done === total ? 'Volgende week staan er weer nieuwe vragen klaar.' : 'Half algemeen, half over de laatste drie maanden.';
    $('#weekBar').style.width = `${done / total * 100}%`;
    btn.firstChild.textContent = done === total ? 'Speel de week opnieuw ' : `Speel ronde ${done + 1} `;
  }
  btn.disabled = !pack;
  $('#reviewCard').classList.toggle('hidden', !state.review.length);
  $('#reviewCount').textContent = `${state.review.length} ${state.review.length === 1 ? 'vraag' : 'vragen'} om nog eens te proberen`;
}
function refreshStats() {
  $('#statPlayed').textContent = state.played;
  $('#statAccuracy').textContent = percent(state.correct, state.played);
  $('#statBest').textContent = state.best;
  $('#categoryStats').replaceChildren(...cats.map(c => {
    const x = state.byCat[c] || { played: 0, correct: 0 }, row = el('div', 'cat-stat'), bar = el('div', 'bar'), fill = el('span');
    fill.style.width = x.played ? percent(x.correct, x.played) : '0';
    bar.append(fill);
    row.append(el('b', '', c), el('span', '', x.played ? `${percent(x.correct, x.played)} · ${x.played} ${x.played === 1 ? 'vraag' : 'vragen'}` : 'Nog niet gespeeld'), bar);
    return row;
  }));
}

/* ---------- spel kiezen ---------- */
let setupMode = 'solo';
function setup(mode) {
  setupMode = mode;
  const group = mode === 'group';
  $('#playersWrap').classList.toggle('hidden', !group);
  if (state.names) $('#players').value = state.names;
  $('#countLabel').textContent = group ? 'Vragen per speler' : 'Aantal vragen';
  $('#count').replaceChildren(...(group ? [3, 5, 10] : [5, 10, 20]).map((n, i) => new Option(`${n} vragen`, n, i === 1, i === 1)));
  show('setup');
}
function startSetup() {
  const what = $('#category').value, group = setupMode === 'group';
  let players = [''];
  if (group) {
    players = [...new Set($('#players').value.split(',').map(s => s.trim().slice(0, 20)).filter(Boolean))].slice(0, 8);
    if (players.length < 2) return toast('Vul minstens twee verschillende namen in.');
    state.names = players.join(', '); save();
  }
  const week = packs[0]?.questions || [];
  const pool = what === 'week' && week.length ? week
    : what === 'week' || what === 'all' ? allQuestions()
    : what === 'algemeen' ? allQuestions().filter(q => q.type !== 'actueel')
    : what === 'actueel' ? packs.flatMap(p => p.questions).filter(q => q.type === 'actueel')
    : allQuestions().filter(q => q.cat === what);
  // Iedere speler krijgt evenveel vragen.
  const each = Math.min(Number($('#count').value), Math.floor(pool.length / players.length));
  if (!each) return toast('Hier zijn nog niet genoeg vragen voor.');
  if (each < Number($('#count').value)) toast(`Hier zijn ${each} vragen${group ? ' per speler' : ''} beschikbaar.`);
  startGame({ mode: setupMode, deck: shuffle(pool).slice(0, each * players.length).sort(byLevel), players });
}
function startWeek() {
  const pack = packs[0]; if (!pack) return;
  const rounds = weekRounds(pack);
  if ((state.rounds[pack.week] || 0) >= rounds.length) { state.rounds[pack.week] = 0; save(); }
  startGame({ mode: 'week', week: pack.week, deck: rounds[state.rounds[pack.week] || 0], players: [''] });
}
function startReview() {
  const ids = new Set(state.review), deck = allQuestions().filter(q => ids.has(q.id));
  if (!deck.length) { state.review = []; save(); refreshHome(); return; }
  startGame({ mode: 'review', deck: shuffle(deck).slice(0, PER_ROUND).sort(byLevel), players: [''] });
}

/* ---------- spelen ---------- */
function startGame({ mode, week, deck, players }) {
  game = { mode, week, deck, pos: 0, streak: 0, bestStreak: 0, answered: false, players: players.map(name => ({ name, score: 0, correct: 0, fifty: true })) };
  show('game'); renderQuestion();
}
const current = () => game.players[game.pos % game.players.length];
const isGroup = () => game.mode === 'group';

function renderQuestion() {
  const q = game.deck[game.pos], p = current();
  game.answered = false; game.helped = false;
  $('#roundLabel').textContent = `VRAAG ${game.pos + 1} / ${game.deck.length}`;
  $('#scoreLabel').textContent = `${p.score} PNT`;
  $('#progressBar').style.width = `${game.pos / game.deck.length * 100}%`;
  $('#turnBanner').classList.toggle('hidden', !isGroup());
  $('#turnBanner').textContent = isGroup() ? `${p.name} is aan de beurt` : '';
  $('#questionCat').textContent = q.cat.toUpperCase();
  $('#questionType').textContent = q.type === 'actueel' ? 'ACTUEEL' : '';
  $('#questionText').textContent = q.q;
  $('#answerList').replaceChildren(...shuffle(q.opts.map((text, i) => ({ text, ok: i === q.a }))).map((o, i) => {
    const b = el('button', 'answer'); b.append(el('span', 'letter', 'ABCD'[i]), el('span', '', o.text));
    b.dataset.ok = o.ok ? '1' : ''; b.onclick = () => choose(b); return b;
  }));
  $('#hintText').classList.add('hidden');
  $('#helpRow').classList.remove('hidden');
  $('#hintBtn').classList.toggle('hidden', !q.hint); $('#hintBtn').disabled = false;
  $('#fiftyBtn').disabled = !p.fifty; $('#fiftyBtn').textContent = p.fifty ? '50/50 · 1×' : '50/50 · op';
  $('#explanation').classList.add('hidden');
  $('#nextQuestion').classList.add('hidden');
  $('#feedback').textContent = 'Kies je antwoord.';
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
  $('#fiftyBtn').disabled = true; $('#fiftyBtn').textContent = '50/50 · op';
}
function choose(btn) {
  if (game.answered) return;
  game.answered = true;
  const q = game.deck[game.pos], p = current(), ok = !!btn.dataset.ok;
  $$('.answer').forEach(b => { b.disabled = true; if (b.dataset.ok) b.classList.add('correct'); });
  if (ok) {
    const pts = game.helped ? 5 : 10;
    p.score += pts; p.correct++; game.streak++; game.bestStreak = Math.max(game.bestStreak, game.streak);
    $('#feedback').textContent = !isGroup() && game.streak >= 3 ? `${game.streak} op rij! +${pts}` : `${pick(['Goed!', 'Lekker!', 'Klopt!', 'Yes!'])} +${pts}`;
  } else {
    btn.classList.add('wrong'); game.streak = 0;
    $('#feedback').textContent = pick(['Net niet.', 'Deze was het niet.', 'Weer iets geleerd.']);
  }
  $('#scoreLabel').textContent = `${p.score} PNT`;
  $('#helpRow').classList.add('hidden');
  $('#explanationText').textContent = q.why;
  const src = $('#sourceLink'), safe = /^https:\/\//.test(q.source?.url || '');
  src.classList.toggle('hidden', !safe);
  if (safe) { src.href = q.source.url; src.textContent = `Bron: ${q.source.name} ↗`; } else src.removeAttribute('href');
  $('#explanation').classList.remove('hidden');
  $('#nextQuestion').firstChild.textContent = game.pos === game.deck.length - 1 ? 'Bekijk resultaat ' : 'Volgende ';
  $('#nextQuestion').classList.remove('hidden');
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
  if (++game.pos < game.deck.length) { renderQuestion(); window.scrollTo(0, 0); } else finish();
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
      row.append(el('span', 'rank-pos', String(ranked.findIndex(x => x.score === p.score) + 1)), el('b', '', p.name), el('span', '', `${p.correct}/${each} goed`), el('strong', '', `${p.score}`));
      return row;
    }));
  } else {
    const record = me.score > state.best;
    state.best = Math.max(state.best, me.score);
    if (game.mode === 'week') state.rounds[game.week] = (state.rounds[game.week] || 0) + 1;
    save();
    $('#resultTitle').textContent = me.correct === total ? 'Alles goed!' : me.correct >= total * .7 ? 'Sterk gespeeld!' : 'Lekker bezig!';
    $('#resultCopy').textContent = record ? 'Een nieuw persoonlijk record.' : me.correct === total ? 'Geen enkele fout in deze ronde.' : 'De vragen die je miste, staan klaar bij “Nog eens proberen”.';
    $('#finalScore').textContent = me.score;
    $('#resultCorrect').textContent = `${me.correct}/${total}`;
    $('#resultStreak').textContent = game.bestStreak;
    $('#resultBest').textContent = state.best;
  }
  refreshHome();
  const weekLeft = game.mode === 'week' && state.rounds[game.week] < weekRounds(packs[0]).length;
  $('#playAgain').firstChild.textContent = weekLeft ? 'Volgende ronde ' : group ? 'Revanche ' : 'Nog een spel ';
  $('#playAgain').onclick = weekLeft ? startWeek : () => setup(group ? 'group' : 'solo');
  show('result');
}

/* ---------- knoppen ---------- */
for (const c of cats) $('#category').add(new Option(c, c));
$$('[data-mode]').forEach(b => b.onclick = () => setup(b.dataset.mode));
$$('[data-back]').forEach(b => b.onclick = goHome);
$$('[data-home]').forEach(b => b.onclick = e => { e.preventDefault(); if ($('#game').classList.contains('active')) quit(); else goHome(); });
$('#weekStart').onclick = startWeek;
$('#reviewStart').onclick = startReview;
$('#navPlay').onclick = () => setup('solo');
$('#navStats').onclick = $('#viewStats').onclick = goStats;
$('#statsBtn').onclick = () => { if (!$('#game').classList.contains('active') || confirm('Wil je deze ronde stoppen?')) goStats(); };
$('#startGame').onclick = startSetup;
$('#hintBtn').onclick = useHint;
$('#fiftyBtn').onclick = useFifty;
$('#nextQuestion').onclick = next;
function quit() { if (confirm('Wil je deze ronde stoppen?')) goHome(); }
$('#quitGame').onclick = quit;
$('#resetStats').onclick = () => { if (confirm('Weet je zeker dat je al je voortgang wilt wissen?')) { state = fresh(); save(); refreshStats(); refreshHome(); toast('Voortgang gewist.'); } };

refreshHome();
loadPacks();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
