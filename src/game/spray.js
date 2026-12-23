import * as THREE from 'three';
import { AIR, U } from '../world/air.js';

const VERT = `${AIR} attribute vec3 aVel; attribute vec4 aLife; varying float vA; varying float vSeed; varying vec3 vP; uniform float uPx; 
void main(){ float t=uTime-aLife.x; float life=aLife.y; float k=KDRAG; vec3 p=position+aVel*(1.-exp(-k*t))/k+vec3(.6,0.,.2)*t*t*WIND; p.y-=GRAV*t*t*.5;
  float a=t/life; vA=(t<0.||a>1.)?0.:FADE; vSeed=aLife.w; vP=p; vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=vA<=0.?0.:min(uPx*aLife.z*(1.+a*GROW)/max(-mv.z,.25),MAXPX); if(vA<=0.) gl_Position=vec4(2.,2.,2.,1.); }`;
const pool = (n, frag, defs) => {
  const g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['aVel', 3], ['aLife', 4]]) { const a = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
  g.attributes.aLife.array.fill(-99);
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, uPx: SCALE }, vertexShader: VERT, fragmentShader: `${AIR} varying float vA; varying float vSeed; varying vec3 vP;\n${frag}`, defines: defs, transparent: true, depthWrite: false });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; return { o, g, n, i: 0, lo: 1e9, hi: -1 };
};
const SCALE = { value: 900 };
const LIT = 'vec3 V=normalize(cameraPosition-vP); float back=pow(max(dot(-V,uSunDir),0.),3.); vec3 c=(mix(uShade,vec3(.95),.62)*1.25+uSunCol*(.75+1.9*back))*(1.-.62*uNight);';

export class Spray {
  constructor() {
    this.group = new THREE.Group();
    this.grain = pool(9000, `void main(){ vec2 q=gl_PointCoord-.5; float r=length(q); if(r>.5) discard; ${LIT} gl_FragColor=vec4(air(c*(1.+back*1.6),vP),smoothstep(.5,.1,r)*vA); }`, { KDRAG: '1.5', GRAV: '6.5', WIND: '.25', FADE: '(1.-a*a)', GROW: '.2', MAXPX: '6.5' });
    this.puff = pool(4200, `void main(){ vec2 q=gl_PointCoord-.5; float r=length(q)*2.; if(r>1.) discard; float n=fbm(q*4.5+vSeed*40.); float d=smoothstep(1.,.15,r+(.5-n)*1.1); ${LIT} float up=clamp(.6-q.y*1.1+(n-.5)*.8,0.,1.); c*=mix(.74,1.22,up); gl_FragColor=vec4(air(c,vP),d*vA); }`, { KDRAG: '2.6', GRAV: '1.7', WIND: '.5', FADE: '(smoothstep(0.,.08,a)*pow(1.-a,1.9)*.33)', GROW: '3.2', MAXPX: '560.' });
    // drifting ice crystals wrap around the camera
    const n = 2600, a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 60;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.air = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, uPx: SCALE }, transparent: true, depthWrite: false,
      vertexShader: `${AIR} uniform float uPx; varying float vA; varying vec3 vP; void main(){ vec3 p=position+vec3(.9,-.75,.5)*uTime+vec3(sin(uTime*.7+position.y),0.,cos(uTime*.6+position.x))*.5; p=mod(p-cameraPosition,60.)-30.+cameraPosition; vP=p; vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float d=-mv.z; vA=smoothstep(30.,16.,length(p-cameraPosition))*smoothstep(.6,2.5,d)*(1.-uPaper); gl_PointSize=clamp(uPx*.022/max(d,.3),1.2,9.); }`,
      fragmentShader: `${AIR} varying float vA; varying vec3 vP; void main(){ float r=length(gl_PointCoord-.5); ${LIT} gl_FragColor=vec4(c*(1.+back*2.),smoothstep(.5,.05,r)*vA*(.32+.6*back)); }` }));
    this.air.frustumCulled = false; this.air.renderOrder = 4; this.group.add(this.puff.o, this.grain.o, this.air);
  }
  size(h, fov) { SCALE.value = h / (2 * Math.tan((fov * Math.PI) / 360)); }
  emit(P, x, y, z, vx, vy, vz, life, size) {
    const i = P.i, A = P.g.attributes; A.position.setXYZ(i, x, y, z); A.aVel.setXYZ(i, vx, vy, vz); A.aLife.setXYZW(i, U.uTime.value, life, size, Math.random()); P.lo = Math.min(P.lo, i); P.hi = Math.max(P.hi, i); P.i = (i + 1) % P.n; if (P.i === 0) this.send(P);
  }
  send(P) { if (P.hi < 0) return; for (const [k, s] of [['position', 3], ['aVel', 3], ['aLife', 4]]) { const a = P.g.attributes[k]; a.addUpdateRange(P.lo * s, (P.hi - P.lo + 1) * s); a.needsUpdate = true; } P.lo = 1e9; P.hi = -1; }
  flush() { this.send(this.grain); this.send(this.puff); }
  begin() { for (const P of [this.grain, this.puff]) for (const k of ['position', 'aVel', 'aLife']) P.g.attributes[k].clearUpdateRanges(); }
  board(st, dt) {
    if (st.down > 0) { if (st.speed > 2) this.burst(st.pos, st.vel, 5, 0.7); return; }
    if (!st.grounded || st.speed < 3) return;
    const sp = st.speed, R = Math.random, sl = Math.abs(st.slip), ed = Math.abs(st.edge), pow = st.powder ? 1 : 0.45;
    const side = Math.abs(st.slip) > 0.05 ? Math.sign(st.slip) : -Math.sign(st.edge || 1), hx = Math.cos(st.yaw), hz = Math.sin(st.yaw), fx = Math.sin(st.yaw), fz = -Math.cos(st.yaw), a = clamp01(sl * 1.5 + ed * 0.55 + st.brake) * clamp01(sp / 16);
    let n = (a * 2600 + pow * sp * 12) * dt; for (n += R(); n >= 1; n--) { const l = (R() - 0.62) * 1.3, o = side * (0.1 + R() * 0.1), out = side * a * (2 + R() * 8.5), k = 0.45 + R() * 0.35; this.emit(this.grain, st.pos.x + fx * l + hx * o, st.pos.y + 0.03 + R() * 0.06, st.pos.z + fz * l + hz * o, st.vel.x * k + hx * out + (R() - 0.5) * 1.6, st.vel.y * k + 0.7 + R() * (1.2 + a * 6.2), st.vel.z * k + hz * out + (R() - 0.5) * 1.6, 0.45 + R() * 0.8, 0.013 + R() * R() * 0.045); }
    let m = (a * 400 + pow * sp * 3) * dt; for (m += R(); m >= 1; m--) { const l = (R() - 0.75) * 1.1, out = side * a * (1.2 + R() * 6.4), k = 0.38 + R() * 0.25; this.emit(this.puff, st.pos.x + fx * l + hx * side * 0.12, st.pos.y + 0.06, st.pos.z + fz * l + hz * side * 0.12, st.vel.x * k + hx * out, st.vel.y * k + 0.5 + R() * (0.7 + a * 4.6), st.vel.z * k + hz * out, 0.7 + R() * (0.9 + a * 0.9), 0.22 + R() * 0.5 * (0.35 + a)); }
  }
  burst(p, v, n, power) { const R = Math.random; for (let i = 0; i < n; i++) { const a = R() * 6.283, s = (1 + R() * 5) * power; this.emit(this.grain, p.x, p.y + 0.1, p.z, v.x * 0.5 + Math.cos(a) * s, 1 + R() * 5 * power + Math.max(0, v.y * 0.2), v.z * 0.5 + Math.sin(a) * s, 0.5 + R(), 0.02 + R() * 0.05); if (i % 4 === 0) this.emit(this.puff, p.x, p.y + 0.15, p.z, v.x * 0.45 + Math.cos(a) * s * 0.8, 0.7 + R() * 2 * power, v.z * 0.45 + Math.sin(a) * s * 0.8, 0.9 + R() * 1.1, 0.45 + R() * 0.6); } }
}
const clamp01 = (x) => Math.max(0, Math.min(1, x));
