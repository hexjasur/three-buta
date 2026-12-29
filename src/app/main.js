import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Bush, BushField, presets } from 'three-buta';
import { Environment } from './environment.js';
import { DEFAULTS, codeFor, highlight, linkFor, readLink } from './share.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const { clamp, lerp } = THREE.MathUtils;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 500;
const state = { ...DEFAULTS, dens: small ? 16 : DEFAULTS.dens, wind: calm ? 0 : DEFAULTS.wind, ...readLink(location.search), spin: !calm };
const SLIDERS = ['dens', 'wide', 'wind', 'sun'];

function start() {
  const canvas = $('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  camera.position.set(3.6, 1.9, 5.6);
  const orbit = new OrbitControls(camera, canvas);
  Object.assign(orbit, { enableDamping: true, enablePan: false, minDistance: 1.6, maxDistance: 11, maxPolarAngle: 1.53, autoRotateSpeed: 0.7 });
  orbit.target.set(0, 0.92, 0);

  const environment = new Environment({ small });
  const bush = new Bush({ preset: state.kind, seed: state.seed, width: state.wide / 100, wind: state.wind / DEFAULTS.wind, leaves: { density: state.dens } });
  const sound = new Sound();
  scene.add(environment, bush);

  // Kursor yoki barmoq butani turtadi
  const finger = { position: new THREE.Vector3(), radius: 0.24, height: 0.25 };
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), plane = new THREE.Plane(), look = new THREE.Vector3(), hit = new THREE.Vector3();
  let field = null, inside = false;
  const point = (e) => { mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); inside = true; };
  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('pointerdown', point);
  for (const type of ['pointerleave', 'pointerup', 'pointercancel']) canvas.addEventListener(type, (e) => { if (type !== 'pointerup' || e.pointerType === 'touch') inside = false; });
  const touch = () => {
    ray.setFromCamera(mouse, camera);
    // bitta buta: kameraga qaragan tekislik, maydon: yer
    if (field) plane.set(THREE.Object3D.DEFAULT_UP, -0.3);
    else plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(look).negate(), orbit.target);
    const on = inside && ray.ray.intersectPlane(plane, hit);
    if (on) finger.position.copy(hit).y -= 0.12;
    (field ?? bush).contacts = on ? [finger] : [];
  };
  const toggleField = () => {
    if (field) { field.dispose(); field = null; } else {
      const kinds = Object.keys(presets), items = [];
      for (let i = 0; i < 110; i++) {
        const r = 4.4 * Math.sqrt((i + 0.5) / 110), a = i * 2.39996;
        items.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, scale: 0.17 + ((i * 7) % 11) * 0.013, rotation: i * 1.7, kind: i % kinds.length });
      }
      field = new BushField({ kinds: kinds.map((preset, i) => ({ preset, seed: 3 + i })), items, distances: [4, 9, 40], wind: bush.wind });
      scene.add(field);
    }
    state.field = !!field;
    bush.visible = !field;
    environment.setShadowSize(field ? 5 : 2.9);
  };

  // Kod oynasi ochiq bo'lsa, har o'zgarishda yangilanadi
  const showCode = () => {
    if ($('source').hidden) return;
    const code = codeFor(state);
    if ($('text').textContent === code) return;
    $('text').replaceChildren(...highlight(code).map(([kind, text]) => (kind ? Object.assign(document.createElement('span'), { className: kind, textContent: text }) : text)));
    $('copied').textContent = '';
  };
  const openCode = (open) => {
    $('source').hidden = !open;
    $('code').setAttribute('aria-expanded', open);
    $('code').textContent = open ? 'Hide code' : 'Show code';
    showCode();
  };

  const sync = () => {
    showCode();
    document.querySelectorAll('[data-k]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === state.kind));
    $('field').setAttribute('aria-pressed', !!field);
    for (const b of document.querySelectorAll('[data-k],#fresh,#dens,#wide,#glb')) b.disabled = !!field;
    $('spin').setAttribute('aria-pressed', state.spin);
    $('sound').setAttribute('aria-pressed', sound.on);
    for (const k of SLIDERS) $(k).value = state[k];
    orbit.autoRotate = state.spin;
  };

  $('panel').addEventListener('click', (e) => {
    const b = e.target.closest('#kinds button,#actions button');
    if (!b) return;
    if (b.dataset.k) bush.loadPreset(state.kind = b.dataset.k);
    else if (b.id === 'field') toggleField();
    else if (b.id === 'spin') state.spin = !state.spin;
    else if (b.id === 'sound') sound.toggle();
    else { sound.grow(); bush.set({ seed: state.seed = 1 + Math.floor(Math.random() * 1e6) }); if (!calm) bush.grow(); }
    sync();
  });

  let queued = false;
  const rebuild = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; bush.set({ width: state.wide / 100, leaves: { density: state.dens } }); });
  };
  for (const k of SLIDERS) $(k).addEventListener('input', (e) => {
    state[k] = +e.target.value;
    if (k === 'sun') environment.setSun(state.sun);
    else if (k === 'wind') { bush.wind = state.wind / DEFAULTS.wind; if (field) field.wind = bush.wind; }
    else rebuild();
    showCode();
  });

  let said = '', quiet = 0;
  const say = (text, { stay = false, at = 'said' } = {}) => {
    clearTimeout(quiet);
    $('said').textContent = $('copied').textContent = '';
    said = text === said ? `${text}\u00A0` : text; // bir xil xabar qayta o'qilishi uchun
    $(at).textContent = said;
    if (!stay) quiet = setTimeout(() => { $(at).textContent = ''; }, 4000);
  };
  $('code').addEventListener('click', () => openCode($('source').hidden));
  const closeCode = () => { openCode(false); $('code').focus(); };
  $('close').addEventListener('click', closeCode);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('source').hidden) closeCode(); });
  $('copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('text').textContent);
      say('Copied', { at: 'copied' });
    } catch { // brauzer ruxsat bermadi: kod belgilab qo'yiladi, qo'lda nusxalash qoladi
      getSelection().selectAllChildren($('text'));
      say('Selected, copy it by hand', { at: 'copied' });
    }
  });
  $('link').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(linkFor(state, location.href)); say('Link copied'); } catch { say('Your browser blocked copying'); }
  });
  $('glb').addEventListener('click', async () => {
    $('glb').setAttribute('aria-busy', 'true');
    say('Preparing the file…', { stay: true });
    try {
      const { bushToGLB } = await import('./export.js'), blob = await bushToGLB(bush);
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `three-buta-${state.kind}-${state.seed}.glb` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      say(`GLB saved, ${(blob.size / 1e6).toFixed(1)} MB`);
    } catch (e) {
      console.error(e);
      say('Could not make the GLB file');
    }
    $('glb').removeAttribute('aria-busy');
  });

  canvas.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[e.key];
    if (!move) return;
    e.preventDefault();
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
    s.theta += move[0]; s.phi = clamp(s.phi + move[1], 0.2, 1.53);
    camera.position.setFromSpherical(s).add(orbit.target);
  });
  orbit.addEventListener('start', () => { document.querySelector('header p').hidden = true; });

  let fitted = false;
  const resize = () => {
    const w = innerWidth, h = innerHeight, panel = $('panel').offsetHeight + 16;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, 0, panel * 0.42, w, h); // buta panel ustidagi joy markazida tursin
    if (!fitted) {
      const t = 2 * Math.tan(THREE.MathUtils.degToRad(16)), free = (h - panel - 60) / h;
      camera.position.sub(orbit.target).setLength(clamp(Math.max(2.3 / (t * free), 2.9 / (t * camera.aspect)), 4.4, 10.5)).add(orbit.target);
      fitted = true;
    }
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  // Kod oynasi panel ustida turadi: panel balandligi shrift yuklangach ham o'zgaradi
  new ResizeObserver(() => document.documentElement.style.setProperty('--panel', `${$('panel').offsetHeight + 16}px`)).observe($('panel'));
  document.addEventListener('visibilitychange', () => sound.visible(!document.hidden));

  // Qurilma qiynalsa piksel zichligi pasayadi; foyda bermasa qaytariladi
  let slow = 0.016, dpr = renderer.getPixelRatio(), prev = dpr, before = 0, settled = false;
  const adapt = (frame) => {
    if (settled || frame % 90) return;
    if (before && slow > before * 0.9) { dpr = prev; settled = true; }
    else if (slow > 0.026 && dpr > 1) { before = slow; prev = dpr; dpr = Math.max(1, dpr * 0.8); }
    else settled = frame > 400;
    renderer.setPixelRatio(dpr);
    resize();
  };

  document.querySelector(`[data-k=${state.kind}]`).scrollIntoView({ block: 'nearest', inline: 'center' });
  environment.setSun(state.sun);
  if (state.field) toggleField();
  sync();
  resize();
  if (!calm) bush.grow();
  let last = performance.now(), frame = 0;
  renderer.setAnimationLoop(() => {
    const now = performance.now(), raw = (now - last) / 1000, dt = Math.min(raw, 0.1);
    last = now;
    if (raw < 0.25) slow = lerp(slow, raw, 0.06);
    renderer.shadowMap.needsUpdate = frame % 3 === 0; // soya har 3-kadrda
    adapt(++frame);
    touch();
    if (field) field.update(dt, camera); else bush.update(dt);
    environment.update(dt, bush.wind);
    sound.update(dt, bush.wind);
    orbit.update(dt);
    renderer.render(scene, camera);
    $('msg').hidden = true;
  });
}

try { start(); } catch (e) {
  console.error(e);
  $('msg').textContent = 'The 3D scene could not start. Check that WebGL is enabled in your browser.';
}
