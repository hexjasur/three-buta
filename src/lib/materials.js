import { DoubleSide, MeshDepthMaterial, MeshLambertMaterial, MeshStandardMaterial, RGBADepthPacking, ShaderChunk } from 'three';
import { MAX_CONTACTS } from './contacts.js';
import { shareTexture } from './textures.js';

const HEAD = /* glsl */ `
uniform float uTime,uWind;
uniform vec4 uTouch[${MAX_CONTACTS}];
uniform float uTouchH[${MAX_CONTACTS}];
vec3 butaSway(vec3 p){
  float k=uWind*p.y*p.y*.03*(.65+.35*sin(uTime*.45+p.x*.6));
  return k*vec3(sin(uTime*1.3+p.x*1.1+p.z*.6)+.4*sin(uTime*2.9+p.z*2.4),-.12*sin(uTime*2.1+p.x*2.),.7*cos(uTime*1.1+p.z*1.2)+.3*sin(uTime*2.5+p.x*2.2));
}
// Touch: p is a point in the bush, m takes it to the world, bend = lean (x, z) and shake. The root stays still
vec3 butaTouch(vec3 p,mat4 m,vec3 bend){
  vec3 w=(m*vec4(p,1.)).xyz,d=vec3(0.);
  float up=max(p.y,0.),loose=smoothstep(.03,.6,up);
  d.xz+=bend.xy*min(up*(.22+up*.3),1.4);
  d.y-=dot(bend.xy,bend.xy)*up*.35;
  d+=bend.z*loose*.034*vec3(sin(uTime*23.+p.y*9.+p.z*5.),sin(uTime*19.+p.x*8.),sin(uTime*21.+p.x*6.+p.y*7.));
  for(int i=0;i<${MAX_CONTACTS};i++){
    float r=uTouch[i].w,reach=r*2.;
    if(r<=0.)continue;
    vec2 away=w.xz-uTouch[i].xz;
    float far=length(away);
    if(far>=reach)continue;
    // leaves at the centre move by up to r, those at the edge less: a gap opens around the body
    float k=(1.-far/reach)*r*loose*smoothstep(uTouch[i].y-.35,uTouch[i].y,w.y)*(1.-smoothstep(uTouch[i].y+uTouchH[i],uTouch[i].y+uTouchH[i]+.35,w.y));
    d.xz+=away/max(far,1e-3)*k;
    d.y-=k*.3;
  }
  return transpose(mat3(m))*d/dot(m[0].xyz,m[0].xyz);
}`;

const VERTEX = {
  branch: { declare: 'uniform float uGrow;uniform vec3 uBend;attribute vec2 aGrow;', body: /* glsl */ `
    transformed-=normal*aGrow.y*(1.-smoothstep(aGrow.x,aGrow.x+.16,uGrow*1.2));
    transformed+=butaSway(transformed)+butaTouch(transformed,modelMatrix,uBend);` },
  // berries use this too: they are placed, grow and sway like leaves
  leaf: { declare: 'uniform float uGrow;uniform vec3 uBend;attribute vec3 aOut;attribute vec3 aX;varying float vButaAO;', body: /* glsl */ `
    vButaAO=aX.x;
    float flutter=uWind*position.y;
    transformed.z+=flutter*.16*sin(uTime*(4.+aX.z*3.)+aX.z*40.);
    transformed.x+=flutter*.09*sin(uTime*(3.1+aX.z*2.)+aX.z*70.);
    transformed*=smoothstep(aX.y,aX.y+.16,uGrow*1.2);
    mat3 butaRot=mat3(instanceMatrix);
    transformed+=transpose(butaRot)*(butaSway(instanceMatrix[3].xyz)+butaTouch(instanceMatrix[3].xyz,modelMatrix,uBend))/dot(butaRot[0],butaRot[0]);` },
};

// Sunlight through the leaves, and shade inside the crown
const LEAF_LIGHT = /* glsl */ `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
    vec3 butaSun=directionalLights[0].direction;
    float butaGlow=.32*saturate(dot(-normal,butaSun))+.85*pow(saturate(dot(-normalize(vViewPosition),butaSun)),3.);
    reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.1,1.15,.6)*directionalLights[0].color*butaGlow*vButaAO*vButaAO*.3;
  #endif
  reflectedLight.directDiffuse*=mix(.45,1.,vButaAO);
  reflectedLight.indirectDiffuse*=vButaAO;
  reflectedLight.directSpecular*=vButaAO;`;

// Bends normals towards the crown's shape, so the bush is lit as one rounded volume
const LEAF_NORMAL = /* glsl */ `#include <defaultnormal_vertex>
  vec3 butaOut=normalize(normalMatrix*aOut);
  vec3 butaN=normalize(transformedNormal);
  if(dot(butaN,butaOut)<0.)butaN=-butaN;
  transformedNormal=normalize(mix(butaN,butaOut,.38));`;

const BERRY_LIGHT = /* glsl */ `#include <lights_fragment_end>
  reflectedLight.indirectDiffuse*=vButaAO;`;

function patch(material, kind, lit, uniforms) {
  const vertex = VERTEX[kind] ?? VERTEX.leaf;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${HEAD}${vertex.declare}\nvoid main() {`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex.body}`);
    if (!lit || kind === 'branch') return;
    if (kind === 'berry') {
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'varying float vButaAO;\nvoid main() {')
        .replace('#include <lights_fragment_end>', BERRY_LIGHT);
      return;
    }
    shader.vertexShader = shader.vertexShader.replace('#include <defaultnormal_vertex>', LEAF_NORMAL);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'varying float vButaAO;\nvoid main() {')
      .replace('#include <normal_fragment_begin>', ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <lights_fragment_end>', LEAF_LIGHT);
  };
  material.customProgramCacheKey = () => `three-buta-${kind}-${lit}`;
  return material;
}

/** Every bush has its own materials, so wind and growth are independent. Textures and shader programs are shared */
export function createMaterials(uniforms) {
  const leafMap = shareTexture('leaf'), barkMap = shareTexture('bark');
  const depth = (kind) => patch(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }), kind, false, uniforms);
  const m = {
    leaf: patch(new MeshStandardMaterial({ name: 'buta-leaf', map: leafMap.texture, side: DoubleSide, roughness: 0.52 }), 'leaf', true, uniforms),
    flower: patch(new MeshStandardMaterial({ name: 'buta-flower', side: DoubleSide, roughness: 0.7, vertexColors: true }), 'leaf', true, uniforms),
    berry: patch(new MeshStandardMaterial({ name: 'buta-berry', roughness: 0.22, vertexColors: true }), 'berry', true, uniforms),
    bark: patch(new MeshStandardMaterial({ name: 'buta-bark', map: barkMap.texture, bumpMap: barkMap.texture, bumpScale: 2.5, roughness: 0.95, vertexColors: true }), 'branch', true, uniforms),
    leafDepth: depth('leaf'),
    barkDepth: depth('branch'),
  };
  return { ...m, dispose() { for (const x of Object.values(m)) x.dispose(); leafMap.release(); barkMap.release(); } };
}

const FIELD_VERTEX = {
  declare: /* glsl */ `attribute vec4 aRoot;varying float vButaLeaf;
#ifdef USE_INSTANCING
attribute vec4 aBend;
#endif`,
  body: /* glsl */ `
    vButaLeaf=aRoot.w;
    mat4 butaM=modelMatrix;
    vec3 butaBend=vec3(0.);
    #ifdef USE_INSTANCING
      butaM=modelMatrix*instanceMatrix;
      butaBend=aBend.xyz;
      // While levels change, leaves shrink to or grow from their base at different times (w = 1: all are there)
      float butaTurn=fract(sin(dot(aRoot.xyz,vec3(127.1,311.7,74.7)))*43758.5453);
      transformed=mix(aRoot.xyz,transformed,clamp((aBend.w*1.35-butaTurn)/.35,0.,1.));
    #endif
    float flutter=uWind*aRoot.w*.013;
    transformed+=flutter*vec3(sin(uTime*5.1+aRoot.x*31.),sin(uTime*4.3+aRoot.z*27.),sin(uTime*6.2+aRoot.y*29.));
    // Each bush sways differently, depending on where it stands
    vec3 butaAt=vec3(butaM[3].x,0.,butaM[3].z);
    vec3 butaWind=transpose(mat3(butaM))*butaSway(aRoot.xyz+butaAt)/length(butaM[0].xyz);
    transformed+=butaWind+butaTouch(aRoot.xyz,butaM,butaBend);`,
};

const FIELD_LIGHT = /* glsl */ `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
    vec3 butaSun=directionalLights[0].direction;
    float butaGlow=.3*saturate(dot(-normal,butaSun))+.8*pow(saturate(dot(-normalize(vViewPosition),butaSun)),3.);
    reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.1,1.15,.6)*directionalLights[0].color*butaGlow*.3*step(.001,vButaLeaf);
  #endif`;

/** One light material for BushField. `extend(shader)` lets a game add its own effect, such as snow or wetness */
export function createFieldMaterials(uniforms, extend) {
  const map = shareTexture('leaf');
  const hook = (material, lit) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', `${HEAD}${FIELD_VERTEX.declare}\nvoid main() {`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${FIELD_VERTEX.body}`);
      if (!lit) return;
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'varying float vButaLeaf;\nvoid main() {')
        .replace('#include <normal_fragment_begin>', ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
        .replace('#include <lights_fragment_end>', FIELD_LIGHT);
      extend?.(shader);
    };
    material.customProgramCacheKey = () => `three-buta-field-${lit}-${lit && extend ? extend : ''}`;
    return material;
  };
  const bush = hook(new MeshLambertMaterial({ name: 'buta-field', map: map.texture, side: DoubleSide, vertexColors: true }), true);
  const depth = hook(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }), false);
  return { bush, depth, dispose() { bush.dispose(); depth.dispose(); map.release(); } };
}
