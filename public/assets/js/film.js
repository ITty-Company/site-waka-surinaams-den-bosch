// Фильм «Van deeg tot rol — één dag op de passerelle»: 7 кадров k1–k7 (Z-Image, sfeerbeeld) + 6 переходов LTX c1–c6 — только годные куски (_notes/clips_plan.py),
// скраб по скроллу, H.264 all-intra -g 1. Механика — копия bij-laan-tilburg/film.js: глава = кадр с медленным наездом + живой слой (утренний блеск рельсов, пар над тавой,
// марево над витриной, блики на крафте, солнечные пятна на плитке, золотая пыль у поезда, тёплые лампы синего часа); переход = клип по скроллу;
// нет клипа -> ken-burns + кросс-фейд по кадрам; брак LTX вырезан, стык — растворение или шторка «Tawa» прямо в канвасе (чёрная тава → роти → сворачивается).
// ?fp=0..1 — стоп-кадр. reduced-motion — без наездов и живого слоя.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const ANCH = [[.45, .5], [.5, .62], [.35, .6], [.55, .6], [.4, .62], [.55, .5], [.45, .5]];
const ZOOM = [1, 1.1, 1.06, 1.1, 1.08, 1.04, 1.02];
const GRADE = [['rgba(140,170,210,A)', 'soft-light', .45], ['rgba(255,236,200,A)', 'soft-light', .3], ['rgba(255,214,150,A)', 'soft-light', .35], ['rgba(255,226,180,A)', 'soft-light', .3], ['rgba(255,200,120,A)', 'soft-light', .4], ['rgba(255,160,60,A)', 'soft-light', .55], ['rgba(40,60,150,A)', 'multiply', .3]];
const KETJAP = '#24140C', KURKUMA = '#D99A1E', MJ = '#E8442A', ROTI = '#F6ECD8';

export function initFilm(sec, D) {
  const F = D.film || { k: [], c: [] };
  const NK = F.k.length, HOLD = 1.45, TAIL = .7, UNITS = NK * HOLD + (NK - 1) + TAIL;
  const mob = matchMedia('(max-width: 760px)').matches, RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = sec.querySelector('.film-cv'), ctx = cv.getContext('2d', { alpha: false });
  const caps = [...sec.querySelectorAll('.cap')], chn = sec.querySelector('[data-chn]'), clock = sec.querySelector('[data-clock]'), hint = sec.querySelector('.film-hint');
  const marks = [...sec.querySelectorAll('.hs')], veil = sec.querySelector('.film-veil');
  let WK = 0, WK0 = -1, dirty = true;
  const CLOCK = D.clock || [];
  const mkImg = src => { const im = new Image(); im.decoding = 'async'; im.src = src; im._ok = false; im.onload = () => { im._ok = true; dirty = true; }; return im; };
  const imgs = F.k.map(k => mkImg(mob && k.s ? k.s : k.d));
  const ready = new Promise(res => { const f = imgs[0]; if (!f) return res(); if (f.complete && f.naturalWidth) return res(); f.addEventListener('load', res); f.addEventListener('error', res); setTimeout(res, 5000); });
  const vids = F.c.map(c => c ? ({ src: mob ? c.m : c.mp4, wipe: !!c.wipe, j: c.j || .5, el: null, ok: false }) : ({ src: null, wipe: false, j: .5, el: null, ok: false }));
  function loadClip(i) {
    const v = vids[i]; if (!v || v.el || !v.src) return;
    const el = v.el = document.createElement('video');
    el.muted = true; el.playsInline = true; el.preload = 'auto'; el.setAttribute('muted', ''); el.setAttribute('playsinline', '');
    el.addEventListener('loadeddata', () => { v.ok = true; dirty = true; });
    el.addEventListener('seeked', () => { dirty = true; });
    el.addEventListener('error', () => { v.ok = false; });
    el.src = v.src; el.load();
  }
  const MOTES = Array.from({ length: mob ? 22 : 48 }, (_, i) => ({ x: (i * .618) % 1, y: (i * .382 + .13) % 1, r: .6 + (i % 4) * .5, ph: i * 1.7, s: .02 + (i % 5) * .008 }));
  let dpr = 1, ps = 0, vis = true, last = performance.now(), TS = 0, lastLife = 0, LAST = null;
  function size() { dpr = Math.min(devicePixelRatio || 1, mob ? 1.5 : 1.3); cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr); dirty = true; }
  addEventListener('resize', size); size();
  let MX = 0, MY = 0, mxs = 0, mys = 0;
  if (!mob && !RM) addEventListener('pointermove', e => { MX = e.clientX / innerWidth - .5; MY = e.clientY / innerHeight - .5; }, { passive: true });
  function place(sw, sh, sc, fx, fy) {
    const cw = cv.width, ch = cv.height;
    if (mob) {   // портрет: кадр крупно в верхних 62 %, низ — Ketjap под подписи
      const r0 = Math.max(cw / sw, ch * .62 / sh) * 1.02, r = r0 * sc, dw = sw * r, dh = sh * r;
      return { x: cw / 2 - fx * dw, y: ch * .31 - fy * dh, dw, dh };
    }
    const r0 = Math.max(cw / sw, ch / sh), x0 = (cw - sw * r0) / 2, y0 = (ch - sh * r0) * .5;
    const ax = x0 + fx * sw * r0, ay = y0 + fy * sh * r0, r = r0 * sc;
    return { x: ax - fx * sw * r - mxs * cw * .012, y: ay - fy * sh * r - mys * ch * .01, dw: sw * r, dh: sh * r };
  }
  function shot(src, sw, sh, sc, fx, fy, alpha) {
    if (!sw || !sh || alpha <= 0) return;
    const P = place(sw, sh, sc, fx, fy);
    ctx.globalAlpha = alpha; ctx.drawImage(src, P.x, P.y, P.dw, P.dh); ctx.globalAlpha = 1;
    if (alpha >= .5 || !LAST) LAST = P;
  }
  function still(i, sc, a, fx, fy) { const im = imgs[i]; if (im && im._ok) shot(im, im.naturalWidth, im.naturalHeight, sc, fx, fy, a); }
  function seg(p) {
    let u = clamp(p) * UNITS;
    for (let i = 0; i < NK; i++) {
      if (u <= HOLD) return { i, t: 0, hold: true, h: u / HOLD };
      u -= HOLD;
      if (i < NK - 1) { if (u <= 1) return { i, t: u, hold: false }; u -= 1; }
    }
    return { i: NK - 1, tail: clamp(u / TAIL), hold: true, h: 1 };
  }
  // ---------- живой слой ----------
  function glow(px, py, R, col, amt) {
    if (!LAST || amt <= .02) return; const { x, y, dw } = LAST, cx = x + px * dw, cy = y + py * LAST.dh, rr = R * dw;
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr); g.addColorStop(0, col.replace('A', amt.toFixed(3))); g.addColorStop(1, col.replace('A', '0'));
    ctx.fillStyle = g; ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); ctx.restore();
  }
  function motes(x0, y0, x1, y1, amt, col) {
    if (!LAST || amt <= .02) return; const { x, y, dw, dh } = LAST;
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = col;
    for (const m of MOTES) {
      const u = (m.x + Math.sin(TS * m.s * 6 + m.ph) * .02 + TS * m.s * .3) % 1, v = (m.y + Math.cos(TS * m.s * 5 + m.ph) * .03 + 1) % 1;
      const px = x + dw * lerp(x0, x1, u), py = y + dh * lerp(y0, y1, v), tw = .5 + .5 * Math.sin(TS * 2 + m.ph);
      ctx.globalAlpha = amt * .55 * tw; ctx.beginPath(); ctx.arc(px, py, m.r * dpr * (dw / 1800 + .6), 0, 6.3); ctx.fill();
    }
    ctx.restore();
  }
  function beam(x0, x1, amt, col = '236,244,255') {
    if (!LAST || amt <= .02) return; const { x, y, dw, dh } = LAST;
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    const g = ctx.createLinearGradient(x + dw * x0, y, x + dw * x1, y + dh); g.addColorStop(0, `rgba(${col},${(amt * .15).toFixed(3)})`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + dw * x0, y); ctx.lineTo(x + dw * (x0 + .16), y); ctx.lineTo(x + dw * (x1 + .22), y + dh); ctx.lineTo(x + dw * x1, y + dh); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function glint(px, py, amt, ph) {   // блик на цинке
    if (!LAST || amt <= .02) return; const { x, y, dw, dh } = LAST, cx = x + px * dw, cy = y + py * dh, k = Math.max(0, Math.sin(TS * 1.3 + ph)) ** 6, r = dw * .012 * (.4 + k);
    if (k < .02) return;
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.strokeStyle = `rgba(255,255,250,${(amt * k * .9).toFixed(3)})`; ctx.lineWidth = 1.2 * dpr;
    ctx.beginPath(); ctx.moveTo(cx - r * 2, cy); ctx.lineTo(cx + r * 2, cy); ctx.moveTo(cx, cy - r * 2); ctx.lineTo(cx, cy + r * 2); ctx.stroke(); ctx.restore();
  }
  function steam(px, py, amt) {   // пар над тавой
    if (!LAST || amt <= .02) return; const { x, y, dw, dh } = LAST;
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    for (let k = 0; k < 7; k++) { const t = (TS * .18 + k / 7) % 1, cx = x + dw * (px + Math.sin(TS * .7 + k * 1.9) * .03 + (k - 3) * .012), cy = y + dh * (py - t * .32), r = dw * (.03 + t * .07);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(255,255,255,${(amt * .16 * (1 - t)).toFixed(3)})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); }
    ctx.restore();
  }
  function patches(amt) {   // солнечные пятна плитки
    if (!LAST || amt <= .02) return; const { x, y, dw, dh } = LAST;
    ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = `rgba(255,230,160,${(amt * .5).toFixed(3)})`;
    for (let k = 0; k < 4; k++) { const px = x + dw * (.08 + k * .2 + Math.sin(TS * .2 + k) * .01), py = y + dh * (.32 + (k % 2) * .08); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + dw * .1, py); ctx.lineTo(px + dw * .14, py + dh * .2); ctx.lineTo(px + dw * .04, py + dh * .2); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  function life(i, j, mix, h) {
    if (!LAST || RM) return;
    const fa = k => (i === j ? (i === k ? 1 : 0) : mix < .5 ? (k === i ? 1 - ss(mix * 2) : 0) : (k === j ? ss(mix * 2 - 1) : 0));
    beam(.0, .2, fa(0) * .8, '220,232,255'); glint(.05, .62, fa(0), 0); glint(.2, .7, fa(0), 2.4); glint(.62, .38, fa(0), 4.1);
    steam(.5, .58, fa(1)); glint(.86, .62, fa(1), 1); motes(.3, .2, .8, .7, fa(1) * .5, '#fff4dc');
    steam(.36, .62, fa(2) * .6); glint(.55, .25, fa(2), 0); glint(.32, .55, fa(2), 2.2); glint(.62, .48, fa(2), 3.6);
    glint(.85, .7, fa(3), .5); glint(.5, .6, fa(3), 2.5); motes(.3, .4, .9, .9, fa(3) * .4, '#fff4dc');
    patches(fa(4)); glint(.95, .8, fa(4), 1.2); motes(.1, .1, .6, .7, fa(4) * .6, '#ffffff');
    beam(.3, .6, fa(5) * 1.7, '255,206,140'); motes(.2, .1, .9, .95, fa(5) * 1.3, '#ffd28a'); glint(.62, .55, fa(5), 1.5);
    glow(.4, .1, .09, 'rgba(255,200,120,A)', fa(6) * (.34 + .05 * Math.sin(TS * 1.1))); glow(.58, .12, .1, 'rgba(255,200,120,A)', fa(6) * (.32 + .05 * Math.sin(TS * 1.3 + 1)));
    glint(.18, .72, fa(6), 0); glint(.3, .68, fa(6), 2);
  }
  // ---------- шторка «Tawa» в канвасе: из центра растёт чёрная тава → проступает роти с подпалинами → роти сворачивается (две половины к центру) и открывает кадр ----------
  let ZI = 0;
  function tawa(t, j) {
    const cw = cv.width, ch = cv.height, R = Math.hypot(cw, ch) * .55;
    const inn = ss((t - (j - .3)) / .24), out = ss((t - (j + .06)) / .24);
    if (inn <= 0 || out >= 1) return;
    WK = inn * (1 - out);
    const cx = cw / 2, cy = ch / 2;
    ctx.save();
    if (out <= 0) {
      const r1 = R * ss(inn * 1.4); const g = ctx.createRadialGradient(cx * .9, cy * .85, 0, cx, cy, Math.max(1, r1)); g.addColorStop(0, '#3e3936'); g.addColorStop(.6, '#1c1917'); g.addColorStop(1, '#0d0b0a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r1, 0, 6.3); ctx.fill();
      const r2 = R * .9 * ss((inn - .45) / .55);
      if (r2 > 1) { ctx.fillStyle = '#ecd29a'; ctx.beginPath(); ctx.arc(cx, cy, r2, 0, 6.3); ctx.fill();
        ctx.fillStyle = 'rgba(138,75,34,.55)'; for (let k = 0; k < 14; k++) { const a = k * 2.4, d = r2 * (.15 + (k * 37 % 70) / 100); ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r2 * .035, r2 * .025, a, 0, 6.3); ctx.fill(); } }
    } else {
      const w = cw / 2 * (1 - out);
      ['#e9c98a', '#e3bd78'].forEach((c, k) => { ctx.fillStyle = c; const x0 = k ? cw - w : 0; ctx.fillRect(x0, 0, w, ch);
        ctx.fillStyle = 'rgba(138,75,34,.5)'; ctx.fillRect(k ? cw - w : w - 4 * dpr, 0, 4 * dpr, ch); });
    }
    const la = ss((inn - .7) / .3) * (1 - ss(out / .25));
    if (la > 0) {
      const cs = getComputedStyle(document.documentElement), FM = cs.getPropertyValue('--f-m').trim() || 'monospace', FH = cs.getPropertyValue('--f-h').trim() || 'sans-serif';
      const f1 = Math.round(Math.max(12, Math.min(cw * .011, ch * .022))), f2 = Math.round(Math.min(cw * .05, ch * .09)), k = ZI, cy = ch * .82;
      ctx.globalAlpha = la; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillStyle = KETJAP; ctx.font = `400 ${f2}px ${FH}`;
      ctx.fillText((CLOCK[k] || '') + ' → ' + (CLOCK[k + 1] || ''), cx, cy);
      ctx.textBaseline = 'top'; ctx.fillStyle = MJ; ctx.font = `700 ${f1 * 1.3}px ${FM}`; ctx.fillText(`ROL 0${k + 1} → 0${k + 2} · TAWA`, cx, cy + f1);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  function bg() { ctx.fillStyle = KETJAP; ctx.fillRect(0, 0, cv.width, cv.height); }
  function edgesMob() { if (!LAST) return; const { y, dh } = LAST, e = 120 * dpr;
    const g = ctx.createLinearGradient(0, y + dh - e, 0, y + dh); g.addColorStop(0, 'rgba(36,20,12,0)'); g.addColorStop(1, 'rgba(36,20,12,1)'); ctx.fillStyle = g; ctx.fillRect(0, y + dh - e, cv.width, e + 2);
    ctx.fillStyle = KETJAP; ctx.fillRect(0, y + dh, cv.width, cv.height); }
  const PUSH = .06;
  function draw(p) {
    const s = seg(p); bg(); WK = 0; let ZT = -1, ZJ = .5;
    if (s.hold) {
      const [fx, fy] = ANCH[s.i];
      if (s.tail != null) { const z = RM ? 0 : ss(s.tail); still(NK - 1, ZOOM[NK - 1] + PUSH + z * .12, 1, fx, fy); life(NK - 1, NK - 1, 0, 1); }
      else { still(s.i, ZOOM[s.i] + (RM ? 0 : PUSH * ss(s.h)), 1, fx, fy); life(s.i, s.i, 0, s.h); }
    } else {
      loadClip(s.i); loadClip(s.i + 1);
      const v = vids[s.i], t = s.t, i = s.i;
      const fx = lerp(ANCH[i][0], ANCH[i + 1][0], ss(t)), fy = lerp(ANCH[i][1], ANCH[i + 1][1], ss(t));
      const sc = lerp(ZOOM[i], ZOOM[i + 1], ss(t)) + (RM ? 0 : PUSH * (1 - Math.sin(Math.PI * t) * .4) + .04 * ss(t));
      if (v && v.ok && v.el && v.el.duration) {
        const target = t * (v.el.duration - .05);
        if (!v.el.seeking && Math.abs(v.el.currentTime - target) > 1 / 60) { try { v.el.currentTime = target; } catch (e) {} }
        shot(v.el, v.el.videoWidth, v.el.videoHeight, sc, fx, fy, 1);
        const a0 = 1 - ss(t / .1), a1 = ss((t - .9) / .1);
        if (a0 > 0) still(i, sc, a0, fx, fy);
        if (a1 > 0) still(i + 1, sc, a1, fx, fy);
      } else { still(i, sc, 1, fx, fy); const a = ss((t - .2) / .6); if (a > 0) still(i + 1, sc, a, fx, fy); }
      life(i, i + 1, t, 1);
      if (v && v.wipe && !RM) { ZT = t; ZJ = v.j; ZI = i; }
    }
    { const a = s.hold ? s.i : s.i, b = s.hold ? s.i : s.i + 1, m = s.hold ? 0 : ss(s.t);
      const tint = (k, w) => { if (w <= .01) return; const [c, mode, amt] = GRADE[k]; ctx.save(); ctx.globalCompositeOperation = mode; ctx.fillStyle = c.replace('A', (amt * w).toFixed(3)); ctx.fillRect(0, 0, cv.width, cv.height); ctx.restore(); };
      tint(a, 1 - m); if (b !== a) tint(b, m); }
    if (mob) edgesMob();
    if (ZT >= 0) tawa(ZT, ZJ);
    if (Math.abs(WK - WK0) > .01) { if (veil) veil.style.opacity = (1 - WK).toFixed(2); sec.style.setProperty('--wk', WK.toFixed(2)); sec.classList.toggle('wiping', WK > .35); WK0 = WK; }
    return s;
  }
  let cur = -1;
  function chapter(i) {
    if (i === cur) return;
    caps.forEach((c, k) => { if (k !== i && c.classList.contains('is-on')) { c.classList.remove('is-on'); D.unklok && D.unklok(c.querySelector('.cap-h')); } });
    const next = caps[i]; if (next) { next.classList.add('is-on'); if (cur >= 0) D.klok && D.klok(next.querySelector('.cap-h'), .05); }
    if (chn) chn.textContent = '0' + (i + 1);
    marks.forEach((e, k) => { e.classList.toggle('on', k <= i); e.classList.toggle('cur', k === i); });
    if (clock && CLOCK[i]) D.flip ? D.flip(clock, CLOCK[i]) : (clock.textContent = CLOCK[i]);
    cur = i;
  }
  const chIdx = s => s.tail != null ? NK - 1 : s.hold ? s.i : (s.t >= .5 ? s.i + 1 : s.i);
  function hud(p, s) {
    chapter(chIdx(s));
    if (hint) hint.style.opacity = p > .015 ? 0 : 1;
    sec.style.setProperty('--fp', p.toFixed(4));
  }
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) loadClip(0); }, { rootMargin: '100% 0px' }).observe(sec);
  function progress() { const r = sec.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); }
  const QP = new URLSearchParams(location.search), FP = QP.get('fp'), REC = QP.has('rec');
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.max(0, Math.min(.1, (now - last) / 1000)); last = now;
    if (!vis || document.hidden) return;
    const p = FP != null ? +FP : progress();
    const k = RM || REC ? 1 : 1 - Math.exp(-9 * dt), np = ps + (p - ps) * k;
    TS = now / 1000; mxs += (MX - mxs) * .06; mys += (MY - mys) * .06;
    const moving = Math.abs(np - ps) > 1e-5 || dirty;
    if (moving || (!RM && now - lastLife > 33)) { lastLife = now; ps = Math.abs(p - np) < 1e-4 ? p : np; const s = draw(ps); hud(ps, s); dirty = false; }
  }
  requestAnimationFrame(loop);
  return { ready, get p() { return ps; } };
}
