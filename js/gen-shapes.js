// Топодром: чистые модельки для бесконечного режима. Каждая собирается из примитивов и случайных размеров,
// вся в квадах. Ломает их js/gen.js, здесь только эталоны.
(function (root) {
  const TD = root.TD, { V, B, Mesh } = TD, { PI, sin, cos, abs, sign } = Math;
  const K = (TD.K = {});

  // ---------- набор деталей ----------
  K.sel = (m, fn) => [...m.f.keys()].filter((f) => fn(m.center(f), m.normal(f)));
  const up = (n) => n[2] > 0.9, down = (n) => n[2] < -0.9;
  // сдвиг и масштаб вокруг центра: k число или [kx,ky,kz]
  K.to = (c, k, d = [0, 0, 0]) => (p) => p.map((x, i) => c[i] + (x - c[i]) * (Array.isArray(k) ? k[i] : k) + d[i]);
  // поворот вокруг оси a, проходящей через точку o
  K.rot = (o, a, t) => { a = V.norm(a); const c = cos(t), s = sin(t); return (p) => { const q = V.sub(p, o); return V.add(o, V.add(V.add(V.mul(q, c), V.mul(V.cross(a, q), s)), V.mul(a, V.dot(a, q) * (1 - c)))); }; };
  const mid = (m, fs) => { const S = new Set(fs.flatMap((f) => m.f.get(f))); return V.mul([...S].reduce((a, v) => V.add(a, m.v.get(v)), [0, 0, 0]), 1 / S.size); };
  K.mid = mid;

  // вытянуть группу граней: стенки вырастают только по её краю. Если сдвиг лежит в плоскости, получится вставка
  K.ext = (m, fs, fn) => {
    const S = new Set(fs), nw = new Map(), rim = [];
    for (const f of fs) m.f.get(f).forEach((a, i, L) => { const b = L[(i + 1) % L.length], e = m.edge(a, b); if (e.f.length === 1 || e.f.some((g) => !S.has(g))) rim.push([a, b]); });
    for (const f of fs) for (const v of m.f.get(f)) if (!nw.has(v)) nw.set(v, m.addV(fn(m.v.get(v).slice(), v)));
    for (const f of fs) m.f.set(f, m.f.get(f).map((v) => nw.get(v)));
    for (const [a, b] of rim) m.addF([a, b, nw.get(b), nw.get(a)]);
    m.touch(); m.purge(); return fs;
  };
  // вытянуть на d с масштабом k вокруг центра группы
  K.pull = (m, fs, d, k = 1) => K.ext(m, fs, K.to(mid(m, fs), k, d));
  K.open = (m, fs) => { for (const f of fs) m.f.delete(f); m.touch(); m.purge(); return m; };

  // крышка из полосы квадов для чётного числа сторон
  const ladder = (R, rev) => { const n = R.length, F = []; for (let i = 0; i < n / 2 - 1; i++) { const q = [R[i], R[i + 1], R[n - 2 - i], R[n - 1 - i]]; F.push(rev ? q.reverse() : q); } return F; };
  // труба вдоль ломаной. Кольца стоят по биссектрисе, поэтому прямые участки остаются прямыми
  K.tube = (path, r, n = 8, turn = 0.5) => {
    const D = path.slice(1).map((p, i) => V.norm(V.sub(p, path[i]))), d0 = D[0], ref = abs(d0[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], X = V.norm(V.cross(ref, d0)), Y = V.cross(d0, X);
    const rr = (i) => (Array.isArray(r) ? r[i] : r); let off = Array.from({ length: n }, (_, i) => { const a = ((i + turn) / n) * 2 * PI; return V.add(V.mul(X, cos(a)), V.mul(Y, sin(a))); });
    const rings = path.map((p, k) => {
      if (k && k < path.length - 1) { const a = D[k - 1], b = D[k], t = V.norm(V.add(a, b)), at = off.map((o) => V.sub(o, V.mul(a, V.dot(o, t) / V.dot(a, t)))); off = at.map((o) => V.sub(o, V.mul(b, V.dot(o, b)))); return at.map((o) => V.add(p, V.mul(o, rr(k)))); }
      return off.map((o) => V.add(p, V.mul(o, rr(k))));
    });
    const F = [...ladder(rings[0], true), ...ladder(rings[rings.length - 1])];
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]]); }
    return B.from(F);
  };
  // дуга для ломаной: из точки p в направлении d, поворот на угол a вокруг оси ax, радиус R
  K.arc = (p, d, ax, a, R, s) => { const side = V.norm(V.cross(ax, d)), o = V.add(p, V.mul(side, R)), out = []; for (let i = 1; i <= s; i++) out.push(K.rot(o, ax, (a * i) / s)(p)); return { pts: out, dir: V.sub(K.rot([0, 0, 0], ax, a)(d), [0, 0, 0]) }; };
  // тело вращения с квадовыми крышками
  K.rev = (prof, n = 8, turn = 0.5) => {
    const R = prof.map(([r, z]) => Array.from({ length: n }, (_, i) => { const a = ((i + turn) / n) * 2 * PI; return [r * cos(a), r * sin(a), z]; })), F = [...ladder(R[0], true), ...ladder(R[R.length - 1])];
    for (let k = 0; k + 1 < R.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([R[k][i], R[k][j], R[k + 1][j], R[k + 1][i]]); }
    return B.from(F);
  };
  // круглый отвод из окна 2×2 грани: плоское кольцо квадов, потом стенка трубы. u вдоль, n наружу
  K.boss = (m, fs, u, n, r, h, rim = 1) => {
    const v = V.cross(n, u), c = mid(m, fs), T = fs.flatMap((f) => { const P = m.pts(f); return TD.earcut(P).map((t) => t.map((i) => P[i])); });
    const uv = (p) => { const q = V.sub(p, c); return [V.dot(q, u), V.dot(q, v), V.dot(q, n)]; };
    const drop = (x, y) => { let best = null, e = 1e9; for (const t of T) { const [a, b, d] = t.map(uv), k = (b[1] - d[1]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[1] - d[1]); if (abs(k) < 1e-9) continue; const p = ((b[1] - d[1]) * (x - d[0]) + (d[0] - b[0]) * (y - d[1])) / k, q = ((d[1] - a[1]) * (x - d[0]) + (a[0] - d[0]) * (y - d[1])) / k, s = 1 - p - q, w = Math.max(0, -p, -q, -s); if (w < e - 1e-9) { e = w; best = p * a[2] + q * b[2] + s * d[2]; } } return best; };
    const round = (z) => (p) => { const q = uv(p), a = abs(q[0]) < 1e-6 ? 0 : sign(q[0]), b = abs(q[1]) < 1e-6 ? 0 : sign(q[1]), l = Math.hypot(a, b) || 1, x = (r * a) / l, y = (r * b) / l; return V.add(c, V.add(V.add(V.mul(u, x), V.mul(v, y)), V.mul(n, z == null ? drop(x, y) : z))); };
    K.ext(m, fs, round(null)); const top = Math.max(...fs.flatMap((f) => m.pts(f)).map((p) => uv(p)[2]));
    K.ext(m, fs, round(top + h)); if (rim !== 1) { K.pull(m, fs, [0, 0, 0], rim); K.pull(m, fs, V.mul(n, h * 0.3)); } return fs;
  };
  // изогнуть вытянутый конец: s шагов поворота вокруг оси
  K.bend = (m, fs, o, ax, a, s, k = 1) => { for (let i = 0; i < s; i++) { const t = K.rot(o, ax, a / s); K.ext(m, fs, t); if (k !== 1) { const c = mid(m, fs); for (const v of new Set(fs.flatMap((f) => m.f.get(f)))) m.v.set(v, V.lerp(c, m.v.get(v), k)); m.touch(); } } return fs; };
  // ручка между двумя гранями одного столбца. z вверх, d наружу
  K.handle = (m, hi, lo, d, out, w, h, s) => {
    const t = [-d[1], d[0], 0], A = mid(m, [hi]), Z = mid(m, [lo]), key = (f, a, b) => m.f.get(f).reduce((best, v) => { const c = mid(m, [f]), q = V.sub(m.v.get(v), c), k = V.dot(q, t) * a + q[2] * b; return !best || k > best.k ? { v, k } : best; }, null).v;
    const top = [key(hi, -1, -1), key(hi, 1, -1), key(hi, 1, 1), key(hi, -1, 1)], bot = [key(lo, -1, 1), key(lo, 1, 1), key(lo, 1, -1), key(lo, -1, -1)];
    m.f.delete(hi); m.f.delete(lo); m.touch(); let prev = top; const ring = [];
    for (let i = 1; i < s; i++) { const a = (i / s) * PI, c = [0, 1, 2].map((k) => (A[k] + Z[k]) / 2 + ((A[k] - Z[k]) / 2) * cos(a) + d[k] * out * sin(a)), o = V.norm(V.add(V.mul(d, sin(a) / Math.max(0.2, V.dist(A, Z) / 2)), V.mul([0, 0, 1], cos(a) / out)));
      ring.push([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => m.addV(V.add(c, V.add(V.mul(t, x * w), V.mul(o, y * h)))))); }
    for (const R of [...ring, bot]) { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.addF([prev[i], prev[j], R[j], R[i]]); } prev = R; }
    m.touch(); return m;
  };
  // грань тела вращения: номер столбца и высота
  const col = (m, i, n, z) => { const a = ((i + 1) / n) * 2 * PI, d = [cos(a), sin(a), 0]; return K.sel(m, (c, q) => abs(Math.atan2(d[0] * c[1] - d[1] * c[0], d[0] * c[0] + d[1] * c[1])) < PI / n / 2 && c[2] > z[0] && c[2] < z[1] && abs(q[2]) < 0.93 && V.dot(q, d) > 0.2); };
  const dirOf = (i, n) => { const a = ((i + 1) / n) * 2 * PI; return [cos(a), sin(a), 0]; };

  // ---------- модельки ----------
  // lv: на каких сложностях встречается. bool: стык, который красиво ломается булевой операцией
  const M = (TD.models = []), add = (id, name, lv, make, o = {}) => M.push(Object.assign({ id, name, lv, make }, o));
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const ends = (m, R, path) => { if (R.yes(0.5)) { const a = path[0], z = path[path.length - 1]; K.open(m, K.sel(m, (c) => V.dist(c, a) < 0.45 || V.dist(c, z) < 0.45).filter((f) => { const n = m.normal(f), d1 = V.norm(V.sub(path[1], a)), d2 = V.norm(V.sub(z, path[path.length - 2])); return abs(V.dot(n, d1)) > 0.98 || abs(V.dot(n, d2)) > 0.98; })); } return m; };
  const run = (R, bends, r, n) => { // труба из прямых и дуг в плоскости xz
    let p = [0, 0, 0], d = X; const P = [p]; const go = (l) => { p = V.add(p, V.mul(d, l)); P.push(p); };
    go(R.f(0.8, 1.6)); for (const [a, rr, s] of bends) { const q = K.arc(p, d, a > 0 ? [0, -1, 0] : Y, abs(a), rr, s); P.push(...q.pts); p = q.pts[q.pts.length - 1]; d = V.norm(q.dir); go(R.f(0.6, 1.5)); }
    return { m: ends(K.tube(P, r, n), R, P), view: [0.5, -1.4, 0.7] };
  };
  add('elbow', 'Колено трубы', 'em', (R) => run(R, [[R.pick([1, -1]) * R.pick([PI / 2, PI / 2, PI / 3]), R.f(0.75, 1.1), R.i(2, 3)]], R.f(0.4, 0.55), R.pick([6, 8])));
  add('snake', 'Труба-змейка', 'mh', (R) => { const a = R.pick([PI / 2, PI / 3]); return run(R, [[a, R.f(0.75, 1), 2], [-a, R.f(0.75, 1), 2]], R.f(0.38, 0.5), R.pick([6, 8])); });
  add('cane', 'Крючок', 'em', (R) => { const P = [[0, 0, 0], [0, 0, R.f(1.8, 2.6)]], q = K.arc(P[1], Z, Y, PI, R.f(0.6, 0.8), 4); P.push(...q.pts); P.push(V.add(q.pts[3], [0, 0, -R.f(0.3, 0.7)])); return { m: K.tube(P, R.f(0.24, 0.32), 6), view: [0.6, -1.4, 0.5] }; });

  // тройники и крестовины: вокруг стыка плоское кольцо, полюса лежат на плоском месте
  const pipe = (R, holes, o = {}) => {
    const r0 = 0.8, r = r0 * R.f(0.5, 0.6), a = r * 1.3, xs = [...new Set(holes.map((h) => h.x))].sort((p, q) => p - q), P = [[xs[0] - a - R.f(0.5, 1), 0, 0]]; for (const x of xs) P.push([x - a, 0, 0], [x, 0, 0], [x + a, 0, 0]); P.push([xs[xs.length - 1] + a + R.f(0.5, 1), 0, 0]);
    const m = K.tube(P, r0, 8, 0), tips = [];
    for (const h of holes) { const n = [0, cos(h.a), sin(h.a)], fs = K.sel(m, (c, q) => abs(c[0] - h.x) < a && V.dot(V.norm([0, c[1], c[2]]), n) > 0.85 && abs(q[0]) < 0.1); tips.push([K.boss(m, fs, X, n, r, h.h || R.f(0.55, 1), h.rim || 1), n, h, r]); }
    if (o.after) o.after(m, tips); if (o.open !== false && R.yes(0.6)) { const x0 = P[0][0], x1 = P[P.length - 1][0]; K.open(m, [...K.sel(m, (c, n) => abs(n[0]) > 0.98 && (abs(c[0] - x0) < 0.01 || abs(c[0] - x1) < 0.01)), ...(o.keep ? [] : tips.flatMap((t) => t[0]))]); }
    return { m, view: [0.7, -1.2, 0.9] };
  };
  add('tee', 'Тройник', 'mh', (R) => pipe(R, [{ x: 0, a: PI / 2 }]), { bool: 1, w: 2 });
  add('cross', 'Крестовина', 'h', (R) => pipe(R, [{ x: 0, a: PI / 2 }, { x: 0, a: -PI / 2 }]), { bool: 1 });
  add('manifold', 'Коллектор', 'h', (R) => { const g = R.f(0.75, 0.95); return pipe(R, [{ x: -g, a: PI / 2 }, { x: g, a: R.pick([PI / 2, -PI / 2]) }]); }, { bool: 1 });
  add('tap', 'Кран', 'h', (R) => pipe(R, [{ x: 0, a: PI / 2, h: R.f(0.5, 0.8) }], { keep: true, after: (m, [[fs, , , r]]) => { const c = mid(m, fs); K.bend(m, fs, V.add(c, [0, -r * 1.9, 0]), X, PI / 2, 2); K.pull(m, fs, [0, -R.f(0.4, 0.8), 0]); } }), { bool: 1 });

  const plate = (R, w, d, h) => B.box([-w, 0, w], [-d, 0, d], [0, h]);
  add('flange', 'Фланец', 'mh', (R) => { const w = R.f(0.9, 1.2), m = plate(R, w, R.f(0.9, 1.2), R.f(0.3, 0.5)); K.boss(m, K.sel(m, (c, n) => up(n)), X, Z, R.f(0.5, 0.65), R.f(0.6, 1.2), R.pick([1, 1.35])); return { m, view: [0.8, -1.2, 1] }; }, { bool: 1 });
  add('fitting', 'Штуцер на кубе', 'mh', (R) => { const m = B.box([-1, 0, 1], [-1, 0, 1], [-1, 0, 1]); for (const [n, u] of R.some([[Z, X], [[0, -1, 0], X], [X, Y]], R.i(1, 2))) K.boss(m, K.sel(m, (c, q) => V.dot(q, n) > 0.9 && V.dot(c, n) > 0.9), u, n, R.f(0.45, 0.62), R.f(0.4, 0.9)); return { m, view: [0.9, -1.2, 0.8] }; }, { bool: 1 });
  add('column', 'Колонна', 'mh', (R) => { const w = R.f(0.85, 1.05), m = plate(R, w, w, R.f(0.25, 0.4)), fs = K.sel(m, (c, n) => up(n)), r = w * R.f(0.55, 0.68); K.boss(m, fs, X, Z, r, R.f(1.6, 2.4)); const c = mid(m, fs), k = w * R.f(0.85, 1); K.ext(m, fs, (p) => { const q = V.sub(p, c), s = (x) => (abs(x) < 1e-6 ? 0 : sign(x)); return [c[0] + s(q[0]) * k, c[1] + s(q[1]) * k, c[2] + 0.001]; }); for (const v of new Set(fs.flatMap((f) => m.f.get(f)))) m.v.get(v)[2] += R.k; m.touch(); K.pull(m, fs, [0, 0, 0.3]); return { m, view: [0.9, -1.3, 0.5] }; }, { bool: 1 });

  // ---------- тела вращения ----------
  const rev = (id, name, lv, prof, o = {}) => add(id, name, lv, (R) => ({ m: K.rev(prof(R), R.pick(o.n || [6, 8]), 0.5), view: o.view || [0.8, -1.3, 0.55] }));
  rev('vase', 'Ваза', 'em', (R) => [[R.f(0.5, 0.7), -1.5], [R.f(0.9, 1.15), R.f(-0.8, -0.5)], [R.f(0.75, 0.9), 0.2], [R.f(0.35, 0.5), R.f(0.75, 0.95)], [R.f(0.6, 0.8), 1.4]]);
  rev('bottle', 'Бутылка', 'em', (R) => { const r = R.f(0.6, 0.8), n = R.f(0.22, 0.3), h = R.f(0.3, 0.6); return [[r * 0.85, -1.6], [r, -1.4], [r, h], [n, h + R.f(0.4, 0.6)], [n, 1.5], [n * 1.35, 1.5], [n * 1.35, 1.75]]; }, { n: [8] });
  rev('spool', 'Катушка', 'em', (R) => { const r = R.f(0.4, 0.6), h = R.f(0.7, 1.1); return [[1, -h - 0.35], [1, -h], [r, -h], [r, h], [1, h], [1, h + 0.35]]; });
  rev('mushroom', 'Гриб', 'em', (R) => { const r = R.f(1, 1.3), s = R.f(0.3, 0.45); return [[s * 1.3, -1.3], [s, -0.6], [s, 0], [r, R.f(-0.15, 0.05)], [r * 0.85, 0.5], [r * 0.45, R.f(0.85, 1)]]; });
  rev('pawn', 'Пешка', 'mh', (R) => [[0.85, -1.5], [0.85, -1.2], [0.5, -0.95], [R.f(0.26, 0.34), 0.25], [0.58, 0.35], [0.58, 0.5], [0.3, 0.6], [R.f(0.45, 0.55), 1], [0.25, 1.4]], { n: [8] });
  rev('goblet', 'Бокал', 'mh', (R) => { const r = R.f(0.65, 0.85), h = R.f(1.2, 1.5); return [[0.7, -1.5], [0.65, -1.38], [0.13, -1.25], [0.13, -0.35], [r, 0.25], [r * 0.9, h], [r * 0.8, h], [r * 0.85, 0.35], [0.25, -0.05]]; }, { n: [8] });
  rev('dumbbell', 'Гантель', 'em', (R) => { const r = R.f(0.7, 0.9), w = R.f(0.4, 0.6); return [[r * 0.8, -1.5], [r, -1.4], [r, -1.4 + w], [0.24, -1.4 + w], [0.24, 1.4 - w], [r, 1.4 - w], [r, 1.4], [r * 0.8, 1.5]]; });
  rev('bell', 'Колокол', 'em', (R) => [[1.15, -1], [0.95, -0.75], [R.f(0.6, 0.75), 0.4], [0.4, 0.85], [0.14, 0.95], [0.14, 1.3]], { n: [8] });
  rev('lamp', 'Лампа', 'em', (R) => { const r = R.f(0.8, 1.05); return [[0.7, -1.4], [0.7, -1.2], [0.13, -1.1], [0.13, 0.1], [r, 0.1], [r * 0.5, R.f(1, 1.3)]]; });

  add('mug', 'Кружка', 'mh', (R) => {
    const r = R.f(0.85, 1), h = R.f(1.6, 2.1), t = 0.16, n = R.pick([8, 8, 10]), m = K.rev([[r, 0], [r, h * 0.18], [r, h * 0.36], [r, h * 0.62], [r, h * 0.8], [r, h], [r - t, h], [r - t, 0.25]], n);
    K.handle(m, col(m, 0, n, [h * 0.6, h * 0.82])[0], col(m, 0, n, [h * 0.16, h * 0.38])[0], dirOf(0, n), R.f(0.55, 0.8), 0.14, 0.11, 4); return { m, view: [0.5, -1.3, 0.75] };
  }, { bool: 1 });
  const spout = (R, m, f, d, h) => { const q = [f]; K.pull(m, q, V.add(V.mul(d, 0.28), [0, 0, 0.06]), 0.62); K.ext(m, q, (p) => { const c = mid(m, q); return K.to(c, 0.85, V.add(V.mul(d, R.f1), [0, 0, h]))(p); }); K.pull(m, q, V.add(V.mul(d, 0.22), [0, 0, 0.1])); };
  add('teapot', 'Чайник', 'h', (R) => {
    const r = R.f(0.95, 1.1), n = 8, m = K.rev([[0.6, -0.8], [r * 0.88, -0.55], [r, -0.12], [r, 0.12], [r * 0.85, 0.55], [0.5, 0.78], [0.42, 0.78], [0.14, 0.95], [0.2, 1.15]], n); R.f1 = R.f(0.35, 0.5);
    K.handle(m, col(m, 3, n, [0.13, 0.54])[0], col(m, 3, n, [-0.54, -0.13])[0], dirOf(3, n), R.f(0.6, 0.75), 0.12, 0.1, 4); spout(R, m, col(m, 7, n, [-0.54, -0.13])[0], dirOf(7, n), R.f(0.45, 0.6)); return { m, view: [0.5, -1.4, 0.6] };
  }, { bool: 1 });
  add('can', 'Лейка', 'h', (R) => {
    const r = R.f(0.75, 0.9), n = 8, m = K.rev([[r, -0.9], [r, -0.55], [r, -0.1], [r, 0.25], [r, 0.65], [r, 0.9], [r * 0.8, 0.9], [r * 0.8, -0.7]], n); R.f1 = R.f(0.6, 0.85);
    K.handle(m, col(m, 3, n, [0.24, 0.66])[0], col(m, 3, n, [-0.56, -0.09])[0], dirOf(3, n), R.f(0.5, 0.65), 0.11, 0.09, 4); spout(R, m, col(m, 7, n, [-0.56, -0.09])[0], dirOf(7, n), R.f(0.85, 1.1)); return { m, view: [0.5, -1.4, 0.7] };
  }, { bool: 1 });

  add('rocket', 'Ракета', 'mh', (R) => {
    const r = R.f(0.42, 0.52), n = 8, m = K.rev([[r * 0.7, -1.7], [r, -1.45], [r, -0.7], [r, R.f(0.4, 0.8)], [r * 0.7, 1.35], [r * 0.25, 1.8]], n), k = R.pick([[0, 2, 4, 6], [0, 2, 4, 6], [0, 4]]);
    for (const i of k) { const f = col(m, i, n, [-1.45, -0.7]), d = dirOf(i, n); K.ext(m, f, (p) => { const c = mid(m, f), t = [-d[1], d[0], 0], q = V.sub(p, c), s = V.dot(q, t); return V.add(p, V.add(V.mul(d, R.k * 1.6), V.add(V.mul(t, -s * 0.72), [0, 0, -0.45 - (q[2] > 0 ? 0.25 : 0)]))); }); } return { m, view: [0.7, -1.3, 0.35] };
  }, { bool: 1 });
  // фюзеляж вдоль x: столбцы 1, 3, 5, 7 смотрят вбок, вверх, вбок, вниз
  const hull = (rs, xs, sy = 1, sz = 1) => { const m = K.rev(rs.map((r, i) => [r, xs[i]]), 8); return B.map(m, (p) => [p[2], p[1] * sy, -p[0] * sz]); };
  const side = (m, d, x) => K.sel(m, (c, n) => V.dot(n, d) > 0.85 && c[0] > x[0] && c[0] < x[1] && abs(c[1] * d[2]) + abs(c[2] * d[1]) < 0.08);
  add('plane', 'Самолёт', 'mh', (R) => {
    const m = hull([0.22, 0.34, 0.42, 0.42, 0.36, 0.18], [-1.9, -1.4, -0.4, 0.45, 1.2, 1.65]), L = R.f(1.2, 1.7), sw = R.f(0, 0.6);
    for (const s of [1, -1]) { const w = side(m, [0, s, 0], [-0.4, 0.45]); K.ext(m, w, (p) => [p[0] * 0.9 - sw * 0.3, p[1] + s * 0.3, p[2] * 0.4]); K.ext(m, w, (p) => [p[0] * 0.55 - sw, p[1] + s * L, p[2] * 0.6]); const t = side(m, [0, s, 0], [-1.9, -1.4]); K.ext(m, t, (p) => [p[0] - 0.1, p[1] + s * 0.6, p[2] * 0.6]); }
    const f = side(m, Z, [-1.9, -1.4]); K.ext(m, f, (p) => [p[0] - 0.2, p[1] * 0.6, p[2] + R.k * 2]); return { m, view: [1.1, -1.2, 0.9] };
  }, { bool: 1 });
  add('sub', 'Подлодка', 'mh', (R) => {
    const m = hull([0.2, 0.42, 0.55, 0.55, 0.5, 0.22], [-1.9, -1.4, -0.3, 0.5, 1.4, 1.85]), t = side(m, Z, [-0.3, 0.5]); K.ext(m, t, (p) => [p[0] * 0.8, p[1] * 0.9, 0.55 + R.k]); K.ext(m, t, (p) => [p[0] * 0.95, p[1] * 0.9, 0.75 + R.k]);
    for (const d of [Y, [0, -1, 0], Z]) { const f = side(m, d, [-1.9, -1.4]); K.ext(m, f, (p) => { const o = d[1] ? [0, 1, 0.4] : [0, 0.4, 1]; return [p[0] - 0.12, p[1] * o[1] + d[1] * 0.35, p[2] * o[2] + d[2] * 0.35]; }); } return { m, view: [0.9, -1.3, 0.8] };
  }, { bool: 1 });
  add('fish', 'Рыба', 'mh', (R) => {
    const h = R.f(1.1, 1.45), m = hull([0.2, 0.44, 0.56, 0.5, 0.22], [-1.3, -0.55, 0.1, 0.75, 1.3], 0.62, h), e = K.sel(m, (c, n) => n[0] < -0.95); K.ext(m, e, (p) => [p[0] - 0.4, p[1], p[2] * R.f2 * 2]); K.ext(m, e, (p) => [p[0] - 0.3, p[1] * 0.9, p[2] * 1.4]);
    const f = side(m, Z, [-0.55, 0.75]).filter((q) => m.center(q)[0] < 0.1); K.ext(m, f, (p) => [p[0] - 0.25, p[1] * 0.4, p[2] + 0.35]); return { m, view: [0.5, -1.4, 0.45] };
  }, { bool: 1 });
  add('cactus', 'Кактус', 'mh', (R) => {
    const r = R.f(0.4, 0.5), n = 8, m = K.rev([[r, -1.5], [r, -0.7], [r, -0.25], [r, 0.15], [r, 0.6], [r, 1.1], [r * 0.65, 1.45]], n), arm = (i, z) => { const d = dirOf(i, n), f = col(m, i, n, z); K.pull(m, f, V.mul(d, 0.3), 0.75); const c = mid(m, f), ax = [d[1], -d[0], 0]; K.bend(m, f, V.add(c, [0, 0, 0.32]), ax, PI / 2, 2); K.pull(m, f, [0, 0, R.f(0.3, 0.7)], 0.9); };
    const s = R.yes(0.5); arm(0, s ? [-0.7, -0.25] : [0.15, 0.6]); arm(4, s ? [0.15, 0.6] : [-0.7, -0.25]); return { m, view: [0.3, -1.4, 0.5] };
  }, { bool: 1 });

  // ---------- коробки ----------
  const vox = (id, name, lv, make, o) => add(id, name, lv, (R) => { const r = make(R); return r.m ? r : { m: r, view: [0.9, -1.3, 0.8] }; }, o);
  vox('stairs', 'Ступеньки', 'em', (R) => { const n = R.i(2, 3), x = Array.from({ length: n + 1 }, (_, i) => i * 0.7), z = Array.from({ length: n + 1 }, (_, i) => i * 0.5); return { m: B.vox(x, [0, R.f(1.2, 2)], z, (a, b, c) => Math.floor(c / 0.5) <= Math.floor(a / 0.7)), view: [-0.9, -1.2, 0.9] }; });
  vox('sofa', 'Диван', 'em', (R) => { const w = R.f(1, 1.7), a = R.f(0.28, 0.4), h = R.f(0.7, 0.9), m = B.vox([-w - a, -w, w, w + a], [-0.6, 0.35, 0.75], [0, 0.45, h, h + 0.45], (x, y, z) => z < 0.45 || y > 0.35 || (abs(x) > w && z < h)); return { m, view: [0.8, -1.3, 0.9] }; });
  vox('bracket', 'Уголок', 'e', (R) => B.vox([0, 0.4, R.f(1.4, 2)], [0, R.f(0.9, 1.5)], [0, 0.4, R.f(1.3, 2)], (x, y, z) => x < 0.4 || z < 0.4));
  vox('clamp', 'Скоба', 'em', (R) => { const w = R.f(0.5, 0.9), t = R.f(0.3, 0.45), h = R.f(1, 1.6); return B.vox([-w - t, -w, w, w + t], [0, R.f(0.6, 1.1)], [0, t, h], (x, y, z) => abs(x) > w || z < t); });
  vox('frame', 'Рамка', 'em', (R) => { const a = R.f(0.4, 0.8), b = R.f(0.4, 0.8), t = R.f(0.3, 0.45); return { m: B.vox([-a - t, -a, a, a + t], [0, R.f(0.35, 0.7)], [-b - t, -b, b, b + t], (x, y, z) => abs(x) > a || abs(z) > b), view: [0.7, -1.3, 0.6] }; });
  vox('house', 'Домик', 'em', (R) => { const w = R.f(0.8, 1.1), d = R.f(0.9, 1.4), h = R.f(0.9, 1.2), e = 0.22, m = B.box([-w, 0, w], [-d, d], [0, h]), f = K.sel(m, (c, n) => up(n)); K.pull(m, f, [0, 0, 0], [1 + e / w, 1 + e / d, 1]); K.pull(m, f, [0, 0, 0.18]); for (const v of new Set(f.flatMap((q) => m.f.get(q)))) if (abs(m.v.get(v)[0]) < 1e-6) m.v.get(v)[2] += R.k * 1.8; m.touch(); return { m, view: [0.9, -1.2, 0.6] }; });
  vox('table', 'Стол', 'em', (R) => { const w = R.f(1, 1.5), d = R.f(0.7, 1), t = 0.32, m = B.box([-w, -w + t, w - t, w], [-d, -d + t, d - t, d], [0, 0.25]); for (const f of K.sel(m, (c, n) => down(n) && abs(c[0]) > w - t && abs(c[1]) > d - t)) K.pull(m, [f], [0, 0, -R.k * 3], R.f2); return m; });
  vox('chair', 'Стул', 'mh', (R) => { const w = 0.75, t = 0.28, m = B.box([-w, -w + t, w - t, w], [-w, -w + t, w - t, w], [0, 0.22]); for (const f of K.sel(m, (c, n) => down(n) && abs(c[0]) > w - t && abs(c[1]) > w - t)) K.pull(m, [f], [0, 0, -R.f1 - 0.6], R.f2); const b = K.sel(m, (c, n) => up(n) && c[1] > w - t); K.pull(m, b, [0, 0.0, 0.5]); K.pull(m, b, [0, R.k * 0.4, 0.7]); return { m, view: [0.9, -1.2, 0.7] }; });
  vox('robot', 'Робот', 'mh', (R) => {
    const w = R.f(0.6, 0.75), d = R.f(0.35, 0.45), m = B.box([-w, -0.24, 0.24, w], [-d, d], [0, 0.65, 1.1]); for (const f of K.sel(m, (c, n) => down(n) && abs(c[0]) > 0.24)) { K.pull(m, [f], [0, 0, -0.5], 0.8); K.pull(m, [f], [0, 0, -0.35], [1.2, 1.3, 1]); }
    for (const s of [1, -1]) { const f = K.sel(m, (c, n) => n[0] * s > 0.9 && c[2] > 0.65); K.pull(m, f, [s * 0.3, 0, 0], 0.7); K.pull(m, f, [s * R.f1, 0, -R.k * 0.6]); } const h = K.sel(m, (c, n) => up(n) && abs(c[0]) < 0.24); K.pull(m, h, [0, 0, 0.15], 0.8); K.pull(m, h, [0, 0, 0], [2, 1.5, 1]); K.pull(m, h, [0, 0, R.f(0.45, 0.6)]); return { m, view: [0.6, -1.4, 0.4] };
  });
  vox('dog', 'Собака', 'h', (R) => {
    const L = R.f(0.85, 1.15), w = 0.42, a = 0.16, m = B.box([-L, -L + 0.36, L - 0.36, L], [-w, -a, a, w], [0, 0.4, 0.75]); for (const f of K.sel(m, (c, n) => down(n) && abs(c[0]) > L - 0.36 && abs(c[1]) > a)) K.pull(m, [f], [0, 0, -R.k - 0.35], 0.85);
    const h = K.sel(m, (c, n) => n[0] > 0.9 && c[2] > 0.4); K.ext(m, h, (p) => [p[0] + 0.22, p[1] * 0.9, p[2] * 0.9 + 0.36]); K.ext(m, h, (p) => [p[0] + 0.45, p[1], p[2] + 0.06]); const e = K.sel(m, (c, n) => n[2] > 0.8 && c[0] > L + 0.22 && abs(c[1]) > a * 0.9); for (const f of e) K.pull(m, [f], [0, 0, 0.26], 0.55); K.ext(m, h, (p) => [p[0] + R.f(0.2, 0.2) + 0.1, p[1] * 0.6, p[2] * 0.72 + 0.27]);
    const t = K.sel(m, (c, n) => n[0] < -0.9 && c[2] > 0.4 && abs(c[1]) < a); K.pull(m, t, [-0.2, 0, 0.12], 0.7); K.pull(m, t, [-0.18, 0, 0.35], 0.7); return { m, view: [1, -1.3, 0.6] };
  }, { w: 1.5 });
  vox('car', 'Машинка', 'mh', (R) => {
    const w = R.f(0.65, 0.8), t = 0.22, m = B.box([-1.6, -1.2, -0.75, 0.55, 0.95, 1.4, 1.7], [-w, -w + t, w - t, w], [0, 0.5]), c1 = K.sel(m, (c, n) => up(n) && c[0] > -1.2 && c[0] < 0.55); K.ext(m, c1, (p) => [p[0] * 0.8 - 0.05, p[1] * 0.85, 0.5 + 0.32 + R.k]);
    for (const f of K.sel(m, (c, n) => down(n) && abs(c[1]) > w - t && ((c[0] > -1.2 && c[0] < -0.75) || (c[0] > 0.95 && c[0] < 1.4)))) K.pull(m, [f], [0, 0, -0.26], 0.9); return { m, view: [1, -1.2, 0.7] };
  });
  vox('hammer', 'Молоток', 'em', (R) => { const h = R.f(1.6, 2.2), a = 0.2, m = B.box([-0.75, -a, a, 0.7], [-0.26, 0.26], [0, 0.5]), f = K.sel(m, (c, n) => down(n) && abs(c[0]) < a); K.pull(m, f, [0, 0, -0.3], 0.85); K.pull(m, f, [0, 0, -h]); const c = K.sel(m, (q, n) => n[0] < -0.9 && q[0] < -0.7); K.ext(m, c, (p) => [p[0] - R.f1, p[1], p[2] * 0.25 - R.k * 0.3]); return { m, view: [0.6, -1.4, 0.5] }; });
  vox('sword', 'Меч', 'em', (R) => { const g = R.f(0.55, 0.8), m = B.box([-g, -0.2, 0.2, g], [-0.13, 0.13], [0, 0.26]), d = K.sel(m, (c, n) => down(n) && abs(c[0]) < 0.2), u = K.sel(m, (c, n) => up(n) && abs(c[0]) < 0.2); K.pull(m, d, [0, 0, -0.08], [0.65, 0.75, 1]); K.pull(m, d, [0, 0, -0.6]); K.pull(m, d, [0, 0, -0.08], 1.6); K.pull(m, d, [0, 0, -0.2]); K.pull(m, u, [0, 0, 0.12], [0.9, 0.5, 1]); K.pull(m, u, [0, 0, R.f(1.6, 2.2)], [0.85, 1, 1]); K.pull(m, u, [0, 0, 0.4], [0.25, 0.6, 1]); return { m, view: [0.5, -1.4, 0.35] }; });
  // случайная деталь из кубиков: бесконечно разная
  vox('part', 'Деталь', 'emh', (R) => {
    const n = R.i(3, R.d === 'e' ? 3 : 5), S = new Set(['1,1,1']), ax = () => { const o = [0]; for (let i = 0; i < 3; i++) o.push(o[i] + R.f(0.45, 1)); return o; }, X3 = ax(), Y3 = ax(), Z3 = ax(); let g = 0;
    while (S.size < n && g++ < 60) { const p = R.pick([...S]).split(',').map(Number), i = R.i(0, 2); p[i] += R.pick([1, -1]); if (p[i] >= 0 && p[i] < 3) S.add(p.join()); }
    const at = (A, x) => A.findIndex((a, i) => x > a && x < A[i + 1]); return B.vox(X3, Y3, Z3, (x, y, z) => S.has([at(X3, x), at(Y3, y), at(Z3, z)].join()));
  }, { w: 2 });

  // ---------- кольца ----------
  const washer = (n, a, b, h, turn = 0.5) => { const at = (r, i, z) => { const t = ((i + turn) / n) * 2 * PI; return [r * cos(t), r * sin(t), z]; }, F = []; for (let i = 0; i < n; i++) { const j = i + 1; F.push([at(a, i, h), at(b, i, h), at(b, j, h), at(a, j, h)], [at(a, i, 0), at(a, j, 0), at(b, j, 0), at(b, i, 0)], [at(b, i, 0), at(b, j, 0), at(b, j, h), at(b, i, h)], [at(a, i, 0), at(a, i, h), at(a, j, h), at(a, j, 0)]); } return B.from(F.map((q) => q.map((p) => p.map((x) => +x.toFixed(9))))); };
  add('nut', 'Гайка', 'em', (R) => ({ m: washer(6, R.f(0.5, 0.7), 1.2, R.f(0.5, 0.9)), view: [0.7, -1.1, 1.1] }));
  add('gear', 'Шестерёнка', 'mh', (R) => { const k = R.pick([5, 6]), n = 2 * k, r = 1.1, m = washer(n, R.f(0.4, 0.6), r, R.f(0.4, 0.6)); const fs = K.sel(m, (c, q) => abs(q[2]) < 0.1 && V.dot(q, V.norm([c[0], c[1], 0])) > 0.9).filter((f, i) => i % 2 === 0); for (const f of fs) { const c = m.center(f), d = V.norm([c[0], c[1], 0]), t = [-d[1], d[0], 0]; K.ext(m, [f], (p) => { const q = V.dot(V.sub(p, c), t); return V.add(p, V.add(V.mul(d, R.k), V.mul(t, -q * 0.35))); }); } return { m, view: [0.6, -1, 1.2] }; }, { bool: 1 });
  add('ring', 'Кольцо', 'em', (R) => ({ m: B.torus(R.pick([8, 10]), R.pick([5, 6]), 1.2, R.f(0.35, 0.55)), view: [0.6, -1.1, 1] }));
})(typeof window !== 'undefined' ? window : globalThis);
