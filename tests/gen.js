// Проверяет генератор бесконечного режима: node tests/gen.js [сколько моделей на сложность, 300] [сложности, emhs]
// Для каждой модели: эталон чистый, старт сломан, записанное решение возвращает эталон и даёт 1000 очков, код повторяется.
// Работа делится между процессами, чтобы сотни моделей проверялись за секунды.
const path = require('path'), os = require('os'), { fork } = require('child_process'), dir = path.join(__dirname, '..', 'js');
const line = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ' ' + n).join(', '), NAME = { e: 'Лёгкий', m: 'Средний', h: 'Сложный', s: 'Hard-surface' };

function work(d, from, step, N) {
  for (const f of ['mesh', 'analysis', 'shapes', 'gen-shapes', 'gen-hard', 'gen']) require(path.join(dir, f + '.js'));
  const o = { d, n: 0, fam: {}, kinds: {}, par: {}, tries: 0, slow: 0, sum: 0, q0: 0, bad: [] }, up = (m, k) => (m[k] = (m[k] || 0) + 1);
  for (let i = from; i < N; i += step) {
    const seed = i.toString(36).padStart(5, '0'), t = performance.now(), g = TD.gen(d, seed), ms = performance.now() - t, fail = (s) => o.bad.push((g ? g.code : d + seed) + ' ' + s); o.slow = Math.max(o.slow, ms); o.sum += ms; o.n++;
    if (!g) { fail('не собралась'); continue; }
    up(o.fam, g.name); g.kinds.forEach((k) => up(o.kinds, k)); up(o.par, g.par); o.tries += g.tries;
    if (TD.sane(g.ref)) fail('эталон: ' + TD.sane(g.ref)); const [lo, hi] = TD.levels[d].par; if (g.par < lo || g.par > hi) fail('ходов ' + g.par);
    const ex = TD.genEx(g), m = TD.start(ex); o.q0 += TD.rate(m, g).q; if (TD.checkGoals(ex, m).every((x) => x.ok)) fail('решено до начала');
    let k = 0; for (const op of ex.sol) { k++; if (!TD.advise(m, g).t) fail('нет подсказки'); if (!TD.applyOp(m, op, ex)) { fail('ход ' + k + ' не сработал'); break; } }
    const r = TD.rate(m, g); if (r.q !== 1000 || !r.clean) fail('после решения ' + r.q); if (TD.advise(m, g).p) fail('подсказка на чистой сетке: ' + TD.advise(m, g).t); for (const x of TD.checkGoals(ex, m)) if (!x.ok) fail('цель: ' + x.text + ' ' + x.note);
    if (o.n % 10 === 1) { const h = TD.gen(d, seed); if (JSON.stringify([...h.start.v, ...h.start.f]) !== JSON.stringify([...g.start.v, ...g.start.f])) fail('код даёт другую модель'); }
  }
  return o;
}

if (process.argv[2] === 'work') process.send(work(process.argv[3], +process.argv[4], +process.argv[5], +process.argv[6]), () => process.exit(0));
else {
  const N = +process.argv[2] || 300, ds = [...(process.argv[3] || 'emhs')], cpu = Math.max(1, Math.min(8, os.cpus().length - 2)), parts = { e: 1, m: 2, h: 5, s: 5 }, jobs = [], got = {};
  for (const d of ds) for (let i = 0; i < parts[d]; i++) jobs.push([d, i, parts[d], N]);
  const next = () => new Promise((ok) => { const go = () => { const j = jobs.pop(); if (!j) return ok(); const c = fork(__filename, ['work', ...j.map(String)]); let r = null; c.on('message', (m) => (r = m)); c.on('exit', () => { (got[j[0]] = got[j[0]] || []).push(r || { n: 0, fam: {}, kinds: {}, par: {}, tries: 0, slow: 0, sum: 0, q0: 0, bad: ['процесс упал: ' + j.join(' ')] }); go(); }); }; go(); });
  Promise.all(Array.from({ length: cpu }, next)).then(() => {
    let bad = 0;
    for (const d of ds) {
      const a = { n: 0, tries: 0, slow: 0, sum: 0, q0: 0, fam: {}, kinds: {}, par: {}, bad: [] };
      for (const r of got[d]) { for (const k of ['n', 'tries', 'sum', 'q0']) a[k] += r[k]; a.slow = Math.max(a.slow, r.slow); for (const k of ['fam', 'kinds', 'par']) for (const q in r[k]) a[k][q] = (a[k][q] || 0) + r[k][q]; a.bad.push(...r.bad); }
      if (a.n !== N) a.bad.push(`проверено ${a.n} из ${N}`); bad += a.bad.length;
      console.log(`${NAME[d]}: ${a.n} моделей, попыток в среднем ${(a.tries / a.n).toFixed(1)}, ${(a.sum / a.n).toFixed(0)} мс, дольше всего ${a.slow.toFixed(0)} мс, счёт до правки ${(a.q0 / a.n).toFixed(0)}\n  модели: ${line(a.fam)}\n  поломки: ${line(a.kinds)}\n  ходов: ${line(a.par)}`); a.bad.slice(0, 12).forEach((s) => console.log('  ✗', s));
    }
    console.log(bad ? 'ОШИБОК: ' + bad : 'Генератор в порядке'); process.exit(bad ? 1 : 0);
  });
}
