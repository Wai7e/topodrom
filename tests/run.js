// Проигрывает решение каждого упражнения: node tests/run.js [часть id]
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'js');
for (const f of ['mesh', 'analysis', 'shapes', 'ex-1', 'ex-2', 'ex-3', 'ex-4']) { const p = path.join(dir, f + '.js'); if (fs.existsSync(p)) require(p); }
const only = process.argv[2]; let bad = 0, n = 0;
const ids = new Set();
for (const ex of TD.ex) {
  if (only && !ex.id.includes(only)) continue;
  n++;
  const fail = (s) => { bad++; console.log('✗', ex.id, s); };
  if (ids.has(ex.id)) fail('повтор id'); ids.add(ex.id);
  for (const k of ['title', 'task', 'why', 'rule', 'blender']) if (!ex[k]) fail('нет поля ' + k);
  if (!ex.how.length || !ex.hints.length) fail('нет инструкции или подсказок');
  try {
    if (ex.type === 'choose') { const o = ex.options.map((q) => q.make()); if (ex.options.filter((q) => q.ok).length !== 1) fail('верный вариант должен быть один'); if (o.some((m) => !m.f.size)) fail('пустой вариант'); continue; }
    const m = TD.start(ex);
    for (const [f, L] of m.f) { if (new Set(L).size !== L.length) fail('грань с повтором вершин'); }
    if (ex.type === 'find') { const h = ex.hit(m); if (!h.length) fail('нечего искать'); else console.log('·', ex.id, 'найти', h.length); continue; }
    const before = TD.checkGoals(ex, m);
    if (before.every((g) => g.ok)) fail('решено до начала');
    const sol = TD.solution(ex, m); let i = 0;
    for (const op of sol) { i++; if (!TD.applyOp(m, op, ex)) { fail('ход ' + i + ' не сработал: ' + JSON.stringify(op) + (m._err ? ' ' + m._err.stack : '')); break; } }
    const after = TD.checkGoals(ex, m);
    for (const g of after) if (!g.ok) fail('цель не выполнена: ' + g.text + ' ' + g.note);
    console.log('·', ex.id, 'ходов', sol.length, 'граней', TD.counts(m).faces, 'полюсов', TD.poles(m).length, 'до:', before.map((g) => (g.ok ? '+' : '-')).join(''));
  } catch (e) { fail(e.stack); }
}
console.log(bad ? 'ОШИБОК: ' + bad : 'Все ' + n + ' упражнений в порядке');
process.exit(bad ? 1 : 0);
