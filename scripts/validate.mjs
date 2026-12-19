// Keurt dagpakketten. Gebruik: node scripts/validate.mjs [2027-01-04]   (zonder dag: alles)
// Met --lijst toont het alle bestaande vragen met antwoord, om herhaling te voorkomen.
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root), 'utf8');
const CATS = ['Wereld', 'Wetenschap', 'Geschiedenis', 'Kunst & cultuur', 'Geld & maatschappij', 'Natuur & dieren', 'Mens & gedrag', 'Sport', 'Muziek, film & games'];
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim();
const errors = [];
const { days } = JSON.parse(read('dagen/index.json'));
const only = process.argv[2];
if (only === '--lijst') {
  for (const d of days) for (const q of JSON.parse(read(`dagen/${d}.json`)).questions) console.log(`${q.id} | ${q.q} | ${q.opts[q.a]}`);
  const start = { window: {} };
  vm.runInNewContext(read('questions.js'), start);
  for (const q of start.window.QUESTIONS) console.log(`start-${q.id} | ${q.q} | ${q.opts[q.a]}`);
  process.exit(0);
}
if (only && !days.includes(only)) errors.push(`${only} staat niet in dagen/index.json`);
if (new Set(days).size !== days.length) errors.push('dagen/index.json bevat dubbele dagen');
if ([...days].sort().reverse().join() !== days.join()) errors.push('dagen/index.json: nieuwste dag moet bovenaan staan');

// Elke vraag mag maar één keer voorkomen, ook in eerdere dagen en de startset.
const seen = new Map(), ids = new Set();
const box = { window: {} };
vm.runInNewContext(read('questions.js'), box);
for (const q of box.window.QUESTIONS) seen.set(norm(q.q), 'questions.js');

for (const day of [...days].reverse()) {
  const err = m => { if (!only || only === day) errors.push(`${day}: ${m}`); };
  let pack;
  try { pack = JSON.parse(read(`dagen/${day}.json`)); } catch (e) { errors.push(`${day}: ${e.message}`); continue; }
  const pub = new Date(day);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || isNaN(pub) || pack.day !== day) { err('dag klopt niet, gebruik JJJJ-MM-DD'); continue; }
  const from = new Date(pub);
  from.setUTCMonth(from.getUTCMonth() - 3);

  const qs = Array.isArray(pack.questions) ? pack.questions : [];
  const count = f => qs.filter(f).length;
  if (qs.length !== 50) err(`${qs.length} vragen in plaats van 50`);
  if (count(q => q.type === 'algemeen') !== 25 || count(q => q.type === 'actueel') !== 25) err('moet 25 algemeen en 25 actueel zijn');
  if (count(q => q.level === 1) < 15) err('minstens 15 vragen van niveau 1 nodig');
  if (count(q => q.level === 3) > 15) err('hooguit 15 vragen van niveau 3');
  for (let i = 0; i < 4; i++) if (count(q => q.a === i) > 20) err(`antwoord ${'ABCD'[i]} is te vaak het goede`);

  for (const q of qs) {
    const bad = m => err(`${q.id}: ${m}`);
    if (!q.id?.startsWith(day + '-') || ids.has(q.id)) bad('id ontbreekt, is dubbel of hoort bij een andere dag');
    ids.add(q.id);
    if (!CATS.includes(q.cat)) bad(`onbekende categorie ${q.cat}`);
    if (![1, 2, 3].includes(q.level)) bad('niveau moet 1, 2 of 3 zijn');
    for (const k of ['q', 'why', 'hint']) if (typeof q[k] !== 'string' || q[k].trim().length < 5) bad(`${k} ontbreekt`);
    if ((q.q || '').length > 150) bad('vraag is langer dan 150 tekens');
    if ((q.why || '').length > 260) bad('uitleg is langer dan 260 tekens');
    if (!Array.isArray(q.opts) || q.opts.length !== 4 || new Set(q.opts.map(norm)).size !== 4) bad('4 verschillende antwoorden nodig');
    else if (!Number.isInteger(q.a) || !q.opts[q.a]) bad('a moet 0 t/m 3 zijn');
    else {
      const answer = norm(q.opts[q.a]);
      if (answer.length > 3 && norm(q.hint || '').includes(answer)) bad('hint verklapt het antwoord');
    }
    const key = norm(q.q || '');
    if (seen.has(key)) bad(`vraag bestaat al (${seen.get(key)})`);
    seen.set(key, q.id);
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
console.log(`Goedgekeurd: ${only || `${days.length} dag(en)`}`);
