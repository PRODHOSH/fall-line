// Shared light, haze and "paper" state. Every material reads the same uniforms, so the
// flat graph, the golden hour and the blue hour stay one picture.
import * as THREE from 'three';
import { clamp, lerp } from './rand.js';

const C = (h) => new THREE.Color(h);
export const SUN = new THREE.Vector3(-0.42, 0.33, -0.85).normalize();

export const U = {
  uTime: { value: 0 }, uSunDir: { value: SUN }, uSunCol: { value: C('#fff') }, uFog: { value: C('#fff') }, uGlow: { value: C('#fff') },
  uZenith: { value: C('#fff') }, uHorizon: { value: C('#fff') }, uDensity: { value: 0.000115 }, uNight: { value: 0 },
  uPaper: { value: 0 }, uInk: { value: 1 }, uMap: { value: 0 }, uRider: { value: new THREE.Vector3(0, 1e5, 0) }, uPick: { value: new THREE.Vector2(-9, -9) }, uPaperCol: { value: C('#f4f7f8') }, uRise: { value: 1 }, uFlatY: { value: -380 }, uLen: { value: 1802 },
  uCells: { value: null }, uWeeks: { value: 53 }, uCanopy: { value: null }, uCanopyLen: { value: 2183 }, uFocus: { value: new THREE.Vector3() },
  uTrail: { value: null }, uTrailFar: { value: null }, uTrailPos: { value: new THREE.Vector2() }, uWarm: { value: C('#ffb35c') }, uShade: { value: C('#6f94c8') },
  uBase: { value: -760 }, uSunI: { value: C('#fff') }, uSkyI: { value: C('#fff') },
};

export const AIR = /* glsl */`
uniform float uInk,uTime,uDensity,uPaper,uRise,uFlatY,uLen,uNight,uWeeks,uCanopyLen,uBase; uniform vec3 uSunDir,uSunCol,uFog,uGlow,uPaperCol,uWarm,uShade,uFocus;
float riseAt(float s){ return smoothstep(0.,1.,clamp(uRise*1.7-.7*clamp(s/uLen,0.,1.),0.,1.)); }
vec3 risen(vec3 w){ w.y=mix(uFlatY,w.y,riseAt(-w.z)); return w; }
vec3 air(vec3 c, vec3 wp){
  vec3 v=wp-cameraPosition; float d=length(v); v/=max(d,.001);
  // clear up high, pooling in the valley
  float alt=wp.y-uBase; float low=1.+2.6*smoothstep(520.,-320.,alt);
  float f=1.-exp(-pow(d*uDensity*low,1.25));
  float g=pow(max(dot(v,uSunDir),0.),5.);
  return mix(mix(c,mix(uFog,uGlow,g),f),uPaperCol,uPaper);
}
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec2 g22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy)*2.-1.; }
float gnoise(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(dot(g22(i),f),dot(g22(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(g22(i+vec2(0,1)),f-vec2(0,1)),dot(g22(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y); }
float gfbm(vec2 p){ float a=.5,s=0.; p=mat2(.8,.6,-.6,.8)*p; for(int i=0;i<4;i++){ s+=a*gnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.7; a*=.5; } return s; }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
`;

// Injects AIR into a built-in material. Hooks are plain strings placed at fixed points.
export function dress(mat, { vHead = '', vert = '', world = '', fHead = '', color = '', normal = '', final = '', direct = '', key = '', airOff = false } = {}) {
  mat.fog = false;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, mat.userData.uniforms ?? {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${AIR}\nvarying vec3 vW;\n${vHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`)
      .replace('#include <project_vertex>', `
        vec4 wPos=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wPos=instanceMatrix*wPos;
        #endif
        wPos=modelMatrix*wPos; ${world}
        vW=wPos.xyz; vec4 mvPosition=viewMatrix*wPos; gl_Position=projectionMatrix*mvPosition;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${AIR}\nvarying vec3 vW;\n${fHead}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`)
      .replace('#include <opaque_fragment>', `${final}\n${airOff ? '' : 'outgoingLight=air(outgoingLight,vW);'}\n#include <opaque_fragment>`);
    if (direct) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>',
      THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );\n${direct}`));
  };
  mat.customProgramCacheKey = () => key || (vHead + vert + world + fHead + color + normal + final + direct);
  return mat;
}

// Early gold at the gate, a low amber sun by the summer, blue dusk at the finish.
const KEYS = [
  { t: 0, zen: '#5a85b6', hor: '#f0e2c2', fog: '#a6bdd6', glow: '#ffe6ae', sun: '#ffe6b4', si: 7.2, sky: '#7dacdc', gnd: '#c3ced8', hi: 1.2, hdr: 1.25, shade: '#5a90c4', night: 0 },
  { t: 0.5, zen: '#4874a8', hor: '#f5d9a2', fog: '#96afce', glow: '#ffd88c', sun: '#ffdb9c', si: 6.9, sky: '#72a2d8', gnd: '#b7c4d2', hi: 1.15, hdr: 1.25, shade: '#5086be', night: 0 },
  { t: 0.78, zen: '#355c90', hor: '#f0c488', fog: '#7892b4', glow: '#ffca7c', sun: '#ffcf8c', si: 5.4, sky: '#6494cc', gnd: '#93a6bc', hi: 1.1, hdr: 1.15, shade: '#4274ac', night: 0.12 },
  { t: 0.9, zen: '#1f3c66', hor: '#a9b6c0', fog: '#557298', glow: '#b4bcbc', sun: '#dcdcd4', si: 2.4, sky: '#5c86c0', gnd: '#64789c', hi: 0.95, hdr: 1.05, shade: '#36649c', night: 0.55 },
  { t: 1, zen: '#0b1c3a', hor: '#5878a4', fog: '#304c78', glow: '#7088ac', sun: '#a9c8ea', si: 0.9, sky: '#557cb8', gnd: '#3f5680', hi: 0.8, hdr: 1, shade: '#2b528c', night: 1 },
];
const LIN = KEYS.map((k) => Object.fromEntries(Object.entries(k).map(([n, v]) => [n, typeof v === 'string' ? C(v) : v])));

export function setDay(t, sun, hemi) {
  t = clamp(t); let i = 0; while (i < LIN.length - 2 && t > LIN[i + 1].t) i++;
  const a = LIN[i], b = LIN[i + 1], f = clamp((t - a.t) / (b.t - a.t));
  const mix = (o, n) => o.lerpColors(a[n], b[n], f);
  mix(U.uZenith.value, 'zen'); mix(U.uHorizon.value, 'hor'); mix(U.uFog.value, 'fog'); mix(U.uGlow.value, 'glow'); mix(U.uSunCol.value, 'sun'); const k = lerp(a.hdr, b.hdr, f); U.uHorizon.value.multiplyScalar(k); U.uGlow.value.multiplyScalar(k * 1.1); mix(U.uShade.value, 'shade');
  U.uNight.value = lerp(a.night, b.night, f);
  mix(sun.color, 'sun'); sun.intensity = lerp(a.si, b.si, f);
  mix(hemi.color, 'sky'); mix(hemi.groundColor, 'gnd'); hemi.intensity = lerp(a.hi, b.hi, f);
  U.uSunI.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI); U.uSkyI.value.copy(hemi.color).multiplyScalar(hemi.intensity / Math.PI);
}
