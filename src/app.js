import { initKit, initFullView, prime } from './kit.js';
import { KGL, DEST, distanceKm, flightMinutes, fmtDuration, localTime, onboardPlan } from './data.js';
import { createGlobe } from './globe.js';
import { createDepthView } from './depthview.js';
initFullView();

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 860px), (pointer: coarse)').matches;
const ss = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const nf = (n) => Math.round(n).toLocaleString('en-US');
gsap.registerPlugin(ScrollTrigger);

let lenis = null;
if (!reduced) { lenis = new Lenis({ lerp: .09 }); lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
const go = (y) => (lenis ? lenis.scrollTo(y, { duration: 1.4 }) : scrollTo(0, typeof y === 'number' ? y : y.offsetTop));
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { const id = a.getAttribute('href'); const el = id === '#top' ? 0 : $(id); if (el !== null) { e.preventDefault(); go(el); } }));
{ const nav = $('[data-nav]'); let last = 0; addEventListener('scroll', () => { const y = scrollY; nav.classList.toggle('hide', y > last && y > 300); last = y; }, { passive: true }); }

let globe = null;
try { globe = createGlobe($('[data-globe]'), { mobile }); } catch (e) { console.warn(e); }

const trip = { dest: DEST.find((d) => d.code === 'LHR') };
function info(d) { const km = distanceKm(KGL, d); const min = flightMinutes(km); return { km, min }; }

/* pass + picker */
const picker = $('[data-picker]');
DEST.forEach((d) => {
  const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'option');
  const code = document.createElement('b'); code.textContent = d.code; b.append(code, d.city);
  b.addEventListener('click', () => choose(d));
  picker.append(b); d.btn = b;
});
$('[data-p-date]').textContent = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
{
  const nameIn = $('[data-p-name]'); const saved = sessionStorage.getItem('pax'); if (saved) nameIn.value = saved;
  nameIn.addEventListener('input', () => sessionStorage.setItem('pax', nameIn.value));
}
function choose(d, scrollUp) {
  trip.dest = d; const { km, min } = info(d); trip.km = km; trip.min = min;
  document.querySelector('.flight .stage').style.setProperty('--dest', TINT[d.region] || '#e9b44c');
  DEST.forEach((x) => x.btn.setAttribute('aria-selected', x === d ? 'true' : 'false'));
  $('[data-p-code]').textContent = d.code; $('[data-p-city]').textContent = d.city;
  $('[data-p-dur]').textContent = fmtDuration(min); $('[data-p-dist]').textContent = nf(km) + ' km';
  $('[data-p-seat]').textContent = (4 + Math.floor(Math.random() * 28)) + 'ACDFHK'[Math.floor(Math.random() * 6)];
  $('[data-p-gate]').textContent = 1 + Math.floor(Math.random() * 8);
  $('[data-onboard-text]').textContent = `About ${fmtDuration(min)} from Kigali to ${d.city}. ${onboardPlan(min)}`;
  $('[data-a-city]').textContent = d.city;
  globe && globe.setRoute(d);
  if (!reduced) gsap.fromTo('[data-pass]', { rotateY: -12, y: 10 }, { rotateY: 0, y: 0, duration: .6, ease: 'power3.out', transformPerspective: 900 });
  if (scrollUp) go(0);
  update(lastP);
}

/* real takeoff footage, scrubbed by scroll, then handed over to the globe */
const tk = { box: $('[data-takeoff]'), v: $('[data-takeoff-video]'), want: 0, busy: false };
if (reduced) tk.v.removeAttribute('src'); else tk.v.src = mobile ? (window.tvRatio ? 'media/takeoff-scrub-t.mp4' : 'media/takeoff-scrub-m.mp4') : 'media/takeoff-scrub.mp4';
if (!reduced) prime(tk.v, () => { tk.busy = false; tkSeek(); });
const tkSeek = () => { const v = tk.v; if (tk.busy || !v.duration) return; const t = tk.want * (v.duration - .05); if (Math.abs(v.currentTime - t) < .02) return; tk.busy = true; v.currentTime = t; };
tk.v.addEventListener('seeked', () => { tk.busy = false; tkSeek(); });
tk.v.addEventListener('loadedmetadata', tkSeek);
/* real landing footage, scrubbed through the descent */
const ld = { box: $('[data-landing]'), v: $('[data-landing-video]'), want: 0, busy: false, on: false };
const ldSeek = () => { const v = ld.v; if (ld.busy || !v.duration) return; const t = ld.want * (v.duration - .05); if (Math.abs(v.currentTime - t) < .02) return; ld.busy = true; v.currentTime = t; };
ld.v.addEventListener('seeked', () => { ld.busy = false; ldSeek(); });
ld.v.addEventListener('loadedmetadata', ldSeek);
const win = $('[data-window]');
{ const pass = $('[data-pass]'), foil = document.createElement('i'); foil.className = 'foil'; foil.setAttribute('aria-hidden', 'true'); pass.append(foil);
  pass.addEventListener('pointermove', (e) => { const r = pass.getBoundingClientRect(); pass.style.setProperty('--fx', ((e.clientX - r.left) / r.width * 100) + '%'); pass.style.setProperty('--fy', ((e.clientY - r.top) / r.height * 100) + '%'); }); } let winOn = false;


/* sky that follows the flight, tinted by where you're going */
const SKY = [
  [0, ['#1d2f66', '#c9627a', '#ffb070']],   // dawn at the gate
  [.1, ['#14306e', '#3f62b0', '#f2a46c']],
  [.24, ['#04112e', '#0b2a63', '#1b3f86']], // climbing into blue
  [.4, ['#010714', '#061a40', '#0b2a63']],  // night cruise, stars
  [.78, ['#030a1f', '#0a2350', '#123570']],
  [.9, ['#24184a', '#8a3f6e', '#ff8a4c']],  // sunset descent
  [1, ['#1a1838', '#5b2f62', '#e2744a']]
];
const TINT = { 'East Africa': '#e9b44c', 'Southern Africa': '#d9773b', 'Central Africa': '#3fae7a', 'West Africa': '#f08a24', 'Middle East': '#f3c86b', Europe: '#9fb4d8' };
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lerpC = (a, b, k) => 'rgb(' + hx(a).map((v, i) => Math.round(v + (hx(b)[i] - v) * k)).join(',') + ')';
const stageEl = document.querySelector('.flight .stage');
function sky(p) {
  let i = 0; while (i < SKY.length - 2 && p > SKY[i + 1][0]) i++;
  const [a, ca] = SKY[i], [b, cb] = SKY[i + 1], k = Math.min(1, Math.max(0, (p - a) / (b - a)));
  ['--sky-top', '--sky-mid', '--sky-low'].forEach((v, j) => stageEl.style.setProperty(v, lerpC(ca[j], cb[j], k)));
}

/* flight progress */
let lastP = 0;
const el = { intro: $('[data-intro]'), hud: $('[data-hud]'), onboard: $('[data-onboard]'), arrive: $('[data-arrive]'), cue: $('[data-cue]'), stamp: $('[data-p-stamp]'), pass: $('[data-pass]'),
  phase: $('[data-h-phase]'), alt: $('[data-h-alt]'), spd: $('[data-h-spd]'), left: $('[data-h-left]'), bar: $('[data-h-bar]') };
function update(p) {
  lastP = p; sky(p);
  globe && globe.setProgress(p);
  const f = ss(p, .06, .94), climb = ss(p, .07, .24), desc = 1 - ss(p, .8, .95);
  const alt = 37000 * Math.min(climb, desc);
  let spd = p < .06 ? 0 : p < .1 ? ss(p, .06, .1) * 280 : p < .95 ? 280 + 600 * Math.min(ss(p, .1, .26), 1 - ss(p, .78, .95)) : 280 * (1 - ss(p, .95, .99));
  const phase = p < .05 ? 'At the gate' : p < .09 ? 'Taxiing' : p < .24 ? 'Climbing' : p < .8 ? 'Cruising' : p < .95 ? 'Descending' : 'Landed';
  el.phase.textContent = phase; el.alt.textContent = nf(alt) + ' ft'; el.spd.textContent = nf(spd) + ' km/h';
  el.left.textContent = p >= .95 ? 'Arrived' : `${nf(trip.km * (1 - f))} km · ${fmtDuration(Math.round(trip.min * (1 - f)))}`;
  el.bar.style.transform = `scaleX(${f})`;
  const vis = (n, o) => { n.style.opacity = o; n.style.visibility = o > .01 ? 'visible' : 'hidden'; };
  vis(el.intro, 1 - ss(p, .02, .07));
  el.intro.style.transform = (mobile && !window.tvRatio ? '' : 'translateY(-50%) ') + `translateX(${-ss(p, .02, .07) * 60}px)`;
  vis(el.hud, ss(p, .04, .08));
  vis(el.onboard, ss(p, .36, .42) * (1 - ss(p, .66, .72)));
  vis(tk.box, 1 - ss(p, .15, .21)); tk.want = ss(p, .025, .17); tkSeek();
  const wOn = p > .34 && p < .74; if (wOn !== winOn) { winOn = wOn; if (wOn) { if (!win.src) win.src = 'media/window-hd.mp4'; if (!reduced) win.play().catch(() => {}); } else win.pause(); }
  if (!reduced && p > .7 && !ld.on) { ld.on = true; ld.v.preload = 'auto'; ld.v.src = mobile ? (window.tvRatio ? 'media/landing-scrub-t.mp4' : 'media/landing-scrub-m.mp4') : 'media/landing-scrub.mp4'; prime(ld.v, () => { ld.busy = false; ldSeek(); }); }
  vis(ld.box, reduced ? 0 : ss(p, .84, .88)); ld.want = ss(p, .86, .975); ldSeek();
  vis(el.arrive, ss(p, .955, .985));
  vis(el.cue, 1 - ss(p, 0, .03));
  el.stamp.style.opacity = ss(p, .96, .98);
  el.stamp.style.transform = `rotate(-10deg) scale(${1.8 - .8 * ss(p, .96, .98)})`;
  if (p > .96) $('[data-a-time]').textContent = `It's ${localTime(trip.dest.tz)} here. Kigali is at ${localTime(KGL.tz)}.`;
}
choose(trip.dest);
ScrollTrigger.create({
  trigger: '[data-flight]', start: 'top top', end: 'bottom bottom', scrub: reduced ? false : .6,
  onUpdate: (s) => update(s.progress)
});
ScrollTrigger.create({ trigger: '[data-flight]', start: 'top bottom', end: 'bottom top', onToggle: (s) => globe && (s.isActive ? globe.start() : globe.stop()) });
if (globe && scrollY < innerHeight * 2) globe.start();
$('[data-again]').addEventListener('click', () => go(0));
if (!reduced) gsap.from('[data-intro] > *', { y: 50, autoAlpha: 0, stagger: .08, duration: 1.1, ease: 'power3.out', delay: .2 });

/* routes grid */
{
  const regions = ['All', ...new Set(DEST.map((d) => d.region))];
  const fwrap = $('[data-filters]'), grid = $('[data-grid]');
  regions.forEach((r, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = r; b.setAttribute('aria-pressed', i ? 'false' : 'true');
    b.addEventListener('click', () => {
      $$('button', fwrap).forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      const show = $$('.card', grid).filter((c) => r === 'All' || c.dataset.region === r);
      $$('.card', grid).forEach((c) => (c.hidden = !show.includes(c)));
      if (!reduced) gsap.fromTo(show, { y: 20, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: .03, duration: .45, ease: 'power2.out' });
    });
    fwrap.append(b);
  });
  DEST.forEach((d) => {
    const { km, min } = info(d);
    const c = document.createElement('button'); c.type = 'button'; c.className = 'card'; c.dataset.region = d.region;
    c.innerHTML = '<div class="code"></div><div class="city"></div><div class="meta"><span class="a"></span><span class="b"></span></div><span class="fly">Fly it ↑</span>';
    $('.code', c).textContent = d.code; $('.city', c).textContent = `${d.city}, ${d.country}`;
    $('.a', c).textContent = `${nf(km)} km · about ${fmtDuration(min)}`;
    $('.b', c).textContent = localTime(d.tz);
    if (d.note) { const n = document.createElement('span'); n.className = 'new'; n.textContent = d.note; c.append(n); }
    c.setAttribute('aria-label', `Fly Kigali to ${d.city}`);
    c.addEventListener('click', () => choose(d, true));
    grid.append(c);
  });
  if (!reduced) gsap.from('.card', { y: 40, autoAlpha: 0, stagger: .03, duration: .7, ease: 'power3.out', scrollTrigger: { trigger: grid, start: 'top 85%' } });
}
$$('[data-n]').forEach((n) => ScrollTrigger.create({ trigger: n, start: 'top 90%', once: true, onEnter: () => { const o = { v: 0 }; gsap.to(o, { v: +n.dataset.n, duration: reduced ? 0 : 1.2, ease: 'power2.out', onUpdate: () => (n.textContent = Math.round(o.v)) }); } }));
if (!reduced) $$('.routes h2, .fleet h2, .cta h2').forEach((h) => gsap.from(h, { y: 60, autoAlpha: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 88%' } }));

/* cabin photo: slow parallax */
if (!reduced) {
  gsap.fromTo('[data-cabin-img]', { yPercent: -12 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '[data-cabin]', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('.cabin-copy > *', { y: 50, autoAlpha: 0, stagger: .1, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '[data-cabin]', start: 'top 55%' } });
}

/* peak kit: loader, curtain jumps, section wipes, cursor, magnetic, progress ring, F for full view */
initKit({ lenis: () => lenis, topLabel: 'Kigali', menuExtra: [['#know', 'Before you fly'], ['#contact', 'Contact']] });

/* Plan it: a route picker that hands you to the official site */
{
  const f = document.querySelector('[data-planner]');
  if (f) {
    const from = f.querySelector('[data-pl-from]'), to = f.querySelector('[data-pl-to]'), sum = f.querySelector('[data-pl-sum]');
    const all = [KGL, ...DEST];
    const fill = (sel, list, v) => { sel.textContent = ''; list.forEach((d) => { const o = document.createElement('option'); o.value = d.code; o.textContent = `${d.city} (${d.code})`; sel.append(o); }); sel.value = v; };
    fill(from, all, 'KGL'); fill(to, DEST, DEST[0].code);
    const upd = () => {
      // every RwandAir route runs through Kigali: away from KGL means the other end is KGL
      const want = from.value === 'KGL' ? DEST : [KGL];
      if (to.options.length !== want.length) fill(to, want, want[0].code);
      const d = new FormData(f), A = (+d.get('ad') || 0), C = (+d.get('ch') || 0), I = (+d.get('inf') || 0);
      const a = all.find((x) => x.code === from.value), b = all.find((x) => x.code === to.value);
      const ppl = [A && `${A} adult${A > 1 ? 's' : ''}`, C && `${C} child${C > 1 ? 'ren' : ''}`, I && `${I} infant${I > 1 ? 's' : ''}`].filter(Boolean).join(', ');
      sum.textContent = `${d.get('trip')}: ${a.city} → ${b.city} · ${d.get('cabin')} · ${ppl || 'no passengers yet'}`;
    };
    f.addEventListener('input', upd); f.addEventListener('change', upd); f.addEventListener('submit', (e) => e.preventDefault()); upd();
  }
}

/* Cleared for takeoff, then the doors open: BEYOND | Boundaries slide apart to show where RwandAir flies */
{
  const sec = document.querySelector('.beyond');
  if (sec && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const l = sec.querySelector('[data-by-l]'), r = sec.querySelector('[data-by-r]'), c = sec.querySelector('[data-by-cleared]'), core = sec.querySelector('.by-core');
    const ss = (x, a, b) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    const upd = (p) => {
      c.style.opacity = 1 - ss(p, .16, .26); c.style.letterSpacing = (.08 + ss(p, 0, .22) * .5) + 'em';
      const open = ss(p, .42, .8);
      l.style.transform = `translateX(${-open * 101}%)`; r.style.transform = `translateX(${open * 101}%)`;
      core.style.transform = `scale(${.9 + open * .1})`; core.style.opacity = .3 + open * .7;
    };
    upd(0);
    ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom bottom', scrub: .4, onUpdate: (s) => upd(s.progress) });
  }
}

/* Popular from Kigali: real RwandAir routes with distance and an estimated flight time; tap to plan it */
{
  const box = document.querySelector('[data-pop]');
  if (box) {
    ['DXB', 'NBO', 'EBB', 'LOS', 'JNB', 'LHR', 'BRU', 'CDG'].forEach((code) => {
      const d = DEST.find((x) => x.code === code); if (!d) return;
      const km = Math.round(distanceKm(KGL, d)), min = flightMinutes(km);
      const b = document.createElement('button'); b.type = 'button';
      b.innerHTML = '<span class="route"></span><b></b><small></small><span class="time"></span><span class="fare">Live fare on rwandair.com</span>';
      b.querySelector('.route').textContent = `KGL → ${d.code}`; b.querySelector('b').textContent = d.city;
      b.querySelector('small').textContent = `${d.country} · ${km.toLocaleString('en-US')} km`;
      b.querySelector('.time').textContent = `about ${fmtDuration(min)}`;
      b.addEventListener('click', () => {
        const f = document.querySelector('[data-planner]'); if (!f) return;
        const from = f.querySelector('[data-pl-from]'), to = f.querySelector('[data-pl-to]');
        from.value = 'KGL'; from.dispatchEvent(new Event('change', { bubbles: true }));
        to.value = d.code; to.dispatchEvent(new Event('change', { bubbles: true }));
        const plan = document.getElementById('plan'); plan && plan.scrollIntoView({ behavior: 'smooth' });
      });
      box.append(b);
    });
  }
}

// Kigali at night behind the final call: the city pushes in as you scroll to it
{
  const cta = document.querySelector('.cta');
  if (cta) {
    const b = 'img/hd/ra-kigali-night';
    const dv = createDepthView(cta, { layers: [{ src: b + '.webp', srcM: b + '-m.webp', depth: b + '-depth.png', focus: [.5, .45] }], mobile, amount: .5, vignette: .3, className: 'cta-dv' });
    cta.classList.add('has-photo');
    ScrollTrigger.create({ trigger: cta, start: 'top bottom', end: 'bottom top', onUpdate: (s) => dv.setZoom(s.progress * .8) });
  }
}
