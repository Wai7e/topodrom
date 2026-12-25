// Топодром: инструменты и ввод. Переводит движения пальца или мыши в операции над сеткой.
(function (root) {
  const TD = root.TD, { V, ek, earcut } = TD;
  const I = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  TD.tools = {
    move: { name: 'Двигать', key: 'g', tip: 'Потяни вершину', icon: I('<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>') },
    knife: { name: 'Нож', key: 'k', tip: 'Нажми на первую точку, потом на вторую', icon: I('<path d="M4 20 15 9M13 7l4-4c3 2 4 5 3 8l-3 2z"/><path d="M4 20h6" stroke-dasharray="1.5 3"/>') },
    loop: { name: 'Лупкат', key: 'l', tip: 'Веди по модели: петля пройдёт под курсором', icon: I('<ellipse cx="12" cy="12" rx="9" ry="5"/><path d="M12 3v4M12 17v4M7 4v3.6M17 4v3.6M7 16.4V20M17 16.4V20"/>') },
    dis: { name: 'Растворить', key: 'x', tip: 'Нажми на ребро или вершину', icon: I('<path d="M4 4h16v16H4z"/><path d="M12 4v16" stroke-dasharray="2 3.2"/>') },
    dl: { name: 'Убрать петлю', key: 'u', tip: 'Нажми на ребро: уйдёт вся петля', icon: I('<path d="M7.500 7.700C4.800 8.600 3 10.200 3 12c0 2.800 4 5 9 5 1.300 0 2.600-.15 3.700-.4M10 7.100c.65-.07 1.300-.1 2-.1 5 0 9 2.200 9 5 0 1.300-.9 2.500-2.300 3.400M4 4l16 16"/>') },
    merge: { name: 'Слить', key: 'm', tip: 'Перетащи вершину на соседнюю', icon: I('<circle cx="5" cy="12" r="2.4"/><circle cx="19" cy="12" r="2.4"/><path d="M8.5 12h3M9.8 10l2 2-2 2M15.5 12h-1"/>') },
    spin: { name: 'Повернуть', key: 'r', tip: 'Нажми на ребро, оно повернётся', icon: I('<path d="M7 17 17 7"/><path d="M18 13a7 7 0 0 1-9 6M6 11a7 7 0 0 1 9-6"/><path d="M8 21l1-2-2-1.4M16 3l-1 2 2 1.4"/>') },
    draw: { name: 'Рисовать', key: 'f', tip: 'Отметь четыре угла будущей грани', icon: I('<path d="M5 7 18 5l1 13-13 1z"/><circle cx="5" cy="7" r="1.7"/><circle cx="18" cy="5" r="1.7"/><circle cx="19" cy="18" r="1.7"/><circle cx="6" cy="19" r="1.7"/>') },
    del: { name: 'Удалить грань', key: 'd', tip: 'Нажми на грань', icon: I('<path d="M4 6 20 4v14L4 20z" stroke-dasharray="3 3"/><path d="m9 9 6 6M15 9l-6 6"/>') },
    flip: { name: 'Вывернуть', key: 'n', tip: 'Нажми на полосатую грань', icon: I('<path d="M4 15h16M12 15V4M12 4 9 7M12 4l3 3"/><path d="M7 19h10" stroke-dasharray="2 3"/>') },
    extr: { name: 'Вытянуть', key: 'e', tip: 'Потяни за край', icon: I('<path d="M4 9h7v10H4z"/><path d="M11 9h6v10h-6" stroke-dasharray="2.5 2.5"/><path d="M13 5h7M17.5 2.5 20 5l-2.5 2.5"/>') },
    inset: { name: 'Вставка', key: 'i', tip: 'Нажми на грань', icon: I('<path d="M3 3h18v18H3zM8 8h8v8H8zM3 3l5 5M21 3l-5 5M3 21l5-5M21 21l-5-5"/>') },
    mark: { name: 'Шов', key: 's', tip: 'Нажми на ребро', icon: I('<path d="M4 20 20 4"/><path d="m6 14 4 4M10 10l4 4M14 6l4 4"/>') },
    markl: { name: 'Шов петлёй', key: 'q', tip: 'Нажми на ребро: отметится вся петля', icon: I('<ellipse cx="12" cy="12" rx="9" ry="5"/><path d="M5 5l3 4M12 4v4M19 5l-3 4M5 19l3-4M12 20v-4M19 19l-3-4"/>') },
    relax: { name: 'Разгладить', key: 'a', now: true, tip: 'Выровнять клетки', icon: I('<path d="M3 8c3-4 6 4 9 0s6 4 9 0M3 13c3-2 6 2 9 0s6 2 9 0M3 18h18"/>') },
  };
  const WHY = {
    cut: 'Здесь разрез не пройдёт. Проверь, что точки лежат на одной грани.', same: 'Между этими вершинами уже есть ребро.', lock: 'Этот край пришит к соседям, резать его нельзя.', start: 'Начни с вершины или ребра, а не с середины грани.',
    dis: 'Это ребро держит край, его не растворить.', merge: 'Так слить нельзя: одна из вершин закреплена.', spin: 'Ребро упирается: рядом вершина с тремя рёбрами.', loop: 'Петля дойдёт до закреплённого края и порвёт соседей.', face: 'Такая грань ляжет поверх существующей.', extr: 'Потяни за край сильнее.', move: 'Эта вершина закреплена.',
  };

  class Editor {
    // cb: commit(name), live(), say(text), pick(...)
    constructor(el, win, ex, m, cb) {
      this.el = el; this.w = win; this.mv = win.mv; this.ex = ex; this.m = m; this.cb = cb; this.past = []; this.next = []; this.count = 0; this.tool = null; this.ptr = new Map(); this.off = false; this.chain = [];
      this.h = { pointerdown: (e) => this.down(e), pointermove: (e) => this.move(e), pointerup: (e) => this.up(e), pointercancel: (e) => this.up(e, true), pointerleave: () => { if (!this.ptr.size) this.hover(null); }, wheel: (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0012), this.xy(e)); if (!this.ptr.size) this.hover(this.xy(e)); }, contextmenu: (e) => e.preventDefault(), dblclick: (e) => e.preventDefault() };
      for (const k in this.h) el.addEventListener(k, this.h[k], { passive: false });
    }
    free() { for (const k in this.h) this.el.removeEventListener(k, this.h[k]); }
    // точка под курсором остаётся на месте, а при отдалении модель возвращается в центр
    zoom(k, at) {
      const o = this.w.orbit, mid = this.mv.mid, was = o.zoomTo; o.zoomTo = Math.max(0.6, Math.min(4, was * k)); k = o.zoomTo / was; this.mv.busy = 0.5; if (k === 1) return;
      const F = o.focusTo || mid, h = k > 1 && at && this.hit(at[0], at[1]);
      if (h) o.focusTo = V.add(h.p, V.mul(V.sub(F, h.p), 1 / k)); else if (k < 1) o.focusTo = V.lerp(mid, F, Math.max(0, (o.zoomTo - 1) / Math.max(0.01, was - 1)));
    }
    set(tool) { this.tool = tool; this.chain = []; this.dragV = null; this.hover(null); this.el.style.cursor = tool ? 'crosshair' : 'grab'; }
    xy(e) { const b = this.el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
    // камера своего окна: у маленького окна «после сабдива» она другая
    get eye() { const c = this.w.orbit.cam.position; return [c.x, c.y, c.z]; }
    get fat() { return this.touch ? 1.55 : 1; }
    // размер средней клетки на экране: палец не должен хватать вершину через полклетки
    get cell() { return this.mv.unit / (this.mv.pxu * this.w.orbit.dist); }

    // ---------- выбор под курсором ----------
    hit(x, y) {
      const r = TD.ray(this.w, x, y); let best = null;
      for (const [f, L] of this.m.f) { const P = L.map((v) => this.mv.at(v)); for (const [a, b, c] of earcut(P)) { const t = TD.rayTri(r, P[a], P[b], P[c]); if (t && (!best || t.t < best.t)) best = { f, t: t.t, front: t.front }; } }
      if (best) best.p = V.add(r.o, V.mul(r.d, best.t)); return best;
    }
    // точку не закрывает другая грань
    seen(p) { if (this.ex.flat) return true; const s = TD.project(this.w, p), h = this.hit(s[0], s[1]); return !h || V.dist(p, this.eye) < h.t + this.mv.unit * 0.06; }
    // самый близкий из видимых: проверяем по порядку, чтобы не стрелять лучами во все стороны
    near(L, all) { L.sort((a, b) => a.q - b.q); return L.find((c) => all || this.seen(c.p)) || null; }
    // tight: рядом есть рёбра, которые тоже можно нажать, поэтому вершина не забирает больше 40% короткого ребра
    vert(x, y, R, ok, tight, all) {
      const d = Math.min(R * this.fat, Math.max(15, this.cell * 0.42)), L = [];
      for (const v of this.m.v.keys()) {
        if (ok && !ok(v)) continue; const p = this.mv.at(v), s = TD.project(this.w, p), q = Math.hypot(s[0] - x, s[1] - y); if (q >= d) continue;
        if (tight && q > 2.5) { let l = 1e9; for (const n of this.m.t.ve.get(v)) { const z = TD.project(this.w, this.mv.at(n)); l = Math.min(l, Math.hypot(z[0] - s[0], z[1] - s[1])); } if (q > l * 0.4) continue; }
        L.push({ v, p, q });
      }
      const c = this.near(L, all); if (!c) return null;
      // курсор стоит на чужом ребре, а вершина просто неподалёку: выбираем ребро
      if (tight && c.q > 5) { const e = this.edge(x, y, 12); if (e && e.a !== c.v && e.b !== c.v && e.q < c.q * 0.5) return null; }
      return c.v;
    }
    edge(x, y, R, ok, all) {
      const L = [], d = R * this.fat;
      for (const e of this.m.t.E.values()) {
        if (ok && !ok(e)) continue; const A = this.mv.at(e.a), B = this.mv.at(e.b), a = TD.project(this.w, A), c = TD.project(this.w, B), dx = c[0] - a[0], dy = c[1] - a[1], l = dx * dx + dy * dy || 1;
        const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)), q = Math.hypot(a[0] + dx * u - x, a[1] + dy * u - y); if (q >= d) continue;
        const t = u / c[2] / ((1 - u) / a[2] + u / c[2]), p = V.lerp(A, B, t); L.push({ k: e.k, a: e.a, b: e.b, t, p, e, q });
      }
      return this.near(L, all);
    }
    // ребро для инструмента: сначала из грани под курсором, на любом расстоянии, потом по близости.
    // near ограничивает расстояние для инструментов, где промах дорого стоит
    pick(x, y, R, ok, h, near) {
      if (h) {
        const L = this.m.f.get(h.f), K = new Set(L.map((a, i) => ek(a, L[(i + 1) % L.length])));
        const e = this.edge(x, y, near ? Math.max(R, this.cell * 0.45) : 1e6, (q) => K.has(q.k) && (!ok || ok(q)), true); if (e) return e;
      }
      return this.edge(x, y, R, ok);
    }
    // доля вдоль ребра, при которой линия петли проходит через точку p на квадрате L
    under(L, e, p) {
      const i = L.indexOf(e.a), f = L[(i + 1) % 4] === e.b, P = (k) => this.mv.at(L[(i + k) % 4]);
      const A = P(0), B = f ? P(1) : P(3), D = f ? P(3) : P(1), C = P(2), n = V.cross(V.sub(C, A), V.sub(D, B));
      const side = (t) => { const a = V.lerp(A, B, t), b = V.lerp(D, C, t); return V.dot(V.cross(V.sub(b, a), V.sub(p, a)), n); };
      let lo = 0, hi = 1; const s0 = side(0); if (s0 * side(1) >= 0) return e.t;
      for (let k = 0; k < 22; k++) { const t = (lo + hi) / 2; if (side(t) * s0 > 0) lo = t; else hi = t; } return (lo + hi) / 2;
    }
    plane(x, y, z = 0) { const r = TD.ray(this.w, x, y); if (Math.abs(r.d[2]) < 1e-6) return null; const t = (z - r.o[2]) / r.d[2]; return V.add(r.o, V.mul(r.d, t)); }
    onGuide(x, y) { const T = this.mv.guideTris; if (!T) return null; const r = TD.ray(this.w, x, y); let b = null; for (const [p, q, s] of T) { const t = TD.rayTri(r, p, q, s); if (t && (!b || t.t < b)) b = t.t; } return b == null ? null : V.add(r.o, V.mul(r.d, b)); }
    surf(x, y) { return this.ex.flat ? this.plane(x, y) : this.onGuide(x, y); }
    mine(v) { const f = this.m.t.vf.get(v); return !f.length || f.some((q) => !this.m.ctx.has(q)) || this.m.isBorder(v); }
    knifeAt(x, y) {
      const h = this.hit(x, y), okE = (e) => !this.m._lockedEdge(e) && e.f.some((f) => !this.m.ctx.has(f)); const v = this.vert(x, y, 17, (q) => this.m.t.vf.get(q).some((f) => !this.m.ctx.has(f)), true);
      if (v != null) return { v, p: this.m.v.get(v).slice() };
      const e = this.edge(x, y, 11, okE);
      if (e) { const a = TD.project(this.w, this.mv.at(e.a)), b = TD.project(this.w, this.mv.at(e.b)), t = Math.abs(e.t - 0.5) < Math.min(0.09, (9 * this.fat) / (Math.hypot(a[0] - b[0], a[1] - b[1]) || 1)) ? 0.5 : Math.max(0.05, Math.min(0.95, e.t)); return { e: e.k, t, p: V.lerp(this.m.v.get(e.a), this.m.v.get(e.b), t) }; }
      if (h && !this.m.ctx.has(h.f)) return { f: h.f, p: this.ex.flat ? this.plane(x, y) : h.p };
      return null;
    }
    loopAt(x, y) {
      const m = this.m, quad = (f) => !m.ctx.has(f) && m.f.get(f).length === 4, h = this.hit(x, y), e = this.pick(x, y, 30, (q) => q.f.some(quad), h); if (!e) return null;
      const L = h && m.f.get(h.f), u = L && L.length === 4 && L.includes(e.a) && L.includes(e.b) ? this.under(L, e, h.p) : e.t;
      const t = Math.abs(u - 0.5) < 0.05 ? 0.5 : Math.max(0.05, Math.min(0.95, u)), R = this.m.ring(e.k); if (!R) return null;
      const bad = R.edges.some((q) => this.m._lockedEdge(this.m.edge(q.a, q.b))), ref = R.edges.find((q) => ek(q.a, q.b) === e.k), k = ref.a === e.a ? t : 1 - t;
      return { k: e.k, t, bad, closed: R.closed, P: R.edges.map((q) => V.lerp(this.mv.lifted(q.a), this.mv.lifted(q.b), k)) };
    }

    // ---------- подсветка ----------
    hover(p) {
      const H = (this.mv.hi = this.mv.blank()), P = TD.pal, m = this.m; this.mv.busy = Math.max(this.mv.busy, 0.35);
      if (this.cb.deco) this.cb.deco(H);
      if (this.off) return;
      let key = '';
      if (p) {
        const [x, y] = p, h = this.hit(x, y);
        switch (this.tool) {
          case 'move': case 'merge': { const v = this.vert(x, y, 26, (q) => !m.lock.has(q) && this.mine(q)); if (v != null) { H.v.set(v, { c: P.hot, r: 0.15 }); key = 'v' + v; } break; }
          case 'knife': { const k = this.knifeAt(x, y); this.kn = k; if (k) { H.dots.push([this.out(k.p), this.chain.length || !k.f ? P.hot : P.ink, k.v != null ? 0.14 : 0.1]); key = k.v != null ? 'v' + k.v : k.e ? 'e' + k.e : ''; } break; }
          case 'loop': { const L = this.loopAt(x, y); if (L) { const c = L.bad ? P.bad : P.hot; L.P.forEach((q, i) => { if (i || L.closed) H.lines.push([q, L.P[(i + L.P.length - 1) % L.P.length], c, 0.04]); H.dots.push([q, c, 0.075]); }); key = 'l' + L.k; } break; }
          case 'dis': { const v = this.vert(x, y, 12, (q) => !m.lock.has(q), true), e = v == null && this.pick(x, y, 20, (q) => !m._lockedEdge(q) && q.f.length === 2, h, 1); if (v != null) { H.v.set(v, { c: P.bad, r: 0.15 }); for (const n of m.t.ve.get(v)) H.e.push([ek(v, n), P.bad]); key = 'v' + v; } else if (e) { H.e.push([e.k, P.bad, 0.055]); key = 'e' + e.k; } break; }
          case 'dl': case 'markl': { const e = this.pick(x, y, 24, null, h); if (e) { const L = m.loop(e.k).edges; for (const k of L) H.e.push([k, this.tool === 'dl' ? P.bad : P.hot, 0.055]); key = 'o' + L.slice().sort()[0]; } break; }
          case 'spin': case 'mark': { const e = this.pick(x, y, 24, (q) => (this.tool === 'mark' || (!m._lockedEdge(q) && q.f.length === 2)), h, 1); if (e) { H.e.push([e.k, P.hot, 0.06]); key = 'e' + e.k; } break; }
          case 'extr': { const e = this.edge(x, y, 28, (q) => q.f.length === 1); if (e) { H.e.push([e.k, P.hot, 0.07]); key = 'e' + e.k; } break; }
          case 'del': case 'flip': case 'inset': case 'pickf': if (h && !m.ctx.has(h.f)) { H.f.set(h.f, { c: this.tool === 'del' ? P.bad : P.hot, k: this.tool === 'pickf' ? 0.22 : 0.45, h: 0.55 }); key = 'f' + h.f; } break;
          case 'pickv': { const v = this.vert(x, y, 28, (q) => this.mine(q) && !m.ctx.size | m.t.vf.get(q).some((f) => !m.ctx.has(f))); if (v != null) { H.v.set(v, { c: P.hot, r: 0.16 }); for (const n of m.t.ve.get(v)) H.e.push([ek(v, n), P.hot, 0.035]); key = 'v' + v; } break; }
          case 'draw': { const v = this.vert(x, y, 24, (q) => this.canDraw(q)); if (v != null) { H.v.set(v, { c: P.hot, r: 0.15 }); key = 'v' + v; } else { const q = this.surf(x, y); if (q && !(h && (this.ex.flat || h.t < V.dist(q, this.eye)))) H.dots.push([this.out(q), P.hot, 0.08]); } break; }
          default: if (h && this.tool == null) H.f.set(h.f, { h: 0.7 });
        }
      }
      this.drawChain(H, p);
      if (key !== this.key) { this.key = key; if (key) TD.sound.play('tick'); }
    }
    out(p) { return this.ex.flat ? [p[0], p[1], this.mv.unit * 0.02] : V.add(p, V.mul(V.norm(V.sub(this.eye, p)), this.mv.unit * 0.02)); }
    drawChain(H, p) {
      const P = TD.pal, c = this.chain; if (!c.length) return;
      const pt = (q) => this.out(q.v != null ? this.m.v.get(q.v) : q.p); c.forEach((q, i) => { H.dots.push([pt(q), P.hot, 0.12]); if (i) H.lines.push([pt(c[i - 1]), pt(q), P.hot, 0.04]); });
      const to = p && (this.tool === 'knife' ? this.kn && this.kn.p : this.surf(p[0], p[1])); if (to) { H.lines.push([pt(c[c.length - 1]), this.out(to), P.hot, 0.03]); if (this.tool === 'draw' && c.length === 3) H.lines.push([this.out(to), pt(c[0]), P.hot, 0.018]); }
    }
    canDraw(v) {
      if (!this.m.t.vf.get(v).length) return true; if (!this.m.isBorder(v)) return false;
      if (this.ex.flat && this.m.ctx.size) { if (this._ot !== this.m.t) { this._ot = this.m.t; this._out = new Set(TD.B.borders(this.m).sort((a, b) => b.length - a.length)[0]); } return !this._out.has(v) || this.m.t.vf.get(v).some((f) => !this.m.ctx.has(f)); }
      return true;
    }

    // ---------- ввод ----------
    down(e) {
      TD.sound.unlock(); this.touch = e.pointerType === 'touch'; const p = this.xy(e);
      if (e.isPrimary && this.ptr.size) { this.stopDrag(); this.ptr.clear(); this.w.orbit.drag = false; } // прошлое отпускание потерялось: без сброса касания считались бы щипком
      this.ptr.set(e.pointerId, p); try { this.el.setPointerCapture(e.pointerId); } catch (x) { /* синтетическое событие */ }
      e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
      if (this.ptr.size === 2) { this.stopDrag(); const q = [...this.ptr.values()]; this.pinch = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); this.mode = 'orbit'; return; }
      this.t0 = p; this.moved = 0; this.last = performance.now();
      if (e.button || this.off) { this.mode = 'orbit'; this.w.orbit.drag = true; return; }
      const [x, y] = p, m = this.m; this.hover(p); const h = this.hit(x, y);
      if (h) { const s = this.mv.fs.get(h.f); if (s) s.press = 1; this.mv.busy = 0.6; }
      this.mode = 'tap';
      if (this.tool === 'move' || this.tool === 'merge') {
        const v = this.vert(x, y, 26, (q) => !m.lock.has(q) && this.mine(q));
        if (v != null) { this.vis = this.tool === 'merge' && new Set([...m.v.keys()].filter((q) => this.seen(this.mv.at(q)))); this.mode = 'drag'; this.dragV = v; this.mv.held = v; this.from = m.v.get(v).slice(); this.keep = m.clone(); TD.sound.play('press'); TD.buzz(6); return; }
        const l = this.vert(x, y, 18, (q) => m.lock.has(q) && this.mine(q)); if (l != null) { this.fail('move'); this.mode = null; return; }
      } else if (this.tool === 'extr') { const E = this.edge(x, y, 28, (q) => q.f.length === 1); if (E) { this.mode = 'extr'; this.ex0 = E; TD.sound.play('press'); return; } }
      else if (this.tool === 'knife') { const k = this.knifeAt(x, y); if (k) { this.mode = 'knife'; this.knifePoint(k); return; } }
      if (this.tool == null) { this.mode = 'orbit'; this.w.orbit.drag = true; this.w.orbit.vy = this.w.orbit.vp = 0; if (h) { TD.sound.play('press'); if (!this.ex.flat) this.mv.wave(h.p, 0.8); } }
      this.empty = !h; // начали с пустого места: короткий клик работает как клик, а протяжка крутит
    }
    move(e) {
      const p = this.xy(e), was = this.ptr.get(e.pointerId); if (!was) { this.touch = e.pointerType === 'touch'; if (!this.ptr.size) this.hover(p); return; }
      if (e.isPrimary && e.pointerType === 'mouse' && !e.buttons) return this.up(e, true); // кнопку отпустили вне окна
      const now = performance.now(), dt = (now - this.last) / 1000; this.last = now; this.ptr.set(e.pointerId, p); const dx = p[0] - was[0], dy = p[1] - was[1]; this.moved = Math.max(this.moved || 0, Math.hypot(p[0] - this.t0[0], p[1] - this.t0[1]));
      if (this.ptr.size === 2) { const q = [...this.ptr.values()], d = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); if (this.pinch) this.zoom(d / this.pinch, [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2]); this.pinch = d; this.w.orbit.turn(dx / 2, dy / 2, dt); return; }
      if (this.mode === 'tap' && this.moved > 12 && (this.empty || !this.ex.flat)) { this.mode = 'orbit'; this.w.orbit.drag = true; }
      if (this.mode === 'orbit') { this.w.orbit.turn(dx, dy, dt); this.mv.busy = 0.3; return; }
      if (this.mode === 'drag') return this.dragTo(p);
      if (this.mode === 'extr') return this.extrTo(p);
      this.hover(p);
    }
    up(e, cancel) {
      const p = this.ptr.get(e.pointerId); if (!p) return; this.ptr.delete(e.pointerId); const mode = this.mode, o = this.w.orbit; o.drag = false; if (this.ptr.size) { this.pinch = 0; return; } this.mode = null; this.pinch = 0;
      if (performance.now() - this.last > 70) { o.vy = 0; o.vp = 0; }
      TD.sound.play('release');
      if (cancel) { this.stopDrag(); return; }
      if (mode === 'drag') return this.drop(p);
      if (mode === 'extr') return this.extrDrop(p);
      if (mode === 'knife') { if (this.moved > 14) { const k = this.knifeAt(p[0], p[1]); if (k) this.knifePoint(k); else this.hover(p); } return; }
      if (mode === 'tap' && (this.moved <= 14 || (this.tool === 'loop' && this.ex.flat && !this.empty))) this.tap(p); // лупкат можно вести пальцем
      if (this.touch) { if (!this.chain.length) this.hover(null); }
    }
    stopDrag() { if (this.dragV != null) { this.m.copyFrom(this.keep); this.dragV = null; this.mv.held = null; this.cb.live(); } this.mode = null; }

    // ---------- действия ----------
    act(name, fn, p, why) {
      const keep = this.m.clone(), ok = fn(); if (!ok) { this.m.copyFrom(keep); this.fail(why || name); return false; }
      this.past.push(keep); this.next = []; if (!TD.quiet.has(name)) this.count++;
      this.mv.popFrom(p); this.mv.wave(p, name === 'relax' ? 0.6 : 1); TD.sound.play(name); TD.buzz(name === 'merge' ? [8, 20, 14] : 10); this.hover(null); this.cb.commit(name, p); return true;
    }
    fail(why) { TD.sound.play('fail'); TD.buzz([12, 30, 12]); this.cb.say(WHY[why] || why); }
    cam() { const w = this.w; return { proj: this.ex.flat ? undefined : (q) => TD.project(w, q), vis: this.ex.flat ? undefined : (e) => e.f.some((f) => !this.m.ctx.has(f) && V.dot(this.m.normal(f), V.sub(this.eye, this.m.center(f))) > 0) }; }
    knifePoint(k) {
      const c = this.chain, m = this.m; if (!c.length) { if (k.f != null) return this.fail('start'); c.push(k); TD.sound.play('pt'); this.hover(this.t0); return; }
      const l = c[c.length - 1]; if (V.dist(l.p, k.p) < this.mv.unit * 0.05) { if (this.moved > 14) return; if (c.length === 1) { this.chain = []; this.hover(null); } return; }
      if (k.f != null) { c.push(k); TD.sound.play('pt'); TD.buzz(5); this.hover([this.t0[0], this.t0[1]]); return; }
      const { proj, vis } = this.cam(), raw = [...c.map((q) => q.p), k.p]; this.chain = [];
      const direct = c.length === 1 && c[0].v != null && k.v != null && m.t.ve.get(c[0].v).has(k.v); if (direct) return this.fail('same');
      const near = this.ex.flat ? null : this.sharesFaces(c, k), path = near ? raw : m.expand(raw, proj, vis);
      this.act('cut', () => m.cut(path), V.lerp(raw[0], k.p, 0.5), 'cut'); this.hover(null);
    }
    // точки уже лежат на одной грани: резать по экрану не нужно
    sharesFaces(c, k) { const F = (q) => new Set(q.v != null ? this.m.t.vf.get(q.v) : q.e ? this.m.t.E.get(q.e).f : [q.f]); let s = null; const L = [...c, k]; for (let i = 1; i < L.length; i++) { const a = F(L[i - 1]), b = F(L[i]); s = [...a].some((x) => b.has(x)); if (!s) return false; } return true; }
    tap(p) {
      const [x, y] = p, m = this.m, h = this.hit(x, y), P = (e) => m.mid(e.k);
      switch (this.tool) {
        case 'loop': { const L = this.loopAt(x, y); if (L) L.bad ? this.fail('loop') : this.act('loop', () => m.loopCut(L.k, L.t), m.mid(L.k)); break; }
        case 'dis': { const v = this.vert(x, y, 12, (q) => !m.lock.has(q), true); if (v != null) { this.act('dis', () => m.dissolveVert(v), m.v.get(v).slice()); break; } const e = this.pick(x, y, 20, (q) => !m._lockedEdge(q) && q.f.length === 2, h, 1); if (e) this.act('dis', () => m.dissolveEdge(e.a, e.b), P(e)); break; }
        case 'dl': { const e = this.pick(x, y, 24, null, h); if (e) this.act('dl', () => m.dissolveLoop(e.k), P(e), 'dis'); break; }
        case 'spin': { const e = this.pick(x, y, 24, (q) => !m._lockedEdge(q) && q.f.length === 2, h, 1); if (e) this.act('spin', () => m.spin(e.a, e.b), P(e)); break; }
        case 'mark': { const e = this.pick(x, y, 24, null, h, 1); if (e) this.act('mark', () => m.mark(e.k), P(e)); break; }
        case 'markl': { const e = this.pick(x, y, 24, null, h); if (e) { const L = m.loop(e.k).edges, on = !L.every((k) => m.marks.has(k)); this.act('markl', () => { L.forEach((k) => m.mark(k, on)); return true; }, P(e)); TD.sound.play('mark'); } break; }
        case 'del': case 'flip': if (h && !m.ctx.has(h.f)) this.act(this.tool, () => (this.tool === 'del' ? m.deleteFace(h.f) : m.flip(h.f)), h.p); break;
        case 'inset': if (h && !m.ctx.has(h.f)) this.act('inset', () => m.inset(h.f, 0.3) != null, h.p); break;
        case 'draw': this.drawPoint(x, y, h); break;
        case 'pickf': if (h && !m.ctx.has(h.f)) this.cb.pick('f', h.f, m.center(h.f)); break;
        case 'pickv': { const v = this.vert(x, y, 28, (q) => m.t.vf.get(q).some((f) => !m.ctx.has(f))); if (v != null) this.cb.pick('v', v, m.v.get(v)); break; }
      }
    }
    drawPoint(x, y, h) {
      const m = this.m, c = this.chain, v = this.vert(x, y, 24, (q) => this.canDraw(q));
      if (v != null) { const i = c.findIndex((q) => q.v === v); if (i === 0 && c.length === 3) return this.makeFace(); if (i >= 0) { c.splice(i, 1); TD.sound.play('undo'); return this.hover([x, y]); } c.push({ v, p: m.v.get(v).slice() }); }
      else { const p = this.surf(x, y); if (h && (!p || this.ex.flat || h.t < V.dist(p, this.eye) + this.mv.unit * 0.02)) return this.fail('Здесь уже есть грань. Ставь точку в пустом месте.'); if (!p) return this.fail(this.mv.guideTris ? 'Новую точку ставь на форму под сеткой.' : 'Выбирай вершины по краю дыры.'); if (c.some((q) => V.dist(q.p, p) < this.mv.unit * 0.12)) return; c.push({ p }); }
      TD.sound.play('pt'); TD.buzz(6); this.mv.wave(c[c.length - 1].p, 0.4); if (c.length === 4) return this.makeFace(); this.hover([x, y]);
    }
    makeFace() {
      const m = this.m, c = this.chain; this.chain = []; const O = V.mul(c.reduce((a, q) => V.add(a, q.p), [0, 0, 0]), 1 / c.length);
      // порядок точек восстанавливаем сами, чтобы грань не вышла бабочкой
      const n = m.up ? m.up(O) : [0, 0, 1], N = V.norm(n), s = Math.abs(N[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], X = V.norm(V.cross(s, N)), Y = V.cross(N, X), A = (q) => { const d = V.sub(q.p, O); return Math.atan2(V.dot(d, Y), V.dot(d, X)); };
      c.sort((a, b) => A(a) - A(b)); this.act('face', () => m.face(c.map((q) => (q.v != null ? q.v : m.addV(q.p)))) != null, O, 'face'); this.hover(null);
    }
    dragTo(p) {
      const m = this.m, v = this.dragV, H = (this.mv.hi = this.mv.blank()), P = TD.pal; let q = this.ex.flat ? this.plane(p[0], p[1]) : this.onGuide(p[0], p[1]);
      if (!q) { const n = this.w.orbit.dir, r = TD.ray(this.w, p[0], p[1]), t = V.dot(V.sub(this.from, r.o), n) / V.dot(r.d, n); q = V.add(r.o, V.mul(r.d, t)); }
      this.target = null;
      if (this.tool === 'merge') { const t = this.vert(p[0], p[1], 34, (x) => x !== v && this.vis.has(x) && this.mine(x), false, true); if (t != null) { this.target = t; q = m.v.get(t); H.v.set(t, { c: P.good, r: 0.2 }); if (this.tk !== t) { this.tk = t; TD.sound.play('pt'); TD.buzz(8); } } else this.tk = null; }
      H.v.set(v, { c: P.hot, r: 0.17 }); m.v.set(v, q.slice ? q.slice() : q); m.touch(); this.mv.busy = 0.5; this.cb.live();
    }
    drop(p) {
      const m = this.m, v = this.dragV, to = m.v.get(v).slice(), t = this.target; this.dragV = null; this.mv.held = null; this.target = null; m.copyFrom(this.keep);
      if (this.tool === 'merge') { if (t == null) { this.mv.wave(this.from, 0.4); this.hover(null); this.cb.live(); return; } const B = m.v.get(t).slice(), w = this.ex.snapMerge || m.lock.has(t) ? null : V.lerp(m.v.get(v), B, 0.5); this.act('merge', () => m.merge(v, t, w), w || B); return; }
      if (V.dist(to, this.from) < this.mv.unit * 0.02) { this.hover(null); return; }
      this.act('move', () => { m.v.set(v, to); m.touch(); return true; }, to);
    }
    extrGoal(p) {
      const m = this.m, E = this.ex0, A = m.v.get(E.a), B = m.v.get(E.b), q = this.plane(p[0], p[1]); if (!q) return null; const c = V.lerp(A, B, 0.5), d = V.sub(q, c); if (V.len(d) < this.mv.unit * 0.25) return null;
      const f = E.e.f[0], fc = m.center(f), e = V.norm(V.sub(B, A)); let n = [e[1], -e[0], 0]; if (V.dot(n, V.sub(c, fc)) < 0) n = V.mul(n, -1);
      let a = Math.atan2(n[0] * d[1] - n[1] * d[0], V.dot(n, d)) * 2; a = Math.max(-1.5, Math.min(1.5, a)); const r = (w) => { const x = w[0] - c[0], y = w[1] - c[1]; return [q[0] + x * Math.cos(a) - y * Math.sin(a), q[1] + x * Math.sin(a) + y * Math.cos(a), 0]; };
      let pa = r(A), pb = r(B); const sn = (w) => { let b = null, z = this.mv.unit * 0.42; for (const [v, k] of m.v) if (v !== E.a && v !== E.b && m.isBorder(v) && V.dist(k, w) < z) { z = V.dist(k, w); b = v; } return b; };
      const sa = sn(pa), sb = sn(pb); if (sa != null) pa = m.v.get(sa).slice(); if (sb != null && sb !== sa) pb = m.v.get(sb).slice(); return { pa, pb, snap: sa != null && sb != null };
    }
    extrTo(p) {
      const g = this.extrGoal(p), H = (this.mv.hi = this.mv.blank()), P = TD.pal, m = this.m; H.e.push([this.ex0.k, P.hot, 0.06]); this.mv.busy = 0.4; if (!g) return; const c = g.snap ? P.good : P.hot, A = this.out(m.v.get(this.ex0.a)), B = this.out(m.v.get(this.ex0.b)), a = this.out(g.pa), b = this.out(g.pb);
      H.lines.push([A, a, c, 0.035], [B, b, c, 0.035], [a, b, c, 0.055]); H.dots.push([a, c, 0.1], [b, c, 0.1]); if (g.snap !== this.sn) { this.sn = g.snap; if (g.snap) { TD.sound.play('pt'); TD.buzz(8); } }
    }
    extrDrop(p) { const g = this.extrGoal(p), E = this.ex0, m = this.m; if (!g) { this.hover(null); return this.fail('extr'); } this.act('extr', () => m.extrude(E.a, E.b, g.pa, g.pb, 0.03) != null, V.lerp(g.pa, g.pb, 0.5), 'face'); }

    relax() { const m = this.m; this.act('relax', () => m.relax(14), this.mv.mid); }
    undo() { if (this.chain.length) { this.chain.pop(); this.hover(null); return; } if (!this.past.length || this.off) return; this.next.push(this.m.clone()); this.m.copyFrom(this.past.pop()); TD.sound.play('undo'); this.mv.busy = 1; this.hover(null); this.cb.live(true); }
    redo() { if (!this.next.length || this.off) return; this.past.push(this.m.clone()); this.m.copyFrom(this.next.pop()); TD.sound.play('redo'); this.mv.busy = 1; this.hover(null); this.cb.live(true); }
    reset(m) { this.past = []; this.next = []; this.count = 0; this.chain = []; this.m.copyFrom(m); this.mv.won = null; for (const s of this.mv.fs.values()) s.won = 0; this.mv.busy = 1; this.hover(null); this.cb.live(true); }
    esc() { this.chain = []; this.stopDrag(); this.hover(null); }

    // показ решения: ход за ходом
    async play(ops, wait) {
      const m = this.m; this.off = true; this.chain = []; this.hover(null);
      for (const op of ops) {
        if (!(await wait(620))) break;
        const q = op[0] === 'cut' || op[0] === 'face' ? op[1][0] : Array.isArray(op[1]) ? op[1] : this.mv.mid, z = V.v3(q); this.mv.hi = this.mv.blank(); this.mv.hi.dots.push([this.out(z), TD.pal.hot, 0.17]); if (op[0] === 'cut') this.mv.hi.lines.push(...op[1].slice(1).map((b, i) => [this.out(V.v3(op[1][i])), this.out(V.v3(b)), TD.pal.hot, 0.04])); this.mv.busy = 0.8; TD.sound.play('pt');
        if (!(await wait(380))) break; this.mv.popFrom(z); try { TD.applyOp(m, op, this.ex); } catch (x) { console.error(x); break; } this.mv.hi = this.mv.blank(); this.mv.wave(z); TD.sound.play({ de: 'dis', dv: 'dis' }[op[0]] || op[0]); this.cb.live(true);
      }
      await wait(500); this.off = false; this.mv.busy = 1;
    }
  }
  TD.Editor = Editor;

})(window);
