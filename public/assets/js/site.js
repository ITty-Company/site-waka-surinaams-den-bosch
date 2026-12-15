// Waka Surinaams — общий скрипт. Механика (Lenis + motion-kit, прелоадер с честным счётом, шторка страниц, курсор, шапка-прогресс, корзина localStorage, часы Europe/Amsterdam,
// ?demo=1) — по образцу bij-laan-tilburg/site.js; эффекты свои: заголовки «Rol» (строки прокатываются на невидимом цилиндре rotateX 95°→0, 40 мс/буква, спираль Madame Jeanette),
// шапка «Spoor» (рельсы со шпалами = прогресс, едет роти-спираль), шторка «Tawa» (чёрная тава → роти → сворачивается), курсор «Peper» (перчинка на ссылках, «+ add» на блюдах, жаркий шлейф),
// прелоадер «Heet» (тава нагревается по честному %), «Bon» (корзина с реальными ценами) → /order/ (звонок / текст для WhatsApp-SMS-Instagram / показать на кассе). Онлайн-оплаты нет.
import { MK } from '/assets/vendor/motion-kit.js';
const D = window.WK || {}; window.WK = D;
const g = window.gsap, ST = window.ScrollTrigger;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOB = matchMedia('(max-width: 900px)').matches;
const FINE = matchMedia('(pointer: fine)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const page = document.body.dataset.page;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const eur = v => '€ ' + (D.lang === 'nl' ? v.toFixed(2).replace('.', ',') : v.toFixed(2));
const QP = new URLSearchParams(location.search), DEMO = QP.get('demo') === '1';
[window.ScrambleTextPlugin, window.DrawSVGPlugin, window.MotionPathPlugin, window.Flip].forEach(p => p && g.registerPlugin(p));
if (RM) document.documentElement.classList.add('rm');
const darks = () => $$('[data-theme="dark"]');
function isDarkAt(y) { for (const s of darks()) { const r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) return true; } return false; }

// ---------- «Rol»: строка прокатывается снизу на невидимом цилиндре ----------
function prep(el) {
  if (!el || el._ch) return el && el._ch;
  const chars = [], lines = [];
  // разбить по <br> на строки, внутри — слова и буквы (сохраняя <em>)
  const html = el.innerHTML.split(/<br\s*\/?>/i);
  el.innerHTML = html.map(h => `<span class="ln">${h}</span>`).join('');
  $$('.ln', el).forEach(ln => {
    const walk = node => { [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) { const frag = document.createDocumentFragment(); n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return; if (/^\s+$/.test(part)) { frag.append(document.createTextNode(' ')); return; }
          const wd = document.createElement('span'); wd.className = 'wd';
          [...part].forEach(ch => { const c = document.createElement('span'); c.className = 'ch'; c.textContent = ch; wd.append(c); chars.push(c); });
          frag.append(wd); });
        n.replaceWith(frag); }
      else if (n.nodeType === 1) walk(n); }); };
    walk(ln); lines.push(ln);
    if (!RM) { const sp = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sp.setAttribute('class', 'spr'); sp.setAttribute('viewBox', '0 0 100 10'); sp.setAttribute('preserveAspectRatio', 'none');
      sp.innerHTML = '<path d="M0 5 C8 0 12 10 20 5 S32 0 40 5 S52 10 60 5 S72 0 80 5 S92 10 100 5"/>'; ln.append(sp); }
  });
  el._ch = chars; el._ln = lines; el.classList.add('rl-ready'); return chars;
}
function unrol(el) { if (!el || RM) return; prep(el); g.killTweensOf(el._ch); g.set(el._ch, { rotateX: 95, yPercent: 30, opacity: 0 }); }
function rolIn(el, delay = 0) {
  if (!el) return; prep(el);
  if (RM) { g.set(el._ch, { clearProps: 'all' }); return; }
  g.killTweensOf(el._ch);
  g.fromTo(el._ch, { rotateX: 95, yPercent: 30, opacity: 0 }, { rotateX: 0, yPercent: 0, opacity: 1, duration: .9, ease: 'power3.out', stagger: Math.min(.04, .9 / el._ch.length), delay });
  el._ln.forEach((ln, i) => { const p = $('.spr path', ln); if (!p || !window.DrawSVGPlugin) return; g.fromTo(p, { drawSVG: '0% 0%' }, { drawSVG: '0% 100%', duration: .6, ease: 'power2.in', delay: delay + .1 + i * .12 }); g.to(p, { drawSVG: '100% 100%', duration: .5, ease: 'power2.out', delay: delay + .7 + i * .12 }); });
}
D.rol = rolIn; D.unrol = unrol;
D.flip = (el, text) => { if (!el) return; if (RM || !window.ScrambleTextPlugin) { el.textContent = text; return; } g.to(el, { duration: .6, scrambleText: { text, chars: '0123456789', speed: .6 }, overwrite: true }); };
function autoRol() {
  $$('[data-rol]').forEach(el => {
    if (el.closest('.cap') || el.hasAttribute('data-hero')) { prep(el); return; }
    prep(el); unrol(el);
    ST.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => rolIn(el) });
  });
}

// ---------- шапка «Spoor» + меню ----------
function header() {
  const hd = $('[data-hd]'), sl = $$('.sp-rail b', hd), rot = $('.sp-rot', hd), sp = $('.spoor', hd); let lastY = 0, lastN = -1, ang = 0;
  const upd = () => {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight, p = h > 0 ? y / h : 0;
    hd.classList.toggle('is-solid', y > 40);
    hd.classList.toggle('is-hide', y > 400 && y > lastY + 2 && !document.body.classList.contains('menu-open'));
    if (y < lastY - 2) hd.classList.remove('is-hide');
    ang += (y - lastY) * .6; lastY = y;
    const n = Math.round(p * sl.length); if (n !== lastN) { sl.forEach((d, i) => d.classList.toggle('on', i < n)); lastN = n; }
    rot.style.setProperty('--sx', (p * Math.max(0, sp.clientWidth - 26)).toFixed(1) + 'px'); rot.style.setProperty('--sr', ang.toFixed(0) + 'deg');
    hd.classList.toggle('is-dark', isDarkAt(40));
  };
  addEventListener('scroll', upd, { passive: true }); upd();
  const btn = $('.hd-menu'), mm = $('#mm'), links = $$('.mm-a, .mm-foot > *'), tiles = $$('.mm-tiles i');
  const set = open => {
    btn.setAttribute('aria-expanded', open); mm.setAttribute('aria-hidden', !open); document.body.classList.toggle('menu-open', open);
    btn.querySelector('span').textContent = open ? D.close : D.menu;
    if (open) { mm.classList.add('is-open'); MK.lenis && MK.lenis.stop();
      g.fromTo(mm, { clipPath: 'circle(0% at 92% 4%)' }, { clipPath: 'circle(150% at 92% 4%)', duration: RM ? 0 : .7, ease: 'power3.inOut' });
      g.fromTo(tiles, { opacity: 0, scale: .6 }, { opacity: 1, scale: 1, stagger: { each: .015, from: 'end' }, duration: .3, delay: RM ? 0 : .15 });
      g.fromTo(links, { opacity: 0, y: 24, rotateX: 70 }, { opacity: 1, y: 0, rotateX: 0, stagger: .06, delay: RM ? 0 : .3, duration: .6, ease: 'expo.out' }); }
    else { MK.lenis && MK.lenis.start(); g.to(mm, { clipPath: 'circle(0% at 92% 4%)', duration: RM ? 0 : .5, ease: 'power3.in', onComplete: () => mm.classList.remove('is-open') }); }
  };
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (btn.getAttribute('aria-expanded') === 'true') set(false); bonOpen(false); fullBon(false); } });
  $$('.mm a').forEach(a => a.addEventListener('click', () => { const h = a.getAttribute('href'); if (/^(tel|https?)/.test(h)) return; set(false); }));
}

// ---------- шторка «Tawa» ----------
let tawaReveal = Promise.resolve();
function tawaCurtain() {
  const T = $('.tawa'), iron = $('.tawa-iron', T), roti = $('.tawa-roti', T), halves = $$('.tawa-half', T), name = $('[data-tawa-name]');
  if (document.documentElement.classList.contains('tawa-in')) {
    sessionStorage.removeItem('wk-tawa');
    tawaReveal = new Promise(res => {
      T.classList.add('on'); g.set(halves, { scaleX: 1 }); g.set(name, { opacity: 0 });
      g.timeline({ onComplete: () => { T.classList.remove('on'); document.documentElement.classList.remove('tawa-in'); g.set(halves, { clearProps: 'transform' }); res(); } })
        .to(halves, { scaleX: 0, duration: RM ? .01 : .6, ease: 'power2.inOut', stagger: .04 }, .05);
    });
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.hasAttribute('download')) return;
    const href = a.getAttribute('href'); if (!href || href.startsWith('#') || /^(tel|mailto|https?):/.test(href)) return;
    const u = new URL(href, location.href); if (u.origin !== location.origin || (u.pathname === location.pathname && !u.hash)) return;
    if (u.pathname === location.pathname && u.hash) return;
    e.preventDefault();
    let label = 'WAKA';
    for (const [k, arr] of Object.entries(D.paths)) { const i = arr.indexOf(u.pathname); if (i >= 0) { label = D.names[k] || label; if (a.hasAttribute('hreflang')) label = D.langNames[['en', 'nl'][i]]; } }
    name.textContent = label; sessionStorage.setItem('wk-tawa', '1'); T.classList.add('on');
    if (RM) { location.href = u.href; return; }
    T.style.setProperty('--cx', e.clientX + 'px'); T.style.setProperty('--cy', e.clientY + 'px');
    g.set(iron, { clipPath: `circle(0% at ${e.clientX}px ${e.clientY}px)` }); g.set(roti, { scale: 0, rotate: -40 }); g.set(halves, { scaleX: 0 }); g.set(name, { opacity: 0, y: 10 });
    g.timeline({ onComplete: () => { location.href = u.href; } })
      .to(iron, { clipPath: `circle(150% at ${e.clientX}px ${e.clientY}px)`, duration: .45, ease: 'expo.in' })
      .to(roti, { scale: 1, rotate: 0, duration: .45, ease: 'back.out(1.4)' }, '-=.05')
      .to(name, { opacity: 1, y: 0, duration: .2 }, '-=.2')
      .to(halves, { scaleX: 1, duration: .45, ease: 'power2.inOut', stagger: .04 }, '+=.05');
  });
  addEventListener('pageshow', e => { if (e.persisted) { T.classList.remove('on'); g.set(halves, { scaleX: 0 }); g.set(roti, { scale: 0 }); g.set(iron, { clipPath: 'circle(0% at 50% 50%)' }); } });
}

// ---------- курсор «Peper» ----------
function cursor() {
  const c = $('.pep'); if (!c || !FINE || RM) return;
  document.body.classList.add('has-pep');
  const tr = $$('i', c), tag = $('.pep-tag', c);
  const x = g.quickTo(c, 'x', { duration: .14, ease: 'power3' }), y = g.quickTo(c, 'y', { duration: .14, ease: 'power3' });
  let lx = 0, ly = 0, lastChk = 0; const hist = [];
  addEventListener('pointermove', e => {
    x(e.clientX); y(e.clientY); c.classList.add('on');
    const v = Math.hypot(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY;
    hist.unshift([e.clientX, e.clientY]); hist.length = 6;
    c.classList.toggle('fast', v > 18);
    tr.forEach((d, i) => { const h = hist[i + 1]; if (h) { d.style.setProperty('--tx', (h[0] - e.clientX) + 'px'); d.style.setProperty('--ty', (h[1] - e.clientY) + 'px'); } });
    const now = performance.now(); if (now - lastChk > 120) { lastChk = now; c.classList.toggle('dk', isDarkAt(e.clientY)); }
  }, { passive: true });
  document.addEventListener('pointerleave', () => c.classList.remove('on'));
  D.cursorLabel = t => { if (t) { c.classList.add('tag'); tag.textContent = t; } else c.classList.remove('tag'); };
  document.addEventListener('pointerover', e => {
    const add = e.target.closest('[data-add], .bd-r, .bo, .mr-add');
    const a = e.target.closest('a,button,[data-tilt],select');
    c.classList.toggle('add', !!add); c.classList.toggle('link', !!a && !add);
    if (add) { c.classList.add('tag'); tag.textContent = '+ add'; } else if (!e.target.closest('[data-cursor-3d]')) c.classList.remove('tag');
  });
  document.addEventListener('pointerdown', () => g.fromTo($('b', c), { scale: 2.2 }, { scale: 1, duration: .4 }));
}

// ---------- «Bon» (корзина) ----------
const BK = 'wk-bon';
const bGet = () => { try { const a = JSON.parse(localStorage.getItem(BK) || '[]'); return Array.isArray(a) ? a.filter(x => x && x.id && D.items[x.id]) : []; } catch (e) { return []; } };
const bSet = a => { try { localStorage.setItem(BK, JSON.stringify(a)); } catch (e) {} renderBon(); };
const lineName = it => { const I = D.items[it.id]; return `${I.cat} ${I.n}${it.f ? ' (' + it.f + ')' : ''}`; };
const bTotal = a => a.reduce((s, x) => s + D.items[x.id].p * x.q, 0);
function bAdd(id, f, from, q = 1) {
  const a = bGet(), key = id + '|' + (f || ''), ex = a.find(x => x.key === key);
  if (ex) ex.q = Math.min(20, ex.q + q); else a.push({ key, id, f: f || '', q });
  bSet(a); fly(from);
}
function fly(from) {
  const to = $('.hd-bon'); if (!from || !to || RM) { bump(); return; }
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), d = document.createElement('i'); d.className = 'fly'; document.body.append(d);
  const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + b.height / 2;
  g.set(d, { x: x0, y: y0 });
  const tl = g.timeline({ onComplete: () => { d.remove(); bump(); } });
  if (window.MotionPathPlugin) tl.to(d, { motionPath: { path: [{ x: x0, y: y0 }, { x: (x0 + x1) / 2, y: Math.min(y0, y1) - 160 }, { x: x1, y: y1 }], curviness: 1.2 }, rotate: 540, duration: .8, ease: 'power2.in' });
  else tl.to(d, { x: x1, y: y1, duration: .7 });
}
function bump() { $$('.hd-bon').forEach(b => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }); }
function bonText(a = bGet()) { return a.map(it => `${it.q}× ${lineName(it)} — ${eur(D.items[it.id].p * it.q)}`).join('\n'); }
function renderBon() {
  const a = bGet(), n = a.reduce((s, x) => s + x.q, 0), tot = eur(bTotal(a));
  $$('[data-bon-n]').forEach(e => e.textContent = n);
  $$('[data-bon-total]').forEach(e => e.textContent = tot);
  document.body.classList.toggle('has-bon', n > 0);
  const ol = $('[data-bon-list]');
  if (ol) { ol.innerHTML = a.map((it, i) => `<li class="bi"><span class="bi-q">${it.q}×</span><span>${esc(D.items[it.id].n)}<small>${esc(D.items[it.id].cat)}${it.f ? ' · ' + esc(it.f) : ''}</small></span><span class="bi-p">${eur(D.items[it.id].p * it.q)}</span><button type="button" class="bi-x" data-bi="${i}" aria-label="${esc(D.txt.o_rm)}">×</button></li>`).join('');
    $('[data-bon-empty]').hidden = a.length > 0; $('.bon-foot').hidden = !a.length; }
  const oh = $('[data-oh-lines]'); if (oh) oh.textContent = a.length ? bonText(a) : D.txt.o_empty;
  if (page === 'order') renderOrder();
}
function bonOpen(open) {
  const m = $('#bon'); if (!m) return;
  m.classList.toggle('is-open', open); m.setAttribute('aria-hidden', !open); document.body.classList.toggle('bon-on', open);
  if (open) { MK.lenis && MK.lenis.stop(); if (!RM) g.fromTo($('.bon-paper', m), { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .7, ease: 'steps(14)' }); } else MK.lenis && MK.lenis.start();
}
function bon() {
  document.addEventListener('click', e => {
    if (e.target.closest('[data-bon-open]')) bonOpen(true);
    else if (e.target.closest('[data-bon-close]')) bonOpen(false);
    const x = e.target.closest('[data-bi]'); if (x) { const a = bGet(); a.splice(+x.dataset.bi, 1); bSet(a); }
    const add = e.target.closest('[data-add]');
    if (add) { const row = add.closest('[data-id]'); if (row) { const f = $('[data-flav]', row); bAdd(row.dataset.id, f && f.value, add); add.classList.add('ok'); setTimeout(() => add.classList.remove('ok'), 1200); } }
  });
  addEventListener('storage', e => { if (e.key === BK) renderBon(); });
  renderBon();
}

// ---------- время Den Bosch (Europe/Amsterdam) + «nu open» ----------
function amsNow(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', weekday: 'short', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', hour12: false }).formatToParts(date).map(p => [p.type, p.value]));
  const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.weekday), h = +parts.hour % 24, m = +parts.minute;
  return { wd, h, m, hm: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`, day: +parts.day, month: +parts.month };
}
const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
function openState(n) {
  const S = D.st, iv = (D.hours || [])[n.wd] || [], now = n.h * 60 + n.m;
  if (n.wd === D.satCall) return { on: false, txt: S.sat_now };
  for (const [a, b] of iv) if (now >= toMin(a) && now < toMin(b)) return { on: true, txt: `${S.open_now} · ${S.until} ${b}` };
  for (const [a] of iv) if (now < toMin(a)) return { on: false, txt: `${S.closed_now} · ${S.opens} ${a}` };
  for (let k = 1; k <= 7; k++) { const d = (n.wd + k) % 7, nx = (D.hours || [])[d] || []; if (nx.length) return { on: false, txt: `${S.closed_now} · ${S.opens} ${D.daysS[d]} ${nx[0][0]}` }; }
  return { on: false, txt: S.closed_now };
}
function clocks() {
  const tick = first => { const n = amsNow(); $$('[data-ams]').forEach(el => first ? D.flip(el, n.hm) : (el.textContent !== n.hm && D.flip(el, n.hm)));
    const st = openState(n); $$('[data-open]').forEach(el => { el.textContent = st.txt; el.classList.toggle('on', st.on); });
    $$('.hrs li').forEach(li => li.classList.toggle('today', +li.dataset.day === n.wd)); };
  tick(true); setInterval(() => tick(false), 20000);
}

// ---------- прелоадер «Heet» ----------
function preloader(tasks) {
  const P = $('[data-pre]');
  const skip = !P || QP.has('fp') || QP.has('p') || QP.has('at') || QP.has('skip') || DEMO || sessionStorage.getItem('wk-pre');
  if (skip) { if (P) P.remove(); return Promise.all(tasks.map(t => t(() => {}).catch(() => {}))).then(() => {}, () => {}); }
  sessionStorage.setItem('wk-pre', '1');
  document.documentElement.classList.add('is-pre');
  const num = $('[data-pre-n]', P), sp = $$('.pre-spots b', P); let shown = 0, target = 0;
  const w = tasks.map(() => 0), set = (i, v) => { w[i] = Math.max(w[i], v); target = w.reduce((s, x) => s + x, 0) / w.length; };
  tasks.forEach((t, i) => t(v => set(i, v)).then(() => set(i, 1), () => set(i, 1)));
  return new Promise(res => {
    const t0 = performance.now(); let lt = t0;
    (function tick(now) {
      now = now || performance.now(); const dt = Math.min(1 / 30, (now - lt) / 1000); lt = now;
      shown += (Math.min(target, (now - t0) / 900) - shown) * (1 - Math.exp(-dt * 7));
      if (target >= 1 && shown > .985) shown = 1;
      num.textContent = String(Math.round(shown * 100)).padStart(3, '0'); P.style.setProperty('--k', shown.toFixed(3));
      const k = Math.round(shown * sp.length); sp.forEach((c, i) => c.classList.toggle('on', i < k));
      if (shown >= 1 || now - t0 > 9000) {
        num.textContent = '100'; P.style.setProperty('--k', 1);
        const o = { h: 0 };
        g.timeline({ onComplete: () => { P.remove(); document.documentElement.classList.remove('is-pre'); res(); } })
          .to($$('.pre-n, .pre-t, .pre-logo', P), { opacity: 0, y: -12, duration: RM ? .01 : .3, stagger: .04, delay: .25 })
          .to($('.pre-tawa', P), { scale: .2, rotate: 200, duration: RM ? .01 : .6, ease: 'back.in(1.6)' }, '<')
          .to(o, { h: 150, duration: RM ? .01 : .8, ease: 'power3.in', onUpdate: () => P.style.setProperty('--h', o.h + 'vmax') }, '-=.25');
        return;
      }
      requestAnimationFrame(tick);
    })();
  });
}

// ---------- главная ----------
async function home() {
  const film = $('#film'), d3 = $('#rol');
  const tasks = [
    up => document.fonts ? document.fonts.ready.then(() => up(1)) : Promise.resolve(),
    async up => { if (!film) return; const { initFilm } = await import('/assets/js/film.js'); const api = initFilm(film, D); await api.ready; up(1); },
    up => { if (!d3) return Promise.resolve(); return import('/assets/js/rol3d.js').then(({ initRol }) => initRol({ canvas: $('.d3-cv', d3), section: d3, labels: $$('.d3-lab', d3), partNames: D.parts,
      onHover: n => D.cursorLabel && D.cursorLabel(n), onProgress: up, onFrame: d3Frame })).then(api => { D.rol3d = api; }).catch(e => { console.info('3D off:', e && e.message); d3.classList.add('no3d'); }); },
  ];
  const steps = $$('.d3-step', d3), partN = $('[data-d3-part]', d3), spotsN = $('[data-d3-spots]', d3), done = $('.d3-done', d3); let lastS = -1, doneOn = false, lastSp = -1;
  const SB = [0, .05, .16, .35, .45, .53, .9];
  function d3Frame(p, ti, st) {
    let s = 0; SB.forEach((b, i) => { if (p >= b) s = i; });
    if (s !== lastS) { steps.forEach((e, i) => e.classList.toggle('on', i === s)); lastS = s; }
    if (partN) partN.textContent = '0' + ((ti >= 0 ? ti : 0) + 1) + (ti >= 0 && D.parts ? ' · ' + D.parts[ti].toUpperCase() : '');
    if (spotsN && st && st.spots !== lastSp) { lastSp = st.spots; spotsN.textContent = String(st.spots).padStart(2, '0'); }
    d3.classList.toggle('is-tour', ti >= 0); d3.classList.toggle('is-exp', p > .53 && p < .86); d3.classList.toggle('is-tawa', p > .04 && p < .36);
    const dn = p > .93; if (dn !== doneOn) { doneOn = dn; done.classList.toggle('on', dn); if (dn) { prep(done); rolIn(done); } }
  }
  if (!RM) unrol($('.cap--bl .cap-h'));
  await document.fonts.ready;
  await preloader(tasks);
  await tawaReveal;
  rolIn($('.cap--bl .cap-h'), .05);
  if (!RM && film) g.from($$('.cap--bl .cap-k, .cap--bl .cap-p, .cap--bl .btn, .hud-l, .hud-r'), { opacity: 0, y: 20, duration: .8, stagger: .08, delay: .3, ease: 'power3.out' });
  perron(); waka(); halal(); board(); reviews(); station(); finale(); edges();
  ST.sort && ST.sort(); ST.refresh();
  const go = y => { if (MK.lenis) MK.lenis.resize(); scrollTo(0, y); if (MK.lenis) MK.lenis.scrollTo(y, { immediate: true, force: true }); };
  const jump = (sec, f) => { if (!sec) return; go(sec.getBoundingClientRect().top + scrollY + f * (sec.offsetHeight - innerHeight)); };
  if (QP.has('fp')) jump(film, +QP.get('fp')); else if (QP.has('p')) jump(d3, +QP.get('p'));
  else if (QP.has('at')) { const el = $(QP.get('at')); if (el) { const st = ST.getAll().find(s => s.pin && (s.trigger === el || el.contains(s.trigger))); go(st ? st.start + (+QP.get('f') || 0) * (st.end - st.start) : el.getBoundingClientRect().top + scrollY + (+QP.get('f') || 0) * el.offsetHeight); } }
  if (DEMO) demo();
}
function edges() {   // переходы между секциями — все разные
  if (RM) return;
  const d3 = $('#rol'); if (d3) {   // тава-портал: 3D раскрывается кругом из центра
    g.fromTo(d3, { clipPath: 'circle(4% at 50% 50%)' }, { clipPath: 'circle(80% at 50% 50%)', ease: 'none', scrollTrigger: { trigger: d3, start: 'top bottom', end: 'top top', scrub: true, onLeave: () => d3.style.clipPath = 'none', onEnterBack: () => d3.style.clipPath = 'circle(80% at 50% 50%)' } });
    const tiles = $$('.d3-tiles b', d3);   // выход из 3D: квадраты плитки закрывают кадр по диагонали
    g.to(tiles, { scale: 1.02, ease: 'none', stagger: { each: .02, grid: [5, 8], from: 'start', axis: null }, scrollTrigger: { trigger: d3, start: 'bottom 118%', end: 'bottom 101%', scrub: true } });
  }
  const wa = $('#waka'); if (wa) g.fromTo(wa, { clipPath: 'polygon(0 14%, 100% 0, 100% 100%, 0 100%)' }, { clipPath: 'polygon(0 0%, 100% 0, 100% 100%, 0 100%)', ease: 'none', scrollTrigger: { trigger: wa, start: 'top bottom', end: 'top 25%', scrub: true } });
  const ha = $('#halal'); if (ha) g.fromTo(ha, { clipPath: 'polygon(0 0, 100% 7%, 100% 100%, 0 100%)' }, { clipPath: 'polygon(0 0, 100% 0%, 100% 100%, 0 100%)', ease: 'none', scrollTrigger: { trigger: ha, start: 'top bottom', end: 'top 30%', scrub: true } });
  const sl = $$('.ha-slats b'); if (sl.length) g.to(sl, { rotateX: 0, ease: 'none', stagger: .1, scrollTrigger: { trigger: '#halal', start: 'bottom 85%', end: 'bottom 15%', scrub: true } });
  const vs = $('#visit .vs-doors'); if (vs) g.to($$('b', vs), { xPercent: i => i ? 102 : -102, ease: 'power1.in', scrollTrigger: { trigger: '#visit', start: 'top 85%', end: 'top 15%', scrub: true } });
  const rv = $('#reviews'); if (rv) g.fromTo($('.rv-perf', rv), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.1, ease: 'power2.inOut', scrollTrigger: { trigger: rv, start: 'top 92%' } });
}
function perron() {
  const s = $('#perron'); if (!s || RM) return;
  const r = $$('.pe-rail path', s);
  if (window.DrawSVGPlugin) g.from(r, { drawSVG: '0%', ease: 'none', stagger: .1, scrollTrigger: { trigger: s, start: 'top 80%', end: 'top 10%', scrub: true } });
  const wh = $$('.wg-wh', s); let rot = 0;
  ST.create({ trigger: s, start: 'top bottom', end: 'bottom top', onUpdate: st => { rot += st.getVelocity() / 60; wh.forEach(w => w.style.setProperty('--wr', rot.toFixed(0) + 'deg')); const v = clamp(st.getVelocity() / 3000, -1, 1); g.to($$('.wg', s), { skewX: -v * 4, duration: .3, overwrite: 'auto' }); } });
}
function waka() {
  const s = $('#waka'); if (!s) return;
  const ws = $$('.ww', s), st = $$('.wa-steps li', s);
  const set = p => { const k = Math.round(p * ws.length); ws.forEach((w, i) => w.classList.toggle('on', i < k)); const j = Math.min(st.length - 1, Math.floor(p * st.length)); st.forEach((li, i) => { li.classList.toggle('on', i <= j && p > .02); li.classList.toggle('cur', i === j && p > .02); }); };
  if (RM) { set(1); return; }
  const pin = innerHeight > 560;
  ST.create({ trigger: s, start: pin ? 'top top' : 'top 70%', end: pin ? '+=160%' : 'bottom 40%', pin: pin ? '.wa-stick' : false, scrub: .4, onUpdate: x => set(x.progress) });
}
function halal() {
  const s = $('#halal'); if (!s) return;
  const a = $('.ha-a span', s), b = $('.ha-b span', s);
  if (RM) return;
  const pin = innerHeight > 600 && !MOB;
  g.timeline({ scrollTrigger: { trigger: s, start: pin ? 'top top' : 'top bottom', end: pin ? '+=140%' : 'bottom top', pin: pin ? '.ha-stick' : false, scrub: .5 } })
    .fromTo(a, { xPercent: 0 }, { xPercent: -38, ease: 'none' }, 0).fromTo(b, { xPercent: -38 }, { xPercent: 0, ease: 'none' }, 0)
    .from($$('.tk', s), { y: 80, rotate: i => (i % 2 ? 8 : -8), opacity: 0, stagger: .05, duration: .25 }, .05)
    .from($('.ha-sv path', s), { drawSVG: '0%', duration: .4 }, .2)
    .from($$('.ha-scale li', s), { scale: 0, stagger: .05, duration: .15 }, .3);
}
function flapIn(cell, delay) {   // split-flap: буквы перебираются клапанами
  const txt = cell.dataset.flap; cell.innerHTML = [...txt].map(ch => `<span class="fl">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('');
  if (RM) return;
  const AL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789€:';
  $$('.fl', cell).forEach((f, i) => { const fin = f.textContent; let n = 4 + (i % 5);
    g.fromTo(f, { rotateX: -90 }, { rotateX: 0, duration: .09, repeat: n, delay: delay + i * .025, ease: 'none', onRepeat: () => { f.textContent = AL[(Math.random() * AL.length) | 0]; }, onComplete: () => { f.textContent = fin; } }); });
}
function board() {
  const s = $('#board'); if (!s) return;
  const rows = $$('.bd-r', s);
  ST.create({ trigger: s, start: 'top 70%', once: true, onEnter: () => rows.forEach((r, i) => $$('[data-flap]', r).forEach((c, k) => flapIn(c, i * .12 + k * .05))) });
  rows.forEach(r => { const go = () => { bAdd(r.dataset.addId, '', $('.bd-plus', r)); r.classList.add('ok'); setTimeout(() => r.classList.remove('ok'), 1200); };
    r.addEventListener('click', go); r.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
}
function reviews() {
  const s = $('#reviews'); if (!s) return;
  const big = $('[data-dec]', s), tix = $$('.tc', s);
  if (RM) { tix.forEach(t => t.classList.add('punched')); return; }
  const o = { v: 0 }; g.to(o, { v: 4.3, duration: 1.6, ease: 'power2.out', scrollTrigger: { trigger: s, start: 'top 70%' }, onUpdate: () => big.textContent = o.v.toFixed(1).replace('.', D.lang === 'nl' ? ',' : '.') });
  tix.forEach((t, i) => g.from(t, { x: 120, rotate: 8, opacity: 0, duration: .9, ease: 'expo.out', scrollTrigger: { trigger: t, start: 'top 85%', onEnter: () => setTimeout(() => t.classList.add('punched'), 500) } }));
}
function station() {
  $$('svg.stn').forEach(svg => {
    const path = $('.sn-route', svg), dot = $('.sn-dot', svg); if (RM || !window.DrawSVGPlugin) return;
    const tl = g.timeline({ scrollTrigger: { trigger: svg, start: 'top 80%', end: 'bottom 50%', scrub: .8 } });
    tl.from($$('.sn-plat rect', svg), { scaleX: 0, transformOrigin: '0 50%', stagger: .05, duration: .3 }, 0).from($$('.sn-tr', svg), { drawSVG: '0%', stagger: .05, duration: .3 }, 0)
      .from($('.sn-bridge', svg), { scaleX: 0, transformOrigin: '50% 50%', duration: .4 }, .2).from($$('.sn-stair', svg), { drawSVG: '0%', duration: .3 }, .4)
      .from(path, { drawSVG: '0%', duration: 1, ease: 'none' }, .5).from($('.sn-pin', svg), { y: -30, opacity: 0, duration: .25 }, 1.3);
    if (window.MotionPathPlugin) tl.to(dot, { motionPath: { path, align: path, alignOrigin: [.5, .5] }, duration: 1, ease: 'none' }, .5);
  });
}
function finale() {
  const ft = $('.ft'); if (!ft || RM) return;
  g.timeline({ scrollTrigger: { trigger: ft, start: 'top 85%', end: 'bottom bottom', scrub: .6 } })
    .fromTo($$('.fwc', ft), { rotateX: 95, yPercent: 30, opacity: 0, transformPerspective: 900 }, { rotateX: 0, yPercent: 0, opacity: 1, stagger: .08, duration: .5, ease: 'power3.out' }, 0)
    .fromTo($$('.ft-rail b', ft), { opacity: 0 }, { opacity: .5, stagger: .01, duration: .1 }, .1);
  const rot = $('.ft-rot', ft);
  if (rot) { const run = () => g.fromTo(rot, { x: -60, rotate: 0 }, { x: () => ft.clientWidth + 20, rotate: 1080, duration: 5, ease: 'power1.inOut' }); ST.create({ trigger: ft, start: 'top 70%', once: true, onEnter: () => { run(); setInterval(run, 20000); } }); }
}
function demo() {
  const total = (+QP.get('len') || 80) * 1000, H = () => document.documentElement.scrollHeight - innerHeight; const t0 = performance.now();
  window.__demo = { t: 0 };
  (function step(now) { const t = clamp((now - t0) / total), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, u = (t * .7 + e * .3); window.__demo.t = t; const y = H() * u;
    if (MK.lenis) MK.lenis.scrollTo(y, { immediate: true }); else scrollTo(0, y); if (t < 1) requestAnimationFrame(step); })(t0);
}

// ---------- /menu/ ----------
async function menu() {
  const tabs = $$('.tab'), blocks = $$('.mb'), cnt = $('[data-cat-n]');
  const pick = k => {
    const st = window.Flip && !RM ? Flip.getState(blocks) : null;
    tabs.forEach(x => { const on = x.dataset.tab === k; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); });
    let n = 0; blocks.forEach(c => { const on = k === 'all' || c.dataset.cat === k; c.classList.toggle('is-hid', !on); if (on) n += $$('.mr', c).length; });
    if (cnt) D.flip(cnt, String(n));
    if (st) Flip.from(st, { duration: .55, ease: 'power3.inOut', absolute: true, onEnter: el => g.fromTo(el, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .4 }), onLeave: el => g.to(el, { opacity: 0, y: -20, duration: .3 }) });
    setTimeout(() => ST.refresh(), 600);
  };
  tabs.forEach(t => t.addEventListener('click', () => pick(t.dataset.tab)));
  const h = location.hash.slice(1); if (blocks.some(b => b.id === h)) pick(h);
  if (!RM) { blocks.forEach(b => g.from($$('.mr', b), { opacity: 0, x: -30, stagger: .03, duration: .5, ease: 'expo.out', scrollTrigger: { trigger: b, start: 'top 85%' } }));
    g.from(blocks, { opacity: 0, y: 60, stagger: .06, duration: .8, ease: 'expo.out', scrollTrigger: { trigger: '.ml-grid', start: 'top 85%' } }); }
  await tawaReveal;
  const gl = $('.mh-glass');
  if (gl && !RM) g.timeline().fromTo(gl, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.2, ease: 'power4.inOut' }).fromTo($('img', gl), { scale: 1.25 }, { scale: 1, duration: 2, ease: 'power3.out' }, 0);
  rolIn($('.mh-h'), .3); finale();
}
// ---------- /order/ ----------
function renderOrder() {
  const a = bGet(), ol = $('[data-ob-list]'); if (!ol) return;
  ol.innerHTML = a.map((it, i) => `<li class="obi"><div class="obi-t"><b>${esc(D.items[it.id].n)}</b><span>${esc(D.items[it.id].cat)}${it.f ? ' · ' + esc(it.f) : ''} · ${eur(D.items[it.id].p)}</span></div>
    <div class="obi-q" role="group" aria-label="${esc(D.txt.o_qty)}"><button type="button" data-q="${i}" data-d="-1" aria-label="−">−</button><span>${it.q}</span><button type="button" data-q="${i}" data-d="1" aria-label="+">+</button></div>
    <b class="obi-p">${eur(D.items[it.id].p * it.q)}</b><button type="button" class="obi-x" data-bi="${i}">${esc(D.txt.o_rm)}</button></li>`).join('');
  $('[data-ob-empty]').hidden = a.length > 0; $('[data-ob-clear]').hidden = !a.length;
  const ct = $('[data-call-txt]'); if (ct) ct.textContent = a.length ? bonText(a) + `\n${D.txt.o_total}: ${eur(bTotal(a))}` : '—';
  const fb = $('[data-fb-t]'); if (fb) fb.textContent = a.length ? bonText(a) : D.txt.o_empty;
}
function timeOptions() {
  const sel = $('[data-times]'); if (!sel) return;
  const T = D.txt, out = []; const base = Date.now();
  for (let k = 0; k < 8 && out.length < 24; k++) {
    const n = amsNow(new Date(base + k * 864e5)), iv = D.hours[n.wd] || []; if (!iv.length) continue;
    for (const [a, b] of iv) for (let m = toMin(a) + 15; m <= toMin(b) - 15; m += 15) {
      if (k === 0 && m < n.h * 60 + n.m + 20) continue;
      const hm = `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, lab = `${k === 0 ? T.o_today : k === 1 ? T.o_tomorrow : D.days[n.wd]} ${n.day}-${n.month} · ${hm}`;
      if (out.length < 24) out.push(`<option value="${esc(lab)}">${esc(lab)}</option>`);
    }
  }
  sel.insertAdjacentHTML('beforeend', out.join(''));
}
function fullBon(open) { const f = $('[data-fullbon]'); if (!f) return; f.hidden = !open; document.body.style.overflow = open ? 'hidden' : ''; if (open && !RM) g.from($('.fb-paper', f), { y: 60, rotate: -3, opacity: 0, duration: .6, ease: 'back.out(1.6)' }); }
async function order() {
  document.addEventListener('click', e => {
    const q = e.target.closest('[data-q]'); if (q) { const a = bGet(), it = a[+q.dataset.q]; if (!it) return; it.q = clamp(it.q + +q.dataset.d, 1, 20); bSet(a); }
    if (e.target.closest('[data-ob-clear]')) bSet([]);
    if (e.target.closest('[data-full]')) fullBon(true); if (e.target.closest('[data-full-x]')) fullBon(false);
  });
  const tabs = $$('.ot'), panes = $$('.op');
  tabs.forEach(t => t.addEventListener('click', () => {
    tabs.forEach(x => { const on = x === t; x.classList.toggle('is-on', on); x.setAttribute('aria-selected', on); });
    panes.forEach(p => { const on = p.id === 'op-' + t.dataset.ot; p.hidden = !on; p.classList.toggle('is-on', on); if (on && !RM) g.from(p, { opacity: 0, y: 20, duration: .4 }); });
  }));
  timeOptions();
  const f = $('[data-of]'), slip = $('[data-slip]'), T = D.txt;
  const err = (k, m) => { const e = $(`[data-e="${k}"]`, f); if (e) e.textContent = m || ''; const inp = f.elements[k]; if (inp) inp.classList.toggle('err', !!m); };
  f.addEventListener('input', e => err(e.target.name, ''));
  f.addEventListener('submit', e => {
    e.preventDefault(); let ok = true;
    const name = f.elements.name.value.trim(), time = f.elements.time.value;
    err('empty', ''); if (!bGet().length) { err('empty', T.o_f_err_empty); ok = false; }
    if (!name) { err('name', T.o_f_err_name); ok = false; }
    if (!time) { err('time', T.o_f_err_time); ok = false; }
    if (!ok) { const first = f.querySelector('.err'); if (first) first.focus(); if (!RM) g.fromTo(f, { x: -6 }, { x: 0, duration: .5, ease: 'elastic.out(1,.3)' }); return; }
    const a = bGet(), txt = [`${T.o_txt_h} — Waka Surinaams (${D.addr})`, `${T.o_f_name}: ${name}`, `${T.o_f_time}: ${time}`, '', bonText(a), `${T.o_total}: ${eur(bTotal(a))}`];
    if (f.elements.note.value.trim()) txt.push('', `${T.o_f_note}: ${f.elements.note.value.trim()}`);
    txt.push('', T.price_note);
    $('[data-slip-t]').textContent = txt.join('\n'); slip.hidden = false;
    const sh = $('[data-slip-share]'); if (navigator.share) sh.hidden = false;
    if (!RM) g.from(slip, { y: -30, rotate: -1.5, opacity: 0, duration: .8, ease: 'elastic.out(1,.5)' });
    slip.scrollIntoView({ block: 'nearest' });
  });
  const copy = async s => { try { await navigator.clipboard.writeText(s); } catch (er) { const ta = document.createElement('textarea'); ta.value = s; document.body.append(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) {} ta.remove(); } };
  $('[data-slip-copy]').addEventListener('click', async () => { await copy($('[data-slip-t]').textContent); $('[data-slip-msg]').textContent = T.o_copied; });
  $('[data-slip-share]').addEventListener('click', () => { navigator.share && navigator.share({ text: $('[data-slip-t]').textContent }).catch(() => {}); });
  renderOrder();
  await tawaReveal; rolIn($('.oh-h'), .2);
  if (!RM) g.fromTo('.oh-strip', { clipPath: 'inset(0 0 100% 0)', y: -40 }, { clipPath: 'inset(0 0 0% 0)', y: 0, duration: 1.4, ease: 'steps(18)', delay: .3 });
  finale();
}
// ---------- /roti-rol/ ----------
async function rolPage() {
  const sec = $('.rh'), cv = $('.rh-cv');
  import('/assets/js/rol3d.js').then(({ initRol }) => initRol({ canvas: cv, section: sec, mode: 'idle', partNames: D.parts, onHover: n => D.cursorLabel && D.cursorLabel(n) }))
    .then(api => { D.rol3d = api; const o = sel(); if (o.fill) api.setFill(D.fillCol[o.fill]); }).catch(e => { console.info('3D off:', e && e.message); sec.classList.add('no3d'); });
  const KEY = 'wk-build', sel = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} render(true); };
  const rb = $('[data-rb]'), lines = $('[data-rb-lines]'), tot = $('[data-rb-total]'), msg = $('[data-rb-msg]'), spi = $('.rb-spi'), spB = $('.rb-spi .spi-b');
  function render(anim) {
    const o = sel(), L = [];
    $$('.bo').forEach(b => { const on = (o[b.dataset.k] || '') === b.dataset.v; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
    ['fill', 'drink', 'side'].forEach(k => { if (o[k] && D.items[o[k]]) L.push(D.items[o[k]]); });
    lines.innerHTML = L.map(I => `<li><span>${esc(I.cat)} ${esc(I.n)}</span><b>${eur(I.p)}</b></li>`).join('');
    $('[data-rb-empty]').hidden = !!o.fill;
    tot.textContent = eur(L.reduce((s, I) => s + I.p, 0));
    if (o.fill) { spB.style.fill = D.fillCol[o.fill]; D.rol3d && D.rol3d.setFill(D.fillCol[o.fill]); }
    if (anim && !RM) { g.fromTo(spi, { rotate: -200 }, { rotate: 0, duration: .9, ease: 'back.out(1.4)' }); g.fromTo(rb, { rotate: -1.5 }, { rotate: 0, duration: 1, ease: 'elastic.out(1,.35)' }); }
  }
  document.addEventListener('click', e => { const b = e.target.closest('.bo'); if (!b) return; const o = sel(); o[b.dataset.k] = b.dataset.v; save(o); });
  $('[data-rb-add]').addEventListener('click', e => {
    const o = sel(); if (!o.fill) { msg.textContent = D.txt.rr_pick; if (!RM) g.fromTo(rb, { x: -6 }, { x: 0, duration: .5, ease: 'elastic.out(1,.3)' }); return; }
    ['fill', 'drink', 'side'].forEach(k => { if (o[k]) { const I = D.items[o[k]]; bAdd(o[k], I.f ? I.f[0] : '', e.currentTarget); } }); msg.textContent = D.txt.rr_added;
  });
  render(false);
  if (!RM) { const ln = $('.in-line path'); if (ln && window.DrawSVGPlugin) g.from(ln, { drawSVG: '0%', ease: 'none', scrollTrigger: { trigger: '.in', start: 'top 60%', end: 'bottom 70%', scrub: true } });
    g.from($$('.in-list li'), { opacity: 0, x: -40, stagger: .1, duration: .7, ease: 'expo.out', scrollTrigger: { trigger: '.in-list', start: 'top 80%' } });
    g.from($$('.bs'), { opacity: 0, y: 50, stagger: .12, duration: .8, ease: 'expo.out', scrollTrigger: { trigger: '.bu', start: 'top 75%' } }); }
  await tawaReveal; rolIn($('.rh-h'), .2); finale();
}
// ---------- /about/ ----------
async function about() {
  if (!RM) {
    const tl = $('.tl-track'); if (tl) { g.from($$('.tl-i'), { opacity: 0, y: 40, stagger: .15, duration: .8, ease: 'expo.out', scrollTrigger: { trigger: tl, start: 'top 80%' } });
      const rot = $('.tl-rot'); if (rot) g.fromTo(rot, { x: 0, rotate: 0 }, { x: () => tl.clientWidth - 44, rotate: 900, ease: 'none', scrollTrigger: { trigger: tl, start: 'top 80%', end: 'bottom 30%', scrub: true } }); }
    const st = $('.hal-stamp'); if (st) g.from(st, { scale: 2.4, rotate: 20, opacity: 0, duration: .5, ease: 'power4.in', scrollTrigger: { trigger: st, start: 'top 75%' }, onComplete: () => g.fromTo('.hal', { x: -6 }, { x: 0, duration: .4, ease: 'elastic.out(1,.3)' }) });
  }
  await tawaReveal;
  if (!RM) { g.fromTo('.ah-img', { scale: 1.2, xPercent: 6 }, { scale: 1, xPercent: 0, duration: 2.6, ease: 'power2.out' }); g.from(['.ah-sub'], { opacity: 0, y: 24, delay: .6, duration: .8 }); }
  rolIn($('.ah-h'), .1); finale();
}
// ---------- /visit/ ----------
async function visit() {
  station();
  if (!RM) {
    g.from($$('.vt .hrs li'), { opacity: 0, x: -30, stagger: .06, duration: .6, scrollTrigger: { trigger: '.vt', start: 'top 75%' } });
    const vf = $('.vf'); if (vf) { g.fromTo('.vf-m', { rotate: 0 }, { rotate: 720, ease: 'none', scrollTrigger: { trigger: vf, start: 'top bottom', end: 'bottom top', scrub: true } }); g.fromTo('.vf-h', { rotate: 0 }, { rotate: 60, ease: 'none', scrollTrigger: { trigger: vf, start: 'top bottom', end: 'bottom top', scrub: true } }); }
  }
  await tawaReveal;
  if (!RM) { g.fromTo('.vh-img', { scale: 1.15, filter: 'brightness(.3)' }, { scale: 1, filter: 'brightness(1)', duration: 2.4, ease: 'power2.out' });
    g.from(['.vh-sub', '.vh .now', '.vh .btns'], { opacity: 0, y: 24, stagger: .1, delay: .6, duration: .8, ease: 'power3.out' }); }
  rolIn($('.vh-h'), .1); finale();
}
function e404() { tawaReveal.then(() => rolIn($('.e-h'), .1)); finale(); }

// ---------- старт ----------
function start() {
  MK.init();
  header(); tawaCurtain(); cursor(); bon(); clocks();
  autoRol();
  $$('.btn').forEach(b => b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.setProperty('--bx', (e.clientX - r.left) + 'px'); b.style.setProperty('--by', (e.clientY - r.top) + 'px'); }));
  if (page === 'home') home();
  else if (page === 'menu') menu();
  else if (page === 'order') order();
  else if (page === 'rol') rolPage();
  else if (page === 'about') about();
  else if (page === 'visit') visit();
  else e404();
  addEventListener('load', () => ST.refresh());
}
start();
