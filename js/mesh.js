// Топодром: структура сетки и операции над ней. Без графики, работает и в браузере, и в Node.
(function (root) {
  const TD = (root.TD = root.TD || {});

  // ---------- векторы ----------
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    v3: (p) => [p[0], p[1], p[2] || 0],
  };
  TD.V = V;

  const ek = (a, b) => (a < b ? a + '_' + b : b + '_' + a);
  const ekSplit = (k) => k.split('_').map(Number);
  TD.ek = ek;
  TD.ekSplit = ekSplit;

  // ближайшая точка на отрезке: возвращает t и расстояние
  function segPoint(p, a, b) {
    const ab = V.sub(b, a), l2 = V.dot(ab, ab);
    let t = l2 ? V.dot(V.sub(p, a), ab) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    const q = V.add(a, V.mul(ab, t));
    return { t, q, d: V.dist(p, q) };
  }
  TD.segPoint = segPoint;

  // ближайшая точка на треугольнике
  function triPoint(p, a, b, c) {
    const n = V.cross(V.sub(b, a), V.sub(c, a)), l = V.len(n);
    if (l > 1e-12) {
      const u = V.mul(n, 1 / l), h = V.dot(V.sub(p, a), u), q = V.sub(p, V.mul(u, h));
      const side = (x, y) => V.dot(V.cross(V.sub(y, x), V.sub(q, x)), u) >= -1e-9;
      if (side(a, b) && side(b, c) && side(c, a)) return { q, d: Math.abs(h) };
    }
    let best = null;
    for (const [x, y] of [[a, b], [b, c], [c, a]]) {
      const s = segPoint(p, x, y);
      if (!best || s.d < best.d) best = { q: s.q, d: s.d };
    }
    return best;
  }
  TD.triPoint = triPoint;

  // нормаль многоугольника (Ньюэлл)
  function polyNormal(pts) {
    let n = [0, 0, 0];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      n[0] += (a[1] - b[1]) * (a[2] + b[2]);
      n[1] += (a[2] - b[2]) * (a[0] + b[0]);
      n[2] += (a[0] - b[0]) * (a[1] + b[1]);
    }
    return V.norm(n);
  }
  TD.polyNormal = polyNormal;

  // триангуляция отрезанием ушей; возвращает тройки индексов
  function earcut(pts, N) {
    const n = pts.length;
    if (n < 3) return [];
    if (n === 3) return [[0, 1, 2]];
    N = N || polyNormal(pts);
    const idx = pts.map((_, i) => i), out = [];
    const area = (a, b, c) => V.dot(V.cross(V.sub(b, a), V.sub(c, a)), N);
    if (n === 4) {
      // квад режем по диагонали, которая не выворачивает треугольники
      const a1 = area(pts[0], pts[1], pts[2]), a2 = area(pts[0], pts[2], pts[3]);
      const b1 = area(pts[0], pts[1], pts[3]), b2 = area(pts[1], pts[2], pts[3]);
      const okA = Math.min(a1, a2), okB = Math.min(b1, b2);
      return okA > 1e-9 || okA >= okB ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]];
    }
    let guard = 0;
    while (idx.length > 3 && guard++ < 500) {
      let best = -1, score = -Infinity;
      for (let i = 0; i < idx.length; i++) {
        const m = idx.length, ia = idx[(i + m - 1) % m], ib = idx[i], ic = idx[(i + 1) % m];
        const a = pts[ia], b = pts[ib], c = pts[ic], ar = area(a, b, c);
        if (ar <= 1e-10) continue;
        let clean = true;
        for (const j of idx) {
          if (j === ia || j === ib || j === ic) continue;
          const p = pts[j];
          if (V.dist(p, a) < 1e-9 || V.dist(p, b) < 1e-9 || V.dist(p, c) < 1e-9) continue;
          if (area(a, b, p) >= -1e-10 && area(b, c, p) >= -1e-10 && area(c, a, p) >= -1e-10) { clean = false; break; }
        }
        if (!clean) continue;
        const per = V.dist(a, b) + V.dist(b, c) + V.dist(c, a);
        const s = ar / (per * per);
        if (s > score) { score = s; best = i; }
      }
      if (best < 0) best = 0;
      const m = idx.length;
      out.push([idx[(best + m - 1) % m], idx[best], idx[(best + 1) % m]]);
      idx.splice(best, 1);
    }
    out.push([idx[0], idx[1], idx[2]]);
    return out;
  }
  TD.earcut = earcut;

  class Mesh {
    constructor() {
      this.v = new Map();       // id -> [x,y,z]
      this.f = new Map();       // id -> [id вершин против часовой]
      this.nv = 1;
      this.nf = 1;
      this.lock = new Set();    // закреплённые вершины
      this.ctx = new Set();     // грани-соседи, которые нельзя трогать
      this.outs = new Map();    // вершина -> сколько рёбер уходит за пределы видимого
      this.marks = new Set();   // помеченные рёбра (шов / жёсткое)
      this._t = null;
    }

    clone() {
      const m = new Mesh();
      for (const [k, p] of this.v) m.v.set(k, p.slice());
      for (const [k, l] of this.f) m.f.set(k, l.slice());
      m.nv = this.nv; m.nf = this.nf;
      m.lock = new Set(this.lock); m.ctx = new Set(this.ctx);
      m.outs = new Map(this.outs); m.marks = new Set(this.marks);
      return m;
    }

    copyFrom(o) {
      const c = o.clone();
      for (const k of ['v', 'f', 'nv', 'nf', 'lock', 'ctx', 'outs', 'marks']) this[k] = c[k];
      this._t = null;
    }

    touch() { this._t = null; }

    addV(p) { const id = this.nv++; this.v.set(id, V.v3(p)); this._t = null; return id; }
    addF(loop) { const id = this.nf++; this.f.set(id, loop.slice()); this._t = null; return id; }

    // производные связи: рёбра, грани вершины, соседи вершины
    get t() {
      if (this._t) return this._t;
      const E = new Map(), vf = new Map(), ve = new Map();
      for (const id of this.v.keys()) { vf.set(id, []); ve.set(id, new Set()); }
      for (const [f, L] of this.f) {
        for (let i = 0; i < L.length; i++) {
          const a = L[i], b = L[(i + 1) % L.length], k = ek(a, b);
          let e = E.get(k);
          if (!e) { e = { k, a: Math.min(a, b), b: Math.max(a, b), f: [], dir: [] }; E.set(k, e); }
          e.f.push(f); e.dir.push(a < b ? 1 : -1);
          if (!vf.get(a).includes(f)) vf.get(a).push(f);
          ve.get(a).add(b); ve.get(b).add(a);
        }
      }
      return (this._t = { E, vf, ve });
    }

    edge(a, b) { return this.t.E.get(ek(a, b)); }
    pts(f) { return this.f.get(f).map((i) => this.v.get(i)); }
    normal(f) { return polyNormal(this.pts(f)); }
    center(f) {
      const P = this.pts(f); let c = [0, 0, 0];
      for (const p of P) c = V.add(c, p);
      return V.mul(c, 1 / P.length);
    }
    mid(k) { const [a, b] = ekSplit(k); return V.lerp(this.v.get(a), this.v.get(b), 0.5); }
    isBorder(v) { for (const n of this.t.ve.get(v) || []) if (this.edge(v, n).f.length === 1) return true; return false; }
    valence(v) { return (this.t.ve.get(v) || new Set()).size + (this.outs.get(v) || 0); }
    vnormal(v) {
      let n = [0, 0, 0];
      for (const f of this.t.vf.get(v) || []) n = V.add(n, this.normal(f));
      return V.len(n) > 1e-9 ? V.norm(n) : [0, 0, 1];
    }

    purge() {
      const used = new Set();
      for (const L of this.f.values()) for (const i of L) used.add(i);
      for (const id of [...this.v.keys()]) if (!used.has(id) && !this.lock.has(id)) { this.v.delete(id); this.outs.delete(id); }
      const t = (this._t = null, this.t);
      for (const k of [...this.marks]) if (!t.E.has(k)) this.marks.delete(k);
    }

    // ---------- поиск места ----------
    nearV(p, max = Infinity) {
      let best = null, d = max;
      for (const [id, q] of this.v) { const x = V.dist(p, q); if (x < d) { d = x; best = id; } }
      return best;
    }
    nearE(p, max = Infinity) {
      let best = null, d = max;
      for (const e of this.t.E.values()) {
        const s = segPoint(p, this.v.get(e.a), this.v.get(e.b));
        // при равном расстоянии берём ребро, чья середина ближе: так точка в углу не прыгает
        const x = s.d + Math.abs(s.t - 0.5) * 1e-6;
        if (x < d) { d = x; best = { k: e.k, a: e.a, b: e.b, t: s.t, d: s.d }; }
      }
      return best;
    }
    nearF(p, max = Infinity) {
      let best = null, d = max;
      for (const f of this.f.keys()) {
        const P = this.pts(f);
        for (const [a, b, c] of earcut(P)) {
          const s = triPoint(p, P[a], P[b], P[c]);
          if (s.d < d - 1e-9) { d = s.d; best = f; }
        }
      }
      return best;
    }
    locate(p, eps = 0.02) {
      p = V.v3(p);
      const v = this.nearV(p, eps);
      if (v != null) return { v };
      const e = this.nearE(p, eps);
      if (e) return { e: e.k, a: e.a, b: e.b, t: e.t };
      return { f: this.nearF(p), p };
    }

    // ---------- операции ----------
    // Каждая возвращает true при успехе. Неудача не портит сетку.
    _try(fn) {
      const keep = this.clone();
      let ok = false;
      try { ok = fn() !== false; } catch (err) { ok = false; this._err = err; }
      if (!ok) this.copyFrom(keep);
      this._t = null;
      return ok;
    }

    splitEdge(a, b, t = 0.5) {
      const e = this.edge(a, b);
      if (!e) return null;
      const id = this.addV(V.lerp(this.v.get(a), this.v.get(b), t));
      for (const f of e.f) {
        const L = this.f.get(f), out = [];
        for (let i = 0; i < L.length; i++) {
          out.push(L[i]);
          const n = L[(i + 1) % L.length];
          if ((L[i] === a && n === b) || (L[i] === b && n === a)) out.push(id);
        }
        this.f.set(f, out);
      }
      if (this.marks.delete(ek(a, b))) { this.marks.add(ek(a, id)); this.marks.add(ek(id, b)); }
      this._t = null;
      return id;
    }

    splitFace(f, va, vb, mids = []) {
      const L = this.f.get(f), i = L.indexOf(va), j = L.indexOf(vb), n = L.length;
      if (i < 0 || j < 0 || i === j) return false;
      const walk = (from, to) => { const r = []; let k = from; for (;;) { r.push(L[k]); if (k === to) break; k = (k + 1) % n; } return r; };
      const A = [...walk(i, j), ...mids.slice().reverse()];
      const B = [...walk(j, i), ...mids];
      if (A.length < 3 || B.length < 3) return false;
      const isCtx = this.ctx.has(f);
      this.f.delete(f); this.ctx.delete(f);
      for (const X of [A, B]) { const id = this.addF(X); if (isCtx) this.ctx.add(id); }
      return true;
    }

    commonFace(va, vb, near) {
      const c = this.t.vf.get(va).filter((f) => this.t.vf.get(vb).includes(f) && !this.ctx.has(f));
      if (c.length < 2) return c[0];
      let best = null, d = Infinity;
      for (const f of c) {
        const P = this.pts(f);
        for (const [a, b, q] of earcut(P)) { const s = triPoint(near, P[a], P[b], P[q]); if (s.d < d) { d = s.d; best = f; } }
      }
      return best;
    }

    // Нож по списку точек. Точки на границах граней становятся вершинами, точки внутри грани тоже.
    cut(path) {
      return this._try(() => {
        const items = [];
        let changed = false;
        for (const p0 of path) {
          const p = V.v3(p0), r = this.locate(p);
          if (r.v != null) items.push({ v: r.v });
          else if (r.e) {
            const e = this.t.E.get(r.e);
            if (this.lock.has(e.a) && this.lock.has(e.b) && this._lockedEdge(e)) return false;
            items.push({ v: this.splitEdge(r.a, r.b, r.t) }); changed = true;
          } else items.push({ p });
        }
        let from = null, mids = [];
        for (const it of items) {
          if (it.v == null) { if (from == null) return false; mids.push(it.p); continue; }
          if (from != null && from !== it.v) {
            const adj = this.t.ve.get(from).has(it.v);
            if (mids.length || !adj) {
              const probe = mids.length ? mids[0] : V.lerp(this.v.get(from), this.v.get(it.v), 0.5);
              const f = this.commonFace(from, it.v, probe);
              if (f == null) return false;
              const ids = mids.map((p) => this.addV(p));
              if (!this.splitFace(f, from, it.v, ids)) return false;
              changed = true;
            }
          } else if (from != null && mids.length) return false;
          from = it.v; mids = [];
        }
        return changed && !mids.length;
      });
    }

    // Отрезок между далёкими точками пересекает рёбра: добавляем эти пересечения в путь.
    // proj переводит точку в экранные координаты [x, y, w], vis говорит, видно ли ребро.
    expand(path, proj = (p) => [p[0], p[1], 1], vis = () => true) {
      const out = [V.v3(path[0])];
      for (let i = 1; i < path.length; i++) {
        const A = V.v3(path[i - 1]), Z = V.v3(path[i]), a = proj(A), b = proj(Z), hits = [];
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
        for (const e of this.t.E.values()) {
          if (!vis(e)) continue;
          const P = this.v.get(e.a), Q = this.v.get(e.b), p = proj(P), q = proj(Q);
          const ex = q[0] - p[0], ey = q[1] - p[1], det = dx * ey - dy * ex, el = Math.hypot(ex, ey);
          if (Math.abs(det) < 1e-9 * (len * el + 1e-12)) continue;
          const s = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / det;
          let u = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / det;
          if (s < 1e-3 || s > 1 - 1e-3 || u < -0.02 || u > 1.02) continue;
          u = u < 0.05 ? 0 : u > 0.95 ? 1 : u;
          const wp = p[2] || 1, wq = q[2] || 1, t = (u / wq) / ((1 - u) / wp + u / wq);
          hits.push({ s, p: V.lerp(P, Q, t) });
        }
        hits.sort((x, y) => x.s - y.s);
        for (const h of hits) if (V.dist(h.p, out[out.length - 1]) > 1e-3 && V.dist(h.p, Z) > 1e-3) out.push(h.p);
        out.push(Z);
      }
      return out;
    }

    // ребро закреплено, если это край рабочей зоны: резать его нельзя
    _lockedEdge(e) {
      if (!(this.lock.has(e.a) && this.lock.has(e.b))) return false;
      return e.f.length === 1 || e.f.some((f) => this.ctx.has(f));
    }
    edgeLocked(k) { const e = this.t.E.get(k); return !e || this._lockedEdge(e); }

    static cleanLoop(L) {
      // убираем повторы подряд и «усы» вида x, c, x
      let L2 = L.slice(), again = true;
      while (again && L2.length > 2) {
        again = false;
        for (let i = 0; i < L2.length; i++) {
          const n = L2.length, a = L2[i], b = L2[(i + 1) % n], c = L2[(i + 2) % n];
          if (a === b) { L2.splice((i + 1) % n, 1); again = true; break; }
          if (a === c && n > 2) {
            const kill = [(i + 1) % n, (i + 2) % n].sort((x, y) => y - x);
            for (const k of kill) L2.splice(k, 1);
            again = true; break;
          }
        }
      }
      return L2;
    }

    _joinFaces(a, b) {
      const e = this.edge(a, b);
      if (!e || e.f.length !== 2 || e.f[0] === e.f[1]) return false;
      const [f1, f2] = e.f;
      if (this.ctx.has(f1) || this.ctx.has(f2)) return false;
      const rot = (L, from, to) => { // путь from ... to, не проходя по ребру from-to
        const i = L.indexOf(from), n = L.length;
        if (L[(i + 1) % n] === to) { const r = []; for (let k = 0; k < n; k++) r.push(L[(i + 1 + k) % n]); return r; } // to ... from
        return null;
      };
      const L1 = this.f.get(f1), L2 = this.f.get(f2);
      const p1 = rot(L1, a, b) || rot(L1, b, a);
      const p2 = p1 && (p1[0] === b ? rot(L2, b, a) : rot(L2, a, b));
      if (!p1 || !p2) return false;
      const M = Mesh.cleanLoop([...p1.slice(0, -1), ...p2.slice(0, -1)]);
      if (M.length < 3 || new Set(M).size !== M.length) return false;
      this.f.delete(f1); this.f.delete(f2);
      const id = this.addF(M);
      return id;
    }

    dissolveEdge(a, b, keepVerts = false) {
      return this._try(() => {
        const e = this.edge(a, b);
        if (!e || this._lockedEdge(e)) return false;
        if (this._joinFaces(a, b) === false) return false;
        if (!keepVerts) for (const v of [a, b]) this._dropTwo(v);
        this.purge();
        return true;
      });
    }

    // вершина, на которой осталось два ребра, больше ничего не держит
    _dropTwo(v) {
      if (this.lock.has(v) || !this.v.has(v)) return;
      const n = this.t.ve.get(v);
      if (!n || n.size + (this.outs.get(v) || 0) !== 2) return;
      const fs = this.t.vf.get(v);
      if (fs.some((f) => this.f.get(f).length <= 3)) return;
      for (const f of fs) this.f.set(f, this.f.get(f).filter((x) => x !== v));
      this._t = null;
    }

    dissolveVert(v) {
      return this._try(() => {
        if (this.lock.has(v)) return false;
        const fs = this.t.vf.get(v);
        if (!fs || !fs.length || fs.some((f) => this.ctx.has(f))) return false;
        const nb = [...this.t.ve.get(v)];
        if (nb.length === 2) {
          if (fs.some((f) => this.f.get(f).length <= 3)) return false;
          for (const f of fs) this.f.set(f, this.f.get(f).filter((x) => x !== v));
        } else {
          const next = new Map(); let start = null;
          const ends = new Set();
          for (const f of fs) {
            const L = this.f.get(f), i = L.indexOf(v), n = L.length, path = [];
            for (let k = 1; k < n; k++) path.push(L[(i + k) % n]);
            next.set(path[0], path); ends.add(path[path.length - 1]);
          }
          for (const k of next.keys()) if (!ends.has(k)) start = k; // край: начинаем с открытого конца
          if (start == null) start = next.keys().next().value;
          let loop = [], cur = start, guard = 0;
          while (next.has(cur) && guard++ < 64) {
            const p = next.get(cur); next.delete(cur);
            loop.push(...p.slice(0, -1)); cur = p[p.length - 1];
          }
          if (next.size) return false;
          if (cur !== start) loop.push(cur);
          loop = Mesh.cleanLoop(loop);
          if (loop.length < 3 || new Set(loop).size !== loop.length) return false;
          for (const f of fs) this.f.delete(f);
          this.addF(loop);
        }
        this._t = null;
        for (const n of nb) this._dropTwo(n);
        this.purge();
        return true;
      });
    }

    // слить a в b
    merge(a, b, where) {
      return this._try(() => {
        if (a === b || !this.v.has(a) || !this.v.has(b)) return false;
        if (this.lock.has(a) && !this.lock.has(b)) [a, b] = [b, a];
        if (this.lock.has(a)) return false;
        if (where && !this.lock.has(b)) this.v.set(b, V.v3(where));
        for (const f of [...this.t.vf.get(a)]) {
          const L = this.f.get(f).map((x) => (x === a ? b : x));
          const isCtx = this.ctx.has(f);
          this.f.delete(f); this.ctx.delete(f);
          // вершина могла встретиться дважды: тогда грань распадается на две
          const parts = [];
          const i = L.indexOf(b), j = L.indexOf(b, i + 1);
          if (j < 0) parts.push(L);
          else { parts.push(L.slice(i, j)); parts.push([...L.slice(j), ...L.slice(0, i)]); }
          for (const P of parts) {
            const C = Mesh.cleanLoop(P);
            if (C.length >= 3 && new Set(C).size === C.length) { const id = this.addF(C); if (isCtx) this.ctx.add(id); }
          }
        }
        // одинаковые грани, легшие друг на друга
        const seen = new Map();
        for (const [f, L] of [...this.f]) {
          const key = [...L].sort((x, y) => x - y).join(',');
          if (seen.has(key)) { this.f.delete(f); this.f.delete(seen.get(key)); } else seen.set(key, f);
        }
        const mk = [...this.marks]; this.marks.clear();
        for (const k of mk) { const [x, y] = ekSplit(k).map((q) => (q === a ? b : q)); if (x !== y) this.marks.add(ek(x, y)); }
        if (this.outs.has(a)) this.outs.set(b, Math.max(this.outs.get(b) || 0, this.outs.get(a)));
        this.v.delete(a); this.lock.delete(a); this.outs.delete(a);
        this.purge();
        return this.f.size > 0;
      });
    }

    spin(a, b) {
      return this._try(() => {
        const e = this.edge(a, b);
        if (!e || e.f.length !== 2 || this._lockedEdge(e)) return false;
        for (const v of [a, b]) if (this.valence(v) <= 3 && !this.isBorder(v)) return false;
        const f = this._joinFaces(a, b);
        if (f === false) return false;
        const M = this.f.get(f), n = M.length, i = M.indexOf(a), j = M.indexOf(b);
        if (i < 0 || j < 0) return false;
        const p = M[(i + 1) % n], q = M[(j + 1) % n];
        if (this.t.ve.get(p).has(q)) return false;
        return this.splitFace(f, p, q);
      });
    }

    // кольцо граней для лупката: список рёбер с направлением
    ring(k) {
      const e0 = this.t.E.get(k);
      if (!e0) return null;
      const step = (f, a, b) => { // от ребра a-b через квад f к противоположному, сохраняя направление
        const L = this.f.get(f);
        if (L.length !== 4 || this.ctx.has(f)) return null;
        const i = L.indexOf(a);
        if (L[(i + 1) % 4] === b) return [L[(i + 3) % 4], L[(i + 2) % 4]];
        return [L[(i + 1) % 4], L[(i + 2) % 4]];
      };
      const go = (f0) => {
        const out = []; let f = f0, a = e0.a, b = e0.b;
        for (let g = 0; g < 2000; g++) {
          const n = f != null && step(f, a, b);
          if (!n) return { out, closed: false };
          [a, b] = n;
          if (ek(a, b) === k) return { out, closed: true, last: f };
          out.push({ a, b, via: f });
          const e = this.edge(a, b);
          f = e.f.length === 2 ? (e.f[0] === f ? e.f[1] : e.f[0]) : null;
        }
        return { out, closed: false };
      };
      const A = go(e0.f[0]);
      const start = { a: e0.a, b: e0.b, via: null };
      if (A.closed) return { edges: [start, ...A.out], closed: true, last: A.last };
      const B = e0.f.length > 1 ? go(e0.f[1]) : { out: [] };
      // разворачиваем вторую половину, чтобы via указывал на грань к предыдущему ребру
      const back = [];
      for (let i = B.out.length - 1; i >= 0; i--) back.push({ a: B.out[i].a, b: B.out[i].b, via: i === B.out.length - 1 ? null : B.out[i + 1].via });
      if (B.out.length) start.via = B.out[0].via;
      return { edges: [...back, start, ...A.out], closed: false };
    }

    loopCut(k, t = 0.5) {
      return this._try(() => {
        const [ka] = ekSplit(k);
        const R = this.ring(k);
        if (!R) return false;
        for (const e of R.edges) { const E = this.edge(e.a, e.b); if (this._lockedEdge(E)) return false; }
        const ref = R.edges.find((e) => ek(e.a, e.b) === k);
        const T = ref.a === ka ? t : 1 - t;
        const ids = R.edges.map((e) => this.splitEdge(e.a, e.b, T));
        const n = ids.length;
        if (n < 2 && !R.closed) { /* петля в одно ребро: просто новая точка */ }
        for (let i = 0; i < n; i++) {
          const j = i + 1;
          if (j < n) { if (!this.splitFace(R.edges[j].via, ids[i], ids[j])) return false; }
          else if (R.closed && n > 1) { const f = this.commonFace(ids[i], ids[0], V.lerp(this.v.get(ids[i]), this.v.get(ids[0]), 0.5)); if (f == null || !this.splitFace(f, ids[i], ids[0])) return false; }
        }
        return true;
      });
    }

    // петля рёбер: идём прямо через обычные вершины
    loop(k) {
      const e0 = this.t.E.get(k);
      if (!e0) return { edges: [], closed: false };
      // ребро n-гона (торец цилиндра): петля идёт по его контуру
      const big = e0.f.find((f) => this.f.get(f).length > 4);
      const plain = (v) => this.t.ve.get(v).size === 4 && !this.isBorder(v);
      if (big != null && !plain(e0.a) && !plain(e0.b)) {
        const L = this.f.get(big);
        return { edges: L.map((a, i) => ek(a, L[(i + 1) % L.length])), closed: true };
      }
      const out = [k];
      const border = e0.f.length === 1;
      const walk = (from, at) => {
        for (let g = 0; g < 2000; g++) {
          const nb = [...this.t.ve.get(at)];
          let nx = null;
          if (border) nx = nb.find((n) => n !== from && this.edge(at, n).f.length === 1);
          else {
            if (!plain(at)) return false;
            const mine = this.edge(from, at).f;
            nx = nb.find((n) => n !== from && !this.edge(at, n).f.some((f) => mine.includes(f)));
          }
          if (nx == null) return false;
          const nk = ek(at, nx);
          if (nk === k) return true;
          if (out.includes(nk)) return true;
          out.push(nk); from = at; at = nx;
        }
        return false;
      };
      const closed = walk(e0.a, e0.b);
      if (!closed) walk(e0.b, e0.a);
      return { edges: out, closed };
    }

    dissolveLoop(k) {
      return this._try(() => {
        const L = this.loop(k).edges, vs = new Set();
        let any = false;
        for (const q of L) {
          const [a, b] = ekSplit(q); const e = this.edge(a, b);
          if (!e || e.f.length !== 2 || this._lockedEdge(e)) continue;
          if (this._joinFaces(a, b) !== false) { any = true; vs.add(a); vs.add(b); }
        }
        if (!any) return false;
        for (const v of vs) this._dropTwo(v);
        this.purge();
        return true;
      });
    }

    // новая грань; сторону выбираем по соседям
    face(ids) {
      let made = null;
      this._try(() => {
        if (ids.length < 3 || new Set(ids).size !== ids.length) return false;
        const count = (L) => {
          let bad = 0;
          for (let i = 0; i < L.length; i++) {
            const a = L[i], b = L[(i + 1) % L.length], e = this.edge(a, b);
            if (!e) continue;
            if (e.f.length > 1) return -1;
            const F = this.f.get(e.f[0]), x = F.indexOf(a);
            if (F[(x + 1) % F.length] === b) bad++;
          }
          return bad;
        };
        let L = ids.slice(); const c = count(L);
        if (c < 0) return false;
        const R = ids.slice().reverse();
        if (c > 0) { if (count(R) > 0) return false; L = R; }
        else if (this.up) { // соседей нет: смотрим на опорное направление
          const P = L.map((i) => this.v.get(i)), n = polyNormal(P), m = V.mul(P.reduce(V.add), 1 / P.length);
          if (V.dot(n, this.up(m)) < 0 && count(R) === 0) L = R;
        }
        const key = [...L].sort((x, y) => x - y).join();
        for (const F of this.f.values()) if ([...F].sort((x, y) => x - y).join() === key) return false;
        made = this.addF(L);
        return true;
      });
      return made;
    }

    deleteFace(f) {
      return this._try(() => { if (!this.f.has(f) || this.ctx.has(f)) return false; this.f.delete(f); this.purge(); return true; });
    }
    flip(f) {
      return this._try(() => { if (!this.f.has(f)) return false; this.f.set(f, this.f.get(f).slice().reverse()); return true; });
    }

    inset(f, amt = 0.3) {
      let made = null;
      this._try(() => {
        if (!this.f.has(f) || this.ctx.has(f)) return false;
        const L = this.f.get(f).slice(), c = this.center(f);
        const ids = L.map((v) => this.addV(V.lerp(this.v.get(v), c, amt)));
        this.f.delete(f);
        for (let i = 0; i < L.length; i++) { const j = (i + 1) % L.length; this.addF([L[i], L[j], ids[j], ids[i]]); }
        made = this.addF(ids);
        return true;
      });
      return made;
    }

    // вытянуть краевое ребро; если рядом уже есть вершина, прилипнуть к ней
    extrude(a, b, pa, pb, snap = 0) {
      let made = null;
      this._try(() => {
        const e = this.edge(a, b);
        if (!e || e.f.length !== 1) return false;
        const F = this.f.get(e.f[0]), i = F.indexOf(a);
        if (F[(i + 1) % F.length] !== b) { [a, b] = [b, a]; [pa, pb] = [pb, pa]; }
        const get = (p, not) => { const v = snap ? this.nearV(V.v3(p), snap) : null; return v != null && !not.includes(v) ? v : this.addV(p); };
        const na = get(pa, [a, b]), nb = get(pb, [a, b, na]);
        const id = this.addF([b, a, na, nb]);
        for (const E of this.t.E.values()) if (E.f.length > 2) return false;
        made = { f: id, a: na, b: nb };
        return true;
      });
      return made;
    }

    // разгладить: каждую свободную вершину тянем к среднему соседей
    relax(times = 1, k = 0.5, project) {
      const free = [...this.v.keys()].filter((v) => !this.lock.has(v) && this.t.vf.get(v).length && !this.isBorder(v));
      for (let n = 0; n < times; n++) {
        const next = new Map();
        for (const v of free) {
          let c = [0, 0, 0]; const nb = [...this.t.ve.get(v)];
          for (const x of nb) c = V.add(c, this.v.get(x));
          c = V.lerp(this.v.get(v), V.mul(c, 1 / nb.length), k);
          next.set(v, project ? project(c) : c);
        }
        for (const [v, p] of next) this.v.set(v, p);
      }
      return free.length > 0;
    }

    mark(k, on) { if (!this.t.E.has(k)) return false; if (on === undefined) on = !this.marks.has(k); if (on) this.marks.add(k); else this.marks.delete(k); return true; }
  }

  TD.Mesh = Mesh;

  // ---------- запись действий: общий язык для решений, тестов и показа ----------
  // ['cut',[p..]] ['de',p] ['dv',p] ['dl',p] ['merge',p,q] ['spin',p] ['loop',p] ['move',p,q] ['face',[p..]]
  // ['del',p] ['flip',p] ['inset',p,k] ['extr',p,q] ['relax'] ['mark',p] ['markl',p] ['pick',p] ['pt',p]
  TD.applyOp = function (m, op, ctx = {}) {
    let [name, p, q] = op;
    const E = (x) => m.nearE(V.v3(x)), Vx = (x) => m.nearV(V.v3(x));
    switch (name) {
      case 'cut': return m.cut(ctx.flat ? m.expand(p) : p);
      case 'de': { const e = E(p); return m.dissolveEdge(e.a, e.b); }
      case 'dv': return m.dissolveVert(Vx(p));
      case 'dl': return m.dissolveLoop(E(p).k);
      case 'merge': { const a = Vx(p), b = Vx(q); return m.merge(a, b, ctx.snapMerge || m.lock.has(a) || m.lock.has(b) ? null : V.lerp(m.v.get(a), m.v.get(b), 0.5)); }
      case 'spin': { const e = E(p); return m.spin(e.a, e.b); }
      case 'loop': { const e = E(p); return m.loopCut(e.k, e.t); }
      case 'move': { const v = Vx(p); if (m.lock.has(v)) return false; m.v.set(v, V.v3(q)); m.touch(); return true; }
      case 'pt': m.addV(p); return true;
      case 'face': return m.face(p.map((x) => { const v = m.nearV(V.v3(x), 0.05); return v != null ? v : m.addV(x); })) != null;
      case 'del': return m.deleteFace(m.nearF(V.v3(p)));
      case 'flip': return m.flip(m.nearF(V.v3(p)));
      case 'inset': return m.inset(m.nearF(V.v3(p)), q) != null;
      case 'extr': { const e = E(p), A = m.v.get(e.a), Z = m.v.get(e.b), D = (x, y) => V.dist(V.v3(x), y); if (D(q[0], A) + D(q[1], Z) > D(q[1], A) + D(q[0], Z)) q = [q[1], q[0]]; return m.extrude(e.a, e.b, q[0], q[1], 0.05) != null; }
      case 'relax': return m.relax(p || 12, 0.5, ctx.project);
      case 'mark': return m.mark(E(p).k, true);
      case 'markl': { for (const k of m.loop(E(p).k).edges) m.mark(k, true); return true; }
    }
    return false;
  };
})(typeof window !== 'undefined' ? window : globalThis);
