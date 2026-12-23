import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, Effect, EffectAttribute, BlendFunction, KernelSize } from 'postprocessing';
import { U } from '../world/air.js';

const FRAG = /* glsl */`
uniform float uRush,uExposure,uPaper,uNight,uVeil; uniform vec2 uSunUv; uniform float uSunVis;
vec3 fit(vec3 v){ const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777); const mat3 b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v=a*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(b*v,0.,1.); }
float hh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void mainImage(const in vec4 i, const in vec2 uv, out vec4 o){
  vec3 c=i.rgb; vec2 d=uv-vec2(.5,.46); float r=length(d*vec2(1.,.8));
  float amt=uRush*smoothstep(.55,1.05,r)*.007;
  if(amt>.0005){ vec3 s=c; float j=hh(uv*resolution); for(int k=1;k<8;k++) s+=texture2D(inputBuffer,uv-d*amt*(float(k)+j-.5)/1.).rgb; c=s/8.; }
  // light shafts from the low sun
  if(uSunVis>.01){ vec2 st=(uSunUv-uv)/14.; vec2 q=uv+st*hh(uv*resolution+3.); float w=1.; vec3 g=vec3(0.); for(int k=0;k<12;k++){ q+=st; g+=max(texture2D(inputBuffer,clamp(q,0.,1.)).rgb-1.5,0.)*w; w*=.9; } c+=min(g,vec3(18.))*.011*uSunVis; }
  vec3 raw=c; float hl=dot(c,vec3(.2126,.7152,.0722)); c=mix(c,vec3(hl),smoothstep(.8,2.6,hl)*.42*(1.-uNight)); c=fit(c*uExposure);
  float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.16);
  // cool shadows, warm lights, then a gentle film curve
  c=mix(c,c*vec3(.90,.98,1.10)+vec3(0.,.003,.010),(1.-l)*.75); c*=mix(vec3(1.),vec3(1.025,1.005,.965),smoothstep(.45,.95,l)); c=mix(c,c*c*(3.-2.*c),.42);
  c*=1.-.16*smoothstep(.45,1.05,r);
  c=mix(c,raw,uPaper); c=mix(c,vec3(.93,.96,.98),uVeil);
  c+=(hh(uv*resolution+fract(uNight+c.r))-.5)/255.;
  o=vec4(max(c,0.),1.); }`;
class Grade extends Effect {
  constructor() { super('Grade', FRAG, { blendFunction: BlendFunction.SET, attributes: EffectAttribute.CONVOLUTION, uniforms: new Map([['uRush', new THREE.Uniform(0)], ['uExposure', new THREE.Uniform(0.9)], ['uPaper', U.uPaper], ['uNight', U.uNight], ['uVeil', new THREE.Uniform(0)], ['uSunUv', new THREE.Uniform(new THREE.Vector2())], ['uSunVis', new THREE.Uniform(0)]]) }); }
}
export class Post {
  constructor(renderer, scene, camera) {
    this.camera = camera; this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.15, luminanceSmoothing: 0.5, intensity: 0.75, radius: 0.74, kernelSize: KernelSize.LARGE });
    this.composer.addPass(new EffectPass(camera, this.bloom)); this.grade = new Grade(); this.composer.addPass(new EffectPass(camera, this.grade));
    this.v = new THREE.Vector3();
  }
  get u() { return this.grade.uniforms; }
  render(dt) {
    this.bloom.intensity = 0.75 * (1 - U.uPaper.value); const f = this.v.copy(U.uSunDir.value); const cam = this.camera; const front = f.dot(cam.getWorldDirection(t)); f.multiplyScalar(1000).add(cam.position).project(cam);
    this.u.get('uSunUv').value.set(f.x * 0.5 + 0.5, f.y * 0.5 + 0.5); const e = Math.max(Math.abs(f.x), Math.abs(f.y));
    this.u.get('uSunVis').value = front > 0 ? Math.max(0, 1 - Math.max(0, e - 0.9) * 2) * (1 - U.uNight.value) * (1 - U.uPaper.value) : 0;
    this.composer.render(dt);
  }
}
const t = new THREE.Vector3();
