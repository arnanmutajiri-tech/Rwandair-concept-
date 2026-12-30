import * as THREE from 'three';
import { feature } from 'topojson-client';
import land110 from 'world-atlas/land-110m.json';
import { KGL, DEST } from './data.js';

const D2R = Math.PI / 180;
export function ll2v(lat, lon, r = 1) {
  const phi = (90 - lat) * D2R, th = (lon + 180) * D2R;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
}

function landMask(W = 1024, H = 512) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = '#fff';
  const geo = feature(land110, land110.objects.land);
  const polys = geo.features ? geo.features.flatMap((f) => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) : (geo.geometry.type === 'Polygon' ? [geo.geometry.coordinates] : geo.geometry.coordinates);
  for (const off of [-W, 0, W]) {
    g.beginPath();
    for (const poly of polys) for (const ring of poly) {
      let prev = null, shift = 0;
      ring.forEach(([lon, lat], i) => {
        if (prev !== null) { if (lon - prev > 180) shift -= 360; else if (prev - lon > 180) shift += 360; }
        prev = lon;
        const x = ((lon + shift + 180) / 360) * W + off, y = ((90 - lat) / 180) * H;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      });
      g.closePath();
    }
    g.fill('evenodd');
  }
  return g.getImageData(0, 0, W, H);
}

function makePlane() {
  const plane = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: .35, metalness: .15 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x1557d6, roughness: .4, metalness: .1 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc93c, roughness: .4, emissive: 0x332200 });
  const grey = new THREE.MeshStandardMaterial({ color: 0x9aa6b8, roughness: .5, metalness: .4 });
  // fuselage along +z (nose at +z)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 6, 32), white); body.rotation.x = Math.PI / 2; plane.add(body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(.42, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), white); nose.rotation.x = Math.PI / 2; nose.scale.y = 1.8; nose.position.z = 3; plane.add(nose);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.42, 1.6, 32), white); tail.rotation.x = -Math.PI / 2; tail.position.set(0, .12, -3.8); tail.scale.z = .7; plane.add(tail);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(.425, .425, 5.4, 32, 1, true, -Math.PI * .62, Math.PI * .24), gold); stripe.rotation.x = Math.PI / 2; plane.add(stripe);
  const windows = new THREE.Mesh(new THREE.CylinderGeometry(.43, .43, 4.6, 32, 1, true, Math.PI * .36, .06), new THREE.MeshBasicMaterial({ color: 0x1a2a44 }));
  windows.rotation.x = Math.PI / 2; plane.add(windows);
  const w2 = windows.clone(); w2.rotation.z = Math.PI; w2.scale.x = -1; plane.add(w2);
  // wings
  const ws = new THREE.Shape(); ws.moveTo(0, 1); ws.lineTo(4.3, -1.1); ws.lineTo(4.3, -1.6); ws.lineTo(0, -.9); ws.lineTo(0, 1);
  const wg = new THREE.ExtrudeGeometry(ws, { depth: .08, bevelEnabled: false });
  [-1, 1].forEach((s) => {
    const w = new THREE.Mesh(wg, white); w.rotation.x = Math.PI / 2; w.scale.x = s; w.position.set(0, -.2, .3); w.rotation.y = 0; plane.add(w);
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(.26, .22, 1, 24), grey); eng.rotation.x = Math.PI / 2; eng.position.set(s * 1.6, -.55, .3); plane.add(eng);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(.06, .5, .5), blue); tip.position.set(s * 4.3, .05, -1.3); plane.add(tip);
    const hs = new THREE.Shape(); hs.moveTo(0, .5); hs.lineTo(1.6, -.4); hs.lineTo(1.6, -.7); hs.lineTo(0, -.4);
    const h = new THREE.Mesh(new THREE.ExtrudeGeometry(hs, { depth: .05, bevelEnabled: false }), white); h.rotation.x = Math.PI / 2; h.scale.x = s; h.position.set(0, .15, -3.6); plane.add(h);
  });
  const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.lineTo(1.5, 0); fs.lineTo(.6, 1.8); fs.lineTo(.05, 1.8);
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(fs, { depth: .06, bevelEnabled: false }), blue);
  fin.rotation.y = Math.PI / 2; fin.position.set(-.03, .3, -2.6); plane.add(fin);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(.32, 24), gold); sun.position.set(.05, 1.25, -3.45); sun.rotation.y = Math.PI / 2; plane.add(sun);
  const sun2 = sun.clone(); sun2.position.x = -.05; sun2.rotation.y = -Math.PI / 2; plane.add(sun2);
  // nav lights
  const red = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3344 })); red.position.set(-4.3, -.1, -1.3); plane.add(red);
  const grn = red.clone(); grn.material = new THREE.MeshBasicMaterial({ color: 0x33ff88 }); grn.position.x = 4.3; plane.add(grn);
  plane.userData.lights = [red, grn];
  return plane;
}

function labelSprite(text, sub) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
  g.font = '700 64px "Space Grotesk", sans-serif'; g.fillStyle = '#fff'; g.fillText(text, 20, 80);
  g.font = '500 34px Inter, sans-serif'; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText(sub, 22, 130);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(.32, .1, 1); s.center.set(0, .5); return s;
}

export function createGlobe(canvas, { mobile }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', logarithmicDepthBuffer: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  const sharp = () => renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2)); sharp(); addEventListener('tvslow', sharp);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, .0005, 100);

  // stars
  { const n = 2500, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(30 + Math.random() * 20); p.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xbcd2ff, size: 1.3, sizeAttenuation: false, transparent: true, opacity: .7 }))); }

  // ocean + atmosphere
  const globe = new THREE.Group(); scene.add(globe);
  const ocean = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({
    uniforms: { uSun: { value: ll2v(12, 10).normalize() } },
    vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform vec3 uSun; varying vec3 vN; varying vec3 vW;
      void main(){ vec3 v = normalize(cameraPosition - vW); float f = pow(1.-max(dot(vN,v),0.),3.);
        float d = dot(vN,uSun); vec3 day = vec3(.04,.16,.42), night = vec3(.01,.03,.09);
        vec3 c = mix(night, day, smoothstep(-.2,.4,d)); c += vec3(.25,.55,1.)*f*.6; gl_FragColor = vec4(c,1.); }`
  }));
  globe.add(ocean);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.12, 64, 48), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vW; void main(){ vec3 v = normalize(cameraPosition - vW); float f = pow(max(0., .75 + dot(vN, v)), 3.); gl_FragColor = vec4(vec3(.3,.6,1.)*f, f*.9); }'
  }));
  globe.add(atmo);

  // land as dots
  const sunDir = ocean.material.uniforms.uSun.value;
  {
    const mask = landMask(), W = mask.width, H = mask.height;
    const pos = [], col = [];
    const step = mobile ? .9 : .6;
    for (let lat = -84; lat <= 84; lat += step) {
      const per = Math.max(1, Math.round(360 * Math.cos(lat * D2R) / step));
      for (let i = 0; i < per; i++) {
        const lon = -180 + (i / per) * 360;
        const x = Math.floor(((lon + 180) / 360) * W) % W, y = Math.floor(((90 - lat) / 180) * H);
        if (mask.data[(y * W + x) * 4 + 3] > 128) {
          const v = ll2v(lat, lon, 1.002); pos.push(v.x, v.y, v.z);
          const lit = THREE.MathUtils.smoothstep(v.clone().normalize().dot(sunDir), -.2, .4);
          const africa = lat > -36 && lat < 38 && lon > -18 && lon < 52;
          const c = africa ? new THREE.Color(0xffd166) : new THREE.Color(0x8fb8ff);
          c.multiplyScalar(.35 + .65 * lit); col.push(c.r, c.g, c.b);
        }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    globe.add(new THREE.Points(g, new THREE.PointsMaterial({ size: mobile ? 1.6 : 2, sizeAttenuation: false, vertexColors: true })));
  }

  // city dots
  const cityGroup = new THREE.Group(); globe.add(cityGroup);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [KGL, ...DEST].forEach((c) => { const m = new THREE.Mesh(new THREE.SphereGeometry(c === KGL ? .009 : .006, 12, 8), c === KGL ? new THREE.MeshBasicMaterial({ color: 0xffc93c }) : dotMat); m.position.copy(ll2v(c.lat, c.lon, 1.004)); cityGroup.add(m); });
  // faint spokes to all destinations
  DEST.forEach((d) => {
    const pts = arcPoints(KGL, d, 64, .04);
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    cityGroup.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x7fb2ff, transparent: true, opacity: .22 })));
  });

  function arcPoints(a, b, n, lift) {
    const va = ll2v(a.lat, a.lon), vb = ll2v(b.lat, b.lon), out = [];
    for (let i = 0; i <= n; i++) { const t = i / n; const v = slerp(va, vb, t); out.push(v.multiplyScalar(1 + lift * Math.sin(Math.PI * t))); }
    return out;
  }
  function slerp(a, b, t) {
    const om = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1)); if (om < 1e-6) return a.clone();
    return a.clone().multiplyScalar(Math.sin((1 - t) * om) / Math.sin(om)).add(b.clone().multiplyScalar(Math.sin(t * om) / Math.sin(om)));
  }

  // active route
  let route = null, routeLine = null, destLabel = null;
  const routeMat = new THREE.LineBasicMaterial({ color: 0xffc93c });
  const kglLabel = labelSprite('KGL', 'Kigali'); kglLabel.position.copy(ll2v(KGL.lat, KGL.lon, 1.02)); globe.add(kglLabel);

  // plane
  const plane = makePlane(); const PS = .0035; plane.scale.setScalar(PS); scene.add(plane);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,220,120,1)'); gr.addColorStop(.3, 'rgba(255,200,80,.45)'); gr.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(.06, .06, 1); scene.add(glow);
  scene.add(new THREE.HemisphereLight(0xdfeaff, 0x203050, 1.4));
  const sunL = new THREE.DirectionalLight(0xffffff, 2.2); sunL.position.copy(sunDir).multiplyScalar(10); scene.add(sunL);

  const N = 240; let path = [];
  function setRoute(d) {
    route = d;
    path = arcPoints(KGL, d, N, 0);
    if (routeLine) { globe.remove(routeLine); routeLine.geometry.dispose(); }
    routeLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(arcPoints(KGL, d, N, .012)), routeMat);
    routeLine.geometry.setDrawRange(0, 0); globe.add(routeLine);
    if (destLabel) globe.remove(destLabel);
    destLabel = labelSprite(d.code, d.city); destLabel.position.copy(ll2v(d.lat, d.lon, 1.02)); globe.add(destLabel);
  }

  // flight profile: p in 0..1 → flight fraction and altitude
  const CRUISE = .02; // in globe radii, exaggerated so it reads
  function profile(p) {
    const f = THREE.MathUtils.smoothstep(p, .06, .94);
    const climb = THREE.MathUtils.smoothstep(p, .07, .24), desc = 1 - THREE.MathUtils.smoothstep(p, .8, .95);
    return { f, alt: CRUISE * Math.min(climb, desc), climb, desc };
  }
  let progress = 0;
  const up = new THREE.Vector3(), fwd = new THREE.Vector3(), side = new THREE.Vector3(), tmp = new THREE.Vector3(), m = new THREE.Matrix4();
  const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
  let mx = 0, my = 0, narrow = false;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });

  function pointAt(f) {
    const i = Math.min(N - 1, Math.floor(f * N)), t = f * N - i;
    return path[i].clone().lerp(path[i + 1], t).normalize();
  }
  function place(time) {
    const { f, alt } = profile(progress);
    const p0 = pointAt(Math.min(f, .999)), p1 = pointAt(Math.min(f + .001, 1));
    up.copy(p0);
    fwd.copy(p1).sub(p0).normalize(); if (fwd.lengthSq() < .5) fwd.set(0, 0, 1).cross(up).normalize();
    side.crossVectors(up, fwd).normalize(); fwd.crossVectors(side, up).normalize();
    const pos = p0.clone().multiplyScalar(1.0015 + alt);
    plane.position.copy(pos);
    // nose pitch on climb/descent, gentle roll
    const pitch = (progress > .07 && progress < .24) ? -.18 : (progress > .8 && progress < .95) ? .1 : 0;
    m.makeBasis(side, up, fwd); plane.quaternion.setFromRotationMatrix(m);
    plane.rotateX(pitch); plane.rotateZ(Math.sin(time * .6) * .04);
    glow.position.copy(pos);
    plane.userData.lights.forEach((l, i) => (l.visible = Math.sin(time * 6 + i) > .6));
    if (routeLine) routeLine.geometry.setDrawRange(0, Math.max(0, Math.floor(f * (N + 1))));
    // camera: chase close on the ground, pull back to see the whole route in cruise
    const wide = THREE.MathUtils.smoothstep(progress, .16, .34) * (1 - THREE.MathUtils.smoothstep(progress, .74, .9));
    const chase = pos.clone().addScaledVector(up, .016 + alt * .2).addScaledVector(fwd, -.05).addScaledVector(side, .018 + mx * .01);
    const mid = pointAt(.5);
    const wideDist = 1.2 + .9 * Math.min(1, path[0].distanceTo(path[N]) / 1.3) + (narrow ? .9 : 0);
    const widePos = mid.clone().multiplyScalar(1 + wideDist).addScaledVector(side, mx * .15).addScaledVector(up, -my * .1);
    camPos.lerpVectors(chase, widePos, wide);
    camTgt.lerpVectors(pos.clone().addScaledVector(fwd, .01), mid.clone().multiplyScalar(.6).lerp(pos, .35), wide);
    camera.position.copy(camPos); camera.up.copy(up).lerp(new THREE.Vector3(0, 1, 0), wide).normalize(); camera.lookAt(camTgt);
    glow.material.opacity = wide;
    const ls = .5 + .5 * wide; kglLabel.scale.set(.32 * ls, .1 * ls, 1); if (destLabel) destLabel.scale.set(.32 * ls, .1 * ls, 1);
    kglLabel.material.opacity = wide; if (destLabel) destLabel.material.opacity = wide;
    const ds = .15 + .85 * wide; cityGroup.children.forEach((c) => { if (c.isMesh) c.scale.setScalar(ds); });
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; narrow = w < h;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = narrow ? 58 : 40; camera.updateProjectionMatrix();
  }
  resize(); addEventListener('resize', resize);

  let running = false, raf = 0; const t0 = performance.now();
  function frame(now) { place((now - t0) / 1000); renderer.render(scene, camera); if (running) raf = requestAnimationFrame(frame); }
  setRoute(DEST.find((d) => d.code === 'LHR'));
  return {
    setRoute(d) { setRoute(d); frame(performance.now()); },
    setProgress(p) { progress = p; },
    start() { if (!running) { running = true; raf = requestAnimationFrame(frame); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    render() { frame(performance.now()); }
  };
}
