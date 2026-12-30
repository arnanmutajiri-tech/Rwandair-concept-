// Depth push-in for flat photos: a depth map splits each image into near, middle and far layers,
// so scrolling zooms in with real parallax and the mouse moves the layers apart.
// One view can hold several images and cross-fade from one to the next.
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const FS = `precision highp float; varying vec2 vUv;
uniform sampler2D tA, dA, tB, dB; uniform vec2 uRes, rA, rB, fA, fB, uMouse; uniform float zA, zB, aA, aB, uMix, uTime, uVig;
vec2 cover(vec2 uv, vec2 ir){ float ra=uRes.x/uRes.y, ri=ir.x/ir.y; if (ra>ri) uv.y=(uv.y-.5)*ri/ra+.5; else uv.x=(uv.x-.5)*ra/ri+.5; return uv; }
vec3 layer(sampler2D t, sampler2D dm, vec2 ir, vec2 f, float z, float uAmt){
  vec2 uv = cover(vUv, ir);
  float d = texture2D(dm, uv).r;
  vec2 c = uv;
  for (int i=0;i<3;i++){
    c = (uv-f)/(1.+z*(.22+d*.55*uAmt)) + f - uMouse*(d-.35)*.028*uAmt*(1.+z);
    c += vec2(sin(uTime*.31), cos(uTime*.23))*.0022*d*uAmt;
    d = texture2D(dm, clamp(c,.001,.999)).r;
  }
  return texture2D(t, clamp(c,.001,.999)).rgb;
}
void main(){
  vec3 a = layer(tA, dA, rA, fA, zA, aA);
  vec3 col = a;
  if (uMix > .001) col = mix(a, layer(tB, dB, rB, fB, zB, aB), uMix);
  col *= 1. - uVig*length((vUv-.5)*vec2(1.,.8));
  gl_FragColor = vec4(col,1.);
}`;

const BLANK = (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; })();

export function createDepthView(host, { layers, mobile = false, amount = 1, vignette = .22, zoom = .9, className = 'dv-canvas' } = {}) {
  const canvas = document.createElement('canvas'); canvas.className = className; canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const sharp = () => renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.6)); sharp();
  const U = {
    tA: { value: BLANK }, dA: { value: BLANK }, tB: { value: BLANK }, dB: { value: BLANK },
    rA: { value: new THREE.Vector2(16, 9) }, rB: { value: new THREE.Vector2(16, 9) },
    fA: { value: new THREE.Vector2(.5, .5) }, fB: { value: new THREE.Vector2(.5, .5) },
    zA: { value: 0 }, zB: { value: 0 }, aA: { value: amount }, aB: { value: amount }, uMix: { value: 0 }, uTime: { value: 0 }, uVig: { value: vignette },
    uRes: { value: new THREE.Vector2(1, 1) }, uMouse: { value: new THREE.Vector2() }
  };
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS }));
  quad.frustumCulled = false; scene.add(quad);

  const L = new THREE.TextureLoader();
  const cache = layers.map(() => null);
  const load = (i) => {
    if (i < 0 || i >= layers.length) return null;
    if (cache[i]) return cache[i];
    const ly = layers[i], c = { ready: false, res: new THREE.Vector2(16, 9) };
    c.tex = L.load(mobile && ly.srcM ? (window.tvRatio ? ly.srcM.replace('-m.', '-t.') : ly.srcM) : ly.src, (t) => { c.res.set(t.image.width, t.image.height); c.ready = true; draw(); });
    c.tex.minFilter = THREE.LinearFilter; c.tex.generateMipmaps = false;
    c.dep = L.load(ly.depth, () => draw()); c.dep.minFilter = THREE.LinearFilter; c.dep.generateMipmaps = false;
    cache[i] = c; return c;
  };
  load(0);

  addEventListener('tvslow', () => { sharp(); draw(); }); // a TV that turned out to be slow
  const resize = () => { const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h, false); U.uRes.value.set(w, h); draw(); };
  addEventListener('resize', resize);

  let idx = 0, nextIdx = 1, mixv = 0, za = 0, zb = 0, fadeRaf = 0, t = 0, mx = 0, my = 0, tx = 0, ty = 0, raf = 0, running = false, last = 0;
  let override = null; // { fx, fy, z } for maps that steer the camera
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function bind(slot, i, z) {
    const c = load(i), ly = layers[i];
    if (!c || !c.ready) return false;
    U['t' + slot].value = c.tex; U['d' + slot].value = c.dep; U['r' + slot].value.copy(c.res);
    const f = override && slot === 'A' ? [override.fx, override.fy] : (ly.focus || [.5, .5]);
    U['f' + slot].value.set(f[0], f[1]); U['z' + slot].value = z; U['a' + slot].value = ly.amount ?? amount;
    return true;
  }
  function draw() {
    if (!reduced) { mx += (tx - mx) * .06; my += (ty - my) * .06; }
    U.uMouse.value.set(mx, -my); U.uTime.value = reduced ? 0 : t;
    const okA = bind('A', idx, override ? override.z : za);
    if (!okA) return;
    const okB = mixv > .001 && bind('B', nextIdx, zb);
    U.uMix.value = okB ? mixv : 0;
    renderer.render(scene, cam);
  }
  function frame(now) { t += Math.min(.05, (now - last) / 1000); last = now; draw(); if (running) raf = requestAnimationFrame(frame); }
  new IntersectionObserver(([e]) => { e.isIntersecting ? api.start() : api.stop(); }).observe(host);
  resize();

  const ss = (x, a, b) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const api = {
    canvas,
    // p 0..1 across all images; each image pushes in, the last `fade` of its slot cross-fades to the next
    setProgress(p, fade = .3) {
      const n = layers.length, s = Math.min(n - 1e-4, Math.max(0, p) * n);
      idx = Math.floor(s); const k = s - idx;
      za = ss(k, 0, 1) * (layers[idx].zoom ?? zoom);
      mixv = idx < n - 1 ? ss(k, 1 - fade, 1) : 0;
      nextIdx = idx + 1; zb = 0; load(idx + 1); load(idx + 2);
      if (!running) draw();
    },
    // show one image with a given push-in (0..1)
    setImage(i, z = 0) { cancelAnimationFrame(fadeRaf); idx = i; za = z; mixv = 0; if (!running) draw(); },
    // cross-fade to image i over `ms`
    fadeTo(i, ms = 900) {
      if (i === idx && mixv === 0) return;
      cancelAnimationFrame(fadeRaf); if (mixv > .5) idx = nextIdx;
      nextIdx = i; zb = za; load(i);
      const t0 = performance.now();
      const step = (now) => { const k = Math.min(1, (now - t0) / ms); mixv = k * k * (3 - 2 * k); if (!running) draw();
        if (k < 1) fadeRaf = requestAnimationFrame(step); else { idx = nextIdx; mixv = 0; za = zb; draw(); } };
      fadeRaf = requestAnimationFrame(step);
    },
    setZoom(z) { za = z; zb = z; if (!running) draw(); },
    preload(i) { load(i); },
    setCamera(fx, fy, z) { override = { fx, fy, z }; if (!running) draw(); },
    // where a point of the image (u, v with v up, 0..1) lands on screen, ignoring depth
    project(u, v) {
      const c = cache[idx]; const ir = c ? c.res : new THREE.Vector2(16, 9);
      const W = U.uRes.value.x, H = U.uRes.value.y, ra = W / H, ri = ir.x / ir.y;
      const f = override ? [override.fx, override.fy] : (layers[idx].focus || [.5, .5]);
      const am = layers[idx].amount ?? amount, z = override ? override.z : za, s = 1 + z * (.22 + .6 * .55 * am);
      let cu = (u - f[0]) * s + f[0], cv = (v - f[1]) * s + f[1];
      let sx = cu, sy = cv;
      if (ra > ri) sy = (cv - .5) * ra / ri + .5; else sx = (cu - .5) * ri / ra + .5;
      return [sx * W, (1 - sy) * H];
    },
    start() { if (!running && !reduced) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } else draw(); },
    stop() { running = false; cancelAnimationFrame(raf); }
  };
  return api;
}
