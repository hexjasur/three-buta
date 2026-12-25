import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Bush } from 'three-buta';
import { Environment } from './environment.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const { clamp, lerp } = THREE.MathUtils;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 500;
const state = { seed: 7, kind: 'green', dens: small ? 16 : 22, wide: 100, wind: calm ? 0 : 35, sun: 42, spin: !calm };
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
  const bush = new Bush({ preset: state.kind, seed: state.seed, width: state.wide / 100, wind: state.wind / 35, leaves: { density: state.dens } });
  const sound = new Sound();
  scene.add(environment, bush);

  const sync = () => {
    document.querySelectorAll('[data-k]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === state.kind));
    $('spin').setAttribute('aria-pressed', state.spin);
    $('sound').setAttribute('aria-pressed', sound.on);
    for (const k of SLIDERS) $(k).value = state[k];
    orbit.autoRotate = state.spin;
  };

  $('kinds').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.k) bush.loadPreset(state.kind = b.dataset.k);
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
    else if (k === 'wind') bush.wind = state.wind / 35;
    else rebuild();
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

  environment.setSun(state.sun);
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
    bush.update(dt);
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
