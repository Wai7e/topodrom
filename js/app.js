// Топодром: страницы, прогресс, связь панели и сцены.
{
  const { B, V, Mesh, MeshView, Orbit, Stage, Editor } = TD;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const app = $('#app'), KEY = 'topodrom.v1';

  // ---------- прогресс ----------
  const gen0 = (o) => ({ best: {}, run: {}, day: null, last: [], ...(o && typeof o === 'object' ? o : {}) });
  let save = { done: {}, sound: true, theme: null, gen: gen0() };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.done) save = { done: s.done, sound: s.sound !== false, theme: s.theme === 'dark' || s.theme === 'light' ? s.theme : null, gen: gen0(s.gen) }; } catch (e) { /* хранилище недоступно */ }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* играем без сохранения */ } };
  const isDone = (id) => !!save.done[id], nextEx = () => TD.ex.find((e) => !isDone(e.id));
  const ring = (y) => `<svg class="${y ? 'y' : ''}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/></svg>`;
  const stars = (n) => `<span class="st" role="img" aria-label="${n} из 3">${[1, 2, 3].map((i) => ring(i <= n)).join('')}</span>`;

  const ICON = {
    undo: '<path d="M8 6 4 10l4 4"/><path d="M4 10h10a5 5 0 0 1 0 10h-3"/>', redo: '<path d="m16 6 4 4-4 4"/><path d="M20 10H10a5 5 0 0 0 0 10h3"/>', reset: '<path d="M5 12a7 7 0 1 0 2.200-5"/><path d="M4 4v4.500h4.500"/>',
    sub: '<path d="M4 19C4 10 7.500 6 12 6s8 4 8 13"/><path d="M4 6h16"/><circle cx="4" cy="6" r="1.4"/><circle cx="20" cy="6" r="1.4"/>', go: '<path d="M4 12h16M14 6l6 6-6 6"/>', prev: '<path d="m14.500 6-6 6 6 6"/>', next: '<path d="m9.500 6 6 6-6 6"/>',
    bulb: '<path d="M9 17.500c0-2-3-3.300-3-7a6 6 0 0 1 12 0c0 3.700-3 5-3 7zM10 21h4"/>', play: '<path d="M7 4.500v15l12-7.500z"/>', info: '<path d="M12 11v6"/><path d="M12 7v.01" stroke-width="2.600"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
    blender: '<circle cx="14.300" cy="13.500" r="5"/><circle cx="14.300" cy="13.500" r="1.300" fill="currentColor"/><path d="M2.500 17 11 9.300H5.500M10 5l6.500 4"/>',
  };
  const ico = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

  // ---------- миниатюры из настоящих сеток ----------
  const thumb = (m, ex = {}) => {
    const flat = ex.flat, up = ex.up3 === 'y' ? [0, 1, 0] : [0, 0, 1], d = V.norm(ex.view || [0.8, -1.3, 0.8]), X = V.norm(V.cross(up, d)), Y = V.cross(d, X);
    const pr = (p) => (flat ? [p[0], -p[1], 0] : [V.dot(p, X), -V.dot(p, Y), V.dot(p, d)]), F = [];
    for (const [f, L] of m.f) { const P = L.map((v) => pr(m.v.get(v))), fr = flat || V.dot(m.normal(f), d) > 0, far = ex.flip ? fr === ex.flip.includes(f) : false; F.push({ P, far, z: P.reduce((a, p) => a + p[2], 0) / P.length, c: !fr ? 'back' : m.ctx.has(f) ? 'ctx' : ex.type === 'find' ? 'quad' : L.length === 4 ? 'quad' : L.length === 3 ? 'tri' : 'ngon' }); }
    if (!F.length) return '';
    const A = F.flatMap((f) => f.P), x0 = Math.min(...A.map((p) => p[0])), x1 = Math.max(...A.map((p) => p[0])), y0 = Math.min(...A.map((p) => p[1])), y1 = Math.max(...A.map((p) => p[1])), s = Math.min(94 / (x1 - x0), 64 / (y1 - y0)), ox = 50 - ((x0 + x1) / 2) * s, oy = 35 - ((y0 + y1) / 2) * s;
    return `<svg class="th" viewBox="0 0 100 70" aria-hidden="true">${F.sort((a, b) => b.far - a.far || a.z - b.z).map((f) => `<path class="${f.c}" d="M${f.P.map((p) => (p[0] * s + ox).toFixed(1) + ' ' + (p[1] * s + oy).toFixed(1)).join('L')}Z"/>`).join('')}</svg>`;
  };
  const cache = new Map();
  const exThumb = (ex, solved) => {
    const k = ex.id + (solved ? '+' : ''); if (cache.has(k)) return cache.get(k);
    let r = ''; try { const o = ex.options && ex.options.find((q) => q.ok), m = o ? o.make() : TD.start(ex); if (solved && ex.type === 'edit') for (const op of TD.solution(ex, m)) TD.applyOp(m, op, ex); r = thumb(m, ex); } catch (e) { console.error(ex.id, e); }
    cache.set(k, r); return r;
  };

  // ---------- сцена живёт одна на весь сайт ----------
  const canvas = document.createElement('canvas'); canvas.id = 'gl';
  let stage = null, ed = null, session = 0;
  const say = (t) => { const e = $('#say'); e.textContent = t; e.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('on'), 2600); };
  const useStage = (host) => {
    if (!stage) { TD.palette(); stage = new Stage(canvas); } host.prepend(canvas); stage.clear(); stage.after = null; stage.w = 0; stage.start(); return stage;
  };
  const leave = () => { session++; if (ed) { ed.free(); ed = null; } if (stage) { stage.clear(); stage.stop(); } $('#say').classList.remove('on'); document.body.classList.remove('fix'); document.onkeydown = null; };

  // ---------- главная ----------
  const home = () => {
    const n = TD.ex.length, d = TD.ex.filter((e) => isDone(e.id)).length, nx = nextEx();
    app.innerHTML = `<section class="hero"><svg class="blob" viewBox="0 0 1000 850" preserveAspectRatio="none" aria-hidden="true"><path d="M20 520C60 330 190 90 420 22c190-54 420 20 440 170 14 110-70 130-60 210 10 90 190 60 200 210 6 130-190 238-470 238S-20 720 20 520z"/><path d="M0 640c90-150 230-170 330-150 160 30 240-90 400-60 190 36 290 170 268 270-30 120-250 150-520 150S-30 760 0 640z"/></svg><div class="donut" id="donut"></div><div class="txt"><h1>Топодром</h1><p class="lead">Тренажёр правильной топологии. ${n} ${TD.plural(n, 'упражнение', 'упражнения', 'упражнений')}: режь, сливай и поворачивай рёбра, пока сетка не станет чистой.</p>
      <div class="row">${nx ? `<a class="btn main" href="#${nx.id}">${d ? 'Дальше: ' + esc(nx.title) : 'Начать'}${ico('go')}</a>` : '<a class="btn main" href="#sandbox">Всё пройдено. В песочницу</a>'}${d > 3 ? '<a class="btn" href="#mix">Повторить пройденное</a>' : ''}</div>
      ${d ? `<div class="meter" role="img" aria-label="Пройдено ${d} из ${n}">${TD.chapters.map((c) => { const l = TD.ex.filter((e) => e.ch === c.id); return `<i><b style="width:${(100 * l.filter((e) => isDone(e.id)).length) / l.length}%"></b></i>`; }).join('')}</div>` : ''}
      <p class="cap"><i>${ico('info')}</i><span>Пончик собирается из квадов без единого полюса. С шаром так не выйдет. Покрути его.</span></p></div></section>
      <a class="endless" href="#gen"><span class="pics">${['m', 'h', 's'].map((d) => endless.pic(d, endless.SHOW[d])).join('')}</span><span><b>Бесконечный режим</b><small>Случайные модели со сломанной топологией: трубы, кружки, проушины, болты. Чини на очки и держи серию.</small></span><i>${ico('go')}</i></a>
      ${TD.chapters.map((c) => { const l = TD.ex.filter((e) => e.ch === c.id), k = l.filter((e) => isDone(e.id)).length; return `<section class="ch" id="ch-${c.id}"><header><h2>${c.title}</h2><hr><div class="pager"><button type="button" class="pg" data-d="-1" aria-label="Листать назад">${ico('prev')}</button><b>${k} из ${l.length}</b><button type="button" class="pg" data-d="1" aria-label="Листать вперёд">${ico('next')}</button></div><p>${c.lead}</p></header><ul class="keys">${l.map((e) => `<li><a class="key ${isDone(e.id) ? 'done' : ''} ${nx === e ? 'next' : ''}" href="#${e.id}">${exThumb(e, isDone(e.id))}<span>${esc(e.title)}</span>${isDone(e.id) ? stars(save.done[e.id].s) : ''}</a></li>`).join('')}</ul></section>`; }).join('')}
      <footer><div><section><h2>Как заниматься</h2><p>Иди по порядку: каждая глава опирается на прошлую. После главы повтори один приём на своей модели, горячие клавиши Blender есть в каждом упражнении.</p></section>
      <section><h2>Перенести прогресс</h2><p>Он хранится в этом браузере. Скопируй код и вставь его на другом устройстве.</p><label class="sr" for="code">Код прогресса</label><input id="code" placeholder="Код прогресса" autocomplete="off"><div class="row"><button class="btn" id="cp" type="button">Скопировать</button><button class="btn" id="ld" type="button">Загрузить</button></div></section></div></footer>`;
    // ряд карточек листается стрелками, а ряд со следующим заданием сразу прокручен к нему
    $$('.ch').forEach((s) => {
      const r = $('.keys', s), b = $$('.pg', s), upd = () => { const max = r.scrollWidth - r.clientWidth; b.forEach((q) => { q.hidden = max < 8; }); b[0].disabled = r.scrollLeft < 8; b[1].disabled = r.scrollLeft > max - 8; r.classList.toggle('l', !b[0].disabled); r.classList.toggle('r', !b[1].disabled); };
      b.forEach((q) => (q.onclick = () => r.scrollBy({ left: q.dataset.d * r.clientWidth * 0.8, behavior: TD.calm() ? 'auto' : 'smooth' }))); r.onscroll = upd; new ResizeObserver(upd).observe(r);
      const n = $('.key.next', r); if (n) r.scrollLeft = n.offsetLeft - r.clientWidth / 2 + n.offsetWidth / 2; upd();
    });
    const code = $('#code');
    $('#cp').onclick = async () => { code.value = btoa(JSON.stringify({ ...Object.fromEntries(Object.entries(save.done).map(([k, v]) => [k, v.s])), '~': save.gen.best })); try { await navigator.clipboard.writeText(code.value); say('Код скопирован'); } catch (e) { code.select(); say('Код в поле, скопируй его вручную'); } };
    $('#ld').onclick = () => { try { const o = JSON.parse(atob(code.value.trim())); let k = 0, g = 0; for (const e of TD.ex) { const s = Math.min(3, Math.max(0, o[e.id] | 0)); if (s) { save.done[e.id] = { s: Math.max(s, (save.done[e.id] || {}).s || 0) }; k++; } } for (const d of ['e', 'm', 'h', 's']) { const a = (o['~'] || {})[d], b = save.gen.best[d]; if (a && +a.sum > (b ? b.sum : 0)) { save.gen.best[d] = { sum: +a.sum || 0, n: +a.n || 0, one: Math.max(+a.one || 0, b ? b.one : 0) }; g++; } } if (!k && !g) throw 0; keep(); route(); say('Загружено упражнений: ' + k); } catch (e) { say('Не похоже на код прогресса'); } };
    donut($('#donut'));
  };

  const donut = (host) => {
    const st = useStage(host), P = TD.pal, m = B.torus(26, 12, 1.12, 0.56), drip = (c) => { const a = Math.atan2(c[1], c[0]); return c[2] > -0.02 + 0.13 * Math.sin(a * 5) + 0.07 * Math.sin(a * 8 + 1); };
    const mv = new MeshView(m, { tiles: true, bare: true, color: (f, k, s) => (drip(s.ctr) ? P.choco : P.dough), candy: () => candy, margin: 1.08, unit: 0.3 }), or = new Orbit({ view: [0.25, -1, 1.15] }); or.spin = TD.calm() ? 0 : 0.16;
    const cs = ['tri', 'pink', 'ngon'], sp = []; let candy = [];
    [...m.f.keys()].forEach((f, i) => { const c = m.center(f), n = m.normal(f); if (!drip([c[0], c[1], c[2] - 0.13]) || (i * 7) % 5 > 2) return; const P4 = m.pts(f), a = (i * 2.4) % 3.1, t = V.norm(V.add(V.mul(V.norm(V.sub(P4[1], P4[0])), Math.cos(a)), V.mul(V.norm(V.sub(P4[3], P4[0])), Math.sin(a)))); sp.push({ f, c, n, t, k: cs[(i * 7) % 3] }); });
    st.add({ mv, orbit: or, frame: (b) => (innerWidth < 900 ? { x: 0, y: 0, w: b.width, h: b.height * 0.56 } : { x: b.width * 0.43, y: 0, w: b.width * 0.57, h: b.height }), before: () => { candy = sp.map((s) => { const q = mv.fs.get(s.f), h = 0.016 + 0.034 * (q ? q.lift.x : 1), c = V.add(s.c, V.mul(s.n, h)); return [V.sub(c, V.mul(s.t, 0.021)), V.add(c, V.mul(s.t, 0.021)), s.k, 0.042]; }); } });
    st.size(); st.draw(0.016);
    ed = new Editor(host, st.wins[0], { flat: false }, m, { say() {}, live() {}, commit() {}, pick() {} }); host.removeEventListener('wheel', ed.h.wheel);
  };

  // ---------- упражнение ----------
  const praise = ['Чисто', 'Точно', 'Ровно', 'Красиво', 'Готово'];
  // клавиши в тексте про Blender выделяем
  const keysIn = (t) => t.replace(/(?:(?:Ctrl|Shift|Alt)\+)+(?:клик|[A-Z0-9]+)|(?<![\p{L}\d-])[A-Z]\d{0,2}(?![\p{L}\d-])/gu, '<b>$&</b>');

  const lesson = (ex, sand, mix, gen) => {
    const my = session, ch = TD.chapters.find((c) => c.id === ex.ch), list = TD.ex.filter((e) => e.ch === ex.ch), at = TD.ex.indexOf(ex), edit = ex.type === 'edit', choose = ex.type === 'choose';
    document.body.classList.add('fix');
    const tools = ex.tools.slice(); if (ex.flat && tools.includes('move') && ex.id !== 'abc-move' && !tools.includes('relax')) tools.push('relax');
    app.innerHTML = `<section class="lesson${gen ? ' run' : ''}"><aside class="panel">
      <div class="crumb">${gen ? gen.crumb : `<a href="#">Карта</a><span>/</span><span>${sand ? 'Песочница' : mix ? 'Повтор' : ch.title}</span>`}${sand || mix || gen ? '' : `<span class="dotsx">${list.map((e) => `<a href="#${e.id}" class="${isDone(e.id) ? 'd' : ''} ${e === ex ? 'c' : ''}" title="${esc(e.title)}"><span class="sr">${esc(e.title)}</span></a>`).join('')}</span>`}</div>
      <h1>${esc(ex.title)}</h1><p class="task">${ex.task}</p>${gen ? gen.head : ''}
      ${sand ? `<div class="pick" id="shapes">${sand.map((s, i) => `<button class="ico" type="button" data-i="${i}" aria-pressed="${s.ex === ex}">${s.name}</button>`).join('')}</div><div class="stats" id="stats"></div>` : ''}
      ${edit && !sand ? '<ul class="goals" id="goals"></ul>' : ex.type === 'find' ? '<ul class="goals" id="goals"></ul>' : ''}
      ${mix ? `<p class="tip">${ex.flat && ex.type !== 'choose' ? 'Сетка повёрнута, поэтому «сверху» и «слева» в тексте могут не совпасть. ' : ''}Инструкции спрятаны: вспоминай сам.</p>` : ''}${ex.how.length && !mix ? `<section><h2>Как сделать</h2><ol class="steps">${ex.how.map((h) => `<li>${h}</li>`).join('')}</ol></section>` : ''}
      ${sand ? '' : gen ? `<div class="tips" id="tips" aria-live="polite"></div><div class="row">${gen.row}</div>` : `<div class="tips" id="tips" aria-live="polite"></div><div class="row"><button class="btn" id="hint" type="button">${ico('bulb')}<span>Подсказка</span></button>${edit ? `<button class="btn" id="solve" type="button">${ico('play')}Показать решение</button>` : ''}</div>
      ${mix ? '' : `<section class="bl"><h2>Зачем это</h2><p>${ex.why}</p></section><section class="bl"><h2>В Blender</h2><div class="inb"><i>${ico('blender')}</i><p>${keysIn(ex.blender)}</p></div></section>`}`}
      </aside><div class="stage ${choose ? 'three' : ''}" id="stage">${choose ? `<div class="opts"><p class="ask">${ex.task}</p>${ex.options.map((o, i) => `<div class="opt" data-i="${i}"><button class="btn" type="button">${o.label}</button></div>`).join('')}</div>` : '<div class="hit" id="hit"></div>'}
      <div class="labels" id="labels"></div>${gen ? gen.stage : ''}
      ${ex.bend ? '<label class="bend" for="bend">Согнуть <input id="bend" type="range" min="0" max="100" value="0"></label>' : ''}
      ${ex.pip ? '<div class="pip" id="pip"><span>после сабдива</span></div>' : ''}
      ${edit ? `<div class="hud"><div class="seg"><button class="ico" id="undo" type="button" title="Отменить, Ctrl+Z" aria-label="Отменить">${ico('undo')}</button><button class="ico" id="redo" type="button" title="Вернуть, Ctrl+Y" aria-label="Вернуть">${ico('redo')}</button></div><button class="ico" id="reset" type="button" title="Начать заново" aria-label="Начать заново">${ico('reset')}</button><button class="ico" id="sub" type="button" aria-pressed="false" title="Показать сабдив, клавиша 3" aria-label="Показать сабдив">${ico('sub')}<span class="t">Сабдив</span></button></div>
      <p class="hintline" id="line"></p><div class="dock ${tools.length > 6 ? 'many' : ''}" id="dock" role="radiogroup" aria-label="Инструменты">${tools.map((t) => `<button class="tool" type="button" data-t="${t}" ${TD.tools[t].now ? '' : 'role="radio" aria-checked="false"'} title="${TD.tools[t].tip}, клавиша ${TD.tools[t].key.toUpperCase()}">${TD.tools[t].icon}<span>${TD.tools[t].name}</span></button>`).join('')}</div>` : ''}</div></section>`;
    scrollTo(0, 0);
    const host = $('#stage'), st = useStage(host), P = TD.pal, state = { hints: 0, solved: false, over: false, errs: 0, ok: [] };
    const showHint = !gen && $('#hint');
    if (showHint) showHint.onclick = () => { if (state.hints < ex.hints.length) { const t = document.createElement('p'); t.className = 'tip'; t.textContent = ex.hints[state.hints++]; $('#tips').append(t); TD.sound.unlock(); TD.sound.play('pt'); } if (state.hints >= ex.hints.length) showHint.disabled = true; else $('span', showHint).textContent = 'Ещё подсказка'; };

    const finish = (score, line, p, mv) => {
      if (state.over) return; state.over = true; const old = save.done[ex.id];
      save.done[ex.id] = { s: Math.max(score, old ? old.s : 0) }; keep();
      if (mv) { mv.won = p; mv.wonT = 0; mv.wave(p, 1.7); mv.sprinkle(V.add(p, V.mul(ex.flat ? [0, 0, 1] : [0, 0, 0], mv.unit * 0.4))); }
      TD.sound.play('win'); TD.buzz([14, 40, 14, 40, 30]);
      setTimeout(() => {
        if (my !== session) return; const nx = TD.ex[at + 1], w = document.createElement('div'); w.className = 'win'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Упражнение пройдено');
        w.innerHTML = `<div class="hd"><h2>${praise[at % praise.length]}</h2>${stars(score)}</div><p class="rule">${ex.rule}</p><small>${line}</small><div class="row">${mix ? '<button class="btn main" type="button" id="more">Следующее</button><a class="btn" href="#">Хватит</a>' : `<a class="btn main" href="#${nx ? nx.id : ''}">${nx ? (nx.ch !== ex.ch ? 'К следующей главе' : 'Дальше') : 'На карту'}</a>`}${mix ? '' : '<button class="btn" type="button" id="again">Ещё раз</button>'}</div>`;
        host.append(w); if (mv) mv.busy = 1.5; if ($('#dock')) { $('#dock').hidden = true; $('#dock').style.display = 'none'; $('#line').hidden = true; } if (mix) $('#more').onclick = () => route(); else $('#again').onclick = () => route(); w.querySelector('.main').focus({ preventScroll: true });
      }, TD.calm() ? 100 : 1050);
    };

    if (choose) return chooser(ex, st, state, finish);

    // ---------- сетка ----------
    const start = TD.start(ex), m = start.clone(); m.up = start.up;
    const showPoles = !!sand || ex.goals.some((g) => g.pole), find = ex.type === 'find';
    const band = ex.zones.find((z) => z.band);
    const deco = [];
    const D = (a, b, c, r) => deco.push([[a[0], a[1], 0.02], [b[0], b[1], 0.02], c, r]);
    if (ex.decor === 'eye') { for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.2832, b = ((i + 1) / 40) * 6.2832; D([1.02 * Math.cos(a), 0.62 * Math.sin(a)], [1.02 * Math.cos(b), 0.62 * Math.sin(b)], 'deco', 0.035); D([0.4 * Math.cos(a), 0.4 * Math.sin(a)], [0.4 * Math.cos(b), 0.4 * Math.sin(b)], 'p3', 0.09); } }
    const mv = new MeshView(m, { showPoles, poleOk: gen && gen.poleOk, plain: find, stitches: ex.flat && !m.ctx.size, pip: ex.pip, deform: ex.bend || null, lines: deco, badFaces: new Set(), showBorder: ex.tools.includes('draw'), tint: band ? (c, w) => (TD.inZone(band, c) ? V.lerp(w, P[band.kind], 0.28) : w) : null });
    if (ex.decor === 'eye') { mv.mid = [0, 0, 0]; mv.half = [2.7, 2.4, 0]; mv.rad = 3.4; mv.unit = 0.85; }
    if (ex.flat) mv.zones(ex.zones); if (ex.guide) mv.setGuide(ex.guide());
    const orbit = new Orbit({ flat: ex.flat, view: ex.view, up: ex.up3, roll: mix ? 1 + Math.floor(Math.random() * 3) : 0 }), win = st.add({ mv, orbit });
    // внизу кадра живёт панель инструментов или карточка победы: модель плавно уступает им место
    const w0 = () => $('.win', host); let pad = 0; const foot = () => { const w = $('.win', host), d = $('#dock'); return w ? w.offsetHeight + 26 : d && d.offsetHeight ? d.offsetHeight + 52 : 30; };
    win.frame = (b) => { const to = foot(), top = b.width < 560 ? (gen && !state.over && !w0() ? 128 : 44) : 30; pad = pad && !TD.calm() ? pad + (to - pad) * 0.14 : to; if (Math.abs(to - pad) > 0.5) mv.busy = Math.max(mv.busy, 0.2); return { x: 0, y: top, w: b.width - (ex.pip && !gen && b.width < 560 && !mv.smooth.to ? 92 : 0), h: Math.max(120, b.height - top - pad) }; };
    const line = $('#line'); if (line) line.style.bottom = $('#dock').offsetHeight + 24 + 'px';
    if (ex.pip) {
      const po = new Orbit({ view: ex.view, up: ex.up3 });
      st.add({ mv, own: false, orbit: po, layer: 1, before: () => { po.yaw = orbit.yaw; po.pitch = orbit.pitch; po.vy = po.vp = 0; }, wipe: (b) => { const r = $('#pip').getBoundingClientRect(); return { x: Math.round(r.left - b.left), y: Math.round(r.top - b.top), w: Math.round(r.width), h: Math.round(r.height), r: 22 }; }, rect: (b) => { const q = $('#pip'); if (!q || mv.smooth.to) return { x: 0, y: 0, w: 0, h: 0 }; const r = q.getBoundingClientRect(); return { x: r.left - b.left + 4, y: r.top - b.top + 4, w: r.width - 8, h: r.height - 40 }; } });
    }

    // цифры на полюсах
    const labels = $('#labels'), pool = [];
    const picked = new Map();
    st.after = () => {
      let i = 0; const put = (v, t) => {
        const q = mv.pos.get(v); if (!q) return; if (!ex.flat && V.dot(mv.vn.get(v) || [0, 0, 1], V.sub(mv.camPos, q)) < 0) return;
        const s = TD.project(win, mv.lifted(v, 0.1)); let e = pool[i]; if (!e) { e = document.createElement('b'); labels.append(e); pool.push(e); } i++; e.hidden = false; e.style.transform = `translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px)`; if (e.textContent !== String(t)) e.textContent = t;
      };
      if (!state.over && mv.smooth.x < 0.05) { if (showPoles && mv.pole && mv.pole.size < 60) for (const [v, n] of mv.pole) put(v, n); if (find && ex.target === 'v') for (const [v, n] of picked) put(v, n); }
      for (; i < pool.length; i++) pool[i].hidden = true;
    };

    // ---------- поиск ----------
    if (find) {
      const need = new Set(ex.hit(m)), box = $('#goals');
      const paint = () => { box.innerHTML = `<li class="${picked.size === need.size ? 'ok' : ''}"><i><svg viewBox="0 0 24 24"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg></i><span>Найдено</span><small>${picked.size} из ${need.size}</small></li>`; }; paint();
      const mark = (id) => { picked.set(id, ex.target === 'v' ? m.valence(id) : 1); };
      const decoF = (H) => { for (const [id] of picked) if (ex.target === 'f') H.f.set(id, { c: m.f.get(id).length === 3 ? P.tri : P.ngon, k: 1, h: 0.8 }); else H.v.set(id, { c: m.valence(id) === 3 ? P.p3 : m.valence(id) === 5 ? P.p5 : P.p6, r: 0.2 }); };
      ed = new Editor($('#hit'), win, ex, m, { say, live() {}, commit() {}, deco: decoF, pick: (t, id, p) => {
        if (state.over || picked.has(id)) return;
        if (need.has(id)) { mark(id); if (ex.mirror) for (const q of need) { const a = m.v.get(id), b = m.v.get(q); if (V.dist([-a[0], a[1], a[2]], b) < 0.05) mark(q); } mv.wave(p, 0.9); TD.sound.play('quad', picked.size); TD.buzz(12); paint(); $('#goals li').classList.add('pop'); ed.hover(null); if (picked.size === need.size) finish(state.errs + state.hints === 0 ? 3 : state.errs + state.hints < 3 ? 2 : 1, state.errs ? `Промахов: ${state.errs}` : 'Без единого промаха', p, mv); }
        else { state.errs++; TD.sound.play('fail'); TD.buzz([12, 30, 12]); mv.wave(p, 0.5); say(ex.target === 'v' ? (m.isBorder(id) && !m.outs.has(id) ? 'Это край модели, здесь полюса не считаем.' : `Здесь ${m.valence(id)} ${TD.plural(m.valence(id), 'ребро', 'ребра', 'рёбер')}. ${ex.id === 'flow-mask' ? 'Ищи пять.' : 'Это обычная вершина.'}`) : `У этой грани ${m.f.get(id).length} ${TD.plural(m.f.get(id).length, 'вершина', 'вершины', 'вершин')}. Это обычный квад.`); }
      } });
      ed.set(ex.target === 'v' ? 'pickv' : 'pickf'); st.size(); st.draw(0.016); ed.hover(null); return;
    }

    // ---------- правка ----------
    const box = $('#goals'); let quads = TD.counts(m).quad;
    if (box) box.innerHTML = ex.goals.map((g) => `<li><i><svg viewBox="0 0 24 24"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg></i><span>${g.text}</span><small></small></li>`).join('');
    const check = (quiet, light) => {
      if (sand) { const c = TD.counts(m), p = TD.poles(m), k = (n) => p.filter((q) => q.n === n).length; $('#stats').innerHTML = [['квады', c.quad], ['треугольники', c.tri], ['n-гоны', c.ngon], ['полюса-3', k(3)], ['полюса-5', k(5)], ['полюса 6+', p.filter((q) => q.n > 5).length]].map(([t, n]) => `<div><b>${n}</b>${t}</div>`).join(''); return []; }
      const R = ex.goals.map((g, i) => { if (light && g.sub) return state.ok[i] || { ok: false, note: '', f: [] }; return Object.assign({ f: [], v: [], e: [], note: '' }, g.test(m, ex)); });
      mv.opt.badFaces = new Set(ex.goals.flatMap((g, i) => (g.soft ? R[i].f.filter((f) => m.f.get(f).length === 4 || ex.id === 'abc-move') : [])));
      let up = 0; $$('li', box).forEach((li, i) => { const was = li.classList.contains('ok'); li.classList.toggle('ok', R[i].ok); $('small', li).textContent = R[i].note || ''; if (R[i].ok && !was && !quiet) { li.classList.remove('pop'); void li.offsetWidth; li.classList.add('pop'); TD.sound.play('goal', up++ + R.filter((r) => r.ok).length, 90 * up); } });
      state.ok = R; return R;
    };
    const bar = () => { $('#undo').disabled = !ed.past.length; $('#redo').disabled = !ed.next.length; };
    ed = new Editor($('#hit'), win, ex, m, {
      say, pick() {}, deco: gen && gen.deco, live: (full) => { check(true, !full); bar(); quads = TD.counts(m).quad; if (gen && full) gen.update(); },
      commit: (name, p) => {
        bar(); const c = TD.counts(m).quad; if (c > quads) for (let i = 0; i < Math.min(4, c - quads); i++) TD.sound.play('quad', Math.min(12, i + ed.count), 50 + i * 55); quads = c;
        const R = check(false); if (gen) return gen.update(); if (sand || state.over || !R.length || !R.every((r) => r.ok)) return;
        const par = TD.par(ex), soft = TD.solution(ex, start.clone()).every((o) => TD.quiet.has(o[0])), n = Math.max(1, soft ? ed.past.length : ed.count), clean = !state.hints && !state.solved, good = soft || n <= Math.ceil(par * 1.25); ed.off = true;
        finish(1 + (clean ? 1 : 0) + (good ? 1 : 0), `${n} ${TD.plural(n, 'ход', 'хода', 'ходов')}, в эталоне ${par}. ${clean ? 'Без подсказок.' : 'С подсказками.'}`, p, mv);
      },
    });
    const setTool = (t) => { if (!tools.includes(t)) return; if (TD.tools[t].now) { ed.relax(); return; } ed.set(t); $$('.tool').forEach((b) => { if (b.dataset.t !== 'relax') b.setAttribute('aria-checked', b.dataset.t === t); }); $('#line').textContent = TD.tools[t].tip; };
    $$('.tool').forEach((b) => (b.onclick = () => { TD.sound.unlock(); wake(); if (!ed.off) { if (!TD.tools[b.dataset.t].now) TD.sound.play('press'); setTool(b.dataset.t); } }));
    const lessonAgain = () => { leave(); lesson(ex, sand, mix); };
    const reset = () => { if (state.play) { state.stop = true; return; } if (state.over) return mix ? lessonAgain() : route(); ed.off = false; ed.reset(start); ed.set(ed.tool || tools[0]); TD.sound.play('undo'); };
    const sub = () => { const on = !mv.smooth.to; mv.smooth.to = on ? 1 : 0; mv.busy = 1.5; $('#sub').setAttribute('aria-pressed', on); host.classList.toggle('subd', on); if (!state.over && !state.done) ed.off = on; TD.sound.play(on ? 'relax' : 'undo'); if (on) say('Так сетка выглядит после сабдива. Нажми ещё раз, чтобы вернуться.'); };
    // взял инструмент, пока показан сабдив: возвращаем сетку, иначе кажется, что всё зависло
    const wake = () => { if (mv.smooth.to && !state.over && !state.done && !state.play) sub(); };
    $('#undo').onclick = () => ed.undo(); $('#redo').onclick = () => ed.redo(); $('#reset').onclick = reset; $('#sub').onclick = () => { TD.sound.unlock(); if (!state.play) sub(); };
    if ($('#bend')) $('#bend').oninput = (e) => { mv.bend.to = e.target.value / 100; mv.busy = 1.5; };
    // показать решение от начала до конца. Вернёт false, если человек ушёл со страницы
    const demo = async () => { if (mv.smooth.to) sub(); state.play = true; $('#dock').inert = true; ed.reset(start); $('#line').textContent = 'Смотри, как это решается'; host.scrollIntoView({ block: 'nearest' }); await ed.play(TD.solution(ex, start.clone()), (t) => new Promise((r) => setTimeout(() => r(my === session), t))); if (my !== session) return false; state.play = false; ed.off = true; return true; };
    if (!gen && $('#solve')) $('#solve').onclick = async () => {
      if (state.over || state.play) return; if (mv.smooth.to) sub(); state.play = true; state.stop = false; state.solved = true; $('#solve').disabled = true; $('#dock').inert = true; ed.reset(start); $('#line').textContent = 'Смотри, как это решается';
      host.scrollIntoView({ block: 'nearest' });
      await ed.play(TD.solution(ex, start.clone()), (t) => new Promise((r) => setTimeout(() => r(my === session && !state.stop), state.stop ? 0 : t))); if (my !== session) return;
      if (!state.stop) { say('Теперь повтори сам'); await new Promise((r) => setTimeout(r, 1500)); if (my !== session) return; } state.play = false; $('#dock').inert = false; $('#solve').disabled = false; ed.reset(start); ed.set(tools[0]); setTool(tools[0]);
    };
    if (sand) $$('#shapes button').forEach((b) => (b.onclick = () => { sandbox.i = +b.dataset.i; route(); }));
    document.onkeydown = (e) => {
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; const k = e.key.toLowerCase(), z = e.code;
      if ((e.ctrlKey || e.metaKey) && z === 'KeyZ') { e.preventDefault(); e.shiftKey ? ed.redo() : ed.undo(); return; } if ((e.ctrlKey || e.metaKey) && z === 'KeyY') { e.preventDefault(); ed.redo(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return; if (k === 'escape') return ed.esc(); if (k === '3') return $('#sub').click();
      const t = tools.find((q) => z === 'Key' + TD.tools[q].key.toUpperCase()); if (t) { TD.sound.unlock(); wake(); if (!ed.off) setTool(t); }
    };
    const back = window.claude && window.claude.hot && window.claude.hot.data; if (back && back.id === ex.id && back.m && !lesson.used) { lesson.used = 1; m.copyFrom(unpack(back.m)); }
    st.size(); st.draw(0.016); setTool(tools[0]); check(true); bar(); if (gen) return gen.mount({ m, mv, host, orbit, state, sub, ed: () => ed, dead: () => my !== session, paint: () => check(true), demo });
    lesson.now = () => (state.over ? {} : { id: ex.id, m: pack(m) });
  };

  // ---------- выбор из трёх ----------
  const chooser = (ex, st, state, finish) => {
    const cards = $$('.opt'), eds = [];
    ex.options.forEach((o, i) => {
      const m = o.make(), mv = new MeshView(m, { smooth: o.smooth != null ? o.smooth : ex.smooth && !o.deform, zebra: o.zebra != null ? o.zebra : ex.zebra, deform: o.deform || ex.deform, swing: o.swing || ex.swing, bare: !ex.flat }), or = new Orbit({ view: ex.view, flat: ex.flat, up: ex.up3 }), el = cards[i];
      const w = st.add({ mv, orbit: or, rect: (b) => { const r = el.getBoundingClientRect(); return { x: r.left - b.left + 4, y: r.top - b.top + 4, w: r.width - 8, h: r.height - 70 }; } });
      let p = null; const same = (f) => eds.forEach(f);
      eds.push(or); el.onpointerdown = (e) => { if (e.target.closest('button')) return; TD.sound.unlock(); p = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); same((q) => (q.drag = true)); };
      // крутим все варианты вместе: так их проще сравнить
      el.onpointermove = (e) => { if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p = [e.clientX, e.clientY]; same((q) => q.turn(dx, dy)); }; el.onpointerup = el.onpointercancel = () => { p = null; same((q) => (q.drag = false)); };
      $('button', el).onclick = () => {
        TD.sound.unlock(); if (state.over || el.dataset.off) return; el.dataset.off = 1; const t = document.createElement('p'); t.textContent = o.say; el.prepend(t); el.classList.add(o.ok ? 'yes' : 'no'); w.mv.wave(w.mv.mid, 1);
        if (o.ok) finish(state.errs + state.hints === 0 ? 3 : state.errs < 2 ? 2 : 1, state.errs ? `С попытки номер ${state.errs + 1}` : 'С первой попытки'); else { state.errs++; TD.sound.play('fail'); TD.buzz([12, 30, 12]); }
      };
    });
    st.size(); st.draw(0.016);
  };

  const pack = (m) => ({ v: [...m.v], f: [...m.f], nv: m.nv, nf: m.nf, lock: [...m.lock], ctx: [...m.ctx], outs: [...m.outs], marks: [...m.marks] });
  const unpack = (o) => { const m = new Mesh(); m.v = new Map(o.v); m.f = new Map(o.f); m.nv = o.nv; m.nf = o.nf; m.lock = new Set(o.lock); m.ctx = new Set(o.ctx); m.outs = new Map(o.outs); m.marks = new Set(o.marks); return m; };

  // ---------- песочница ----------
  const all = ['move', 'knife', 'loop', 'dis', 'dl', 'merge', 'spin', 'draw', 'extr', 'inset', 'del', 'flip', 'relax'];
  const box3 = (name, make, o = {}) => ({ name, ex: Object.assign({ id: 'sandbox', type: 'edit', title: 'Песочница', task: 'Здесь нет целей. Крути, режь, ломай и смотри, как меняются полюса и сабдив.', how: [], hints: [], goals: [], zones: [], sol: [], tools: o.flat ? all.filter((t) => t !== 'flip') : all.filter((t) => !['relax', 'extr', 'draw', 'move'].includes(t)), make, view: [0.9, -1.3, 0.8] }, o) });
  const shapes = [box3('Сетка', () => B.grid(7, 5), { flat: true }), box3('Куб', () => B.box([-1, 0, 1], [-1, 0, 1], [-1, 0, 1])), box3('Шар', () => B.ball(4, 1.6)), box3('Пончик', () => B.torus(16, 8, 1.2, 0.55)), box3('Ваза', () => B.revolve([[0.9, -1.5], [1.1, -0.7], [0.8, 0.2], [0.5, 0.8], [0.8, 1.4]], 12)), box3('Маска', () => B.map(B.faceFlat(), B.facePos), { view: [0.35, -0.2, 1.5], up3: 'y' })];
  const sandbox = () => lesson(shapes[sandbox.i || 0].ex, shapes); sandbox.i = 0;

  // ---------- шпаргалка ----------
  const rules = () => {
    app.innerHTML = `<section class="rules"><h1>Шпаргалка</h1><p>Одно правило из каждого упражнения. Пройденные показывают готовое решение, остальные начальную сетку.</p>${TD.chapters.map((c) => `<h2>${c.title}</h2><ul class="rl">${TD.ex.filter((e) => e.ch === c.id).map((e) => `<li><a href="#${e.id}">${exThumb(e, isDone(e.id))}<span><b>${e.rule}</b><small>${esc(e.title)}</small></span></a></li>`).join('')}</ul>`).join('')}</section>`; scrollTo(0, 0);
  };

  // ---------- повтор ----------
  // чаще попадается то, что далось хуже, и никогда одно и то же дважды подряд
  const mixed = () => {
    const l = TD.ex.filter((e) => isDone(e.id) && e.id !== mixed.last); if (!l.length) { location.hash = ''; return; }
    const w = l.map((e) => [0, 5, 3, 1][save.done[e.id].s] || 1); let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0; while ((r -= w[i]) > 0 && i < l.length - 1) i++;
    mixed.last = l[i].id; lesson(l[i], null, true);
  };

  const endless = TD.endless({ app, $, esc, ico, save, keep, say, thumb, lesson, route: () => route() });

  // ---------- маршруты ----------
  const route = () => {
    leave(); const h = location.hash.slice(1), ex = TD.ex.find((e) => e.id === h);
    $$('[data-nav]').forEach((a) => (a.dataset.nav === h.split('-')[0] ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    lesson.now = null; try { if (ex) lesson(ex); else if (h === 'rules') rules(); else if (h === 'sandbox') sandbox(); else if (h === 'mix') mixed(); else if (h === 'gen') { endless.lobby(); scrollTo(0, 0); } else if (h.startsWith('gen-')) endless.play(h.slice(4)); else { home(); const t = h && document.getElementById(h); if (t) t.scrollIntoView(); else scrollTo(0, 0); } } catch (e) { console.error(e); app.innerHTML = '<p class="boot">Не получилось запустить 3D. Проверь, что в браузере включён WebGL, и обнови страницу.</p>'; }
  };
  addEventListener('hashchange', route);
  const snd = $('#sound'), setSnd = (on) => { TD.sound.on = save.sound = on; snd.setAttribute('aria-pressed', on); }; setSnd(save.sound);
  snd.onclick = () => { setSnd(!save.sound); keep(); if (save.sound) { TD.sound.unlock(); setTimeout(() => TD.sound.play('goal', 2), 60); } };
  // тема: пока человек не выбрал сам, берём системную. Упражнение при смене не прерывается
  const rootEl = document.documentElement, sysDark = matchMedia('(prefers-color-scheme: dark)'), isDark = () => (rootEl.dataset.theme ? rootEl.dataset.theme === 'dark' : sysDark.matches);
  const recolor = () => { $('#theme').setAttribute('aria-pressed', isDark()); if (stage) { TD.palette(); stage.wins.forEach((w) => w.mv.repaint()); stage.dirty = true; } };
  $('#theme').onclick = () => { save.theme = isDark() ? 'light' : 'dark'; keep(); const go = () => { rootEl.dataset.theme = save.theme; recolor(); }; if (document.startViewTransition && !TD.calm()) document.startViewTransition(go); else go(); };
  sysDark.addEventListener('change', recolor); new MutationObserver(recolor).observe(rootEl, { attributes: true, attributeFilter: ['data-theme'] }); recolor();
  // карточки и кнопки тоже щёлкают
  document.addEventListener('pointerdown', (e) => { TD.sound.unlock(); if (e.target.closest('.key,.btn,.ico,.pg,.endless,#theme')) { TD.sound.play('press'); TD.buzz(5); } });
  document.addEventListener('pointerup', (e) => { if (e.target.closest('.key,.btn,.ico,.pg,.endless,#theme')) TD.sound.play('release'); });
  if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => (lesson.now ? lesson.now() : {}));
  route();
}
