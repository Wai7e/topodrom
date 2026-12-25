// Топодром: 3D-вид. Сетка плоская: грани, тонкие рёбра и вершины. Плитки остались только у пончика на главной.
(function (root) {
  const TD = root.TD, { V, ek, ekSplit, polyNormal, earcut } = TD, T = root.THREE;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  // цвета берём из CSS, чтобы тема была одна на весь сайт
  TD.palette = function () {
    const p = TD.pal || {}, el = document.createElement('i'), c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    document.body.appendChild(el);
    for (const n of ['ink', 'quad', 'tri', 'ngon', 'ctx', 'glaze', 'p3', 'p5', 'p6', 'hot', 'good', 'bad', 'groove', 'back1', 'back2', 'dough', 'choco', 'clay', 'neutral', 'pin', 'vert', 'under', 'edge2', 'hatch', 'wire', 'pink', 'guide', 'shade', 'deco', 'zebra']) {
      el.style.color = 'var(--m-' + n + ')'; c.fillStyle = getComputedStyle(el).color; c.fillRect(0, 0, 1, 1);
      const d = c.getImageData(0, 0, 1, 1).data; (p[n] = p[n] || [0, 0, 0]).splice(0, 3, d[0] / 255, d[1] / 255, d[2] / 255); // массивы те же: материалы держат на них ссылки
    }
    el.remove();
    return (TD.pal = p);
  };

  const VS = `attribute vec3 aCol; attribute float aFx; varying vec3 vN; varying vec3 vC; varying vec3 vP; varying float vFx;
    void main(){ vC=aCol; vFx=aFx; vec4 q=vec4(position,1.0); vec3 nn=normal;
    #ifdef USE_INSTANCING
      q=instanceMatrix*q; nn=mat3(instanceMatrix)*nn;
    #endif
    vec4 mv=modelViewMatrix*q; vP=mv.xyz; vN=normalize(normalMatrix*nn); gl_Position=projectionMatrix*mv; }`;
  const FS = `precision highp float; uniform vec3 uInk; uniform vec3 uB1; uniform vec3 uB2; uniform float uGloss; uniform float uBase; uniform float uZebra; uniform float uDpr; uniform float uFlat; uniform float uAlpha;
    varying vec3 vN; varying vec3 vC; varying vec3 vP; varying float vFx;
    void main(){
      if(uFlat>0.5){ gl_FragColor=vec4(vC,uAlpha); return; }
      vec3 n=normalize(vN), v=normalize(-vP); bool fr=gl_FrontFacing; if(!fr) n=-n;
      vec3 L=normalize(vec3(-0.35,0.8,0.62)), h=normalize(L+v);
      float st=step(0.5,fract((gl_FragCoord.x+gl_FragCoord.y)/(13.0*uDpr)));
      vec3 c=vC;
      if(uBase>0.5){ c=fr?uInk:mix(uB1,uB2,st); }
      else if(vFx>0.01){ c=mix(c,mix(c,uInk,0.55),st*vFx); }
      float w=smoothstep(-0.55,0.9,dot(n,L));
      vec3 o=c*mix(vec3(0.70,0.65,0.80),vec3(1.02,1.02,1.02),w);
      if(uZebra>0.5){ vec3 r=reflect(-v,n); float z=sin((r.y*0.9+r.x*0.35)*17.0); float a=fwidth((r.y*0.9+r.x*0.35)*17.0); o=mix(uInk,vec3(1.0,0.96,0.98),smoothstep(-a,a,z)); o*=mix(0.82,1.0,w); }
      o+=uGloss*0.42*pow(max(dot(n,h),0.0),48.0);
      o+=uGloss*0.10*pow(1.0-max(dot(n,v),0.0),3.0);
      gl_FragColor=vec4(o,uAlpha);
    }`;
  function mat(o = {}) {
    const p = TD.pal || TD.palette();
    return new T.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS, side: T.DoubleSide, transparent: !!o.alpha, depthWrite: !o.alpha,
      extensions: { derivatives: true },
      uniforms: { uInk: { value: o.ink || p.groove }, uB1: { value: p.back1 }, uB2: { value: p.back2 }, uGloss: { value: o.gloss == null ? 1 : o.gloss }, uBase: { value: o.base ? 1 : 0 }, uZebra: { value: o.zebra ? 1 : 0 }, uDpr: { value: Math.min(2, root.devicePixelRatio || 1) }, uFlat: { value: o.flat ? 1 : 0 }, uAlpha: { value: o.alpha || 1 } },
    });
  }

  // мягкая тень: пятно под объёмной моделью или рамка за плоской сеткой
  const SHADE = `precision highp float; uniform vec3 uC; uniform float uA; uniform vec2 uIn; varying vec2 q;
    void main(){ vec2 d=max(abs(q)-uIn,0.0)/(1.0-uIn); gl_FragColor=vec4(uC,uA*pow(1.0-smoothstep(0.0,1.0,length(d)),1.5)); }`;

  // буфер, который растёт по мере надобности
  class Geo {
    constructor(material, layer) {
      this.g = new T.BufferGeometry(); this.cap = 0; this.icap = 0; this.n = 0; this.i = 0;
      this.mesh = new T.Mesh(this.g, material); this.mesh.frustumCulled = false; this.mesh.layers.set(layer || 0); this.grow(256, 512);
    }
    grow(n, i) {
      if (n > this.cap) {
        this.cap = Math.ceil(n * 1.5);
        this.p = new Float32Array(this.cap * 3); this.no = new Float32Array(this.cap * 3); this.c = new Float32Array(this.cap * 3); this.x = new Float32Array(this.cap);
        for (const [k, a, s] of [['position', this.p, 3], ['normal', this.no, 3], ['aCol', this.c, 3], ['aFx', this.x, 1]]) { const b = new T.BufferAttribute(a, s); b.setUsage(T.DynamicDrawUsage); this.g.setAttribute(k, b); }
      }
      if (i > this.icap) { this.icap = Math.ceil(i * 1.5); this.ix = new Uint32Array(this.icap); this.g.setIndex(new T.BufferAttribute(this.ix, 1)); }
    }
    start(n, i) { if (n > this.cap || i > this.icap) { this.g.dispose(); this.grow(n, i); } this.n = 0; this.i = 0; }
    vert(p, n, c, x) { const k = this.n * 3; this.p[k] = p[0]; this.p[k + 1] = p[1]; this.p[k + 2] = p[2]; this.no[k] = n[0]; this.no[k + 1] = n[1]; this.no[k + 2] = n[2]; this.c[k] = c[0]; this.c[k + 1] = c[1]; this.c[k + 2] = c[2]; this.x[this.n] = x || 0; return this.n++; }
    tri(a, b, c) { this.ix[this.i++] = a; this.ix[this.i++] = b; this.ix[this.i++] = c; }
    end() { for (const k of ['position', 'normal', 'aCol', 'aFx']) this.g.attributes[k].needsUpdate = true; this.g.index.needsUpdate = true; this.g.setDrawRange(0, this.i); }
    free() { this.g.dispose(); this.mesh.material.dispose(); }
  }

  // набор одинаковых тел: точки, отрезки, посыпка
  class Inst {
    constructor(geo, material, max, layer) {
      this.max = max; this.g = geo; this.col = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.fx = new T.InstancedBufferAttribute(new Float32Array(max), 1);
      geo.setAttribute('aCol', this.col); geo.setAttribute('aFx', this.fx);
      this.mesh = new T.InstancedMesh(geo, material, max); this.mesh.frustumCulled = false; this.mesh.layers.set(layer || 0); this.mesh.count = 0; this.n = 0;
    }
    start() { this.n = 0; }
    put(m16, c) { if (this.n >= this.max) return; this.mesh.instanceMatrix.array.set(m16, this.n * 16); this.col.array.set(c, this.n * 3); this.n++; }
    end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.col.needsUpdate = true; }
    free() { this.g.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
  }
  const M4 = new Float32Array(16);
  const ballM = (p, r) => { M4.fill(0); M4[0] = M4[5] = M4[10] = r; M4[12] = p[0]; M4[13] = p[1]; M4[14] = p[2]; M4[15] = 1; return M4; };
  const rodM = (a, b, r) => {
    const d = V.sub(b, a), l = V.len(d) || 1e-6, y = V.mul(d, 1 / l), s = Math.abs(y[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], x = V.norm(V.cross(y, s)), z = V.cross(x, y);
    M4.set([x[0] * r, x[1] * r, x[2] * r, 0, d[0], d[1], d[2], 0, z[0] * r, z[1] * r, z[2] * r, 0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1]); return M4;
  };

  // ---------- вид одной сетки ----------
  class MeshView {
    constructor(m, opt = {}) {
      this.opt = opt; this.won = null; this.wonT = 0; this.scene = new T.Scene();
      const P = TD.pal || TD.palette();
      this.tiles = new Geo(mat(opt.tiles ? { gloss: 0.7 } : { gloss: 0, ink: P.hatch }), 0); this.base = new Geo(mat({ base: 1, gloss: 0, ink: opt.tiles ? P.groove : P.under }), 0); this.sm = new Geo(mat({ zebra: opt.zebra, ink: P.zebra, gloss: opt.zebra ? 1 : 0.55 }), 1);
      this.dots = new Inst(new T.IcosahedronGeometry(1, 2), mat(), 3000, 0);
      this.rods = new Inst(new T.CylinderGeometry(1, 1, 1, 8), mat({ flat: 1 }), 5000, 0);
      this.cage = new Inst(new T.CylinderGeometry(1, 1, 1, 5), mat({ flat: 1 }), 9000, 1);
      this.over = new Geo(mat({ flat: 1, alpha: 0.26 }), 0); this.ghost = new Geo(mat({ alpha: 0.8, gloss: 0.7 }), 0); this.ghost.mesh.material.side = T.FrontSide;
      this.over.mesh.renderOrder = 3; this.ghost.mesh.renderOrder = 2;
      this.crumbs = new Inst(new T.CapsuleGeometry(0.5, 1.5, 3, 6), mat(), 220, 0); this.crumbs.mesh.layers.enable(1);
      this.shade = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uC: { value: P.shade }, uA: { value: 0 }, uIn: { value: new T.Vector2(0, 0) } }, vertexShader: 'varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: SHADE }));
      this.shade.renderOrder = -1; this.shade.frustumCulled = false; this.shade.layers.enable(1); this.scene.add(this.shade);
      for (const k of ['tiles', 'base', 'sm', 'dots', 'rods', 'cage', 'over', 'ghost', 'crumbs']) this.scene.add(this[k].mesh);
      this.vs = new Map(); this.fs = new Map(); this.waves = []; this.parts = [];
      this.hi = this.blank(); this.time = 0; this.smooth = { x: opt.smooth ? 1 : 0, v: 0, to: opt.smooth ? 1 : 0 }; this.bend = { x: 0, v: 0, to: 0 };
      this.busy = 1; this.pxu = 0.0009; this.setMesh(m, true);
    }
    blank() { return { v: new Map(), e: [], f: new Map(), lines: [], dots: [] }; }
    free() { for (const k of ['tiles', 'base', 'sm', 'dots', 'rods', 'cage', 'over', 'ghost', 'crumbs']) this[k].free(); this.shade.geometry.dispose(); this.shade.material.dispose(); }
    ground(up, flat, tilt) {
      const s = this.shade, u = s.material.uniforms, h = this.half, m = this.mid, k = this.unit;
      if (this.opt.deform || this.opt.swing || (flat && this.full < 0.6)) { u.uA.value = 0; return; } // гнётся или почти пустая: тень соврала бы о форме
      if (flat) { const a = h[0] + k * 0.7, b = h[1] + k * 0.7; s.scale.set(a, b, 1); s.position.set(m[0] + k * 0.1, m[1] - k * 0.28, m[2] - k * 0.35); u.uIn.value.set((h[0] - k * 0.25) / a, (h[1] - k * 0.25) / b); u.uA.value = 0.34; return; }
      const z = up === 'z', a = Math.max(h[0], h[z ? 1 : 2] * 0.7), b = Math.max(h[z ? 1 : 2], h[0] * 0.7), low = this.rad * 0.03;
      s.scale.set(a * 1.75, b * 1.75, 1); s.rotation.x = z ? 0 : -Math.PI / 2; u.uA.value = 0.62 * Math.max(0, Math.min(1, tilt * 2.4));
      if (z) s.position.set(m[0] + a * 0.12, m[1] - b * 0.06, m[2] - h[2] - low); else s.position.set(m[0] + a * 0.12, m[1] - h[1] - low, m[2] + b * 0.06);
    }

    setMesh(m, fresh) {
      this.m = m;
      if (fresh) {
        this.vs.clear(); this.fs.clear();
        const P = [...m.v.values()], mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
        for (const p of P) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); }
        this.mid = V.lerp(mn, mx, 0.5); this.half = V.mul(V.sub(mx, mn), 0.5); this.rad = Math.max(...P.map((p) => V.dist(p, this.mid)));
        this.full = [...m.f.values()].reduce((s, L) => s + L.reduce((a, v, i) => { const p = m.v.get(v), q = m.v.get(L[(i + 1) % L.length]); return a + (p[0] * q[1] - q[0] * p[1]) / 2; }, 0), 0) / (4 * this.half[0] * this.half[1] || 1);
        const L = [...m.t.E.values()].map((e) => V.dist(m.v.get(e.a), m.v.get(e.b))).sort((a, b) => a - b);
        this.unit = this.opt.unit || Math.min(L[Math.floor(L.length / 2)] || 1, this.rad * 0.5, 1.15);
      }
      this.lastT = null; this.busy = 1.2;
    }
    wave(p, amp = 1) { if (!TD.calm()) this.waves.push({ p, t: 0, a: amp }); if (this.waves.length > 7) this.waves.shift(); this.busy = 1.6; }
    // новые грани выскакивают волной от точки
    popFrom(p) { this.pop = p; }

    // кеш, который нужен только при смене топологии
    refresh() {
      const m = this.m; this.lastT = m.t;
      this.vn = new Map(); for (const v of m.v.keys()) this.vn.set(v, m.vnormal(v));
      const fresh = [];
      for (const f of m.f.keys()) if (!this.fs.has(f)) fresh.push(f);
      const old = [...this.fs.values()];
      for (const f of fresh) {
        const c = m.center(f); let near = null, d = Infinity;
        for (const s of old) { const q = V.dist(s.ctr, c); if (q < d) { d = q; near = s; } }
        const lag = this.pop ? Math.min(0.35, V.dist(this.pop, c) * 0.06) : 0;
        this.fs.set(f, { c: near ? near.c.slice() : null, lift: { x: near ? 0.35 : TD.calm() ? 1 : 0, v: 0 }, press: 0, fx: 0, ctr: c, lag: near ? lag : Math.min(0.5, V.dist(this.mid, c) * 0.05) });
      }
      for (const f of [...this.fs.keys()]) if (!m.f.has(f)) this.fs.delete(f);
      this.pop = null;
      this.kind = new Map();
      for (const [f, L] of m.f) this.kind.set(f, m.ctx.has(f) ? 'ctx' : L.length === 4 ? 'quad' : L.length === 3 ? 'tri' : 'ngon');
      this.pole = new Map(); for (const v of m.v.keys()) { const n = TD.pole(m, v); if (n && (!this.opt.poleOk || this.opt.poleOk(m, v, n))) this.pole.set(v, n); }
      this.used = new Set(); for (const [f, L] of m.f) if (!m.ctx.has(f)) L.forEach((v) => this.used.add(v));
      this.smDirty = true; if (this.guide) this.setGuide(this.guide);
    }

    at(v) { return this.pos.get(v) || this.m.v.get(v); }

    step(dt) {
      const m = this.m, calm = TD.calm(), opt = this.opt, P = TD.pal; this.time += dt;
      if (this.won != null) { this.wonT += dt; if (this.wonT < 2) this.busy = Math.max(this.busy, 0.3); }
      if (m.t !== this.lastT) { this.refresh(); this.busy = Math.max(this.busy, 1); }
      // вершины на пружинах
      const pos = (this.pos = new Map());
      let moving = 0; const sub = Math.max(1, Math.ceil(dt / 0.007)), hs = dt / sub;
      for (const [id, p] of m.v) {
        let s = this.vs.get(id);
        if (!s) { s = { x: p.slice(), v: [0, 0, 0], s: { x: 0, v: 0 } }; this.vs.set(id, s); }
        const stiff = this.held === id ? 900 : 260, damp = this.held === id ? 60 : 19;
        for (let i = 0; i < 3; i++) {
          if (calm) { s.x[i] = p[i]; continue; }
          for (let q = 0; q < sub; q++) { s.v[i] += (stiff * (p[i] - s.x[i]) - damp * s.v[i]) * hs; s.x[i] += s.v[i] * hs; }
          moving += Math.abs(s.v[i]);
        }
        pos.set(id, s.x.slice());
      }
      for (const id of [...this.vs.keys()]) if (!m.v.has(id)) this.vs.delete(id);
      // волны
      if (this.waves.length) {
        for (const w of this.waves) w.t += dt;
        this.waves = this.waves.filter((w) => w.t < 1.5);
        for (const [id, p] of pos) {
          let k = 0;
          for (const w of this.waves) { const d = V.dist(m.v.get(id), w.p) / this.unit, q = w.t - d * 0.055; if (q > 0) k += w.a * Math.exp(-q * 5.5) * Math.exp(-d * 0.22) * Math.sin(q * 21); }
          const n = this.vn.get(id) || [0, 0, 1]; pos.set(id, V.add(p, V.mul(n, k * this.unit * 0.13)));
        }
        moving += 1;
      }
      // сгиб
      const swing = opt.swing ? (calm ? 1 : 0.5 - 0.5 * Math.cos(this.time * 1.7)) : TD.spring(this.bend, this.bend.to, 120, 11, dt);
      this.bendNow = swing;
      if (opt.deform) { for (const [id, p] of pos) pos.set(id, opt.deform(p, swing)); if (opt.swing || Math.abs(this.bend.v) > 0.001) moving += 1; }

      if (opt.tiles) this.drawTiles(dt, pos); else this.drawFaces(dt, pos);
      this.drawMarks(dt, pos);
      TD.spring(this.smooth, this.smooth.to, 90, 13, dt);
      if (calm) this.smooth.x = this.smooth.to;
      if (Math.abs(this.smooth.v) > 0.002) moving += 1;
      if (opt.pip || this.smooth.x > 0.002 || this.smooth.to) this.drawSmooth(pos);
      if (opt.candy) { this.crumbs.start(); for (const [a, b, c, r] of opt.candy()) this.crumbs.put(rodM(a, b, r), P[c]); this.crumbs.end(); }
      else if (this.parts.length) { this.drawCrumbs(dt); moving += 1; } else if (this.crumbs.mesh.count) { this.crumbs.start(); this.crumbs.end(); }
      if (moving > 0.01 || opt.swing) this.busy = Math.max(this.busy, 0.3);
      this.busy -= dt;
    }

    // цвет, нажатие и пружина одной грани
    faceState(f, dt, k1, rest) {
      const P = TD.pal, opt = this.opt, s = this.fs.get(f), kind = this.kind.get(f), hot = this.hi.f.get(f);
      let want = opt.color ? opt.color(f, kind, s) : kind === 'ctx' ? P.ctx : opt.plain ? P.neutral : P[kind];
      if (this.won != null && kind !== 'ctx') { const d = V.dist(s.ctr, this.won) * 0.07; if (this.wonT > d) { want = P.glaze; if (!s.won) { s.won = 1; s.lift.v += opt.tiles ? 9 : -9; } } }
      if (opt.tint && kind !== 'ctx') want = opt.tint(s.ctr, want);
      if (hot && hot.c) want = V.lerp(want, hot.c, hot.k == null ? 0.75 : hot.k);
      if (!s.c) s.c = want.slice(); else s.c = V.lerp(s.c, want, k1);
      if (s.lag > 0) s.lag -= dt;
      const goal = kind === 'ctx' ? rest : (hot ? hot.h == null ? 0.72 : hot.h : 1) - s.press * 0.75;
      s.press *= Math.exp(-dt * 5);
      if (TD.calm()) s.lift.x = goal; else if (s.lag <= 0) { TD.spring(s.lift, goal, 340, 15, dt); if (Math.abs(s.lift.v) > 0.03) this.busy = Math.max(this.busy, 0.3); }
      s.fx += ((opt.badFaces && opt.badFaces.has(f) ? 1 : 0) - s.fx) * k1;
      return s;
    }

    // плоская сетка. В покое грань занимает весь многоугольник, а от нажатия и при появлении на миг сжимается внутрь
    drawFaces(dt, pos) {
      const m = this.m, u = this.unit, G = this.tiles, B = this.base, U = TD.pal.under, k1 = 1 - Math.exp(-dt * 11);
      let nv = 0, ni = 0; for (const L of m.f.values()) { nv += L.length + 1; ni += 3 * L.length; } G.start(nv, ni); B.start(nv, ni);
      for (const [f, L] of m.f) {
        const n = L.length, Q = L.map((v) => pos.get(v)), N = polyNormal(Q), s = this.faceState(f, dt, k1, 1), low = V.mul(N, -0.006 * u);
        let minE = Infinity, convex = true; for (let i = 0; i < n; i++) minE = Math.min(minE, V.dist(Q[i], Q[(i + 1) % n]));
        const g = Math.min(u * 0.5, minE) * 0.3 * Math.max(0, Math.min(1, 1 - s.lift.x)), T = [];
        for (let i = 0; i < n; i++) {
          const a = Q[(i + n - 1) % n], c = Q[i], b = Q[(i + 1) % n], n1 = V.norm(V.cross(N, V.sub(c, a))), n2 = V.norm(V.cross(N, V.sub(b, c)));
          if (V.dot(V.cross(V.sub(c, a), V.sub(b, c)), N) < -1e-6) convex = false;
          if (g < 1e-4 * u) { T.push(c); continue; } let q = V.add(n1, n2); q = V.len(q) < 1e-4 ? n1 : V.norm(q); T.push(V.add(c, V.mul(q, g / Math.max(0.4, V.dot(q, n1)))));
        }
        const ctr = (P) => V.mul(P.reduce((x, y) => V.add(x, y), [0, 0, 0]), 1 / n);
        for (const [geo, P, off, col, fx] of [[G, T, [0, 0, 0], s.c, s.fx], [B, Q, low, U, 0]]) {
          const ix = P.map((p) => geo.vert(V.add(p, off), N, col, fx));
          if (convex) { const o = geo.vert(V.add(ctr(P), off), N, col, fx); for (let i = 0; i < n; i++) geo.tri(o, ix[i], ix[(i + 1) % n]); }
          else for (const [a, b, c] of earcut(Q, N)) geo.tri(ix[a], ix[b], ix[c]);
        }
      }
      G.end(); B.end();
    }

    drawTiles(dt, pos) {
      const m = this.m, P = TD.pal, opt = this.opt, u = this.unit, G = this.tiles, B = this.base;
      let nv = 0, ni = 0; for (const L of m.f.values()) { nv += 2 * L.length + 1; ni += 9 * L.length; }
      G.start(nv, ni); B.start(nv, ni);
      const k1 = 1 - Math.exp(-dt * 11);
      for (const [f, L] of m.f) {
        const n = L.length, Q = L.map((v) => pos.get(v)), N = polyNormal(Q), s = this.faceState(f, dt, k1, 0.6);
        let minE = Infinity; for (let i = 0; i < n; i++) minE = Math.min(minE, V.dist(Q[i], Q[(i + 1) % n]));
        const g = Math.min(u * 0.022, minE * 0.1), h = Math.min(u * 0.12, minE * 0.34) * Math.max(0.05, s.lift.x), slope = Math.min(u * 0.05, minE * 0.13);
        const col = s.c, inner = [], top = [], bot = []; let ctr = [0, 0, 0], convex = true;
        for (let i = 0; i < n; i++) {
          const a = Q[(i + n - 1) % n], c = Q[i], b = Q[(i + 1) % n], n1 = V.norm(V.cross(N, V.sub(c, a))), n2 = V.norm(V.cross(N, V.sub(b, c)));
          let q = V.add(n1, n2); q = V.len(q) < 1e-4 ? n1 : V.norm(q);
          if (V.dot(V.cross(V.sub(c, a), V.sub(b, c)), N) < -1e-6) convex = false;
          const k = 1 / Math.max(0.4, V.dot(q, n1)); inner.push([c, q, k]);
        }
        for (const [c, q, k] of inner) {
          const out = V.mul(q, -1), t = V.add(V.add(c, V.mul(q, (g + slope) * k)), V.mul(N, h)), b = V.add(V.add(c, V.mul(q, g * k)), V.mul(N, -0.012 * u));
          top.push(G.vert(t, V.norm(V.add(N, V.mul(out, 0.42))), col, s.fx)); bot.push(G.vert(b, V.norm(V.add(V.mul(N, 0.25), out)), col, s.fx)); ctr = V.add(ctr, t);
        }
        if (convex) { const c = G.vert(V.mul(ctr, 1 / n), N, col, s.fx); for (let i = 0; i < n; i++) G.tri(c, top[i], top[(i + 1) % n]); }
        else for (const [a, b, c] of earcut(Q, N)) G.tri(top[a], top[b], top[c]);
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; G.tri(bot[i], bot[j], top[j]); G.tri(bot[i], top[j], top[i]); }
        const bi = Q.map((q) => B.vert(q, N, P.groove, 0));
        // подложка повторяет веер плитки, иначе на скрученной грани она вылезет наружу
        if (convex) { const o = B.vert(V.add(V.mul(Q.reduce((a, q) => V.add(a, q), [0, 0, 0]), 1 / n), V.mul(N, -0.015 * u)), N, P.groove, 0); for (let i = 0; i < n; i++) B.tri(o, bi[i], bi[(i + 1) % n]); }
        else for (const [a, b, c] of earcut(Q, N)) B.tri(bi[a], bi[b], bi[c]);
      }
      G.end(); B.end();
    }

    lifted(v, k = 0.02) { const n = this.vn.get(v) || [0, 0, 1]; return V.add(this.pos.get(v), V.mul(n, this.unit * k)); }

    drawMarks(dt, pos) {
      const m = this.m, P = TD.pal, u = this.unit, D = this.dots, R = this.rods, hi = this.hi, opt = this.opt, du = Math.min(u, this.rad * 0.31);
      const px = (p) => this.pxu * V.dist(p, this.camPos || [0, 0, 10]), size = (p) => Math.min(du, 56 * px(p));
      D.start(); R.start();
      const rod = (a, b, c, r) => R.put(rodM(a, b, r * (opt.tiles ? u : size(V.lerp(a, b, 0.5)))), c);
      const dash = opt.stitches ? (e) => e.f.length === 1 && m.lock.has(e.a) && m.lock.has(e.b) : () => false;
      if (!opt.tiles) for (const e of m.t.E.values()) {
        const a = pos.get(e.a), b = pos.get(e.b), w = Math.min(1.25 * px(V.lerp(a, b, 0.5)), 0.04 * u), c = e.f.length && e.f.every((f) => m.ctx.has(f)) ? P.edge2 : P.ink;
        if (!dash(e)) { R.put(rodM(a, b, w), c); continue; }
        const k = Math.max(2, Math.round(V.dist(a, b) / u / 0.2)); for (let i = 0; i < k; i++) R.put(rodM(V.lerp(a, b, (i + 0.2) / k), V.lerp(a, b, (i + 0.8) / k), w * 1.25), P.ink);
      }
      if (!opt.bare) for (const [v] of m.v) {
        const s = this.vs.get(v), loose = !m.t.vf.get(v).length;
        if (!this.used.has(v) && !loose && !hi.v.has(v) && !(opt.showBorder && m.isBorder(v))) continue;
        const h = hi.v.get(v), pn = opt.showPoles && !(this.won != null) ? this.pole.get(v) : 0;
        let r = m.lock.has(v) ? 0.062 : 0.088, c = m.lock.has(v) ? P.pin : P.vert;
        if (pn) { r = 0.165; c = pn === 3 ? P.p3 : pn === 5 ? P.p5 : P.p6; }
        if (h) { r = Math.max(r, h.r || 0.13); c = h.c || c; }
        if (TD.calm()) s.s.x = r; else TD.spring(s.s, r, 420, 17, dt);
        if (Math.abs(s.s.v) > 0.01) this.busy = Math.max(this.busy, 0.25);
        const q = this.lifted(v); D.put(ballM(q, Math.max(0.005, s.s.x) * size(q)), c);
      }
      for (const [p, c, r] of hi.dots) D.put(ballM(p, (r || 0.09) * size(p)), c);
      for (const k of m.marks) { const [a, b] = ekSplit(k); if (pos.has(a) && pos.has(b)) rod(this.lifted(a), this.lifted(b), P.bad, 0.06); }
      for (const [k, c, r] of hi.e) { const [a, b] = ekSplit(k); if (pos.has(a) && pos.has(b)) rod(this.lifted(a), this.lifted(b), c, r || 0.05); }
      for (const [a, b, c, r] of hi.lines) rod(a, b, c, r || 0.04);
      if (opt.lines) for (const [a, b, c, r] of opt.lines) rod(a, b, P[c], r);
      D.end(); R.end();
    }

    drawSmooth(pos) {
      const m = this.m, G = this.sm, P = TD.pal, u = this.unit;
      const lv = m.f.size < 70 ? 3 : 2; let sig = m.f.size + this.smooth.x * 7;
      for (const [v, p] of pos) sig += (p[0] * 1.37 + p[1] * 2.11 + p[2] * 3.7) * (1 + (v % 17));
      if (!this.smDirty && Math.abs(sig - this.smSig) < 1e-5) return; this.smSig = sig; this.smDirty = false; // ничего не сдвинулось
      const src = m.clone(); for (const [v, p] of pos) src.v.set(v, p); src.touch();
      const S = TD.subdivide(src, lv), n = S.P.length, s = this.opt.pip && this.smooth.to === 0 && this.smooth.x < 0.01 ? 1 : this.smooth.x;
      const X = S.P.map((p, i) => V.lerp(S.Q[i], p, s)), N = X.map(() => [0, 0, 0]);
      for (const L of S.F) { const nn = V.cross(V.sub(X[L[2]], X[L[0]]), V.sub(X[L[3]], X[L[1]])); for (const i of L) { N[i][0] += nn[0]; N[i][1] += nn[1]; N[i][2] += nn[2]; } }
      G.start(n, S.F.length * 6); const col = this.opt.zebra ? P.quad : P.clay;
      for (let i = 0; i < n; i++) G.vert(X[i], V.norm(N[i]), col, 0);
      S.F.forEach((L) => { G.tri(L[0], L[1], L[2]); G.tri(L[0], L[2], L[3]); });
      G.end();
      const C = this.cage; C.start();
      if (!this.opt.zebra) { // линии исходной сетки, лёгшие на гладкую поверхность
        const up = (i) => V.add(X[i], V.mul(V.norm(N[i]), 0.004 * u)); for (const [a, b] of S.W) C.put(rodM(up(a), up(b), 0.008 * u), P.wire);
      }
      C.end();
    }

    sprinkle(p, n = 130) {
      if (TD.calm()) return;
      const P = TD.pal, cs = [P.tri, P.vert, P.ngon, P.pink, P.glaze, P.good], r = this.rad;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, q = Math.random();
        this.parts.push({ p: V.add(p, [(Math.random() - 0.5) * r * 0.5, (Math.random() - 0.5) * r * 0.5, 0]), v: [Math.cos(a) * r * (0.4 + q * 1.6), Math.sin(a) * r * (0.4 + q * 1.6), r * (0.5 + Math.random() * 1.3)], d: V.norm([Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5]), w: [Math.random() * 9 - 4.5, Math.random() * 9 - 4.5], c: cs[i % cs.length], t: 0, l: 1.3 + Math.random() * 1.1 });
      }
    }
    drawCrumbs(dt) {
      const C = this.crumbs, r = this.rad; C.start(); const dn = this.down || [0, -1, 0];
      this.parts = this.parts.filter((q) => (q.t += dt) < q.l);
      for (const q of this.parts) {
        q.v = V.add(V.mul(q.v, 1 - 1.3 * dt), V.mul(dn, 4.2 * r * dt)); q.p = V.add(q.p, V.mul(q.v, dt));
        const c = Math.cos(q.w[0] * dt), s = Math.sin(q.w[0] * dt); q.d = V.norm([q.d[0] * c - q.d[1] * s, q.d[0] * s + q.d[1] * c, q.d[2] + q.w[1] * dt * 0.4]);
        const k = r * 0.021 * Math.min(1, (q.l - q.t) * 4), a = V.sub(q.p, V.mul(q.d, k)), b = V.add(q.p, V.mul(q.d, k)); C.put(rodM(a, b, k), q.c);
      }
      C.end();
    }

    // тема сменилась: перекрасить то, что посчитано заранее
    repaint() { this.smDirty = true; if (this.zoned) this.zones(this.zoned); if (this.guide) this.setGuide(this.guide); this.busy = 1.2; }
    // полупрозрачные зоны на плоскости
    zones(list) {
      this.zoned = list;
      const G = this.over, P = TD.pal, z = this.unit * 0.012; G.start(1200, 3000); const N = [0, 0, 1];
      for (const q of list || []) {
        const c = P[q.kind];
        if (q.rect) { const [x0, y0, x1, y1] = q.rect, i = [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]].map((p) => G.vert(p, N, c)); G.tri(i[0], i[1], i[2]); G.tri(i[0], i[2], i[3]); }
        if (q.ring) { const [x, y, a, b] = q.ring, n = 72, id = []; for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2; id.push([G.vert([x + a * Math.cos(t), y + a * Math.sin(t), -0.05], N, c), G.vert([x + b * Math.cos(t), y + b * Math.sin(t), -0.05], N, c)]); } for (let i = 0; i < n; i++) { G.tri(id[i][0], id[i][1], id[i + 1][1]); G.tri(id[i][0], id[i + 1][1], id[i + 1][0]); } }
      }
      G.end();
    }
    // форма-подложка для ретопа
    setGuide(g) {
      const G = this.ghost; this.guide = g; this.guideTris = g ? TD.trisOf(g) : null; if (!g) { G.start(0, 0); G.end(); return; }
      G.start(g.v.size, g.f.size * 6); const ix = new Map(); for (const [v, p] of g.v) ix.set(v, G.vert(V.mul(p, 0.985), g.vnormal(v), TD.pal.guide));
      // под готовыми гранями подложку прячем, чтобы она не протыкала плитки
      const T = TD.trisOf(this.m), o = [0, 0, 0];
      for (const [f, L] of g.f) { const c = g.center(f), r = { o, d: V.norm(c) }; if (T.some(([a, b, e]) => TD.rayTri(r, a, b, e))) continue; for (const [a, b, c2] of earcut(L.map((v) => g.v.get(v)))) G.tri(ix.get(L[a]), ix.get(L[b]), ix.get(L[c2])); }
      G.end();
    }
  }

  // ---------- камера: вращение с инерцией ----------
  class Orbit {
    constructor(o = {}) {
      this.cam = new T.PerspectiveCamera(o.fov || 27, 1, 0.05, 200); this.flat = !!o.flat; this.up = o.flat ? 'y' : o.up || 'z';
      const d = o.flat ? [0, -0.3, 1] : o.view || [0.8, -1.3, 0.8], l = Math.hypot(...d);
      if (this.up === 'z') { this.yaw = Math.atan2(d[0], -d[1]); this.pitch = Math.asin(d[2] / l); } else { this.yaw = Math.atan2(d[0], d[2]); this.pitch = Math.asin(d[1] / l); }
      this.home = [this.yaw, this.pitch]; this.vy = 0; this.vp = 0; this.zoom = 1; this.zoomTo = 1; this.pan = [0, 0]; this.drag = false; this.spin = o.spin || 0; this.roll = o.flat ? o.roll || 0 : 0; // четверти оборота для режима повтора
    }
    // плавно повернуться так, чтобы направление d смотрело на зрителя
    look(d) { const l = V.len(d); if (this.flat || l < 1e-6) return; d = V.mul(d, 1 / l); const z = this.up === 'z', w = z ? Math.atan2(d[0], -d[1]) : Math.atan2(d[0], d[2]), up = z ? d[2] : d[1], tau = Math.PI * 2; let a = Math.abs(up) > 0.97 ? 0 : w - this.yaw; a -= Math.round(a / tau) * tau; this.vy = this.vp = 0; this.to = [this.yaw + a, Math.max(-1.1, Math.min(1.1, Math.asin(up)))]; }
    turn(dx, dy, dt = 0.016) { const k = this.flat ? 0.0028 : 0.0085; this.yaw -= dx * k; this.pitch += dy * k * (this.flat ? 1 : 1); this.vy = (-dx * k) / Math.max(dt, 0.008); this.vp = (dy * k) / Math.max(dt, 0.008); }
    step(dt, mv, aspect) {
      if (!this.drag) {
        if (this.flat) { // плоская сетка качается и возвращается
          for (const [a, v, h] of [['yaw', 'vy', 0], ['pitch', 'vp', 1]]) { this[v] += (90 * (this.home[h] - this[a]) - 9 * this[v]) * dt; this[a] += this[v] * dt; }
        } else { this.yaw += (this.vy + this.spin) * dt; this.pitch += this.vp * dt; const k = Math.exp(-dt * 3.2); this.vy *= k; this.vp *= k; }
      }
      if (this.to) { if (this.drag) this.to = null; else { const k = 1 - Math.exp(-dt * 6), a = this.to[0] - this.yaw, b = this.to[1] - this.pitch; this.yaw += a * k; this.pitch += b * k; if (Math.abs(a) + Math.abs(b) < 0.004) this.to = null; } }
      const lim = this.flat ? 0.9 : 1.48; this.pitch = Math.max(-lim, Math.min(lim, this.pitch));
      const ez = 1 - Math.exp(-dt * 12); this.zoom += (this.zoomTo - this.zoom) * ez; if (this.focusTo) this.focus = V.lerp(this.focus || mv.mid, this.focusTo, ez);
      const c = this.cam; if (Math.abs(c.aspect - aspect) > 1e-4) { c.aspect = aspect; }
      const t = Math.tan((c.fov * Math.PI) / 360), h = this.roll % 2 ? [mv.half[1], mv.half[0]] : mv.half, rot = (p) => { for (let i = 0; i < this.roll; i++) p = [-p[1], p[0], p[2]]; return p; };
      const dist = (this.flat ? Math.max(h[1] / t, h[0] / (t * aspect)) * 1.13 + mv.unit : (mv.rad / Math.sin(Math.atan(t * Math.min(1, aspect)))) * (mv.opt.margin || 1.14)) / this.zoom;
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      const d = this.up === 'z' ? [cp * sy, -cp * cy, sp] : rot([cp * sy, sp, cp * cy]), up = this.up === 'z' ? [0, 0, 1] : rot([0, 1, 0]), m = this.focus || mv.mid;
      c.position.set(m[0] + d[0] * dist, m[1] + d[1] * dist, m[2] + d[2] * dist); c.up.set(up[0], up[1], up[2]); c.lookAt(m[0], m[1], m[2]);
      c.near = Math.max(0.02, dist - mv.rad * 3); c.far = dist + mv.rad * 5; c.updateProjectionMatrix(); c.updateMatrixWorld(); this.dir = d; this.dist = dist;
      mv.ground(this.up, this.flat, sp); mv.down = V.mul(up, -1); mv.camPos = [c.position.x, c.position.y, c.position.z];
    }
    get moving() { return this.drag || !!this.to || Math.abs(this.vy) + Math.abs(this.vp) > 0.004 || this.spin || Math.abs(this.zoom - this.zoomTo) > 0.001 || (this.flat && Math.abs(this.yaw - this.home[0]) + Math.abs(this.pitch - this.home[1]) > 0.0005); }
  }

  // ---------- сцена: один холст, несколько окон ----------
  class Stage {
    constructor(canvas) {
      this.el = canvas; this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      this.r.setClearColor(0, 0); this.r.setScissorTest(true); this.r.autoClear = false; this.wins = []; this.last = 0; this.on = false; this.raf = 0; this.tick = this.tick.bind(this);
      canvas.addEventListener('webglcontextrestored', () => { this.r.setClearColor(0, 0); this.r.setScissorTest(true); this.w = 0; this.dirty = true; }); // видеокарта сбросила картинку: рисуем заново
    }
    clear() { for (const w of this.wins) if (w.own !== false) w.mv.free(); this.wins = []; this.dirty = true; }
    add(w) { this.wins.push(w); this.dirty = true; return w; }
    // цикл кадров всегда один: стоп и старт при смене страницы идут подряд, и без отмены старый кадр ожил бы рядом с новым
    start() { if (this.on) return; this.on = true; this.last = performance.now(); cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.tick); }
    stop() { this.on = false; cancelAnimationFrame(this.raf); }
    size() {
      const b = this.el.getBoundingClientRect(), d = Math.min(2, root.devicePixelRatio || 1);
      if (b.width !== this.w || b.height !== this.h || d !== this.d) { this.w = b.width; this.h = b.height; this.d = d; this.r.setPixelRatio(d); this.r.setSize(b.width, b.height, false); this.dirty = true; }
      this.box = b; return b;
    }
    tick(t) {
      if (!this.on) return; this.raf = requestAnimationFrame(this.tick);
      if (document.hidden) { this.last = t; return; }
      let dt = Math.min(0.05, (t - this.last) / 1000); this.last = t; const b = this.size(); if (!b.width || !b.height) return;
      if (b.bottom < 0 || b.top > innerHeight) return;
      let live = this.dirty; for (const w of this.wins) if (w.orbit.moving || w.mv.busy > 0 || (w.alive && w.alive())) live = true;
      if (!live) return; this.dirty = false; this.draw(dt);
      if (this.after) this.after();
    }
    draw(dt) {
      const b = this.box || this.size(), r = this.r, done = new Set();
      r.setScissor(0, 0, b.width, b.height); r.setViewport(0, 0, b.width, b.height); r.clear();
      for (const w of this.wins) {
        const q = w.rect ? w.rect(b) : { x: 0, y: 0, w: b.width, h: b.height }; if (q.w < 4 || q.h < 4) continue; w.at = q;
        const first = !done.has(w.mv); if (w.before) w.before(dt);
        // окно шире рамки: модель вписана в рамку, но тень и приближённая сетка у её края не обрезаются
        const fr = w.frame ? w.frame(b) : q; w.orbit.cam.view = w.frame ? { enabled: true, fullWidth: fr.w, fullHeight: fr.h, offsetX: q.x - fr.x, offsetY: q.y - fr.y, width: q.w, height: q.h } : null;
        w.orbit.step(dt, w.mv, fr.w / fr.h); if (first) w.mv.pxu = (2 * Math.tan((w.orbit.cam.fov * Math.PI) / 360)) / fr.h;
        if (first) { w.mv.step(dt); done.add(w.mv); }
        if (w.wipe) { // стираем под карточкой ровно её форму, вместе со скруглением
          const z = w.wipe(b), y = Math.round(b.height) - z.y - z.h; r.setScissor(z.x, y + z.r, z.w, z.h - 2 * z.r); r.clear();
          for (let i = 0; i < z.r; i += 2) { const k = z.r - Math.sqrt(z.r * z.r - (z.r - i - 1) ** 2); for (const q of [y + i, y + z.h - i - 2]) { r.setScissor(z.x + k, q, z.w - 2 * k, 2); r.clear(); } }
        }
        r.setScissor(q.x, b.height - q.y - q.h, q.w, q.h); r.setViewport(q.x, b.height - q.y - q.h, q.w, q.h);
        w.orbit.cam.layers.set(w.layer != null ? w.layer : w.mv.smooth.x > 0.02 || w.mv.smooth.to ? 1 : 0); r.render(w.mv.scene, w.orbit.cam);
      }
    }
  }

  // проекция и луч для выбора мышью
  const tv = new T.Vector3();
  TD.project = function (w, p) { tv.set(p[0], p[1], p[2]).applyMatrix4(w.orbit.cam.matrixWorldInverse); const z = -tv.z; tv.applyMatrix4(w.orbit.cam.projectionMatrix); return [w.at.x + ((tv.x + 1) / 2) * w.at.w, w.at.y + ((1 - tv.y) / 2) * w.at.h, z]; };
  TD.ray = function (w, x, y) { const c = w.orbit.cam; tv.set(((x - w.at.x) / w.at.w) * 2 - 1, 1 - ((y - w.at.y) / w.at.h) * 2, 0.5).unproject(c); const o = [c.position.x, c.position.y, c.position.z]; return { o, d: V.norm(V.sub([tv.x, tv.y, tv.z], o)) }; };
  TD.rayTri = function (r, a, b, c) {
    const e1 = V.sub(b, a), e2 = V.sub(c, a), p = V.cross(r.d, e2), det = V.dot(e1, p); if (Math.abs(det) < 1e-10) return null;
    const s = V.sub(r.o, a), u = V.dot(s, p) / det; if (u < -1e-6 || u > 1 + 1e-6) return null;
    const q = V.cross(s, e1), v = V.dot(r.d, q) / det; if (v < -1e-6 || u + v > 1 + 1e-6) return null;
    const t = V.dot(e2, q) / det; return t > 1e-4 ? { t, front: det > 0 } : null;
  };

  Object.assign(TD, { MeshView, Orbit, Stage, hex });
})(window);
