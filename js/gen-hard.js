// Топодром: hard-surface детали для бесконечного режима. Проушины, гранёные ручки, крышки с дужкой, болты: всё в квадах,
// вдоль острых краёв идут петли поддержки, поэтому после сабдива край остаётся чётким.
(function (root) {
  const TD = root.TD, { V, B, K } = TD, { PI, cos, sin, max } = Math, RAD = PI / 180;
  const add = (id, name, make, w = 1) => TD.models.push({ id, name, lv: 's', make, w });

  // ---------- инструменты ----------
  // развернуть грани согласованно и наружу: при сборке из точек о порядке можно не думать
  K.orient = (m) => {
    const seen = new Set();
    for (const f0 of [...m.f.keys()]) { if (seen.has(f0)) continue; seen.add(f0); const G = [f0]; for (let i = 0; i < G.length; i++) { const L = m.f.get(G[i]); L.forEach((a, j) => { const b = L[(j + 1) % L.length]; for (const g of m.edge(a, b).f) { if (seen.has(g)) continue; seen.add(g); const Q = m.f.get(g); if (Q[(Q.indexOf(a) + 1) % Q.length] === b) m.f.set(g, Q.slice().reverse()); G.push(g); } }); } }
    m.touch(); let v = 0; for (const [a, b, c] of TD.trisOf(m)) v += V.dot(a, V.cross(b, c)); if (v < 0) { for (const [f, L] of m.f) m.f.set(f, L.slice().reverse()); m.touch(); } return m;
  };
  const weld = (F) => K.orient(B.from(F));
  // контуры группы граней: замкнутые цепочки вершин по направлению обхода
  const outlines = (m, G) => { const S = new Set(G), nx = new Map(), out = [], seen = new Set(); for (const f of G) { const L = m.f.get(f); L.forEach((a, i) => { const b = L[(i + 1) % L.length]; if (!m.edge(a, b).f.some((g) => g !== f && S.has(g))) nx.set(a, { b, f }); }); } for (const a of nx.keys()) { if (seen.has(a)) continue; const C = []; for (let v = a; nx.has(v) && !seen.has(v); v = nx.get(v).b) { seen.add(v); C.push({ v, f: nx.get(v).f }); } out.push(C); } return out; };
  // петля поддержки: край группы отступает внутрь на w, между ним и старым краем вырастает полоска квадов
  K.rim = (m, G, w) => {
    const nw = new Map(), add = [];
    for (const C of outlines(m, G)) {
      const n = C.length, inn = C.map(({ v, f }, i) => V.norm(V.cross(m.normal(f), V.sub(m.v.get(C[(i + 1) % n].v), m.v.get(v)))));
      C.forEach(({ v }, i) => { const a = inn[(i + n - 1) % n], b = inn[i], s = V.norm(V.add(a, b)); nw.set(v, V.add(m.v.get(v), V.mul(s, w / max(0.5, V.dot(s, b))))); add.push([v, C[(i + 1) % n].v]); });
    }
    for (const [v, p] of nw) nw.set(v, m.addV(p)); for (const f of G) m.f.set(f, m.f.get(f).map((v) => (nw.has(v) ? nw.get(v) : v)));
    for (const [a, b] of add) m.addF([a, b, nw.get(b), nw.get(a)]); m.touch(); return G;
  };
  // острые углы профиля получают по точке поддержки с обеих сторон
  const sharp = (P, w, open) => { const n = P.length, out = []; P.forEach((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; if (open && (i === 0 || i === n - 1)) return out.push(p); const go = (q) => { const l = V.dist([...p, 0], [...q, 0]); return l > w * 3 ? [p[0] + ((q[0] - p[0]) * w) / l, p[1] + ((q[1] - p[1]) * w) / l] : null; }; out.push(...[go(a), p, go(b)].filter(Boolean)); }); return out; };
  // стопка колец одинаковой длины: соседние кольца соединяются квадами, края закрываются лесенкой или смыкаются
  const stack = (rings, closed) => {
    const F = [], n = rings[0].length; for (let k = 0; k + (closed ? 0 : 1) < rings.length; k++) { const a = rings[k], b = rings[(k + 1) % rings.length]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([a[i], a[j], b[j], b[i]]); } }
    if (!closed) for (const R of [rings[0], rings[rings.length - 1]]) for (let i = 0; i < n / 2 - 1; i++) F.push([R[i], R[i + 1], R[n - 2 - i], R[n - 1 - i]]); return F;
  };
  const circ = (n, r, z, turn = 0.5) => Array.from({ length: n }, (_, i) => { const a = ((i + turn) / n) * 2 * PI; return [r * cos(a), r * sin(a), z]; });
  const lathe = (P, n) => stack(P.map(([r, z]) => circ(n, r, z)), true);
  // пластина по плоской раскладке: у каждого контура петля поддержки сверху и снизу, у стенок свои
  const slab = (Q, w, h) => {
    const f = weld(Q.map((q) => q.map((p) => [p[0], p[1], 0]))); K.rim(f, [...f.f.keys()], w); const F = [], zs = [0, w, h - w, h], at = (v, z) => { const p = f.v.get(v); return [p[0], p[1], z]; };
    for (const L of f.f.values()) F.push(L.map((v) => at(v, 0)), L.map((v) => at(v, h))); for (const e of f.t.E.values()) if (e.f.length === 1) for (let i = 0; i < 3; i++) F.push([at(e.a, zs[i]), at(e.b, zs[i]), at(e.b, zs[i + 1]), at(e.a, zs[i + 1])]); return weld(F);
  };
  // восьмиугольник вокруг точки и плоское кольцо из восьми квадов
  const oct = (c, r, i, t = 0.5) => { const a = ((i + t) / 8) * 2 * PI; return [c[0] + r * cos(a), c[1] + r * sin(a)]; };
  const eye = (c, a, b) => Array.from({ length: 8 }, (_, i) => [oct(c, a, i), oct(c, a, i + 1), oct(c, b, i + 1), oct(c, b, i)]);
  // шестигранник: у каждого угла по паре точек, поэтому рёбра остаются чёткими
  const hexa = (r, z, w) => Array.from({ length: 12 }, (_, i) => { const k = i >> 1, p = (q) => [r * cos((q * PI) / 3), r * sin((q * PI) / 3)], c = p(k), o = p(i % 2 ? k + 1 : k - 1); return [c[0] + ((o[0] - c[0]) * w) / r, c[1] + ((o[1] - c[1]) * w) / r, z]; });
  const pin = (r, z) => circ(12, r, z, -0.5);

  // ---------- детали ----------
  // втулка поперёк, от неё плоское тело к скруглённому концу с отверстием сверху вниз
  add('lug', 'Проушина', (R) => {
    const s = 0.1, w = R.f(0.46, 0.62), Y = w + R.f(0.24, 0.32), rh = R.f(0.6, 0.72), xc = 1.16 + w + R.f(0, 0.7), x1 = xc - w, rs = (w - s) * R.f(0.62, 0.74), F = [], C = (r, i, y) => { const a = (i * 30 + 15) * RAD; return [r * cos(a), y, r * sin(a)]; }, z = [2, 1, 0, -1, -2, -3].map((i) => C(1, i, 0)[2]), H = z[0];
    const tube = (r, ys, i0, n) => { for (let k = 0; k + 1 < ys.length; k++) for (let i = i0; i < i0 + n; i++) F.push([C(r, i, ys[k]), C(r, i + 1, ys[k]), C(r, i + 1, ys[k + 1]), C(r, i, ys[k + 1])]); };
    for (const q of [1, -1]) { tube(1, [q * w, q * (w + s * 0.8), q * Y], 0, 12); for (let i = 0; i < 12; i++) F.push([C(1, i, q * Y), C(1, i + 1, q * Y), C(rh, i + 1, q * Y), C(rh, i, q * Y)]); }
    tube(rh, [Y, Y - s, s - Y, -Y], 0, 12); tube(1, [w, w - s, 0, s - w, -w], 2, 7);
    // обход тела: от втулки по одному боку, вокруг конца и обратно
    const path = (r) => [[x1, r], [xc, r], ...[45, 0, -45].map((a) => [xc + r * cos(a * RAD), r * sin(a * RAD)]), [xc, -r], [x1, -r]], o = path(w), p = path(w - s), wall = z.map((h, k) => [C(1, 2 - k, w), ...o.map((q) => [...q, h]), C(1, 2 - k, -w)]);
    for (let k = 0; k < 5; k++) for (let i = 0; i < 8; i++) F.push([wall[k][i], wall[k][i + 1], wall[k + 1][i + 1], wall[k + 1][i]]);
    for (const h of [H, -H]) {
      const i0 = h > 0 ? 2 : -3, A = [C(1, i0, w), ...o.map((q) => [...q, h]), C(1, i0, -w)], D = [C(1, i0, w - s), ...p.map((q) => [...q, h]), C(1, i0, s - w)], M = C(1, i0, 0), N = [x1, 0, h]; for (let i = 0; i < 8; i++) F.push([A[i], A[i + 1], D[i + 1], D[i]]);
      F.push([D[0], D[1], N, M], [M, N, D[7], D[8]]); const G = [D[4], D[3], D[2], D[1], N, D[7], D[6], D[5]]; for (let i = 0; i < 8; i++) F.push([[...oct([xc, 0], rs, i, 0), h], [...oct([xc, 0], rs, i + 1, 0), h], G[(i + 1) % 8], G[i]]);
    }
    const hs = [H, H - s, s - H, -H]; for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) { const a = oct([xc, 0], rs, i, 0), b = oct([xc, 0], rs, i + 1, 0); F.push([[...a, hs[k]], [...b, hs[k]], [...b, hs[k + 1]], [...a, hs[k + 1]]]); }
    return { m: weld(F), view: [-0.75, -1.25, 0.85] };
  }, 2);

  // цилиндр с четырьмя плоскими срезами и канавкой вокруг диска сверху
  add('knob', 'Гранёная ручка', (R) => {
    const s = 0.055, h1 = R.f(0.26, 0.36), h2 = h1 + R.f(0.65, 0.95), h3 = h2 + R.f(0.3, 0.36), r = R.f(0.6, 0.7), h4 = h3 + R.f(0.12, 0.24), g = R.f(0.09, 0.13), up = R.f(0.1, 0.16), dp = R.f(0.7, 0.76), ps = R.f(9, 12), ring = (q, z) => [0, 1, 2, 3].flatMap((k) => { const s = q > 0.9 ? ps : 15; return [k * 90 + s, k * 90 + 45, k * 90 + 90 - s]; }).map((a) => [q * cos(a * RAD), q * sin(a * RAD), z]);
    const m = weld(stack([[0.88, 0], [1, 0], [1, 0.1], [1, h1], [1, h2], [1, h3 - 0.05], [0.95, h3 + 0.02], [r, h4], [r - 0.045, h4 - g], [r - 0.12, h4 - g], [r - 0.165, h4], [r - 0.25, h4]].map((p) => ring(...p)), false)), at = (a, z) => m.nearV([cos(a * RAD), sin(a * RAD), z]);
    for (let q = 0; q < 4; q++) {
      const a = 45 + q * 90, n = [cos(a * RAD), sin(a * RAD), 0], t = at(a, h2), p = m.v.get(t); m.v.set(t, [p[0], p[1], p[2] + up]); m.touch(); const fs = [17, -17].map((d) => m.nearF(V.add(V.mul([cos((a + d) * RAD), sin((a + d) * RAD), 0], 0.96), [0, 0, (h1 + h2) / 2])));
      K.rim(m, fs, s); K.ext(m, fs, (v) => V.sub(v, V.mul(n, V.dot(v, n) - dp))); K.rim(m, fs, s);
    }
    return { m, view: [0.75, -1.2, 0.95] };
  }, 2);

  // наружная стенка основания плавно переходит в ручку, с изнанки ручки канавка
  add('lid', 'Крышка с дужкой', (R) => {
    const a = R.f(28, 34), b = 6.5, q = (180 - 2 * a) / 4, A = [-a, b - a, 0, a - b, a, a + q, 90, 180 - a - q].flatMap((x) => [x, x + 180]).sort((x, y) => x - y), n = 16, i0 = A.indexOf(-a), ang = Array.from({ length: n }, (_, i) => A[(i + i0) % n]);
    const h = R.f(0.36, 0.52), ri = R.f(0.66, 0.72), hs = h + R.f(0.12, 0.22), hd = hs - R.f(0.16, 0.22), top = hs + R.f(0.85, 1.25), ro = R.f(0.44, 0.56), xo = 0.95, t = R.f(0.24, 0.28), yw = R.f(0.36, 0.44), ring = (r, z) => ang.map((x) => [r * cos(x * RAD), r * sin(x * RAD), z]), F = [];
    F.push(...stack([[0.88, 0], [1, 0], [1, 0.09], [1, h - 0.08], [1, h]].map((p) => ring(...p)), false).slice(0, 4 * n + n / 2 - 1), ...stack([[ri, hs], [ri, hd], [ri - 0.09, hd]].map((p) => ring(...p)), false).filter((_, i) => i < 2 * n || i >= 2 * n + n / 2 - 1));
    const O = ring(1, h), I = ring(ri, hs), on = (i) => i % 8 < 4; for (let i = 0; i < n; i++) if (!on(i)) F.push([O[i], O[(i + 1) % n], I[(i + 1) % n], I[i]]);
    const Y = [-1, -0.8, 0, 0.8, 1], sec = (d, k) => { const j = d > 0 ? 0 : 8; if (!k) return [...Y.map((_, i) => O[j + (d > 0 ? i : 4 - i)]), ...Y.map((_, i) => I[j + (d > 0 ? 4 - i : i)])]; const c = (k - 1) * 45 * RAD, p = (r, y) => [d * (xo - ro + r * cos(c)), y * yw, top - ro + r * sin(c)]; return [...Y.map((y) => p(ro, y)), ...Y.map((y) => p(ro - t, -y))]; };
    const P = [0, 1, 2, 3].map((k) => sec(1, k)).concat([3, 2, 1, 0].map((k) => sec(-1, k))); for (let k = 0; k < 7; k++) for (let i = 0; i < 10; i++) { const j = (i + 1) % 10; F.push([P[k][i], P[k][j], P[k + 1][j], P[k + 1][i]]); }
    const m = weld(F); if (R.yes(0.6)) { const fs = []; for (let k = 1; k < 6; k++) for (const i of [6, 7]) fs.push(m.nearF(V.mul([P[k][i], P[k][i + 1], P[k + 1][i + 1], P[k + 1][i]].reduce((x, y) => V.add(x, y)), 0.25))); const N = new Map([...new Set(fs.flatMap((f) => m.f.get(f)))].map((v) => [v, V.norm(m.t.vf.get(v).filter((f) => fs.includes(f)).reduce((x, f) => V.add(x, m.normal(f)), [0, 0, 0]))])); K.ext(m, fs, (p, v) => V.sub(p, V.mul(N.get(v), 0.075))); K.rim(m, fs, 0.05); }
    return { m, view: [0.35, -1.4, 0.75] };
  }, 2);

  add('rod', 'Шатун', (R) => { const a = R.f(0.85, 1), b = R.f(0.6, 0.75), L = a + b + R.f(0.7, 1.4), A = [0, 0], C = [L, 0]; return { m: slab([...eye(A, a * R.f(0.5, 0.58), a), ...eye(C, b * R.f(0.46, 0.54), b), [oct(A, a, 0), oct(C, b, 3), oct(C, b, 4), oct(A, a, 7)]], 0.075, R.f(0.38, 0.6)), view: [0.5, -1.1, 1.2] }; });
  add('chain', 'Звено цепи', (R) => { const a = R.f(0.8, 0.95), L = 2 * a + R.f(0.3, 0.9), A = [0, 0], C = [L, 0], r = a * R.f(0.45, 0.56); return { m: slab([...eye(A, r, a), ...eye(C, r, a), ...[[1, 2], [0, 3], [7, 4]].map(([i, j]) => [oct(A, a, i), oct(C, a, j), oct(C, a, j + 1), oct(A, a, (i + 7) % 8)])], 0.075, R.f(0.42, 0.62)), view: [0.5, -1.1, 1.2] }; });
  add('bush', 'Втулка с фланцем', (R) => { const r = R.f(0.38, 0.5), o = r + R.f(0.26, 0.32), f = o + R.f(0.36, 0.5), t = R.f(0.24, 0.32), h = R.f(1, 1.5); return { m: weld(lathe(sharp([[r, 0], [f, 0], [f, t], [o, t], [o, h], [r, h]], 0.075), 10)), view: [0.8, -1.2, 0.9] }; });
  add('pulley', 'Шкив', (R) => { const r = R.f(0.3, 0.42), h = R.f(0.8, 1.05), e = 0.18, g = R.f(0.62, 0.75), s = R.f(0.04, 0.12); return { m: weld(lathe(sharp([[r, 0], [1.1, 0], [1.1, e], [g, e + s], [g, h - e - s], [1.1, h - e], [1.1, h], [r, h]], 0.075), 10)), view: [0.9, -1.2, 0.6] }; });
  add('nut', 'Гайка', (R) => { const s = 0.09, h = R.f(0.6, 0.95), r = R.f(0.5, 0.6), k = 1 - s * 1.25; return { m: weld(stack([[1, 0], [1, s], [1, h - s], [1, h], [k, h]].map(([q, z]) => hexa(q, z, 0.1)).concat([[r + s, h], [r, h], [r, h - s], [r, s], [r, 0], [r + s, 0]].map((p) => pin(...p)), [hexa(k, 0, 0.1)]), true)), view: [0.7, -1.2, 1] }; });
  add('bolt', 'Болт', (R) => { const s = 0.09, h = R.f(0.45, 0.65), r = R.f(0.42, 0.54), l = R.f(1.2, 1.9), k = 1 - s * 1.25; return { m: weld(stack([[k, h], [1, h], [1, h - s], [1, s], [1, 0], [k, 0]].map(([q, z]) => hexa(q, z, 0.1)).concat([[r + s, 0], [r, 0], [r, -s], [r, 0.12 - l], [r - 0.08, -l], [r - 0.18, -l]].map((p) => pin(...p))), false)), view: [0.9, -1.1, 0.8] }; });
  add('cube', 'Блок с отверстием', (R) => {
    const s = 0.1, a = R.f(0.85, 1.2), b = R.f(0.8, 0.95), t = R.f(0.7, 1.3), r = Math.min(a, b) * R.f(0.5, 0.6), x = a - s, y = b - s, xs = [-a, -x, 0, x, a], ys = [-b, -y, 0, y, b], W = [[x, 0], [x, y], [0, y], [-x, y], [-x, 0], [-x, -y], [0, -y], [x, -y]], Q = [], o = (q, i) => oct([0, 0], q, i, 0), zs = [0, s, t - s, t], F = [], E = new Map();
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i % 3 === 0 || j % 3 === 0) Q.push([[xs[i], ys[j]], [xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]]); for (let i = 0; i < 8; i++) Q.push([W[i], W[(i + 1) % 8], o(r + s, i + 1), o(r + s, i)], [o(r + s, i), o(r + s, i + 1), o(r, i + 1), o(r, i)]);
    const f = B.from(Q), at = (v, z) => { const p = f.v.get(v); return [p[0], z, p[1]]; }; for (const L of f.f.values()) F.push(L.map((v) => at(v, 0)), L.map((v) => at(v, t))); for (const e of f.t.E.values()) if (e.f.length === 1) for (let i = 0; i < 3; i++) F.push([at(e.a, zs[i]), at(e.b, zs[i]), at(e.b, zs[i + 1]), at(e.a, zs[i + 1])]);
    return { m: weld(F), view: [0.8, -1.3, 0.7] };
  });
})(typeof window !== 'undefined' ? window : globalThis);
