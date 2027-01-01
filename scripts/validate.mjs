// Keurt weekpakketten. Gebruik: node scripts/validate.mjs [2027-W01]   (zonder week: alles)
// Met --lijst toont het alle bestaande vragen met antwoord, om herhaling te voorkomen.
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root), 'utf8');
const CATS = ['Wereld', 'Wetenschap', 'Geschiedenis', 'Kunst & cultuur', 'Geld & maatschappij', 'Natuur & dieren', 'Mens & gedrag', 'Sport', 'Muziek, film & games', 'Actualiteit & trends',
  'Oranje & koningshuis', "Tv & BN'ers", 'Topografie', 'Politiek', 'Ruimte & sterren', 'Lichaam & gezondheid', 'Uitvindingen', 'Records', 'Eten & drinken', 'Mode & beauty', 'Jaren 90 & 2000', 'Misdaad & mysterie', 'Mythen & legendes'];
const TF = 'Waar of niet waar?';
const VORMEN = [TF, 'Emoji-raadsel', 'Gok het maar', 'Bizar maar waar', 'Welke hoort er niet bij?', 'Wie of wat ben ik?', 'Taalraadsel', 'Welke is verzonnen?',
  'Afkorting', 'Spreekwoord', 'Straattaal', 'TikTok & internet', 'Showbizz', 'Quote of songtekst', 'Merkverhaal', 'Dialect', 'Raar gezegde', 'Wat was er eerder?', 'Eten & drinken', 'Emoji & emoticons'];
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim();
const errors = [];
const { weeks } = JSON.parse(read('weeks/index.json'));
const only = process.argv[2];
if (only === '--lijst') {
  for (const w of weeks) for (const q of JSON.parse(read(`weeks/${w}.json`)).questions) console.log(`${q.id} | ${q.q} | ${q.opts[q.a]}`);
  const start = { window: {} };
  vm.runInNewContext(read('questions.js'), start);
  for (const q of start.window.QUESTIONS) console.log(`start-${q.id} | ${q.q} | ${q.opts[q.a]}`);
  process.exit(0);
}
if (only && !weeks.includes(only)) errors.push(`${only} staat niet in weeks/index.json`);
if (new Set(weeks).size !== weeks.length) errors.push('weeks/index.json bevat dubbele weken');
if ([...weeks].sort().reverse().join() !== weeks.join()) errors.push('weeks/index.json: nieuwste week moet bovenaan staan');

// Zelfde weetje in andere woorden: veel dezelfde woorden in de vraag, of hetzelfde antwoord met een vergelijkbare vraag.
const STOP = new Set('de het een en van in op is dat die wat welk welke wie hoe heet je jij we er met voor naar bij als aan uit om te zijn was werd wordt heeft hebben of ook niet nog maar door over dan zo meest eerste waar waarom hoeveel ooit echt ter wereld deze drie bestaan verzonnen film serie dit ben land landen komt kwam stad steden hoort hierbij iemand stuurt bedoelt meestal jaar bedacht gemaakt'.split(' '));
const words = s => new Set(norm(s).split(' ').filter(w => w.length > 2 && !STOP.has(w)));
const facts = [];
const fact = q => ({ id: q.id, w: /emoji/i.test(q.vorm || '') ? new Set() : words(q.q), a: q.opts?.length === 4 ? norm(q.opts[q.a]) : '' });
function twinOf(q) {
  const f = fact(q);
  for (const o of facts) {
    let s = 0; for (const w of f.w) if (o.w.has(w)) s++;
    const sim = f.w.size && o.w.size ? s / Math.min(f.w.size, o.w.size) : 0;
    if ((f.a.length > 3 && f.a === o.a && sim >= .5 && s >= 2) || (sim >= .8 && s >= 3)) return o.id;
  }
}
const key = q => q.vorm === 'Emoji-raadsel' ? q.q : /hoort er/.test(q.vorm || '') ? norm(q.q + q.opts.join()) : norm(q.q || '');
function checkForm(q, bad) {
  if (!CATS.includes(q.cat)) bad(`onbekende categorie ${q.cat}`);
  if (![1, 2, 3, 4].includes(q.level)) bad('niveau moet 1, 2, 3 of 4 zijn');
  if (q.vorm !== undefined && !VORMEN.includes(q.vorm)) bad(`onbekende vorm ${q.vorm}`);
  for (const k of ['q', 'why']) if (typeof q[k] !== 'string' || q[k].trim().length < 5) bad(`${k} ontbreekt`);
  if ((q.q || '').length > 150) bad('vraag is langer dan 150 tekens');
  if ((q.why || '').length > 260) bad('uitleg is langer dan 260 tekens');
  if (q.vorm === TF) {
    if (JSON.stringify(q.opts) !== '["Waar","Niet waar"]' || ![0, 1].includes(q.a)) bad('opts moet ["Waar","Niet waar"] zijn en a 0 of 1');
  } else if (!Array.isArray(q.opts) || q.opts.length !== 4 || new Set(q.opts.map(o => norm(o) || o)).size !== 4) bad('4 verschillende antwoorden nodig');
  else if (!Number.isInteger(q.a) || !q.opts[q.a]) bad('a moet 0 t/m 3 zijn');
  else {
    const answer = norm(q.opts[q.a]);
    if (answer.length > 3 && norm(q.hint || '').includes(answer)) bad('hint verklapt het antwoord');
  }
}

// Elke vraag mag maar één keer voorkomen, ook in eerdere weken en de startset.
const seen = new Map(), ids = new Set();
const box = { window: {} };
vm.runInNewContext(read('questions.js'), box);
for (const q of box.window.QUESTIONS) {
  const bad = m => { if (!only) errors.push(`questions.js ${q.id}: ${m}`); };
  // Raadsels als "Welke film is dit?" verschillen alleen in emoji of antwoorden.
  if (seen.has(key(q))) bad('vraag is dubbel');
  seen.set(key(q), 'questions.js');
  facts.push(fact(q));
  if (ids.has(q.id)) bad('id is dubbel'); ids.add(q.id);
  checkForm(q, bad);
  if (q.type === 'actueel' && (!/^\d{4}-\d{2}(-\d{2})?$/.test(q.date || '') || !q.source?.name || !/^https:\/\/\S+\.\S+/.test(q.source?.url || ''))) bad('datum of bron ontbreekt');
}

for (const week of [...weeks].reverse()) {
  const err = m => { if (!only || only === week) errors.push(`${week}: ${m}`); };
  let pack;
  try { pack = JSON.parse(read(`weeks/${week}.json`)); } catch (e) { errors.push(`${week}: ${e.message}`); continue; }
  if (!/^\d{4}-W\d{2}$/.test(week) || pack.week !== week) err('weeknummer klopt niet');
  const pub = new Date(pack.published);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pack.published || '') || isNaN(pub)) { err('published moet JJJJ-MM-DD zijn'); continue; }
  const from = new Date(pub);
  from.setUTCMonth(from.getUTCMonth() - 3);

  const qs = Array.isArray(pack.questions) ? pack.questions : [];
  const count = f => qs.filter(f).length;
  if (qs.length !== 100) err(`${qs.length} vragen in plaats van 100`);
  if (count(q => q.type === 'algemeen') !== 50 || count(q => q.type === 'actueel') !== 50) err('moet 50 algemeen en 50 actueel zijn');
  if (week >= '2026-W52') {   // week 51 is van voor deze regels
    const hard = week >= '2027-W01';   // vanaf 2027 op tv-quizniveau
    if (count(q => q.level === 1) < (hard ? 0 : 5) || count(q => q.level === 1) > (hard ? 8 : 20)) err(hard ? 'hooguit 8 vragen van niveau 1' : 'tussen 5 en 20 vragen van niveau 1 nodig');
    if (count(q => q.level >= 3) < (hard ? 75 : 50)) err(`minstens ${hard ? 75 : 50} vragen van niveau 3 en 4 nodig`);
    if (count(q => q.level === 4) < (hard ? 35 : 20)) err(`minstens ${hard ? 35 : 20} vragen van niveau 4 nodig`);
    if (count(q => q.vorm) < 65) err('minstens 65 vragen met een vorm nodig, anders wordt het saai');
    for (const v of VORMEN) if (count(q => q.vorm === v) > (v === 'Bizar maar waar' ? 30 : 15)) err(`te veel keer "${v}"`);
    if (new Set(qs.map(q => q.vorm).filter(Boolean)).size < 10) err('minstens 10 verschillende vormen nodig');
  }
  const tf = count(q => q.vorm === TF), yes = count(q => q.vorm === TF && q.a === 0);
  if (tf > 5 && (yes < tf * .3 || yes > tf * .7)) err('bij waar of niet waar moet het antwoord ongeveer even vaak waar als niet waar zijn');
  for (let i = 0; i < 4; i++) if (count(q => q.a === i) > 40) err(`antwoord ${'ABCD'[i]} is te vaak het goede`);

  for (const q of qs) {
    const bad = m => err(`${q.id}: ${m}`);
    if (!q.id?.startsWith(week + '-') || ids.has(q.id)) bad('id ontbreekt, is dubbel of hoort bij een andere week');
    ids.add(q.id);
    checkForm(q, bad);
    if (q.vorm !== TF && !q.hint) bad('hint ontbreekt');
    if (seen.has(key(q))) bad(`vraag bestaat al (${seen.get(key(q))})`);
    seen.set(key(q), q.id);
    const twin = week >= '2027-W01' && twinOf(q);
    if (twin) bad(`lijkt te veel op ${twin}: vraag naar een ander weetje`);
    facts.push(fact(q));
    if (q.type === 'actueel') {
      const m = /^(\d{4})-(\d{2})(-\d{2})?$/.exec(q.date || '');
      if (!m) bad('date moet JJJJ-MM-DD of JJJJ-MM zijn');
      else {
        const start = new Date(m[3] ? q.date : `${q.date}-01`);
        const end = m[3] ? start : new Date(Date.UTC(+m[1], +m[2], 0));
        if (isNaN(start) || start > pub || end < from) bad(`datum ${q.date} valt buiten de laatste 3 maanden`);
      }
      if (!q.source?.name || !/^https:\/\/\S+\.\S+/.test(q.source?.url || '')) bad('bron ontbreekt');
    }
  }
}

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`Goedgekeurd: ${only || `${weeks.length} week/weken`}`);
