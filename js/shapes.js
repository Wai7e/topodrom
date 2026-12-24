// Топодром: заготовки сеток для упражнений.
(function (root) {
  const TD = (root.TD = root.TD || {});
  const { V, Mesh } = TD;
  const B = (TD.B = {});
  const key = (p) => p.map((x) => Math.round(x * 1e4)).join();

  // сетка из списка граней, заданных точками; одинаковые точки склеиваются
  B.from = function (faces, m = new Mesh()) {
    const ids = new Map([...m.v].map(([id, p]) => [key(p), id]));
    for (const F of faces) {
      m.addF(F.map((p0) => { const p = V.v3(p0), k = key(p); if (!ids.has(k)) ids.set(k, m.addV(p)); return ids.get(k); }));
    }
    return m;
  };

  B.grid = function (xs, ys) {
    if (typeof xs === 'number') xs = Array.from({ length: xs + 1 }, (_, i) => i);
    if (typeof ys === 'number') ys = Array.from({ length: ys + 1 }, (_, i) => i);
    const F = [];
    for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < xs.length; i++)
      F.push([[xs[i], ys[j]], [xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]]);
    return B.from(F);
  };

  // упорядоченные контуры края
  B.borders = function (m) {
    const next = new Map();
    for (const L of m.f.values()) L.forEach((a, i) => { const b = L[(i + 1) % L.length]; if (m.edge(a, b).f.length === 1) next.set(a, b); });
    const out = [];
    while (next.size) {
      const s = next.keys().next().value, L = []; let c = s;
      while (next.has(c)) { L.push(c); const n = next.get(c); next.delete(c); c = n; }
      out.push(L);
    }
    return out;
  };

  // закрепить весь край; corners: вершины, где к соседям уходят два ребра
  B.frame = function (m, corners = []) {
    const L = B.borders(m).sort((a, b) => b.length - a.length)[0];
    for (const v of L) { m.lock.add(v); m.outs.set(v, 1); }
    for (const p of corners) m.outs.set(m.nearV(V.v3(p)), 2);
    return m;
  };

  // «юбка»: кольцо соседних граней вокруг рабочей зоны, их трогать нельзя
  B.skirt = function (m, d = 0.8) {
    const L = B.borders(m).sort((a, b) => b.length - a.length)[0], n = L.length;
    const P = L.map((v) => m.v.get(v)), out = [];
    const nrm = (a, b) => V.norm([b[1] - a[1], a[0] - b[0], 0]);
    for (let i = 0; i < n; i++) {
      const p = P[i], a = nrm(P[(i + n - 1) % n], p), b = nrm(p, P[(i + 1) % n]);
      if (m.outs.get(L[i]) === 2) {
        const x = m.addV(V.add(p, V.mul(a, d))), y = m.addV(V.add(p, V.mul(b, d)));
        const s = V.norm(V.add(a, b)), c = m.addV(V.add(p, V.mul(s, d / Math.max(0.5, V.dot(s, a)))));
        out.push([x, y]); m.ctx.add(m.addF([L[i], x, c, y]));
      } else { const s = V.norm(V.add(a, b)), x = m.addV(V.add(p, V.mul(s, d / Math.max(0.5, V.dot(s, a))))); out.push([x, x]); }
    }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.ctx.add(m.addF([L[j], L[i], out[i][1], out[j][0]])); }
    for (const v of L) m.outs.delete(v);
    for (const f of m.ctx) for (const v of m.f.get(f)) m.lock.add(v);
    return m;
  };

  // один большой n-гон по контуру
  B.poly = (pts, corners = [], d = 0.8) => B.skirt(B.frame(B.from([pts]), corners), d);

  // вырезать из сетки nx*ny область: клетки inside сливаются в n-гон, остальные становятся соседями
  B.carve = function (nx, ny, inside, empty = false) {
    const m = B.grid(nx, ny), cell = (f) => m.center(f).map(Math.floor);
    const In = [...m.f.keys()].filter((f) => { const c = cell(f); return inside(c[0], c[1]); });
    if (!empty) {
      let more = true;
      while (more) {
        more = false;
        for (const e of [...m.t.E.values()]) {
          if (e.f.length !== 2) continue;
          const c = e.f.map((f) => { const p = m.center(f); return m.f.get(f).length > 4 || inside(Math.floor(p[0]), Math.floor(p[1])); });
          const isIn = (f) => In.includes(f) || m._big === f;
          if (c[0] && c[1] && isIn(e.f[0]) && isIn(e.f[1])) {
            const id = m._joinFaces(e.a, e.b);
            if (id !== false) { m._big = id; In.push(id); more = true; break; }
          }
        }
      }
      delete m._big;
    }
    const keep = new Set(In.filter((f) => m.f.has(f)));
    for (const f of m.f.keys()) if (!keep.has(f)) m.ctx.add(f);
    if (empty) for (const f of keep) m.f.delete(f);
    m.touch();
    for (const f of m.ctx) for (const v of m.f.get(f)) m.lock.add(v);
    m.purge();
    return m;
  };

  B.ngonPts = (n, r, cx = 0, cy = 0, turn = 0.5) => Array.from({ length: n }, (_, i) => {
    const a = ((i + turn) / n) * Math.PI * 2; return [cx + r * Math.cos(a), cy + r * Math.sin(a), 0];
  });

  // диск: n-гон (или веер) с кольцом соседей вокруг
  B.disc = function (n, r, fan = false, turn = 0.5) {
    const P = B.ngonPts(n, r, 0, 0, turn), m = new Mesh();
    const F = fan ? P.map((p, i) => [[0, 0, 0], p, P[(i + 1) % n]]) : [P];
    B.from(F, m); B.frame(m); return B.skirt(m, r * 0.32);
  };

  // отверстие в клеточном блоке. Возвращает точки контура блока и отверстия по порядку углов
  B.holeRim = function (x0, y0, x1, y1, k, stepX = 1, stepY = 1) {
    const O = [];
    for (let x = x0; x < x1 - 1e-6; x += stepX) O.push([x, y0]);
    for (let y = y0; y < y1 - 1e-6; y += stepY) O.push([x1, y]);
    for (let x = x1; x > x0 + 1e-6; x -= stepX) O.push([x, y1]);
    for (let y = y1; y > y0 + 1e-6; y -= stepY) O.push([x0, y]);
    const c = [(x0 + x1) / 2, (y0 + y1) / 2], w = (x1 - x0) / 2, h = (y1 - y0) / 2;
    const I = O.map(([x, y]) => { const u = (x - c[0]) / w, v = (y - c[1]) / h, a = Math.atan2(v, u); return [c[0] + Math.cos(a) * w * k, c[1] + Math.sin(a) * h * k]; });
    return { O, I, c };
  };

  // поверхность занятых ячеек: ящики, уголки, плиты
  B.vox = function (xs, ys, zs, fill) {
    const F = [], on = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < xs.length - 1 && j < ys.length - 1 && k < zs.length - 1 && fill((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2, (zs[k] + zs[k + 1]) / 2);
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) for (let k = 0; k + 1 < zs.length; k++) {
      if (!on(i, j, k)) continue;
      const [a, b, c, d, e, f] = [xs[i], xs[i + 1], ys[j], ys[j + 1], zs[k], zs[k + 1]];
      if (!on(i + 1, j, k)) F.push([[b, c, e], [b, d, e], [b, d, f], [b, c, f]]);
      if (!on(i - 1, j, k)) F.push([[a, c, e], [a, c, f], [a, d, f], [a, d, e]]);
      if (!on(i, j + 1, k)) F.push([[a, d, e], [a, d, f], [b, d, f], [b, d, e]]);
      if (!on(i, j - 1, k)) F.push([[a, c, e], [b, c, e], [b, c, f], [a, c, f]]);
      if (!on(i, j, k + 1)) F.push([[a, c, f], [b, c, f], [b, d, f], [a, d, f]]);
      if (!on(i, j, k - 1)) F.push([[a, c, e], [a, d, e], [b, d, e], [b, c, e]]);
    }
    return B.from(F);
  };
  B.box = (xs, ys, zs) => B.vox(xs, ys, zs, () => true);
  B.boxFaces = (xs, ys, zs) => { const m = B.box(xs, ys, zs); return [...m.f.keys()].map((f) => m.pts(f)); };

  // куб, надутый до шара
  B.ball = function (n, r = 1) {
    const c = Array.from({ length: n + 1 }, (_, i) => -1 + (2 * i) / n), m = B.box(c, c, c);
    return B.map(m, (p) => {
      const [x, y, z] = p.map((q) => Math.tan((q * Math.PI) / 4)); return V.mul(V.norm([x, y, z]), r);
    });
  };

  // тело вращения вокруг z. profile: [[r,z]...] снизу вверх. caps: 'ngon' | 'open' | 'quad'
  B.revolve = function (profile, n, caps = 'ngon') {
    const at = (r, z, i) => { const a = ((i + 0.5) / n) * Math.PI * 2; return [r * Math.cos(a), r * Math.sin(a), z]; };
    const F = [];
    for (let k = 0; k + 1 < profile.length; k++) for (let i = 0; i < n; i++) {
      const [r0, z0] = profile[k], [r1, z1] = profile[k + 1], j = (i + 1) % n;
      F.push([at(r0, z0, i), at(r0, z0, j), at(r1, z1, j), at(r1, z1, i)]);
    }
    const ring = (q) => Array.from({ length: n }, (_, i) => at(profile[q][0], profile[q][1], i));
    if (caps === 'ngon') F.push(ring(profile.length - 1), ring(0).reverse());
    if (caps === 'quad') for (const [q, rev] of [[profile.length - 1, 0], [0, 1]]) {
      const R = ring(q); // решётка из трёх квадов для 8 сторон
      for (const f of [[0, 1, 2, 3], [7, 0, 3, 4], [4, 5, 6, 7]]) { const P = f.map((i) => R[i]); F.push(rev ? P.reverse() : P); }
    }
    return B.from(F);
  };

  B.torus = function (n, k, R, r) {
    const at = (i, j) => { const a = (i / n) * Math.PI * 2, b = (j / k) * Math.PI * 2; return [(R + r * Math.cos(b)) * Math.cos(a), (R + r * Math.cos(b)) * Math.sin(a), r * Math.sin(b)]; };
    const F = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) F.push([at(i, j), at((i + 1) % n, j), at((i + 1) % n, (j + 1) % k), at(i, (j + 1) % k)]);
    return B.from(F);
  };

  B.map = function (m, fn) { for (const [id, p] of m.v) m.v.set(id, V.v3(fn(p, id))); m.touch(); return m; };

  // раскрыть вершину сетки в квад: появляются два полюса-3 и два полюса-5
  B.open = function (m, x, y, vertical = false, s = 0.38) {
    const c = m.nearV([x, y, 0]);
    const nb = [...m.t.ve.get(c)].map((v) => ({ v, p: m.v.get(v) }));
    const [W, E, S, N] = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => nb.reduce((b, q) => { const d = (q.p[0] - x) * dx + (q.p[1] - y) * dy; return !b || d > b.d ? { v: q.v, d } : b; }, null).v);
    const p = m.v.get(c), d = vertical ? [s, 0, 0] : [0, s, 0];
    const a = m.addV(V.add(p, d)), b = m.addV(V.sub(p, d));
    const side = (f) => { const q = m.center(f); return vertical ? q[0] > x : q[1] > y; };
    for (const f of [...m.t.vf.get(c)]) m.f.set(f, m.f.get(f).map((v) => (v === c ? (side(f) ? a : b) : v)));
    m.touch();
    m.addF(vertical ? [b, S, a, N] : [W, b, E, a]);
    m.v.delete(c); m.touch();
    return m;
  };

  // лицо: сетка с тремя вырезанными блоками (глаза и рот), натянутая на объёмную маску
  B.facePos = function (p) {
    const u = (p[0] - 4) / 4, v = (p[1] - 4.5) / 4.5;
    const x = u * (1 - 0.16 * v * v) * Math.sqrt(1 - (v * v) / 2.6), y = v * Math.sqrt(1 - (u * u) / 2.6);
    let z = 1.5 * Math.sqrt(Math.max(0, 1.25 - 0.8 * x * x - 0.45 * y * y));
    const g = (cx, cy, sx, sy, h) => h * Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
    z += g(0, -0.08, 0.13, 0.2, 0.42) + g(0, 0.12, 0.1, 0.25, 0.16) - g(0.42, 0.28, 0.2, 0.12, 0.16) - g(-0.42, 0.28, 0.2, 0.12, 0.16) + g(0, -0.45, 0.32, 0.14, 0.14);
    return [x * 3, y * 3.7, z * 1.6 - 1.6];
  };
  B.eyes = [[1, 5, 3, 7], [5, 5, 7, 7]];
  B.mouth = [2, 1, 6, 3];
  B.faceFlat = function (skip = () => false) {
    const holes = [...B.eyes, B.mouth], F = [];
    for (let j = 0; j < 9; j++) for (let i = 0; i < 8; i++) {
      if (holes.some(([a, b, c, d]) => i >= a && i < c && j >= b && j < d)) continue;
      F.push([[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]);
    }
    holes.forEach(([a, b, c, d], h) => {
      const { O, I } = B.holeRim(a, b, c, d, h === 2 ? 0.62 : 0.6), n = O.length;
      if (skip(h)) { F.push(...skip(h, O, I)); return; }
      for (let i = 0; i < n; i++) F.push([O[i], O[(i + 1) % n], I[(i + 1) % n], I[i]]);
    });
    return B.from(F);
  };

  // кольцо из граней между контурами с разным числом вершин: где не сходится, остаются треугольники
  B.stitch = function (O, I, c) {
    const ang = (p) => { let a = Math.atan2(p[1] - c[1], p[0] - c[0]); return a < -1e-6 ? a + 2 * Math.PI : a; };
    const so = O.slice().sort((a, b) => ang(a) - ang(b)), si = I.slice().sort((a, b) => ang(a) - ang(b));
    const F = []; let i = 0, j = 0; const n = so.length, k = si.length, tau = Math.PI * 2;
    const ao = (q) => ang(so[q % n]) + (q >= n ? tau : 0), ai = (q) => ang(si[q % k]) + (q >= k ? tau : 0);
    while (i < n || j < k) {
      const no = i < n ? ao(i + 1) : Infinity, ni = j < k ? ai(j + 1) : Infinity;
      if (Math.abs(no - ni) < 0.12) { F.push([so[i % n], so[(i + 1) % n], si[(j + 1) % k], si[j % k]]); i++; j++; }
      else if (no < ni) { F.push([so[i % n], so[(i + 1) % n], si[j % k]]); i++; }
      else { F.push([so[i % n], si[(j + 1) % k], si[j % k]]); j++; }
    }
    return F;
  };
})(typeof window !== 'undefined' ? window : globalThis);
