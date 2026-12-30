/* Shared "peak" kit for Arnan's sites: loader, curtain jumps, section wipes,
   cursor, magnetic buttons, progress ring, F for full view.
   Needs GSAP + ScrollTrigger loaded globally. CSP-safe (no inline styles in HTML). */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function initKit(opts = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const getLenis = opts.lenis || (() => null);
  const kit = {};

  /* ---------- loader: counter, then the two halves slide away ---------- */
  const loader = $('[data-kit-loader]');
  if (loader) {
    const num = $('[data-kit-num]', loader);
    if (!reduced) gsap.globalTimeline.pause();
    document.documentElement.classList.add('kit-loading');
    const t0 = performance.now(), minMs = reduced ? 0 : 1400;
    let done = false, finished = false;
    const finish = () => {
      if (finished) return; finished = true;
      if (num) num.textContent = '100';
      loader.classList.add('kit-out');
      document.documentElement.classList.remove('kit-loading');
      setTimeout(() => {
        gsap.globalTimeline.resume();
        ScrollTrigger.refresh();
        document.dispatchEvent(new CustomEvent('kit:revealed'));
      }, reduced ? 0 : 380);
      setTimeout(() => loader.remove(), 1500);
    };
    // counter follows real time, so a busy main thread can't stall it
    const tick = () => {
      if (finished) return;
      const t = performance.now() - t0;
      const v = done ? Math.min(100, 92 + (t - doneAt) / 4) : Math.min(92, (t / 2600) * 92);
      if (num) num.textContent = String(Math.round(v)).padStart(3, '0');
      setTimeout(tick, 40);
    };
    let doneAt = 0;
    const ready = () => {
      if (done) return; done = true; doneAt = performance.now() - t0;
      setTimeout(finish, Math.max(350, minMs - doneAt));
    };
    if (document.readyState === 'complete') ready(); else addEventListener('load', ready, { once: true });
    setTimeout(ready, 5000);
    tick();
  }

  /* ---------- curtain jump for in-page nav links ---------- */
  const curtain = document.createElement('div'); curtain.className = 'kit-curtain'; curtain.setAttribute('aria-hidden', 'true');
  curtain.innerHTML = '<span></span>'; document.body.append(curtain);
  const jump = (target, label) => {
    const lenis = getLenis();
    const go = () => {
      const y = target === 0 ? 0 : target.getBoundingClientRect().top + scrollY;
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y);
      ScrollTrigger.update();
    };
    if (reduced) return go();
    $('span', curtain).textContent = label || '';
    const tl = gsap.timeline();
    tl.set(curtain, { display: 'grid', yPercent: 100 })
      .to(curtain, { yPercent: 0, duration: .55, ease: 'power4.inOut' })
      .call(go)
      .to(curtain, { yPercent: -100, duration: .6, ease: 'power4.inOut', delay: .12 })
      .set(curtain, { display: 'none' });
  };
  kit.jump = jump;
  const navSel = opts.navLinks || 'a[href^="#"]:not(.skip)';
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest(navSel); if (!a) return;
    const id = a.getAttribute('href');
    const el = id === '#top' || id === '#' ? 0 : $(id);
    if (el === null) return;
    e.preventDefault(); e.stopImmediatePropagation();
    jump(el, (a.dataset.label || a.textContent).replace(/\s+\d+$/, '').replace(/[↗↑]/g, '').trim());
  }, true);

  /* ---------- section wipes: rounded inset opens as the section arrives ---------- */
  if (!reduced) $$('[data-wipe]').forEach((sec) => {
    gsap.fromTo(sec, { clipPath: 'inset(9% 5% 0% 5% round 40px)' }, {
      clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none',
      scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top 35%', scrub: true }
    });
  });

  /* ---------- cursor dot + ring ---------- */
  if (fine && !reduced && opts.cursor !== false) {
    const c = document.createElement('div'); c.className = 'kit-cursor'; c.setAttribute('aria-hidden', 'true');
    c.innerHTML = '<i class="dot"></i><i class="ring"><b></b></i>'; document.body.append(c); document.documentElement.classList.add('kit-has-cursor');
    const dot = $('.dot', c), ring = $('.ring', c), lab = $('b', c);
    const dx = gsap.quickTo(dot, 'x', { duration: .08 }), dy = gsap.quickTo(dot, 'y', { duration: .08 });
    const rx = gsap.quickTo(ring, 'x', { duration: .45, ease: 'power3' }), ry = gsap.quickTo(ring, 'y', { duration: .45, ease: 'power3' });
    addEventListener('pointermove', (e) => { c.classList.add('on'); dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY); }, { passive: true });
    document.addEventListener('pointerleave', () => c.classList.remove('on'));
    document.addEventListener('pointerover', (e) => {
      const t = e.target.closest('a, button, [data-cursor], input, select, label, canvas');
      const text = t && t.dataset.cursor;
      c.classList.toggle('big', !!t && !(t.tagName === 'CANVAS' && !text));
      c.classList.toggle('label', !!text); lab.textContent = text || '';
    });
    document.addEventListener('pointerdown', () => c.classList.add('down'));
    document.addEventListener('pointerup', () => c.classList.remove('down'));
  }

  /* ---------- magnetic buttons ---------- */
  if (fine && !reduced) $$(opts.magnetic || '.btn, [data-magnetic]').forEach((b) => {
    if (b.closest('dialog')) return;
    const xTo = gsap.quickTo(b, 'x', { duration: .5, ease: 'power3' }), yTo = gsap.quickTo(b, 'y', { duration: .5, ease: 'power3' });
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * .3); yTo((e.clientY - r.top - r.height / 2) * .4); });
    b.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });

  /* ---------- back-to-top progress ring ---------- */
  {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'kit-top'; b.setAttribute('aria-label', 'Back to top');
    b.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><circle class="p" cx="24" cy="24" r="21"/><path d="M24 31V17M18 23l6-6 6 6"/></svg>';
    document.body.append(b);
    const p = $('.p', b), len = 2 * Math.PI * 21; p.style.strokeDasharray = len;
    // on a touch screen the button only shows while scrolling back up, so it never covers the words being read
    const touch = !fine; let lastY = scrollY, up = false;
    const upd = () => {
      if (Math.abs(scrollY - lastY) > 6) { up = scrollY < lastY; lastY = scrollY; }
      const max = document.documentElement.scrollHeight - innerHeight;
      const f = max > 0 ? scrollY / max : 0;
      p.style.strokeDashoffset = len * (1 - f);
      b.classList.toggle('show', scrollY > innerHeight * .8 && (!touch || up));
    };
    addEventListener('scroll', upd, { passive: true }); upd();
    b.addEventListener('click', () => jump(0, opts.topLabel || 'Top'));
  }

  initFullView();
  initPhoneMenu({ getLenis, extra: opts.menuExtra || [] });

  return kit;
}

/* Phones hide the row of links in the bar, so they get a menu button and a full-screen list instead. */
function initPhoneMenu({ getLenis, extra }) {
  const nav = $('[data-nav]'), row = nav && $('nav', nav); if (!row) return;
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'kit-burger'; btn.setAttribute('aria-label', 'Open the menu'); btn.setAttribute('aria-haspopup', 'dialog');
  btn.innerHTML = '<i></i><i></i>'; nav.append(btn);
  const dlg = document.createElement('dialog'); dlg.className = 'kit-menu'; dlg.setAttribute('aria-label', 'Menu'); dlg.setAttribute('data-lenis-prevent', '');
  dlg.innerHTML = '<div class="kit-menu-in"><button type="button" class="kit-menu-x" aria-label="Close the menu"><i></i><i></i></button><ul></ul></div>';
  const ul = $('ul', dlg);
  const add = (href, html) => { const li = document.createElement('li'), a = document.createElement('a'); a.href = href; a.innerHTML = html; li.append(a); ul.append(li); return a; };
  $$('a', row).forEach((a) => add(a.getAttribute('href'), a.innerHTML)); extra.forEach(([href, t]) => add(href, t));
  document.body.append(dlg);
  const close = () => { if (dlg.open) dlg.close(); };
  btn.addEventListener('click', () => {
    // counters inside the bar (such as "My trip 2") can have changed since the page opened
    $$('a', row).forEach((a, i) => { ul.children[i].firstChild.innerHTML = a.innerHTML; });
    dlg.showModal(); document.documentElement.classList.add('kit-menu-open'); const l = getLenis(); l && l.stop();
  });
  dlg.addEventListener('close', () => { document.documentElement.classList.remove('kit-menu-open'); const l = getLenis(); l && l.start(); });
  $('.kit-menu-x', dlg).addEventListener('click', close);
  // runs before the curtain jump, which stops the click from going any further
  addEventListener('click', (e) => { if (dlg.open && e.target.closest && e.target.closest('.kit-menu a')) close(); }, true);
  addEventListener('resize', () => { if (dlg.open && getComputedStyle(btn).display === 'none') close(); });
}

/* iPhones don't load a film that is only ever moved by scrolling until it has been played once.
   Start it muted and pause it straight away; in Low Power Mode that waits for the first touch. */
export function prime(v, then) {
  if (!matchMedia('(pointer: coarse)').matches) return;
  v.muted = true; v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  const go = () => Promise.resolve(v.play()).then(() => { v.pause(); then && then(); });
  go().catch(() => addEventListener('touchend', () => { if (v.src) go().catch(() => {}); }, { once: true, passive: true }));
}

/* Scroll-scrubbed film section: <section class="sfilm" data-film> with a sticky stage,
   a <video>, [data-fs] text steps and an optional .film-flash overlay. */
export function scrubFilm(section, { src, srcMobile, flash = '#fff', steps = [] } = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
  const v = section.querySelector('video'), bar = section.querySelector('.film-bar i');
  const fl = section.querySelector('.film-flash'), shown = [...section.querySelectorAll('[data-fs]')];
  if (fl) fl.style.background = flash;
  const ss = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  if (reduced) { shown.forEach((s, i) => (s.style.opacity = i ? 0 : 1)); return; }
  // load the film only when its section is near, so the first screen opens fast
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); v.preload = 'auto'; v.src = mobile && srcMobile ? (window.tvRatio ? srcMobile.replace('-m.', '-t.') : srcMobile) : src; prime(v, () => { busy = false; seek(); }); } }, { rootMargin: '150% 0px' });
  io.observe(section);
  let want = 0, busy = false;
  const seek = () => { if (busy || !v.duration) return; const t = want * (v.duration - .05); if (Math.abs(v.currentTime - t) < .02) return; busy = true; v.currentTime = t; };
  v.addEventListener('seeked', () => { busy = false; seek(); });
  v.addEventListener('loadedmetadata', seek);
  // steps: [[from, to], ...] in progress units; default spreads them evenly
  const ranges = steps.length ? steps : shown.map((_, i) => [i / shown.length, (i + 1) / shown.length]);
  const update = (p) => {
    want = ss(p, 0, .97); seek();
    if (bar) bar.style.transform = `scaleX(${p})`;
    shown.forEach((s, i) => {
      const [a, b] = ranges[i] || [0, 0];
      const o = (i === 0 ? 1 : ss(p, a, a + .06)) * (1 - ss(p, b - .06, b));
      s.style.opacity = o; s.style.transform = `translateY(${(1 - o) * (p < a + .06 ? 40 : -40)}px)`;
    });
    if (fl) fl.style.opacity = ss(p, .9, 1);
  };
  ScrollTrigger.create({ trigger: section, start: 'top top', end: 'bottom bottom', onUpdate: (st) => update(st.progress), onRefresh: (st) => update(st.progress) });
  update(0);
}

/* F for full view, Esc to leave. Runs first thing in app.js, so nothing later on the page can stop it. */
export function initFullView() {
  if (window.__kitFullView) return; window.__kitFullView = true;
  {
    const can = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    const hint = document.createElement('p'); hint.className = 'kit-hint'; hint.setAttribute('aria-live', 'polite');
    document.body.append(hint);
    let ht = 0;
    const say = (t) => { hint.textContent = t; hint.classList.add('show'); clearTimeout(ht); ht = setTimeout(() => hint.classList.remove('show'), 2600); };
    const isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
    // if the browser won't allow real full screen (an embedded preview, some phones), fall back to an
    // immersive view: the menu and buttons hide so the site fills the window
    const html = document.documentElement;
    const immersive = (on) => { html.classList.toggle('kit-immersive', on); say(on ? 'Full view on. Press Esc or F to leave.' : 'Full view off. Press F to go back in.'); };
    const toggle = () => {
      if (html.classList.contains('kit-immersive')) return immersive(false);
      if (isFull()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      const fn = can && (html.requestFullscreen || html.webkitRequestFullscreen);
      if (!fn) return immersive(true);
      try { const r = fn.call(html); if (r && r.catch) r.catch(() => immersive(true)); } catch (err) { immersive(true); }
    };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && html.classList.contains('kit-immersive')) immersive(false); });
    document.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyF' && e.key !== 'f' && e.key !== 'F') return;
      if (e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target; if (t.closest && t.closest('input, textarea, select, [contenteditable]')) return;
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault(); toggle();
    }, true);
    document.addEventListener('fullscreenchange', () => say(isFull() ? 'Full view on. Press Esc to leave.' : 'Full view off. Press F to go back in.'));
    if (can && !html.classList.contains('tv') && matchMedia('(hover: hover) and (pointer: fine)').matches) document.addEventListener('kit:revealed', () => setTimeout(() => say('Press F for full view'), 1800), { once: true });
  }
}
