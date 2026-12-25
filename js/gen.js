// Топодром: генератор бесконечного режима. Берёт чистую модельку, ломает её обратимыми ходами и считает очки.
// Каждая поломка записывает обратный ход, поэтому решение есть всегда. Один и тот же код даёт одну и ту же модель.
(function (root) {
  const TD = root.TD, { V, ek, Mesh } = TD, { abs, min, max } = Math;
  const VER = 1, clamp = (x) => max(0, min(1, x)), key = (p) => p.map((x) => Math.round(x * 2e3)).join();

  // ---------- случайность с зерном ----------
  TD.rng = function (s) {
    let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } h = Math.imul(h ^ (h >>> 16), 2246822507); let a = (h ^ (h >>> 13)) >>> 0;
    const n = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const R = { n, f: (x, y) => x + (y - x) * n(), i: (x, y) => x + Math.floor(n() * (y - x + 1)), pick: (l) => l[Math.floor(n() * l.length)], yes: (p) => n() < p, mix: (l) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(n() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; } };
    R.some = (l, k) => R.mix(l).slice(0, k); return R;
  };

  // ---------- разбор сетки ----------
  const poleW = (m) => { let w = 0; for (const p of TD.poles(m)) w += p.n > 5 ? 3 : p.n < 3 ? 2 : 1; return w; };
  // вывернутые грани: обходим соседей и ищем тех, кто не согласен с большинством
  const flipped = (m) => {
    const side = new Map(), out = [];
    for (const f0 of m.f.keys()) {
      if (side.has(f0)) continue; side.set(f0, 1); const G = [f0];
      for (let i = 0; i < G.length; i++) { const L = m.f.get(G[i]); L.forEach((a, j) => { const e = m.edge(a, L[(j + 1) % L.length]); if (e.f.length !== 2) return; const g = e.f[0] === G[i] ? e.f[1] : e.f[0]; if (side.has(g)) return; side.set(g, side.get(G[i]) * (e.dir[0] === e.dir[1] ? -1 : 1)); G.push(g); }); }
      const neg = G.filter((f) => side.get(f) < 0); out.push(...(neg.length * 2 > G.length ? G.filter((f) => side.get(f) > 0) : neg));
    }
    return out;
  };
  const onRim = (g, p) => g.rim.some(([a, b]) => TD.segPoint(p, a, b).d < 0.01);
  TD.scan = function (m, g) {
    const s = { tri: [], ngon: [], crook: [], open: [], wall: [], flip: [], tris: 0 };
    for (const [f, L] of m.f) { s.tris += L.length - 2; if (L.length === 3) s.tri.push(f); else if (L.length > 4) s.ngon.push(f); else if (!TD.faceOk(m, f, 12, 168)) s.crook.push(f); }
    for (const e of m.t.E.values()) { if (e.f.length === 1 && !onRim(g, m.mid(e.k))) s.open.push(e.k); if (e.f.length > 2) s.wall.push(e.k); }
    s.flip = flipped(m); s.w = poleW(m);
    s.bad = (g.game ? 0 : s.tri.length) + s.ngon.reduce((a, f) => a + 1 + (m.f.get(f).length - 5) * 0.3, 0) + s.crook.length * 0.5 + s.open.length * 0.5 + s.wall.length * 0.4 + s.flip.length * 1.2;
    return s;
  };
  // насколько форма ушла от эталона: в обе стороны, по вершинам
  TD.drift = function (m, g) {
    if (!m.f.size) return 9; const T = TD.trisOf(m); let d = 0; for (const p of g.pts) d = max(d, TD.distTo(T, p)); for (const p of m.v.values()) d = max(d, TD.distTo(g.T, p)); return d;
  };

  // ---------- очки ----------
  const TOL = 0.025, MELT = 0.017, part = { quads: [0.5, 0.2, 0.3], game: [0.35, 0.05, 0.6] };
  // light: без проверки формы, она самая дорогая
  TD.rate = function (m, g, light) {
    const c = g.memo; if (c && c.t === m.t && c.f === m.f && (light || c.r.form != null)) return c.r;
    const s = TD.scan(m, g), [a, b, e] = part[g.game ? 'game' : 'quads'], drift = light ? null : TD.drift(m, g), melt = light || !g.soft || !m.f.size ? 0 : TD.melt(m, g), hold = clamp(1 - (melt - MELT) / (MELT * 4)), form = light ? null : clamp(1 - (drift - TOL) / (TOL * 5));
    const pure = clamp(1 - s.bad / g.bad0), pole = clamp(1 - max(0, s.w - g.w) / g.w0), eco = clamp(1 - max(0, s.tris - g.tris) / (0.35 * g.tris));
    const clean = !s.bad && (light || (form === 1 && hold === 1)), q = m.f.size ? Math.round(1000 * (form == null ? 1 : form) * (0.7 + 0.3 * hold) * (a * pure + b * pole + e * eco)) : 0;
    const r = { s, q, form, hold, pure, pole, eco, clean, extra: clean && pole === 1 && s.tris < g.tris ? min(100, Math.round((1000 * (g.tris - s.tris)) / g.tris)) : 0 };
    g.memo = { t: m.t, f: m.f, r }; return r;
  };
  // итог: 1000 за сетку, до 250 за ходы и до 250 за скорость, если ошибок не осталось
  TD.total = function (r, g, moves, sec, hints) {
    const t0 = 20 + g.par * 7, k = r.clean ? min(1, r.q / 1000) : 0, o = { q: r.q, extra: r.extra, moves: Math.round(250 * k * clamp(1 - (moves - g.par) / (g.par * 1.5 + 2))), speed: Math.round(250 * k * clamp(1 - (sec - t0) / (3 * t0))), hints: -50 * hints };
    o.sum = max(0, o.q + o.extra + o.moves + o.speed + o.hints); return o;
  };

  // ---------- эталон ----------
  const sane = (m) => {
    const P = [...m.v.values()]; if (P.some((p) => p.some((x) => !isFinite(x)))) return 'числа';
    for (const [f, L] of m.f) { if (L.length !== 4 || new Set(L).size !== 4) return 'не квад'; if (!TD.faceOk(m, f, 14, 166)) return 'кривая грань'; }
    for (const e of m.t.E.values()) { if (e.f.length > 2) return 'ребро с тремя гранями'; if (e.f.length === 2 && e.dir[0] === e.dir[1]) return 'нормали'; if (V.dist(m.v.get(e.a), m.v.get(e.b)) < 0.05) return 'короткое ребро'; }
    for (const v of m.v.keys()) { if (m.t.ve.get(v).size > 5) return 'полюс ' + m.t.ve.get(v).size; if (m.t.ve.get(v).size - m.t.vf.get(v).length !== (m.isBorder(v) ? 1 : 0)) return 'касание вершиной'; }
    let vol = 0; for (const [a, b, c] of TD.trisOf(m)) vol += V.dot(a, V.cross(b, c)); if (vol < 0) return 'наизнанку';
    return null;
  };
  TD.sane = sane;
  const fit = (m) => { const P = [...m.v.values()], lo = [0, 1, 2].map((i) => min(...P.map((p) => p[i]))), hi = [0, 1, 2].map((i) => max(...P.map((p) => p[i]))), c = V.lerp(lo, hi, 0.5), r = max(...P.map((p) => V.dist(p, c))); return TD.B.map(m, (p) => V.mul(V.sub(p, c), 2 / r)); };
  // петли, которые ничего не держат, из эталона убираем
  const slim = (m) => {
    for (let again = true, g = 0; again && g < 30; g++) {
      again = false; const seen = new Set();
      for (const k of [...m.t.E.keys()]) {
        if (seen.has(k) || !m.t.E.has(k)) continue; const L = m.loop(k).edges; L.forEach((x) => seen.add(x)); if (!idle(m, L)) continue;
        const c = m.clone(); if (!c.dissolveLoop(k) || sane(c) || poleW(c) > poleW(m)) continue; m.copyFrom(c); again = true; break;
      }
    }
    return m;
  };
  // петля лишняя, если каждая её вершина лежит на прямой между соседями по другую сторону
  const idle = (m, L) => {
    const S = new Set(L), vs = new Set(L.flatMap(TD.ekSplit)); let any = false;
    for (const k of L) if (m.t.E.get(k).f.length !== 2) return false;
    for (const v of vs) { const o = [...m.t.ve.get(v)].filter((n) => !S.has(ek(v, n))); if (o.length !== 2) { if (o.length < 2) return false; continue; } any = true; if (TD.segPoint(m.v.get(v), m.v.get(o[0]), m.v.get(o[1])).d > 0.004) return false; }
    return any;
  };
  TD.idleLoops = (m) => { const seen = new Set(), out = []; for (const k of m.t.E.keys()) { if (seen.has(k)) continue; const L = m.loop(k).edges; L.forEach((x) => seen.add(x)); if (idle(m, L)) { const c = m.clone(); if (c.dissolveLoop(k)) out.push(L); } } return out; };

  // одинаковы ли сетки с точностью до номеров
  const sig = (m) => [...m.f.values()].map((L) => { const K = L.map((v) => key(m.v.get(v))), i = K.indexOf(K.slice().sort()[0]); return [...K.slice(i), ...K.slice(0, i)].join('|'); }).sort().join('/');
  // гладкая деталь: вершины эталона после сабдива. По ним видно, держат ли петли поддержки край
  const soft = (m) => { const S = TD.subdivide(m, 2); return { P: S.P, F: S.F, n: m.v.size }; };
  TD.melt = function (m, g) {
    const S = soft(m), at = S.P.map(() => []); S.F.forEach((L, f) => L.forEach((i) => at[i].push(f))); let w = 0;
    for (const p of g.soft) {
      let b = 0, e = 1e9; for (let i = 0; i < S.P.length; i++) { const q = S.P[i], d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < e) { e = d; b = i; } }
      if (e < w * w) continue; w = max(w, TD.distTo(at[b].flatMap((f) => { const [x, y, z, t] = S.F[f].map((i) => S.P[i]); return [[x, y, z], [x, z, t]]; }), p));
    }
    return w;
  };
  const run = (m, ops) => { for (const op of ops) if (!TD.applyOp(m, op, { snapMerge: true })) return false; return true; };
  const cost = (ops) => ops.reduce((n, o) => n + (o[0] === 'cut' ? max(1, o[1].filter((p) => !p.free).length - 1) : 1), 0);

  // плоские области: группы граней, между которыми нет перегиба
  const regions = (m) => {
    const seen = new Set(), out = []; const flat = (e) => e.f.length === 2 && TD.dihedral(m, e) < 1;
    for (const f0 of m.f.keys()) { if (seen.has(f0)) continue; seen.add(f0); const G = [f0], E = new Set(); for (let i = 0; i < G.length; i++) { const L = m.f.get(G[i]); L.forEach((a, j) => { const e = m.edge(a, L[(j + 1) % L.length]); if (!flat(e)) return; E.add(e.k); for (const g of e.f) if (!seen.has(g)) { seen.add(g); G.push(g); } }); } if (E.size) out.push({ f: G, e: [...E] }); }
    return out;
  };
  // куски плоской области по 3–7 граней: у hard-surface деталей стирать всю плоскость с отверстиями нельзя
  const patches = (m, q, R) => { const S = new Set(q.f), E = new Set(q.e), f0 = R.pick(q.f), n = R.i(3, 7), G = [f0], got = new Set(G), e = new Set(); for (let i = 0; i < G.length && G.length < n; i++) { const L = m.f.get(G[i]); L.forEach((a, j) => { const x = m.edge(a, L[(j + 1) % L.length]); if (!E.has(x.k)) return; for (const g of x.f) if (S.has(g) && !got.has(g) && G.length < n) { got.add(g); G.push(g); } }); } for (const k of q.e) if (m.t.E.get(k).f.every((f) => got.has(f))) e.add(k); return e.size > 1 ? [{ f: G, e: [...e] }] : []; };
  // восстановить стёртые рёбра: сначала лупкатами, где они проходят, потом ножом
  const rebuild = (m0, ref) => {
    const m = m0.clone(), ops = [], RV = new Map([...ref.v].map(([v, p]) => [key(p), v])), EP = 1e-3, RE = new Set([...ref.t.E.values()].map((e) => ek(e.a, e.b)));
    const name = (c, v) => RV.get(key(c.v.get(v))), isRef = (c, a, b) => { const x = name(c, a), y = name(c, b); return x != null && y != null && RE.has(ek(x, y)); };
    for (let g = 0; g < 60; g++) {
      const have = new Map([...m.v].map(([v, p]) => [key(p), v])), miss = [...ref.t.E.values()].filter((e) => { const a = have.get(key(ref.v.get(e.a))), b = have.get(key(ref.v.get(e.b))); return a == null || b == null || !m.t.ve.get(a).has(b); });
      if (!miss.length) return { m, ops }; let best = null;
      const spot = new Map(); for (const v of new Set(miss.flatMap((e) => [e.a, e.b]))) { const p = ref.v.get(v), i = have.get(key(p)); if (i != null) spot.set(v, { v: i }); else { const e = m.nearE(p, EP); if (e) spot.set(v, { e }); } }
      const tried = new Set(); for (const [v, s] of spot) { if (!s.e || tried.has(v)) continue; const c = m.clone(); if (!c.loopCut(s.e.k, s.e.t)) continue; const nw = [...c.v.keys()].filter((x) => !m.v.has(x)); nw.forEach((x) => tried.add(name(c, x))); if (nw.some((x) => name(c, x) == null)) continue; const S = new Set(nw), E = [...c.t.E.values()].filter((e) => S.has(e.a) && S.has(e.b)); if (E.length < 2 || E.some((e) => !isRef(c, e.a, e.b))) continue; if (!best || E.length > best.n) best = { n: E.length, c, op: ['loop', ref.v.get(v).slice()] }; }
      if (!best) for (const e of miss) {
        const P = [ref.v.get(e.a).slice(), ref.v.get(e.b).slice()]; let path = null, n = 1;
        if (spot.has(e.a) && spot.has(e.b)) path = P; else { // вершина посреди грани: ведём нож через неё насквозь
          const c = spot.has(e.a) ? e.b : spot.has(e.b) ? e.a : null; if (c == null) continue; const from = c === e.b ? e.a : e.b, A = ref.v.get(from), C = ref.v.get(c); let to = null, s = -2;
          for (const x of ref.t.ve.get(c)) if (x !== from && spot.has(x) && miss.some((q) => q.k === ek(x, c))) { const k = -V.dot(V.norm(V.sub(A, C)), V.norm(V.sub(ref.v.get(x), C))); if (k > s) { s = k; to = x; } }
          if (to == null) continue; const q = C.slice(); q.free = true; path = [A.slice(), q, ref.v.get(to).slice()]; n = 2;
        }
        const c = m.clone(); if (!c.cut(path)) continue; const nw = [...c.f.keys()].filter((f) => !m.f.has(f)); if (nw.some((f) => c.f.get(f).length < 4)) continue; if (!best || n > best.n) best = { n, c, op: ['cut', path] }; if (n > 1) break;
      }
      if (!best) return null; m.copyFrom(best.c); ops.push(best.op);
    }
    return null;
  };

  // ---------- поломки ----------
  // каждая меняет сетку и возвращает обратные ходы. busy: вершины, которые уже задеты
  const free = (m, f, busy) => !m.f.get(f).some((v) => busy.has(v)), quad = (m, f) => m.f.get(f).length === 4, use = (busy, L) => L.forEach((v) => busy.add(v));
  const wide = (m, f) => { const P = m.pts(f); return min(...P.map((p, i) => V.dist(p, P[(i + 1) % P.length]))); };
  const face = (m, R, busy, ok = () => true) => R.pick([...m.f.keys()].filter((f) => quad(m, f) && free(m, f, busy) && wide(m, f) > 0.16 && ok(f)));
  const Break = {
    diag(m, R, busy) { const f = face(m, R, busy); if (f == null) return; const L = m.f.get(f).slice(), i = R.i(0, 1); use(busy, L); if (!m.splitFace(f, L[i], L[i + 2])) return; return [['de', m.mid(ek(L[i], L[i + 2]))]]; },
    poke(m, R, busy) {
      const f = R.pick([...m.f.keys()].filter((q) => free(m, q, busy) && wide(m, q) > 0.16 && m.f.get(q).length < 9 && TD.angles(m.pts(q)).every((a) => a < 178))); if (f == null) return; const L = m.f.get(f).slice(), c = m.center(f); use(busy, L); const o = m.addV(c); busy.add(o); m.f.delete(f); L.forEach((a, i) => m.addF([a, L[(i + 1) % L.length], o])); m.touch(); return [['dv', c]];
    },
    tee(m, R, busy) {
      const f = face(m, R, busy, (q) => { const L = m.f.get(q); return wide(m, q) > 0.24 && L.every((a, i) => m.edge(a, L[(i + 1) % 4]).f.length === 2); }); if (f == null) return; const L = m.f.get(f).slice(), i = R.i(0, 1); use(busy, L); const a = m.splitEdge(L[i], L[i + 1], 0.5), b = m.splitEdge(L[i + 2], L[(i + 3) % 4], 0.5); use(busy, [a, b]); if (!m.splitFace(f, a, b)) return; return [['de', m.mid(ek(a, b))]];
    },
    inset(m, R, busy) { const f = face(m, R, busy, (q) => { const P = m.pts(q), n = m.normal(q); return wide(m, q) > 0.4 && abs(V.dot(n, V.sub(P[2], P[0]))) < 1e-3 && abs(V.dot(n, V.sub(P[3], P[1]))) < 1e-3 && abs(V.dot(n, V.sub(P[1], P[0]))) < 1e-3; }); if (f == null) return; use(busy, m.f.get(f)); const q = m.inset(f, 0.32); if (q == null) return; const L = m.f.get(q); use(busy, L); return [['dv', m.v.get(L[0]).slice()], ['dv', m.v.get(L[2]).slice()]]; },
    spin(m, R, busy) {
      for (const e of R.mix([...m.t.E.values()])) {
        if (e.f.length !== 2 || !e.f.every((f) => quad(m, f) && free(m, f, busy) && wide(m, f) > 0.16) || TD.dihedral(m, e) > 40) continue; const A = m.v.get(e.a).slice(), Z = m.v.get(e.b).slice(), all = e.f.flatMap((f) => m.f.get(f)), c = m.clone(); if (!c.spin(e.a, e.b)) continue;
        const nw = [...c.f.keys()].filter((f) => !m.f.has(f)); if (!nw.every((f) => TD.faceOk(c, f, 14, 166))) continue; const L = c.f.get(nw[0]), S = new Set(c.f.get(nw[1])), sh = L.filter((v) => S.has(v)); if (sh.length !== 2) continue; m.copyFrom(c); use(busy, all); return [['de', m.mid(ek(sh[0], sh[1]))], ['cut', [A, Z]]];
      }
    },
    hole(m, R, busy) { const f = face(m, R, busy, (q) => { const L = m.f.get(q); return L.every((a, i) => m.edge(a, L[(i + 1) % 4]).f.length === 2); }); if (f == null) return; const P = m.pts(f).map((p) => p.slice()); use(busy, m.f.get(f)); m.f.delete(f); m.touch(); return [['face', P]]; },
    flip(m, R, busy) { const f = face(m, R, busy); if (f == null) return; use(busy, m.f.get(f)); m.flip(f); return [['flip', m.center(f)]]; },
    crack(m, R, busy) {
      const f = face(m, R, busy, (q) => wide(m, q) > 0.3); if (f == null) return; const L = m.f.get(f), v = R.pick(L); if (m.isBorder(v)) return; const p = m.v.get(v).slice(), q = V.lerp(p, m.center(f), 0.3); use(busy, L); const n = m.addV(q); busy.add(n); m.f.set(f, L.map((x) => (x === v ? n : x))); m.touch(); return [['merge', q, p]];
    },
    // лишняя петля на прямом месте
    loop(m, R) {
      const c = [...m.t.E.values()].filter((e) => V.dist(m.v.get(e.a), m.v.get(e.b)) > 0.42 && e.f.some((f) => quad(m, f)));
      for (const e of R.some(c, 10)) {
        const t = R.pick([0.5, 0.5, 0.35, 0.65]), P = V.lerp(m.v.get(e.a), m.v.get(e.b), t), x = m.clone(), n0 = m.f.size; if (!x.loopCut(e.k, t) || x.f.size - n0 < 3) continue; const nw = [...x.f.keys()].filter((f) => !m.f.has(f)); if (nw.some((f) => wide(x, f) < 0.13 || (quad(x, f) && !TD.faceOk(x, f, 14, 166)))) continue;
        const T = TD.trisOf(x); if ([...m.v.values()].some((p) => TD.distTo(T, p) > 0.01)) continue; const T0 = TD.trisOf(m); if ([...x.v].some(([v, p]) => !m.v.has(v) && TD.distTo(T0, p) > 0.012)) continue;
        const S = [...x.v.keys()].filter((v) => !m.v.has(v)), k = [...x.t.E.values()].find((q) => S.includes(q.a) && S.includes(q.b)); if (!k) continue; const p = x.mid(k.k); m.copyFrom(x); return [['dl', p, P]];
      }
    },
    // петля поддержки пропала: край поплывёт после сабдива
    hold(m, R, busy) {
      for (const e of R.some([...m.t.E.values()].filter((q) => q.f.length === 2 && TD.dihedral(m, q) < 40), 14)) {
        const L = m.loop(e.k); if (!L.closed || L.edges.length < 6) continue; const vs = new Set(L.edges.flatMap(TD.ekSplit)); if ([...vs].some((v) => busy.has(v) || m.t.ve.get(v).size !== 4)) continue;
        const across = [...m.t.ve.get(e.a)].filter((v) => !vs.has(v)); if (across.length !== 2) continue; const [a, b] = across.map((v) => V.dist(m.v.get(v), m.v.get(e.a))); if (min(a, b) > 0.22 || max(a, b) < 0.3) continue;
        const p = m.v.get(e.a).slice(), near = [...vs].flatMap((v) => [...m.t.ve.get(v)]), c = m.clone(); if (!c.dissolveLoop(e.k) || TD.melt(c, R) - TD.melt(m, R) < MELT * 1.1) continue; m.copyFrom(c); use(busy, near.filter((v) => c.v.has(v))); return [['loop', p]];
      }
    },
    // перегородка внутри открытой трубы
    inner(m, R, busy) {
      const B = TD.B.borders(m).filter((L) => L.length === 6 || L.length === 8); if (!B.length) return; const L = R.pick(B), a = L[0], b = [...m.t.ve.get(a)].find((x) => m.edge(a, x).f.length === 2); if (b == null) return; const x = m.clone(), t = min(0.5, 0.3 / V.dist(m.v.get(a), m.v.get(b)) + 0.05); if (!x.loopCut(ek(a, b), a < b ? t : 1 - t)) return;
      const S = new Set([...x.v.keys()].filter((v) => !m.v.has(v))); if (S.size !== L.length) return; const s0 = S.values().next().value, ring = [s0]; for (let c = s0, p = null; ;) { const n = [...x.t.ve.get(c)].find((q) => S.has(q) && q !== p && !ring.includes(q)); if (n == null) break; ring.push(n); p = c; c = n; } if (ring.length !== S.size) return;
      const q = x.mid(ek(ring[0], ring[1])), f = x.addF(ring); m.copyFrom(x); use(busy, ring); return [['del', m.center(f)], ['dl', q]];
    },
  };

  // ---------- сборка задания ----------
  const LV = (TD.levels = {
    e: { name: 'Лёгкий', text: 'Простая моделька и пара ошибок. Хватает двух-четырёх ходов.', par: [2, 5], faces: 70, pool: ['diag', 'diag', 'poke', 'poke', 'tee', 'loop', 'flip', 'hole'], cap: 0.4, loops: [0, 1], game: 0.15 },
    m: { name: 'Средний', text: 'Модель посложнее: n⁠-⁠гоны, повёрнутые рёбра, дыры и лишние петли вперемешку.', par: [6, 10], faces: 120, pool: ['diag', 'poke', 'poke', 'tee', 'spin', 'spin', 'hole', 'flip', 'crack', 'inset', 'inner', 'loop'], cap: 0.75, loops: [0, 2], game: 0.2 },
    s: { name: 'Hard-surface', text: 'Проушины, болты, крышки с дужкой. Почини сетку и сохрани петли, которые держат края после сабдива.', par: [6, 13], faces: 240, pool: ['diag', 'poke', 'tee', 'spin', 'hole', 'crack', 'flip', 'loop'], cap: 0.8, loops: [0, 1], game: 0 },
    h: { name: 'Сложный', text: 'Трубы, ручки и стыки после булевых операций. Поток рёбер собираешь заново.', par: [11, 20], faces: 190, pool: ['poke', 'tee', 'spin', 'spin', 'hole', 'crack', 'inset', 'inner', 'flip', 'loop'], cap: 1, loops: [0, 3], game: 0.15 },
  });
  const SAY = {
    region: 'n⁠-⁠гоны вместо сетки', bool: 'стык после булевой операции', diag: 'треугольники', poke: 'звёзды из треугольников', tee: 'оборванные рёбра', inset: 'лишние вставки', spin: 'повёрнутые рёбра', hole: 'дыры', flip: 'вывернутые грани', crack: 'разошедшиеся вершины', loop: 'лишние петли', inner: 'перегородка внутри трубы', hold: 'край без петли поддержки',
  };

  function attempt(d, R) {
    const lv = LV[d], list = TD.models.filter((q) => q.lv.includes(d)), bag = list.flatMap((q) => Array(Math.round((q.w || 1) * 2 * (d === 'h' && q.bool ? 1.5 : 1))).fill(q)), M = R.pick(bag);
    R.d = d; R.k = R.f(0.22, 0.4); R.f1 = R.f(0.4, 0.75); R.f2 = R.f(0.65, 1);
    const made = M.make(R), ref = fit(made.m); if (sane(ref)) return null; if (d === 's') { const S = soft(ref); R.soft = S.P.slice(0, S.n); } else slim(ref); if (sane(ref) || ref.f.size > lv.faces) return null;
    const game = R.yes(lv.game), kinds = new Set(), m = ref.clone(), [lo, hi] = lv.par, goal = R.i(lo, hi - 1); let build = [];
    // 1. стираем рёбра на плоских местах
    if (R.yes(lv.cap)) {
      const all = R.mix(d === 's' ? regions(ref).flatMap((q) => patches(ref, q, R)) : regions(ref)); let took = 0; const boss = (q) => q.f.some((f) => ref.f.get(f).some((v) => ref.t.ve.get(v).size === 5));
      if (M.bool) all.sort((a, b) => boss(b) - boss(a));
      for (const q of all) {
        if (cost(build) >= goal - 4 && took) break;
        if (d === 'e' && (took || q.f.length > 3)) continue; if ((d === 'm' || d === 's') && took > 1) break; const c = m.clone(); let n = 0; for (const k of R.mix(q.e)) { const [a, b] = TD.ekSplit(k); if (c.edge(a, b) && c.dissolveEdge(a, b)) n++; } if (!n || [...c.f.values()].some((L) => L.length > 18)) continue;
        const r = rebuild(c, ref); if (!r || sig(r.m) !== sig(ref) || cost(r.ops) > max(d === 'e' ? 3 : lo - 2, goal - 3)) continue; m.copyFrom(c); build = r.ops; took++; kinds.add(M.bool && boss(q) ? 'bool' : 'region');
      }
    }
    // 2. лишние петли и мелкие поломки
    const sol = [build], busy = new Set(); let par = cost(build);
    const hit = (name) => { const c = m.clone(), b = new Set(busy), ops = Break[name](c, R, b); if (!ops || par + cost(ops) > hi) return false; const back = c.clone(); if (!run(back, ops) || sig(back) !== sig(m)) return false; m.copyFrom(c); b.forEach((v) => busy.add(v)); sol.unshift(ops); par += cost(ops); kinds.add(name); return true; };
    if (d === 's') for (let i = R.i(1, 2); i > 0; i--) hit('hold');
    for (let i = R.i(...lv.loops) + (game ? 2 : 0); i > 0; i--) hit('loop');
    const rimmed = [...ref.t.E.values()].some((e) => e.f.length === 1), pool = game ? lv.pool.filter((p) => p !== 'diag' && p !== 'poke') : lv.pool.slice(), count = {}; if (rimmed && !game && d !== 'e') pool.push('inner', 'inner', 'inner');
    for (let g = 0; g < 26 && par < goal; g++) { const p = R.pick(pool); if ((count[p] || 0) > (d === 'h' ? 2 : 1) || (p === 'inner' && count[p])) continue; if (hit(p)) count[p] = (count[p] || 0) + 1; }
    if (par < lo || kinds.size < 2) return null;
    // 3. проверяем всё решение целиком
    const ops = sol.flat(), end = m.clone(); if (!run(end, ops) || sig(end) !== sig(ref)) return null;
    const rim = [...ref.t.E.values()].filter((e) => e.f.length === 1).map((e) => [ref.v.get(e.a), ref.v.get(e.b)]);
    const g = { ref, start: m, game, par, rim, pts: [...ref.v.values()], T: TD.trisOf(ref), tris: TD.counts(ref).tris, w: poleW(ref), kinds: [...kinds] }; if (d === 's') g.soft = R.soft;
    g.w0 = 1; g.bad0 = 1; const s = TD.scan(m, g); g.bad0 = max(3, s.bad); g.w0 = max(6, s.w - g.w); g.memo = null; if (TD.rate(m, g).q > 930) return null; g.memo = null;
    return Object.assign(g, { d, id: M.id, name: M.name, view: made.view, sol: ops });
  }

  // d: e, m или h. seed: строка до шести знаков
  TD.gen = function (d, seed) {
    for (let a = 0; a < 200; a++) { const g = attempt(d, TD.rng([VER, d, seed, a].join('-'))); if (g) { g.seed = seed; g.code = TD.code(d, seed); g.tries = a + 1; return g; } }
    return null;
  };
  TD.code = (d, seed, score) => { return (d + VER + '-' + seed + (score ? '-' + score : '')).toUpperCase(); };
  TD.uncode = (s) => { const q = /([EMHS])(\d)-([0-9A-Z]{1,8})(?:-(\d{1,5}))?/i.exec(String(s)); return q ? { d: q[1].toLowerCase(), ver: +q[2], old: +q[2] !== VER, seed: q[3].toLowerCase(), score: +q[4] || 0 } : null; };
  TD.seed = () => Math.floor(Math.random() * 36 ** 5).toString(36).padStart(5, '0');
  const lst = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' и ' + a[a.length - 1] : a[0]);

  // задание в том же виде, что и обычное упражнение
  TD.genEx = function (g) {
    const has = (...k) => k.some((q) => g.kinds.includes(q)), T = (m, l) => TD.rate(m, g, l).s, note = (n, t) => (n ? t + n : '');
    const tools = ['loop', 'knife', 'dis', 'dl', 'merge', 'spin']; if (g.d !== 'e' || has('hole', 'inner')) tools.push('draw', 'del'); if (has('flip')) tools.push('flip');
    const whole = (s) => s.open.length + s.wall.length + s.flip.length, L = [];
    L.push(g.game ? { text: 'Без n⁠-⁠гонов, треугольники можно', test: (m) => { const s = T(m, 1); return { ok: !s.ngon.length && !s.crook.length, note: note(s.ngon.length + s.crook.length, 'осталось '), f: s.ngon }; } } : { text: 'Все грани из четырёх вершин', test: (m) => { const s = T(m, 1), n = s.tri.length + s.ngon.length; return { ok: !n && !s.crook.length, note: n ? 'осталось ' + n : s.crook.length ? 'кривых ' + s.crook.length : '', f: s.crook }; }, soft: true });
    if (has('hole', 'crack', 'inner', 'flip')) L.push({ text: 'Сетка целая: ' + lst([has('hole', 'crack') && 'без дыр', has('inner') && 'без перегородок', has('flip') && 'без вывернутых граней'].filter(Boolean)), test: (m) => { const s = T(m, 1), n = whole(s); return { ok: !n, note: s.flip.length ? 'вывернуто ' + s.flip.length : note(s.open.length, 'открытых рёбер ') || note(s.wall.length, 'лишних стыков ') }; } });
    if (!g.game) L.push({ text: 'Полюсов не больше, чем в эталоне', pole: true, test: (m) => { const s = T(m, 1); return { ok: s.w <= g.w, note: s.w > g.w ? 'лишних ' + (s.w - g.w) : '' }; } });
    L.push({ text: 'Не больше ' + g.tris + ' треугольников', test: (m) => { const s = T(m, 1); return { ok: s.tris <= g.tris, note: 'сейчас ' + s.tris }; } });
    L.push({ text: 'Форма не изменилась', sub: true, test: (m) => { const r = TD.rate(m, g); return { ok: r.form === 1, note: r.form < 1 ? 'уехала' : '' }; } });
    if (g.soft) L.push({ text: 'Края держатся после сабдива', sub: true, test: (m) => { const r = TD.rate(m, g); return { ok: r.hold === 1, note: r.hold < 1 ? 'плывут' : '' }; } });
    return {
      id: 'gen', pip: !!g.soft, type: 'edit', title: g.name, gen: g, goals: L, tools, zones: [], how: [], hints: [], sol: g.sol, view: g.view, snapMerge: true, make: () => g.start.clone(), _par: g.par,
      up: (p) => { const f = g.ref.nearF(p); return g.ref.normal(f); },
      task: `${g.soft ? 'Почини сетку и сохрани петли поддержки: после сабдива деталь должна выглядеть чётко.' : g.game ? 'Модель для игры: собери её из меньшего числа треугольников, силуэт сохрани.' : 'Собери чистую сетку из квадов, без лишних петель и полюсов.'} Что не так: ${lst(g.kinds.map((k) => SAY[k]))}.`,
      why: '', rule: '', blender: '',
    };
  };

  // подсказка: самое заметное, что ещё не так. Возвращает текст, место и что подсветить
  TD.advise = function (m, g) {
    const s = TD.scan(m, g), E = (k) => ({ p: m.mid(k), n: m.t.E.get(k).f.reduce((a, f) => V.add(a, m.normal(f)), [0, 0, 0]), e: [k] }), F = (f, t) => ({ t, p: m.center(f), n: m.normal(f), f: [f] });
    if (s.flip.length) return Object.assign(F(s.flip[0], 'Эта грань вывернута. Нажми на неё инструментом «Вывернуть».'));
    if (s.wall.length) { const f = m.t.E.get(s.wall[0]).f.slice().sort((a, b) => m.f.get(b).length - m.f.get(a).length || a - b)[0]; const L = TD.B.borders(m)[0]; return { t: 'Внутри трубы стоит перегородка. Загляни в торец и удали её.', p: m.center(f), n: L ? V.sub(m.v.get(L[0]), m.center(f)) : m.normal(f), f: [f] }; }
    if (s.open.length) {
      for (const k of s.open) { const vs = TD.ekSplit(k); for (const v of vs) for (const [q, p] of m.v) if (q !== v && V.dist(p, m.v.get(v)) < 0.3 && m.isBorder(q) && !m.t.ve.get(v).has(q)) return { t: 'Здесь вершины разошлись. Перетащи одну на другую инструментом «Слить».', p, n: m.vnormal(q), v: [v, q] }; }
      return Object.assign(E(s.open[0]), { t: 'Здесь дыра. Обойди её углы инструментом «Рисовать».', e: s.open.slice(0, 12) });
    }
    if (!g.game && s.tri.length) {
      const hub = [...m.v.keys()].find((v) => m.t.vf.get(v).length > 2 && m.t.vf.get(v).every((f) => m.f.get(f).length === 3) && !m.isBorder(v)); if (hub != null) return { t: 'Треугольники сходятся в одну точку. Раствори её, она не держит форму.', p: m.v.get(hub), n: m.vnormal(hub), v: [hub] };
      const S = new Set(s.tri), e = [...m.t.E.values()].find((q) => q.f.length === 2 && q.f.every((f) => S.has(f))); if (e) return Object.assign(E(e.k), { t: 'Два треугольника рядом складываются в квад: раствори ребро между ними.' });
      return F(s.tri[0], 'Этому треугольнику не хватает вершины. Проведи нож так, чтобы он вырос до квада.');
    }
    const known = new Set([...g.ref.v.values()].map(key)), odd = (L) => L.some((k) => TD.ekSplit(k).some((v) => !known.has(key(m.v.get(v))))), slack = (L) => { const c = m.clone(); if (!c.dissolveLoop(L[0])) return false; if (g.soft) return TD.melt(c, g) <= max(MELT, TD.melt(m, g)); const q = TD.scan(c, g); return q.bad <= s.bad && q.w <= max(s.w, g.w); }, idle = TD.idleLoops(m).find((L) => odd(L) && slack(L)); if (idle) { const a = E(idle[0]); return Object.assign(a, { t: 'Эта петля не держит форму. Убери её.', e: idle }); }
    if (s.ngon.length) {
      const tee = [...m.v.keys()].find((v) => m.t.ve.get(v).size === 3 && !m.isBorder(v) && m.t.vf.get(v).some((f) => m.f.get(f).length > 4) && [...m.t.ve.get(v)].some((n) => m.t.ve.get(n).size === 3 && m.t.vf.get(n).some((f) => m.f.get(f).length > 4) && idle1(m, v, n)));
      if (tee != null) return { t: 'Ребро обрывается с обеих сторон. Раствори его.', p: m.v.get(tee), n: m.vnormal(tee), v: [tee] };
      const f = s.ngon.slice().sort((a, b) => m.f.get(a).length - m.f.get(b).length)[0], n = m.f.get(f).length; return F(f, `Здесь ${n}-угольник. ${n % 2 ? 'Число вершин нечётное: сначала доведи сюда ребро от соседей.' : 'Разрежь его ножом от вершины к вершине на квады.'}`);
    }
    if (s.w > g.w) {
      const known = new Set(TD.poles(g.ref).map((p) => key(g.ref.v.get(p.v)) + p.n)), odd = TD.poles(m).filter((p) => !known.has(key(m.v.get(p.v)) + p.n)), S = new Map(odd.map((p) => [p.v, p.n])), e = [...m.t.E.values()].find((q) => (S.get(q.a) || 0) > 4 && (S.get(q.b) || 0) > 4);
      if (e) return Object.assign(E(e.k), { t: 'Это ребро повёрнуто поперёк потока: на концах лишние пятёрки. Поверни его.' }); if (odd.length) return { t: 'Лишний полюс. Посмотри, какое ребро рядом идёт поперёк потока.', p: m.v.get(odd[0].v), n: m.vnormal(odd[0].v), v: odd.slice(0, 4).map((p) => p.v) };
    }
    const r = TD.rate(m, g); if (r.form < 1) {
      const far = (P, T) => { let b = { d: 0 }; for (const [v, p] of P) { const d = TD.distTo(T, p); if (d > b.d) b = { v, p, d }; } return b; }, a = far(g.ref.v, TD.trisOf(m)), b = far(m.v, g.T);
      return a.d >= b.d ? { t: 'Форма ушла от исходной: сюда не хватает петли или вершины. Отмени последний ход или верни её.', p: a.p, n: g.ref.vnormal(a.v) } : { t: 'Эта вершина уехала с исходной формы. Отмени последний ход или верни её на место.', p: b.p, n: m.vnormal(b.v), v: [b.v] };
    }
    if (g.soft && r.hold < 1) { const have = new Set([...m.v.values()].map(key)), miss = [...g.ref.v].filter(([, p]) => !have.has(key(p)) && m.nearE(p, 0.01))[0]; if (miss) return { t: 'После сабдива этот край поплывёт: рядом нет петли поддержки. Проведи её вплотную к краю.', p: miss[1], n: g.ref.vnormal(miss[0]), e: [m.nearE(miss[1], 0.01).k] }; }
    return { t: s.tris > g.tris ? 'Ошибок нет, но сетка плотнее эталона. Поищи рёбра на плоских местах.' : 'Ошибок не видно. Можно сдавать.', p: null };
  };
  const idle1 = (m, v, n) => { const o = [...m.t.ve.get(v)].filter((x) => x !== n); return m.edge(v, n).f.length === 2 && o.length === 2 && TD.segPoint(m.v.get(v), m.v.get(o[0]), m.v.get(o[1])).d < 0.01; };
  // полюса, которых нет в эталоне: только их и стоит подписывать на модели
  TD.oddPoles = (g) => { const known = new Set(TD.poles(g.ref).map((p) => key(g.ref.v.get(p.v)) + p.n)); return (m, v, n) => !known.has(key(m.v.get(v)) + n) && (n > 5 || m.t.vf.get(v).every((f) => m.f.get(f).length === 4)); };
})(typeof window !== 'undefined' ? window : globalThis);
