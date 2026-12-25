// Топодром: бесконечный режим. Выбор сложности, серия, очки, рекорды, модель дня и вызов другу по коду.
// Страницу упражнения рисует app.js, отсюда он получает «крючки» режима.
(function (root) {
  const TD = root.TD, { V } = TD, PASS = 800, DAY = 'm';
  const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0'), time = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), mult = (n) => 1 + Math.min(10, n) * 0.1, times = (k) => '×' + k.toFixed(1).replace('.', ',');
  const models = (n) => n + ' ' + TD.plural(n, 'модель', 'модели', 'моделей');

  TD.endless = function (ui) {
    const { app, $, esc, ico, save, keep, say, thumb } = ui, S = save.gen, ready = new Map();
    const today = () => { const d = new Date(); return ((d.getFullYear() * 100 + d.getMonth() + 1) * 100 + d.getDate()).toString(36); };
    const make = (d, seed) => { const k = d + seed; if (!ready.has(k)) { if (ready.size > 12) ready.clear(); ready.set(k, TD.gen(d, seed)); } return ready.get(k); };
    const fresh = (d) => (S.run[d] = { sum: 0, n: 0, seed: seedFor(d), sec: 0, hints: 0 });
    // одну и ту же форму два раза подряд не показываем
    const seedFor = (d) => { let s = TD.seed(); for (let i = 0; i < 6; i++) { const g = make(d, s); if (g && !(S.last || []).includes(g.id)) break; s = TD.seed(); } return s; };
    const best = (d) => S.best[d] || (S.best[d] = { sum: 0, n: 0, one: 0 });
    const pic = (d, seed) => { const g = make(d, seed); return g ? thumb(g.start, { view: g.view, flip: TD.scan(g.start, g).flip }) : ''; };

    // ---------- выбор ----------
    const SHOW = { e: '00003', m: '0002d', h: '0001b', s: '0000y' };
    const lobby = () => {
      const day = today(), done = S.day && S.day.key === day ? S.day.score : 0, dg = make(DAY, day);
      app.innerHTML = `<section class="gen"><h1>Бесконечный режим</h1><p class="lead">Каждый раз новая модель со сломанной топологией. Почини её, ужми до эталона и держи серию.</p>
        <ul class="lvls">${['e', 'm', 'h', 's'].map((d) => { const L = TD.levels[d], b = S.best[d], r = S.run[d], on = r && r.n; return `<li class="lvl">${pic(d, on ? r.seed : SHOW[d])}<h2>${L.name}</h2><p>${L.text}</p><small>${on ? `Серия: ${models(r.n)}, ${num(r.sum)}` : b && b.sum ? `Рекорд серии ${num(b.sum)}, ${models(b.n)}` : 'Рекорда пока нет'}</small><a class="btn main" href="#gen-${d}">${on ? 'Продолжить серию' : 'Играть'}${ico('go')}</a></li>`; }).join('')}</ul>
        <div class="duo"><section class="lvl wide">${pic(DAY, day)}<div><h2>Модель дня</h2><p>${dg ? esc(dg.name) + '. ' : ''}Сегодня у всех одна и та же, завтра будет другая.</p>${done ? `<small>Твой счёт сегодня ${num(done)}</small>` : ''}<a class="btn" href="#gen-day">${done ? 'Улучшить счёт' : 'Решить'}</a></div></section>
        <section class="lvl wide"><div><h2>Вызов друга</h2><p>Вставь код или всё сообщение целиком. Откроется та же модель и счёт, который надо побить.</p><form id="duel"><label class="sr" for="dcode">Код вызова</label><input id="dcode" placeholder="H1-7K2F9-1240" autocomplete="off" spellcheck="false"><button class="btn" type="submit">Принять</button></form></div></section></div>
        <section class="how"><h2>Как считаются очки</h2><ul><li><b>До 1000</b> за сетку: чистые грани, полюса, плотность. Если форма уехала, очки тают.</li><li><b>До 250</b> за ходы и <b>до 250</b> за скорость, когда ошибок не осталось. Отменённые ходы не считаются.</li><li><b>До 100</b> сверху, если вышло экономнее эталона.</li><li>За ${PASS} очков сетки и больше серия растёт, и каждая следующая модель даёт на 10% больше, до ×2.</li></ul></section></section>`;
      $('#duel').onsubmit = (e) => { e.preventDefault(); const q = TD.uncode($('#dcode').value); if (!q) return say('Не похоже на код вызова'); if (q.old) return say('Этот код из другой версии генератора'); location.hash = 'gen-' + TD.code(q.d, q.seed, q.score).toLowerCase(); };
    };

    // ---------- игра ----------
    const play = (h) => {
      const solo = !/^[emhs]$/.test(h), day = h === 'day', q = solo && !day ? TD.uncode(h) : null; if (solo && !day && (!q || q.old)) { say(q ? 'Этот код из другой версии генератора' : 'Не похоже на код вызова'); location.hash = 'gen'; return; }
      const d = day ? DAY : solo ? q.d : h, run = solo ? { sum: 0, n: 0, seed: day ? today() : q.seed, sec: 0, hints: 0 } : S.run[d] || fresh(d), g = make(d, run.seed);
      if (!g) { if (solo) { say('По этому коду модель не собирается'); location.hash = 'gen'; } else { fresh(d); play(h); } return; }
      const target = q ? q.score : 0, ex = TD.genEx(g), k = mult(run.n); let C, tip = null, sec = run.sec, hints = run.hints, over = false, shown = null, armed = null, clock = 0, later = 0;
      const serial = !solo && run.n > 0, dropS = () => { if (solo) return; fresh(d); keep(); };
      const moves = () => C.ed().past.length, rate = () => TD.rate(C.m, g);
      // опасная кнопка сначала переспрашивает, если на кону серия
      const sure = (b, text, risky, fn) => { const s = $('span', b), was = s.textContent; b.onclick = () => { if (over || C.state.play) return; if (!risky() || armed === b) { armed = null; s.textContent = was; return fn(); } armed = b; s.textContent = text; b.classList.add('warn'); setTimeout(() => { if (armed === b) armed = null; s.textContent = was; b.classList.remove('warn'); }, 3200); }; };

      const update = () => {
        const r = rate(), el = $('#pts'); if (!el) return; tip = null; $('#pbar').style.width = r.q / 10 + '%'; const total = TD.total(r, g, moves(), sec, hints).sum; el.dataset.to = total; roll(); $('#pq').textContent = `Сетка ${r.q}`; $('.tally').classList.toggle('pass', r.q >= PASS); $('#pmoves').textContent = `${moves()} из ${g.par}`;
        const full = r.clean && r.q >= 1000; if (full && !update.full) { $('#send').classList.add('go'); } else if (!full) $('#send').classList.remove('go'); update.full = full;
      };
      const roll = () => { cancelAnimationFrame(later); const el = $('#pts'); if (!el) return; const to = +el.dataset.to, now = shown == null || TD.calm() ? to : shown + (to - shown) * 0.22; shown = Math.abs(to - now) < 1 ? to : now; el.textContent = num(shown); if (shown !== to) later = requestAnimationFrame(roll); };
      const tick = () => { if (!C || C.dead()) { clearInterval(clock); return; } if (document.hidden || over || C.state.play) return; sec++; run.sec = sec; if (sec % 5 === 0 && !solo) keep(); $('#ptime').textContent = time(sec); if (sec % 4 === 0) { const el = $('#pts'); el.dataset.to = TD.total(rate(), g, moves(), sec, hints).sum; roll(); } };

      const share = (score) => { const code = TD.code(d, run.seed0, score), web = /^https?:$/.test(location.protocol) && root.top === root && !root.claude; return `Топодром, «${g.name}», ${TD.levels[d].name.toLowerCase()}. Мой счёт ${score}, побьёшь? Код: ${code}${web ? '\n' + location.href.split('#')[0] + '#gen-' + code.toLowerCase() : ''}`; };
      const submit = () => {
        const r = rate(), o = TD.total(r, g, moves(), sec, hints), pass = r.q >= PASS, b = best(d); over = true; clearInterval(clock); tip = null; run.seed0 = run.seed; C.ed().off = true; if (C.mv.smooth.to) C.sub();
        let gain = Math.round(o.sum * k), line = '', rec = false; S.last = [g.id, ...(S.last || [])].slice(0, 4);
        if (day) { const old = S.day && S.day.key === run.seed ? S.day.score : 0; rec = old > 0 && o.sum > old; S.day = { key: run.seed, score: Math.max(old, o.sum) }; line = rec ? `Было ${num(old)}, стало лучше.` : old > o.sum ? `Лучший счёт сегодня ${num(old)}.` : 'Завтра будет новая модель.'; }
        else if (solo) line = target ? (o.sum > target ? `Соперник набрал ${num(target)}. Ты впереди на ${num(o.sum - target)}.` : o.sum === target ? 'Ровно столько же, сколько у соперника.' : `До счёта соперника не хватило ${num(target - o.sum)}.`) : 'Отправь код другу и сравните счёт.';
        else {
          if (o.sum > b.one) b.one = o.sum;
          if (pass) { const old = b.sum; run.sum += gain; run.n++; if (run.sum > b.sum) { b.sum = run.sum; b.n = run.n; rec = old > 0 && run.sum - gain <= old; } line = `Серия: ${models(run.n)}, ${num(run.sum)}. Следующая даст ${times(mult(run.n))}.`; S.run[d] = { sum: run.sum, n: run.n, seed: seedFor(d), sec: 0, hints: 0 }; }
          else { line = run.n ? `Серия закончилась: ${models(run.n)}, ${num(run.sum)}.` : `Для серии нужно ${PASS} за сетку.`; fresh(d); }
        }
        keep(); const win = target ? o.sum > target : pass, p = C.mv.mid;
        if (win) { C.mv.won = p; C.mv.wonT = 0; C.mv.wave(p, 1.7); if (o.q >= 950 || rec) C.mv.sprinkle(p); TD.sound.play('win'); TD.buzz([14, 40, 14, 40, 30]); } else { C.mv.wave(p, 0.7); TD.sound.play('fail'); }
        const row = (t, n) => (n ? `<div><dt>${t}</dt><dd>${n > 0 && t !== 'Сетка' ? '+' : ''}${n < 0 ? '−' + num(-n) : num(n)}</dd></div>` : ''), head = target ? (o.sum > target ? 'Побито' : 'Почти') : rec ? 'Рекорд' : r.q >= 1000 ? 'Чисто' : r.q >= 900 ? 'Хорошо' : pass ? 'Засчитано' : 'Есть куда расти';
        setTimeout(() => { if (C.dead()) return; card(`<div class="hd"><h2>${head}</h2><b class="sum">${num(o.sum)}</b></div><dl class="bill">${row('Сетка', o.q)}${row('Ходы', o.moves)}${row('Скорость', o.speed)}${row('Лучше эталона', o.extra)}${row('Подсказки', o.hints)}${!solo && k > 1 && pass ? `<div><dt>Серия ${times(k)}</dt><dd>${num(gain)}</dd></div>` : ''}</dl><small>${line}</small>`, o.sum); }, TD.calm() ? 60 : win ? 900 : 350);
      };
      const card = (html, score) => {
        const w = document.createElement('div'), mine = C.m.clone(); let ref = false; w.className = 'win res'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Итог');
        w.innerHTML = `${html}<div class="row"><button class="btn main" type="button" id="more">${solo ? (day ? 'К выбору' : 'Своя серия') : 'Следующая'}</button><button class="btn" type="button" id="etal" aria-pressed="false">Эталон</button>${score ? '<button class="btn" type="button" id="chal">Вызвать друга</button>' : ''}<button class="btn" type="button" id="redo1">Ещё раз</button></div>`;
        C.host.append(w); C.mv.busy = 1.5; $('.tally').hidden = true; $('#dock').hidden = true; $('#line').hidden = true; $$off(); C.state.done = true;
        $('#more').onclick = () => { if (day) location.hash = 'gen'; else if (solo) location.hash = 'gen-' + d; else ui.route(); };
        // «Ещё раз» открывает ту же модель вне серии
        $('#redo1').onclick = () => { const c = day ? 'gen-day' : 'gen-' + TD.code(d, run.seed0 || run.seed, target).toLowerCase(); if (location.hash.slice(1) === c) ui.route(); else location.hash = c; };
        $('#etal').onclick = () => { ref = !ref; C.mv.won = null; for (const s of C.mv.fs.values()) s.won = 0; C.m.copyFrom(ref ? g.ref : mine); C.mv.wave(C.mv.mid, 1); C.paint(); $('#etal').textContent = ref ? 'Моя сетка' : 'Эталон'; $('#etal').setAttribute('aria-pressed', ref); };
        if (score) $('#chal').onclick = async () => { const t = share(score); try { await navigator.clipboard.writeText(t); say('Вызов скопирован, отправь его другу'); } catch (e) { say(TD.code(d, run.seed0, score)); } };
        $('#more').focus({ preventScroll: true });
      };
      const $$off = () => ['#send', '#hint', '#solve', '#skip', '#undo', '#redo', '#reset'].forEach((s) => { const b = $(s); if (b) b.disabled = true; });

      const hint = () => {
        if (over || C.state.play) return; const a = TD.advise(C.m, g); hints++; run.hints = hints; update(); tip = a; if (!solo) keep(); $('#tips').innerHTML = `<p class="tip">${esc(a.t)}</p>`; TD.sound.play('pt');
        if (a.p) { C.orbit.look(a.n); C.mv.wave(a.p, 0.9); } C.ed().hover(null); say(a.t);
      };
      const deco = (H) => { if (!tip || !tip.p) return; const P = TD.pal, m = C.m; (tip.e || []).forEach((e) => m.t.E.has(e) && H.e.push([e, P.good, 0.06])); (tip.f || []).forEach((f) => m.f.has(f) && H.f.set(f, { c: P.good, k: 0.6, h: 0.7 })); (tip.v || []).forEach((v) => m.v.has(v) && H.v.set(v, { c: P.good, r: 0.2 })); };
      const solve = async () => {
        run.seed0 = run.seed; const lost = run.n ? `Серия закончилась: ${models(run.n)}, ${num(run.sum)}.` : ''; dropS(); $$off(); $('.tally').hidden = true; if (!(await C.demo())) return; over = true; card(`<div class="hd"><h2>Вот так</h2></div><p class="rule">Это один из путей, ${g.par} ${TD.plural(g.par, 'ход', 'хода', 'ходов')}. Нажми «Ещё раз» и повтори сам.</p>${lost ? `<small>${lost}</small>` : ''}`, 0);
      };

      ui.lesson(ex, null, null, {
        crumb: `<a href="#gen">Бесконечный</a><span>/</span><span>${day ? 'Модель дня' : solo ? 'Вызов' : TD.levels[d].name}</span>`,
        head: !solo && run.n ? `<p class="streak"><b>Серия ${run.n}</b><span>${num(run.sum)} очков, сейчас ${times(k)}</span></p>` : target ? `<p class="streak"><b>Цель ${num(target)}</b><span>столько набрал соперник</span></p>` : '',
        row: `<button class="btn" id="hint" type="button">${ico('bulb')}<span>Подсказка, −50</span></button><button class="btn" id="solve" type="button">${ico('play')}<span>Показать решение</span></button>${solo ? '' : `<button class="btn" id="skip" type="button">${ico('go')}<span>Пропустить</span></button>`}`,
        stage: `<div class="tally"><div class="pt"><b id="pts">0</b><span id="pq"></span></div><div class="pb"><i id="pbar"></i></div><dl><div><dt>Ходы</dt><dd id="pmoves"></dd></div><div><dt>Время</dt><dd id="ptime">${time(sec)}</dd></div></dl><button class="btn main" id="send" type="button"><span>Сдать</span></button></div>`,
        poleOk: TD.oddPoles(g), deco, update,
        mount: (c) => {
          C = c; update(); clock = setInterval(tick, 1000); $('#hint').onclick = hint; const serious = () => serial;
          sure($('#send'), 'Точно?', () => { if (!moves()) { say('Сначала почини хоть что-нибудь'); return true; } if (rate().q < PASS) { say(serial ? `Сетка ниже ${PASS}, серия закончится` : `Сетка ниже ${PASS}, в серию не пойдёт`); return true; } return false; }, submit);
          sure($('#solve'), 'Серия закончится?', serious, solve); if ($('#skip')) sure($('#skip'), 'Серия закончится?', serious, () => { S.last = [g.id, ...(S.last || [])].slice(0, 4); dropS(); ui.route(); });
        },
      });
    };
    return { lobby, play, pic, SHOW };
  };
})(window);
