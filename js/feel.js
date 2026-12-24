// Топодром: звук, вибрация, пружины. Всё синтезируется на месте, без файлов.
(function (root) {
  const TD = (root.TD = root.TD || {});
  const calm = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  TD.calm = calm;

  const S = (TD.sound = { on: true, ac: null, out: null, last: 0, combo: 0 });
  const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
  const hz = (n) => 392 * Math.pow(2, n / 12);

  S.unlock = function () {
    if (!S.on || S.ac) { if (S.ac && S.ac.state === 'suspended') S.ac.resume().catch(() => {}); return; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    try {
      S.ac = new AC();
      const c = S.ac.createDynamicsCompressor(); S.out = S.ac.createGain(); S.out.gain.value = 0.5;
      S.out.connect(c); c.connect(S.ac.destination);
      const n = S.ac.createBuffer(1, S.ac.sampleRate * 0.4, S.ac.sampleRate), d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      S.noise = n;
    } catch (e) { S.ac = null; }
  };
  const tone = (f0, f1, dur, vol, type = 'sine', at = 0) => {
    const a = S.ac, t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(S.out); o.start(t); o.stop(t + dur + 0.02);
  };
  const hiss = (freq, q, dur, vol, at = 0) => {
    const a = S.ac, t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = S.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(S.out); s.start(t, Math.random() * 0.2); s.stop(t + dur + 0.02);
  };
  const bank = {
    tick: () => { hiss(4200, 3, 0.018, 0.09); tone(1500, 1100, 0.02, 0.025); },
    press: () => { tone(230, 120, 0.07, 0.3); hiss(900, 1, 0.02, 0.1); },
    release: () => { tone(180, 420, 0.06, 0.16); },
    cut: () => { hiss(3400, 1.4, 0.05, 0.4); hiss(6200, 2, 0.03, 0.25, 0.03); tone(700, 1200, 0.04, 0.06); },
    dis: () => { tone(620, 190, 0.11, 0.22); hiss(1600, 0.8, 0.07, 0.12); },
    dv: () => bank.dis(), dl: () => { for (let i = 0; i < 5; i++) tone(760 - i * 90, 420 - i * 50, 0.06, 0.12, 'sine', i * 0.028); },
    merge: () => { tone(560, 150, 0.12, 0.35); tone(150, 90, 0.12, 0.3, 'sine', 0.05); hiss(2500, 2, 0.03, 0.2, 0.05); },
    spin: () => { for (let i = 0; i < 3; i++) { hiss(2400 + i * 500, 6, 0.022, 0.4, i * 0.035); tone(300 + i * 70, 260 + i * 70, 0.03, 0.1, 'triangle', i * 0.035); } },
    loop: () => { for (let i = 0; i < 7; i++) tone(hz(scale[i]) * 0.75, hz(scale[i]) * 0.78, 0.07, 0.09, 'triangle', i * 0.022); hiss(3000, 1, 0.12, 0.1); },
    face: () => { tone(300, 760, 0.08, 0.3); hiss(2000, 1.5, 0.03, 0.14); },
    pt: () => { tone(880, 980, 0.035, 0.14); },
    del: () => { tone(240, 60, 0.16, 0.3, 'triangle'); hiss(700, 0.7, 0.12, 0.2); },
    flip: () => { tone(330, 660, 0.05, 0.2); tone(660, 330, 0.06, 0.2, 'sine', 0.06); },
    extr: () => { tone(200, 520, 0.1, 0.28); hiss(1800, 1, 0.05, 0.12); },
    inset: () => bank.extr(), mark: () => { hiss(5000, 4, 0.03, 0.3); tone(520, 500, 0.04, 0.12, 'triangle'); },
    move: () => tone(420, 380, 0.04, 0.12), relax: () => { tone(260, 390, 0.22, 0.16); tone(390, 520, 0.26, 0.1, 'sine', 0.06); },
    undo: () => { tone(500, 300, 0.06, 0.14); }, redo: () => { tone(300, 500, 0.06, 0.14); },
    fail: () => { tone(150, 95, 0.14, 0.32, 'triangle'); tone(142, 88, 0.14, 0.2, 'triangle', 0.02); },
    quad: (n) => { const f = hz(scale[Math.min(n, scale.length - 1)]); tone(f * 0.6, f, 0.05, 0.16); tone(f, f, 0.16, 0.13, 'sine', 0.03); },
    goal: (n) => { const f = hz(scale[(n * 2) % scale.length]); tone(f, f, 0.3, 0.2, 'triangle'); tone(f * 1.5, f * 1.5, 0.34, 0.13, 'sine', 0.07); },
    win: () => { [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => { tone(hz(n), hz(n), 0.5, 0.17, 'triangle', i * 0.075); tone(hz(n) * 2, hz(n) * 2, 0.4, 0.05, 'sine', i * 0.075); }); for (let i = 0; i < 14; i++) hiss(3500 + Math.random() * 4000, 9, 0.03, 0.14, 0.4 + Math.random() * 0.9); },
  };
  S.play = function (name, arg = 0, delay = 0) {
    if (!S.on || !S.ac || S.ac.state !== 'running' || !bank[name]) return;
    const now = performance.now();
    if (name === 'tick') { if (now - S.last < 45) return; S.last = now; }
    if (delay) setTimeout(() => S.on && bank[name](arg), delay); else bank[name](arg);
  };
  TD.buzz = (ms) => { if (S.on && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) try { navigator.vibrate(ms); } catch (e) { /* нет вибромотора */ } };

  // одна пружина: x тянется к цели
  TD.spring = function (s, target, k, c, dt) {
    const n = Math.max(1, Math.ceil(dt / 0.007)), h = dt / n; // мелкий шаг, чтобы не разлетелось на медленных кадрах
    for (let i = 0; i < n; i++) { s.v += (k * (target - s.x) - c * s.v) * h; s.x += s.v * h; }
    return s.x;
  };
})(window);
