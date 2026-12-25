// Робот проходит упражнения через настоящие события указателя.
// В консоли страницы: await import('/tests/ui-robot.js'); await robot()  или  robot('poles', true, 1): касанием, с поворотом на четверть
(() => {
  const { V } = TD, wait = (t) => new Promise((r) => setTimeout(r, t));
  let ed = null, stage = null;
  const set0 = TD.Editor.prototype.set; TD.Editor.prototype.set = function (t) { ed = this; return set0.call(this, t); };
  const st0 = TD.Stage.prototype.start; TD.Stage.prototype.start = function () { stage = this; return st0.call(this); };
  const or0 = TD.Orbit.prototype.step; TD.Orbit.prototype.step = function (...a) { if (robot.roll && this.flat) this.roll = robot.roll; return or0.apply(this, a); };
  const calm = TD.calm; const frame = (n = 2) => { for (let i = 0; i < n; i++) stage.draw(0.016); };
  const ev = (type, x, y) => { const el = ed.el, b = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent(type, { clientX: b.left + x, clientY: b.top + y, pointerId: 7, pointerType: robot.touch ? 'touch' : 'mouse', button: type === 'pointermove' ? -1 : 0, bubbles: true, cancelable: true })); };
  const scr = (p) => TD.project(ed.w, p);
  const seen = (p) => { const s = scr(p), h = ed.hit(s[0], s[1]); return !h || V.dist(p, ed.eye) < h.t + ed.mv.unit * 0.05; };
  // сетка должна успокоиться после прошлого хода: робот целится в то место, где вершина стоит, а не качается
  const rest = () => { for (let i = 0; i < 40; i++) stage.draw(0.04); };
  // на телефоне мелкие клетки приближают двумя пальцами
  const pinch = (pts) => {
    if (ed.ex.flat) return; const o = ed.w.orbit, c = V.mul(pts.reduce(V.add), 1 / pts.length), b = ed.el.getBoundingClientRect(), set = (z) => { o.zoom = o.zoomTo = z; o.focusTo = z === 1 ? null : c.slice(); o.focus = (z === 1 ? ed.mv.mid : c).slice(); frame(2); }; if (!robot.touch) return;
    for (const z of [3, 2, 1.4, 1]) { set(z); if (pts.every((p) => { const s = scr(p); return s[0] > 24 && s[1] > 24 && s[0] < b.width - 24 && s[1] < b.height - 24; })) return; }
  };
  const face = (d) => { const o = ed.w.orbit; d = V.norm(d); if (o.up === 'z') { o.yaw = Math.atan2(d[0], -d[1]); o.pitch = Math.asin(d[2]); } else { o.yaw = Math.atan2(d[0], d[2]); o.pitch = Math.asin(d[1]); } o.vy = o.vp = 0; frame(2); };
  // найти ракурс, с которого видно все точки, как это сделал бы человек
  const aim = (pts, near, ok = () => true) => {
    if (ed.ex.flat) return ok(); const dirs = [near]; for (let i = 0; i < 160; i++) { const z = 1 - (2 * i + 1) / 160, a = i * 2.39996, r = Math.sqrt(1 - z * z); dirs.push([r * Math.cos(a), r * Math.sin(a), z]); }
    rest(); pinch(pts); const lead = V.norm(near), L = [dirs[0], ...dirs.slice(1).sort((a, b) => V.dot(b, lead) - V.dot(a, lead))];
    for (const d of L) { face(d); if (pts.every(seen) && ok()) return true; } return false;
  };
  const click = (p) => { const [x, y] = scr(p); ev('pointermove', x, y); ev('pointerdown', x, y); ev('pointerup', x, y); frame(); };
  const drag = (a, b) => { const s = scr(a), e = scr(b); ev('pointermove', s[0], s[1]); ev('pointerdown', s[0], s[1]); for (let i = 1; i <= 8; i++) { ev('pointermove', s[0] + ((e[0] - s[0]) * i) / 8, s[1] + ((e[1] - s[1]) * i) / 8); frame(1); } ev('pointerup', e[0], e[1]); frame(); };
  const T = { cut: 'knife', de: 'dis', dv: 'dis', face: 'draw' };
  const nrm = (m, p) => m.normal(m.nearF(V.v3(p)));

  async function one(ex) {
    location.hash = ''; await wait(30); location.hash = ex.id; await wait(60); frame(3); const m = ed.m, log = [];
    if (ex.type === 'choose') { const k = ex.options.findIndex((o) => o.ok); document.querySelectorAll('.opt button')[k].click(); await wait(30); return document.querySelector('.opt.yes') ? null : 'нет реакции на выбор'; }
    if (ex.type === 'find') { for (const id of ex.hit(m)) { const f = ex.target === 'f', p = f ? m.center(id) : m.v.get(id).slice(); aim([p], f ? m.normal(id) : m.vnormal(id)); click(p); } const li = document.querySelector('.goals li'); return li.classList.contains('ok') ? null : li.textContent; }
    log.push(...(await solve(ex, m)));
    const bad = [...document.querySelectorAll('.goals li:not(.ok)')].map((l) => l.textContent); if (!bad.length && !ed.off) bad.push('победа не засчитана');
    return bad.length || log.length ? { bad, log } : null;
  }
  // повторить записанное решение кликами
  async function solve(ex, m) {
    const log = [], moved = new Map(), at = (x) => moved.get(JSON.stringify(x)) || V.v3(x); // нож примагнитил точку: дальше целимся в неё
    for (const op of TD.solution(ex, m.clone())) {
      if (ed.off) break; // уже засчитано, остальные ходы не нужны
      let [name, p, q] = op; const tool = T[name] || name, b = document.querySelector(`.tool[data-t="${tool}"]`), sig = JSON.stringify([[...m.f], [...m.v], [...m.marks]]);
      const was = robot.trace && m.clone();
      if (!b) { log.push('нет инструмента ' + tool); continue; } b.click(); frame(1); let ok = true;
      const E = () => { const e = m.nearE(V.v3(p)); return e; };
      if (name === 'relax') { /* уже нажали */ }
      else if (name === 'cut') { const old = new Set(m.v.keys()), P = p.map(at), n = P.reduce((a, x) => V.add(a, nrm(m, x)), [0, 0, 0]); ok = aim(P, V.len(n) > 0.1 ? n : nrm(m, P[0])); P.forEach((x, i) => { click(x); if (!ed.chain.length && i && i < P.length - 1) click(x); }); for (const x of p) { let b = null, d = ed.mv.unit * 0.35; for (const [v, k] of m.v) if (!old.has(v) && V.dist(k, V.v3(x)) < d) { d = V.dist(k, V.v3(x)); b = k; } if (b && d > 1e-6) moved.set(JSON.stringify(x), b.slice()); } }
      else if (name === 'face') { const P = p.map((x) => V.v3(x)), c = V.mul(P.reduce(V.add), 1 / P.length); ok = aim(P, m.up ? m.up(c) : c); for (const x of P) { const v = m.nearV(x, 0.05); click(v != null ? m.v.get(v) : x); } }
      else if (name === 'merge' || name === 'move') { const a = m.v.get(m.nearV(V.v3(p))).slice(), z = name === 'merge' ? m.v.get(m.nearV(V.v3(q))).slice() : V.v3(q); ok = aim([a, z], m.vnormal(m.nearV(V.v3(p)))); drag(a, z); }
      else if (name === 'dv') { const v = m.nearV(V.v3(p)), a = m.v.get(v).slice(); ok = aim([a], m.vnormal(v)); click(a); }
      else if (name === 'del' || name === 'flip' || name === 'inset') { const f = m.nearF(V.v3(p)), c = m.center(f); let d = m.normal(f); ok = aim([c], d, () => { const s = scr(c), h = ed.hit(s[0], s[1]); return h && h.f === f; }); click(c); }
      else if (name === 'extr') { const e = E(); drag(m.mid(e.k), V.lerp(V.v3(q[0]), V.v3(q[1]), 0.5)); }
      else { const e = E(), a = m.v.get(e.a), z = m.v.get(e.b), t = name === 'loop' ? e.t : 0.5, c = V.lerp(a, z, t), n = m.edge(e.a, e.b).f.reduce((s, f) => V.add(s, m.normal(f)), [0, 0, 0]); ok = aim([c], V.len(n) > 0.05 ? n : nrm(m, c), () => { const s = scr(c), h = ed.hit(s[0], s[1]), g = ed.edge(s[0], s[1], 24); return g && g.k === e.k; }); click(c); }
      if (robot.trace) { const w = was.clone(), S = (z) => JSON.stringify([...z.f.values()].map((L) => L.map((v) => z.v.get(v).map((c) => Math.round(c * 200) + 0).join()).sort().join('|')).sort()); TD.applyOp(w, op, ex); if (S(w) !== S(m)) { log.push('разошлось на ' + JSON.stringify(op) + ' ' + w.f.size + '/' + m.f.size + ' «' + document.querySelector('#say').textContent + '»'); m.copyFrom(w); } }
      if (!ok) log.push(name + ': не видно ' + JSON.stringify(p)); if (sig === JSON.stringify([[...m.f], [...m.v], [...m.marks]])) { log.push(name + ': ничего не изменилось ' + JSON.stringify(p) + ' «' + document.querySelector('#say').textContent + '»'); ed.esc(); }
    }
    return log;
  }
  window.robot = async (part = '', touch = false, roll = 0) => { robot.touch = touch; robot.roll = roll; TD.calm = () => true; const R = {}; let n = 0; for (const ex of TD.ex) if (ex.id.includes(part)) { n++; let r; try { r = await one(ex); } catch (e) { r = String(e.stack).slice(0, 400); } if (r) R[ex.id] = r; } TD.calm = calm; return (robot.last = { n, bad: R }); };
  robot.one = one; robot.ed = () => ed;
  // бесконечный режим: открыть модель по коду, починить кликами и сдать. robot.gen('h', 20)  или  robot.gen('m', 10, true) касанием
  robot.gen = async (d = 'e', n = 10, touch = false, from = 0) => {
    robot.touch = touch; robot.roll = 0; TD.calm = () => true; const R = {}; let sum = 0;
    for (let i = from; i < from + n; i++) {
      const seed = 'r' + i.toString(36).padStart(4, '0'), code = TD.code(d, seed).toLowerCase(); location.hash = 'gen'; await wait(20); location.hash = 'gen-' + code; await wait(60); frame(3);
      try {
        const log = await solve(ed.ex, ed.m), left = [...document.querySelectorAll('.goals li:not(.ok)')].map((l) => l.textContent), q = document.querySelector('#pq').textContent; document.querySelector('#send').click(); if (!document.querySelector('.win')) await wait(140);
        const win = document.querySelector('.win .sum'); if (win) sum += +win.textContent.replace(/\s/g, ''); if (log.length || left.length || q !== 'Сетка 1000' || !win) R[code] = { имя: ed.ex.title, log, left, q, итог: win && win.textContent };
      } catch (e) { R[code] = String(e.stack).slice(0, 300); }
    }
    TD.calm = calm; return (robot.last = { n, средний_счёт: Math.round(sum / n), bad: R });
  };
  // сколько циклов отрисовки живёт после многих переходов. Должен быть один: лишние копятся и вешают страницу
  robot.loops = async (n = 30) => {
    for (let i = 0; i < n; i++) { location.hash = TD.ex[i % TD.ex.length].id; await wait(40); }
    const raf = window.requestAnimationFrame; let asked = 0, frames = 0, on = true; window.requestAnimationFrame = (f) => { if (f === stage.tick) asked++; return raf(f); };
    const f = () => { frames++; if (on) raf(f); }; raf(f); await wait(1500); on = false; window.requestAnimationFrame = raf; return { переходов: n, кадров: frames, циклов: Math.round(asked / Math.max(1, frames)) };
  };
  // в скольких точках модели лупкат откликается: разные упражнения, приближения и ракурсы
  robot.cover = async () => {
    TD.calm = () => true; let all = 0, ok = 0; const by = {};
    for (const ex of TD.ex.filter((e) => e.type === 'edit' && e.tools.includes('loop'))) {
      location.hash = ''; await wait(30); location.hash = ex.id; await wait(60); ed.set('loop'); const o = ed.w.orbit, m = ed.m, y0 = o.yaw, p0 = o.pitch;
      for (const z of [0.6, 1, 2, 3.2]) for (const [dy, dp] of ex.flat ? [[0, 0]] : [[0, 0], [0.9, -0.3], [-1.4, 0.3], [2.6, 0]]) {
        o.zoom = o.zoomTo = z; o.yaw = y0 + dy; o.pitch = p0 + dp; o.vy = o.vp = 0; frame(2); const b = ed.el.getBoundingClientRect();
        for (let i = 1; i < 26; i++) for (let j = 1; j < 18; j++) {
          const x = (b.width * i) / 26, y = (b.height * j) / 18, h = ed.hit(x, y); if (!h || m.ctx.has(h.f) || m.f.get(h.f).length !== 4) continue;
          const g = ed.loopAt(x, y); all++; const k = (by[z] = by[z] || [0, 0]); k[1]++; if (g) { ok++; k[0]++; }
        }
      }
    }
    TD.calm = calm; return { ok, all, доля: +(ok / all).toFixed(3), по_зуму: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, +(v[0] / v[1]).toFixed(3)])) };
  };
})();
