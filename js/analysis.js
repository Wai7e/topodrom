// Топодром: анализ сетки, сглаживание Кэтмелла-Кларка и проверки целей.
(function (root) {
  const TD = (root.TD = root.TD || {});
  const { V, ek, ekSplit, polyNormal, earcut, triPoint } = TD;
  const DEG = 180 / Math.PI;

  // ---------- диагностика ----------
  // Полюс: внутренняя вершина, где сходится не 4 ребра. На открытом крае без соседей не считаем.
  TD.pole = function (m, v) {
    const vf = m.t.vf.get(v);
    if (!vf || !vf.length) return 0;
    if (m.isBorder(v) && !m.outs.has(v)) return 0;
    const n = m.valence(v);
    return n === 4 ? 0 : n;
  };
  TD.poles = function (m) {
    const out = [];
    for (const v of m.v.keys()) { const n = TD.pole(m, v); if (n) out.push({ v, n }); }
    return out;
  };
  TD.counts = function (m) {
    const c = { tri: 0, quad: 0, ngon: 0, tris: 0, faces: 0 };
    for (const [f, L] of m.f) {
      if (m.ctx.has(f)) continue;
      c.faces++; c.tris += L.length - 2;
      if (L.length === 3) c.tri++; else if (L.length === 4) c.quad++; else c.ngon++;
    }
    return c;
  };

  // углы грани относительно её нормали; >180 означает вогнутый угол
  TD.angles = function (P, N) {
    N = N || polyNormal(P);
    return P.map((p, i) => {
      const a = V.norm(V.sub(P[(i + 1) % P.length], p)), b = V.norm(V.sub(P[(i + P.length - 1) % P.length], p));
      let x = Math.atan2(V.dot(V.cross(a, b), N), V.dot(a, b)) * DEG;
      if (x < 0) x += 360;
      return x;
    });
  };
  TD.faceOk = function (m, f, lo, hi, up) {
    const P = m.pts(f), N = up || polyNormal(P);
    if (up && V.dot(polyNormal(P), up) <= 0.01) return false;
    return TD.angles(P, N).every((x) => x >= lo && x <= hi);
  };

  // ---------- зоны ----------
  TD.inZone = function (z, p) {
    if (z.rect) { const [x0, y0, x1, y1] = z.rect; return p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1; }
    if (z.circle) { const [x, y, r] = z.circle; return Math.hypot(p[0] - x, p[1] - y) < r; }
    if (z.ring) { const [x, y, a, b] = z.ring, d = Math.hypot(p[0] - x, p[1] - y); return d > a && d < b; }
    if (z.band) { const [ax, a, b] = z.band; return p[ax] > a && p[ax] < b; }
    if (z.ball) { const [x, y, q, r] = z.ball; return V.dist(p, [x, y, q]) < r; }
    return false;
  };

  // ---------- Кэтмелл-Кларк ----------
  // P: гладкие позиции, Q: та же топология без сглаживания (для плавного перехода), src: исходная грань
  TD.subdivide = function (m, levels = 2) {
    const ids = [...m.v.keys()], idx = new Map(ids.map((id, i) => [id, i]));
    let P = ids.map((id) => m.v.get(id).slice()), Q = P.map((p) => p.slice());
    let F = [], src = [], W = [...m.t.E.values()].map((e) => [idx.get(e.a), idx.get(e.b)]); // W: рёбра исходной сетки, раздробленные вместе с поверхностью
    for (const [f, L] of m.f) { F.push(L.map((i) => idx.get(i))); src.push(f); }
    for (let s = 0; s < levels; s++) {
      const n = P.length, E = new Map(), vF = Array.from({ length: n }, () => []), vE = Array.from({ length: n }, () => []);
      const fp = F.map((L) => { let c = [0, 0, 0]; for (const i of L) c = V.add(c, P[i]); return V.mul(c, 1 / L.length); });
      const fq = F.map((L) => { let c = [0, 0, 0]; for (const i of L) c = V.add(c, Q[i]); return V.mul(c, 1 / L.length); });
      F.forEach((L, f) => L.forEach((a, i) => {
        const b = L[(i + 1) % L.length], k = a < b ? a + '_' + b : b + '_' + a;
        let e = E.get(k);
        if (!e) { e = { a, b, f: [], id: 0 }; E.set(k, e); vE[a].push(e); vE[b].push(e); }
        e.f.push(f); vF[a].push(f);
      }));
      const nP = [], nQ = Q.map((q) => q.slice());
      for (let i = 0; i < n; i++) {
        const p = P[i], es = vE[i], fs = vF[i];
        const br = es.filter((e) => e.f.length !== 2);
        if (!es.length) { nP.push(p.slice()); continue; }
        if (br.length) {
          if (br.length === 2 && fs.length > 1) {
            const o = br.map((e) => P[e.a === i ? e.b : e.a]);
            nP.push(V.add(V.mul(p, 0.75), V.mul(V.add(o[0], o[1]), 0.125)));
          } else nP.push(p.slice());
          continue;
        }
        const k = es.length;
        let A = [0, 0, 0], R = [0, 0, 0];
        for (const f of fs) A = V.add(A, fp[f]);
        for (const e of es) R = V.add(R, V.lerp(P[e.a], P[e.b], 0.5));
        A = V.mul(A, 1 / fs.length); R = V.mul(R, 1 / k);
        nP.push(V.mul(V.add(V.add(A, V.mul(R, 2)), V.mul(p, k - 3)), 1 / k));
      }
      for (const e of E.values()) {
        e.id = nP.length;
        const mid = V.lerp(P[e.a], P[e.b], 0.5);
        nP.push(e.f.length === 2 ? V.mul(V.add(V.mul(mid, 2), V.add(fp[e.f[0]], fp[e.f[1]])), 0.25) : mid);
        nQ.push(V.lerp(Q[e.a], Q[e.b], 0.5));
      }
      W = W.flatMap(([a, b]) => { const e = E.get(a < b ? a + '_' + b : b + '_' + a); return e ? [[a, e.id], [e.id, b]] : []; });
      const base = nP.length;
      fp.forEach((p, i) => { nP.push(p); nQ.push(fq[i]); });
      const nF = [], nS = [];
      F.forEach((L, f) => L.forEach((a, i) => {
        const b = L[(i + 1) % L.length], z = L[(i + L.length - 1) % L.length];
        const kb = a < b ? a + '_' + b : b + '_' + a, kz = a < z ? a + '_' + z : z + '_' + a;
        nF.push([a, E.get(kb).id, base + f, E.get(kz).id]); nS.push(src[f]);
      }));
      P = nP; Q = nQ; F = nF; src = nS;
    }
    return { P, Q, F, src, W };
  };

  // расстояние от точки до поверхности сетки
  TD.distTo = function (tris, p) {
    let d = Infinity;
    for (const [a, b, c] of tris) { const s = triPoint(p, a, b, c); if (s.d < d) d = s.d; }
    return d;
  };
  TD.trisOf = function (m) {
    const out = [];
    for (const f of m.f.keys()) { const P = m.pts(f); for (const [a, b, c] of earcut(P)) out.push([P[a], P[b], P[c]]); }
    return out;
  };

  // острова развёртки: режем по помеченным рёбрам
  TD.islands = function (m) {
    const seen = new Set(), out = [];
    for (const f0 of m.f.keys()) {
      if (seen.has(f0)) continue;
      const isl = [f0]; seen.add(f0);
      for (let i = 0; i < isl.length; i++) {
        const L = m.f.get(isl[i]);
        L.forEach((a, j) => {
          const b = L[(j + 1) % L.length], k = ek(a, b);
          if (m.marks.has(k)) return;
          for (const g of m.t.E.get(k).f) if (!seen.has(g)) { seen.add(g); isl.push(g); }
        });
      }
      out.push(isl);
    }
    return out;
  };
  // остров раскладывается на плоскость, если он диск: эйлерова характеристика 1
  TD.isDisk = function (m, isl) {
    // вершины острова после разреза: считаем «веера» граней вокруг каждой вершины
    const inI = new Set(isl);
    let E = 0; const verts = new Map();
    const eSeen = new Set();
    for (const f of isl) {
      const L = m.f.get(f);
      L.forEach((a, j) => {
        const k = ek(a, L[(j + 1) % L.length]);
        if (m.marks.has(k)) E++;
        else if (!eSeen.has(k)) { eSeen.add(k); E++; }
        if (!verts.has(a)) verts.set(a, []);
        verts.get(a).push(f);
      });
    }
    let Vn = 0;
    for (const [v, fs] of verts) {
      const left = new Set(fs);
      while (left.size) {
        Vn++;
        const st = [left.values().next().value]; left.delete(st[0]);
        while (st.length) {
          const f = st.pop(), L = m.f.get(f), i = L.indexOf(v), n = L.length;
          for (const o of [L[(i + 1) % n], L[(i + n - 1) % n]]) {
            const k = ek(v, o);
            if (m.marks.has(k)) continue;
            for (const g of m.t.E.get(k).f) if (inI.has(g) && left.has(g)) { left.delete(g); st.push(g); }
          }
        }
      }
    }
    return Vn - E + isl.length === 1;
  };

  TD.dihedral = function (m, e) {
    if (e.f.length !== 2) return 180;
    return Math.acos(Math.max(-1, Math.min(1, V.dot(m.normal(e.f[0]), m.normal(e.f[1]))))) * DEG;
  };

  // замкнутые петли вокруг точки (в проекции на плоскость экрана)
  TD.ringsAround = function (m, c) {
    const seen = new Set(), rings = [];
    for (const k of m.t.E.keys()) {
      if (seen.has(k)) continue;
      const L = m.loop(k); L.edges.forEach((x) => seen.add(x));
      if (!L.closed) continue;
      let turn = 0;
      for (const q of L.edges) {
        const [a, b] = ekSplit(q), A = m.v.get(a), B = m.v.get(b);
        let d = Math.atan2(B[1] - c[1], B[0] - c[0]) - Math.atan2(A[1] - c[1], A[0] - c[0]);
        while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        turn += Math.abs(d);
      }
      if (Math.abs(turn - 2 * Math.PI) < 0.6) rings.push(L.edges);
    }
    return rings;
  };

  // ---------- цели ----------
  const mine = (m) => [...m.f.keys()].filter((f) => !m.ctx.has(f));
  const plural = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y === 1 ? a : y > 1 && y < 5 ? b : c; };
  TD.plural = plural;

  const G = (TD.G = {});
  G.quads = (text = 'Все грани из четырёх вершин') => ({ text, test(m) {
    const f = mine(m).filter((x) => m.f.get(x).length !== 4);
    return { ok: !f.length && mine(m).length > 0, note: f.length ? 'осталось ' + f.length : '', f };
  } });
  G.noNgons = (text = 'Ни одного n-гона') => ({ text, test(m) {
    const f = mine(m).filter((x) => m.f.get(x).length > 4);
    return { ok: !f.length, note: f.length ? 'осталось ' + f.length : '', f };
  } });
  G.tris = (max, text) => ({ text: text || (max ? 'Треугольников не больше ' + max : 'Ни одного треугольника'), test(m) {
    const f = mine(m).filter((x) => m.f.get(x).length === 3);
    return { ok: f.length <= max, note: 'сейчас ' + f.length, f: f.length > max ? f : [] };
  } });
  G.triZone = (z, text) => ({ text, test(m) {
    const f = mine(m).filter((x) => m.f.get(x).length === 3 && !TD.inZone(z, m.center(x)));
    return { ok: !f.length, f };
  } });
  G.allTris = (text = 'Всё в треугольниках') => ({ text, test(m) {
    const f = mine(m).filter((x) => m.f.get(x).length !== 3);
    return { ok: !f.length, note: f.length ? 'осталось ' + f.length : '', f };
  } });
  G.valence = (max = 5, text) => ({ pole: true, text: text || 'Нигде не сходится больше ' + max + ' рёбер', test(m) {
    const v = TD.poles(m).filter((p) => p.n > max).map((p) => p.v);
    return { ok: !v.length, note: v.length ? 'осталось ' + v.length : '', v };
  } });
  G.poles = (max, text) => ({ pole: true, text: text || (max ? 'Полюсов не больше ' + max : 'Ни одного полюса'), test(m) {
    const v = TD.poles(m).map((p) => p.v);
    return { ok: v.length <= max, note: 'сейчас ' + v.length, v: v.length > max ? v : [] };
  } });
  G.zoneFree = (z, text) => ({ pole: true, text, test(m) {
    const v = TD.poles(m).map((p) => p.v).filter((x) => TD.inZone(z, m.v.get(x)));
    return { ok: !v.length, note: v.length ? 'мешают ' + v.length : '', v };
  } });
  G.shape = (lo = 25, hi = 160, text = 'Грани ровные: без вогнутых и сплющенных') => ({ text, soft: true, test(m, ex) {
    const f = mine(m).filter((x) => !TD.faceOk(m, x, lo, hi, ex && ex.flat ? [0, 0, 1] : null));
    return { ok: !f.length, note: f.length ? 'кривых ' + f.length : '', f };
  } });
  // плоский патч: площадь прежняя; объёмный: открытых рёбер нет
  G.closed = (text = 'Нет дыр') => ({ text, test(m, ex) {
    if (ex && ex.flat) { const d = Math.abs(TD.area(m) - (ex.area || ex.ref.area)); return { ok: d < 0.01, note: d < 0.01 ? '' : 'есть дыра' }; }
    const e = [...m.t.E.values()].filter((x) => x.f.length === 1).map((x) => x.k), allow = (ex && ex.border) || 0;
    return { ok: e.length <= allow, note: e.length > allow ? 'открытых рёбер ' + (e.length - allow) : '', e: allow ? [] : e };
  } });
  G.manifold = (text = 'На каждом ребре не больше двух граней') => ({ text, test(m) {
    const e = [...m.t.E.values()].filter((x) => x.f.length > 2).map((x) => x.k);
    return { ok: !e.length, note: e.length ? 'осталось ' + e.length : '', e };
  } });
  G.normals = (text = 'Все нормали смотрят наружу') => ({ text, test(m, ex) {
    const f = [...m.f.keys()].filter((x) => { const c = m.center(x); return V.dot(m.normal(x), ex && ex.flat ? [0, 0, 1] : V.sub(c, (ex && ex.core) || [0, 0, 0])) < 0; });
    return { ok: !f.length, note: f.length ? 'вывернуто ' + f.length : '', f };
  } });
  G.noDoubles = (eps = 0.12, text = 'Нет двойных вершин') => ({ text, test(m) {
    const ids = [...m.v.keys()], bad = [];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) if (V.dist(m.v.get(ids[i]), m.v.get(ids[j])) < eps) bad.push(ids[i], ids[j]);
    return { ok: !bad.length, note: bad.length ? 'пар ' + bad.length / 2 : '', v: bad };
  } });
  G.budget = (n, text) => ({ text: text || 'Не больше ' + n + ' треугольников', test(m) {
    const c = TD.counts(m).tris; return { ok: c <= n, note: 'сейчас ' + c };
  } });
  G.faces = (n, text) => ({ text: text || 'Не больше ' + n + ' граней', test(m) {
    const c = TD.counts(m).faces; return { ok: c <= n, note: 'сейчас ' + c };
  } });
  // силуэт не изменился: исходные вершины по-прежнему лежат на поверхности
  G.silhouette = (tol, text = 'Форма не изменилась') => ({ text, test(m, ex) {
    if (!ex || !ex.ref) return { ok: true };
    const T = TD.trisOf(m); let w = 0;
    for (const p of ex.ref.pts) w = Math.max(w, TD.distTo(T, p));
    return { ok: w <= tol, note: w > tol ? 'отклонение ' + (w / tol).toFixed(1) + '× нормы' : '' };
  } });
  // после сабдива поверхность подходит к точкам ближе r
  G.hold = (pts, r, text) => ({ text, sub: true, test(m) {
    const S = TD.subdivide(m, 3), T = [];
    for (const L of S.F) { T.push([S.P[L[0]], S.P[L[1]], S.P[L[2]]], [S.P[L[0]], S.P[L[2]], S.P[L[3]]]); }
    let bad = 0, w = 0;
    for (const p of pts) { const d = TD.distTo(T, p); w = Math.max(w, d); if (d > r) bad++; }
    return { ok: !bad, note: bad ? (pts.length - bad) + ' из ' + pts.length : '' };
  } });
  G.loopsIn = (axis, a, b, n, text) => ({ text, test(m) {
    const vals = [];
    for (const p of m.v.values()) if (p[axis] > a && p[axis] < b && !vals.some((x) => Math.abs(x - p[axis]) < 0.05)) vals.push(p[axis]);
    return { ok: vals.length >= n, note: 'сейчас ' + vals.length };
  } });
  G.rings = (c, n, text) => ({ text, test(m) {
    const r = TD.ringsAround(m, c).length; return { ok: r >= n, note: 'сейчас ' + r };
  } });
  G.custom = (text, test) => ({ text, test });

  TD.checkGoals = function (ex, m) {
    return ex.goals.map((g) => { const r = g.test(m, ex); return Object.assign({ text: g.text, f: [], v: [], e: [], note: '' }, r); });
  };
})(typeof window !== 'undefined' ? window : globalThis);

// ---------- запуск упражнения ----------
(function (root) {
  const TD = root.TD, { V } = TD;
  // стартовая сетка вместе с опорными данными для проверок
  TD.start = function (ex) {
    const m = ex.make();
    if (ex.setup) ex.setup(m);
    if (m.area0) ex.area = m.area0;
    if (ex.up) m.up = ex.up; else if (ex.flat) m.up = () => [0, 0, 1]; else if (ex.type === 'edit') m.up = (p) => V.sub(p, ex.core || [0, 0, 0]);
    ex.ref = { pts: ex.refPts || [...m.v.values()].map((p) => p.slice()), area: TD.area(m), border: [...m.t.E.values()].filter((e) => e.f.length === 1).length };
    return m;
  };
  TD.area = function (m) { let a = 0; for (const [A, B, C] of TD.trisOf(m)) a += V.len(V.cross(V.sub(B, A), V.sub(C, A))) / 2; return a; };
  TD.solution = function (ex, m) {
    if (typeof ex.sol === 'function') return ex.sol(m);
    if (ex.sol === 'holes') return TD.B.borders(m).map((L) => ['face', L.slice().reverse().map((v) => m.v.get(v).slice())]);
    return ex.sol;
  };
  // сколько содержательных ходов в эталоне: сдвиги вершин не считаем
  TD.quiet = new Set(['move', 'relax']);
  TD.par = function (ex) {
    if (ex.type !== 'edit') return 0;
    if (ex._par == null) { // нож заканчивает разрез на каждой вершине или ребре, поэтому длинный путь это несколько ходов
      const m = TD.start(ex), s = TD.solution(ex, m.clone()); let n = 0;
      for (const o of s) { if (o[0] === 'cut') { const a = o[1].filter((p) => m.locate(V.v3(p)).f == null).length; n += Math.max(1, a - 1); } else if (!TD.quiet.has(o[0])) n++; TD.applyOp(m, o, ex); }
      ex._par = n || s.length;
    }
    return ex._par;
  };
})(typeof window !== 'undefined' ? window : globalThis);
