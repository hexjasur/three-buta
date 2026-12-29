import * as THREE from 'three';

const { lerp, smoothstep } = THREE.MathUtils;
const R = (a, b) => a + (b - a) * Math.random();

function groundTexture() {
  const c = document.createElement('canvas'), w = c.width = c.height = 1024, m = w / 2, g = c.getContext('2d');
  const dot = (x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const radial = (r0, r1, stops) => { const f = g.createRadialGradient(m, m, r0, m, m, r1); stops.forEach((s) => f.addColorStop(...s)); g.fillStyle = f; g.fillRect(0, 0, w, w); };
  g.fillStyle = '#5f7135'; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 9000; i++) dot(R(0, w), R(0, w), R(1, 7), `hsla(${R(65, 95)},${R(25, 45)}%,${R(18, 42)}%,.3)`);
  radial(0, m * 0.2, [[0, 'rgba(98,74,50,1)'], [0.55, 'rgba(104,80,54,.9)'], [1, 'rgba(104,80,54,0)']]);
  for (let i = 0; i < 1500; i++) { const a = R(0, 6.3), r = m * 0.17 * Math.sqrt(Math.random()); dot(m + Math.cos(a) * r, m + Math.sin(a) * r, R(0.6, 2.4), `hsla(28,${R(15, 35)}%,${R(10, 42)}%,.6)`); }
  g.globalCompositeOperation = 'destination-in';
  radial(m * 0.3, m, [[0, '#000'], [0.45, 'rgba(0,0,0,.6)'], [1, 'rgba(0,0,0,0)']]);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function createGrass(count, uniforms) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.024, 0, 0, 0.024, 0, 0, -0.017, 0.55, -0.1, 0.017, 0.55, -0.1, 0, 1, -0.36], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(5).fill([0, 1, 0]).flat(), 3));
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float uTime,uWind;\nvoid main() {')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 gp=instanceMatrix[3].xyz;float bend=position.y*position.y*uWind*.5;
        transformed.x+=bend*sin(uTime*1.8+gp.x*1.6+gp.z);transformed.z+=bend*.6*cos(uTime*1.5+gp.z*1.8);`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  const mesh = new THREE.InstancedMesh(g, mat, count), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const r = 0.55 + 4.6 * Math.random() ** 0.62, a = R(0, 6.2832);
    o.position.set(Math.cos(a) * r, -0.01, Math.sin(a) * r);
    o.rotation.set(R(-0.35, 0.35), R(0, 6.28), R(-0.35, 0.35));
    o.scale.setScalar(R(0.09, 0.24) * (1 - 0.75 * smoothstep(r, 2.6, 5.2)) * lerp(0.45, 1, smoothstep(r, 0.55, 1.3)));
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, c.setHSL(R(0.2, 0.275), R(0.42, 0.62), R(0.1, 0.21)));
  }
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** Sky, sun, ground and grass */
export class Environment extends THREE.Group {
  #uniforms = { uTime: { value: 0 }, uWind: { value: 1 } };

  constructor({ small }) {
    super();
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, toneMapped: false,
      uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 top,low;varying vec3 d;void main(){gl_FragColor=vec4(mix(low,top,smoothstep(-.02,.55,normalize(d).y)),1.);\n#include <colorspace_fragment>\n}',
    }));
    this.sun = new THREE.DirectionalLight('#fff', 4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(small ? 1536 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -2.9, right: 2.9, top: 2.9, bottom: -2.9, near: 1, far: 18 });
    Object.assign(this.sun.shadow, { bias: -0.0004, normalBias: 0.012, radius: 3 });
    this.hemi = new THREE.HemisphereLight('#d9ebff', '#5d6b35', 2.7);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(7, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: groundTexture(), transparent: true, roughness: 1 }));
    ground.receiveShadow = true;
    this.add(this.sky, this.sun, this.hemi, ground, createGrass(small ? 9000 : 24000, this.#uniforms));
  }

  setSun(degrees) {
    const e = THREE.MathUtils.degToRad(degrees), low = 1 - smoothstep(degrees, 10, 45), mix = (c, a, b, k) => c.set(a).lerp(new THREE.Color(b), k);
    this.sun.position.set(Math.cos(e) * 0.8, Math.sin(e), Math.cos(e) * 0.35).normalize().multiplyScalar(9);
    mix(this.sun.color, '#fff3df', '#ff9d4d', low * 0.85);
    this.sun.intensity = lerp(4.3, 3.3, low);
    this.hemi.intensity = lerp(2.7, 2, low);
    mix(this.sky.material.uniforms.top.value, '#86b2d0', '#7d93b8', low);
    mix(this.sky.material.uniforms.low.value, '#d8e3d3', '#f3cfa4', low);
  }

  setShadowSize(s) {
    Object.assign(this.sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s });
    this.sun.shadow.camera.updateProjectionMatrix();
  }

  update(delta, wind) { this.#uniforms.uTime.value += delta; this.#uniforms.uWind.value = wind; }
}
