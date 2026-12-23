// Tracks in the snow. A sharp 51 m window scrolls with the rider; a coarse map keeps the whole line.
import * as THREE from 'three';
import { U } from './air.js';

const SIZE = 51.2, RES = 1024;
export class Trail {
  constructor(renderer, len) {
    this.r = renderer; this.len = len;
    const opt = { depthBuffer: false, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.near = new THREE.WebGLRenderTarget(RES, RES, { ...opt, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    this.far = new THREE.WebGLRenderTarget(960, Math.min(8192, Math.round((len + 220) * 3)), opt);
    U.uTrail.value = this.near.texture; U.uTrailFar.value = this.far.texture;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { a: { value: new THREE.Vector2() }, b: { value: new THREE.Vector2() }, w: { value: 0.3 }, depth: { value: 1 }, org: { value: new THREE.Vector2() }, ext: { value: new THREE.Vector2() }, off: { value: new THREE.Vector2() } },
      vertexShader: 'uniform vec2 a,b,org,ext,off; uniform float w; varying vec2 p; void main(){ vec2 lo=min(a,b)-w*2.6,hi=max(a,b)+w*2.6; p=mix(lo,hi,position.xy+.5); vec2 q=(p+off-org)/ext*2.-1.; gl_Position=vec4(q,0.,1.); }',
      fragmentShader: 'uniform vec2 a,b; uniform float w,depth; varying vec2 p; void main(){ vec2 d=b-a; float t=clamp(dot(p-a,d)/max(dot(d,d),1e-6),0.,1.); float r=length(p-a-d*t)/w; gl_FragColor=vec4((1.-smoothstep(.55,1.05,r))*depth,smoothstep(.9,1.3,r)*(1.-smoothstep(1.35,2.4,r))*depth,0.,1.); }',
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat); this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
    this.queue = []; this.reset();
  }
  reset() { this.queue.length = 0; this.tx = this.tz = null; this.clear(this.near); this.clear(this.far); }
  clear(rt) { const r = this.r, old = r.getRenderTarget(), c = new THREE.Color(); r.getClearColor(c); const a = r.getClearAlpha(); r.setRenderTarget(rt); r.setClearColor(0, 1); r.clear(true, false, false); r.setClearColor(c, a); r.setRenderTarget(old); }
  stamp(ax, az, bx, bz, w, depth) { this.queue.push([ax, az, bx, bz, w, depth]); }
  strip(rt, x, y, w, h) { rt.scissorTest = true; rt.scissor.set(x, y, w, h); this.clear(rt); rt.scissorTest = false; }
  flush(px, pz) {
    const r = this.r, k = RES / SIZE, tx = Math.round(px * k), tz = Math.round(pz * k), mod = (n) => ((n % RES) + RES) % RES;
    U.uTrailPos.value.set(tx / k, tz / k);
    if (this.tx === null || Math.abs(tx - this.tx) >= RES || Math.abs(tz - this.tz) >= RES) this.clear(this.near);
    else {
      const run = (from, to, col) => { // clear texels entering the window
        const n = Math.abs(to - from); if (!n) return; const st = mod(to > from ? from + RES / 2 : to - RES / 2), a = Math.min(n, RES - st), b = n - a;
        col ? this.strip(this.near, st, 0, a, RES) : this.strip(this.near, 0, st, RES, a);
        if (b) col ? this.strip(this.near, 0, 0, b, RES) : this.strip(this.near, 0, 0, RES, b);
      };
      run(this.tx, tx, true); run(this.tz, tz, false);
    }
    this.tx = tx; this.tz = tz;
    if (!this.queue.length) return;
    const old = r.getRenderTarget(), auto = r.autoClear, u = this.mat.uniforms; r.autoClear = false;
    for (const [ax, az, bx, bz, w, d] of this.queue) {
      u.depth.value = d; u.w.value = w; u.a.value.set(ax, az); u.b.value.set(bx, bz);
      r.setRenderTarget(this.near); u.org.value.set(0, 0); u.ext.value.set(SIZE, SIZE);
      const bxs = new Set([Math.floor((Math.min(ax, bx) - w * 2.6) / SIZE), Math.floor((Math.max(ax, bx) + w * 2.6) / SIZE)]);
      const bzs = new Set([Math.floor((Math.min(az, bz) - w * 2.6) / SIZE), Math.floor((Math.max(az, bz) + w * 2.6) / SIZE)]);
      for (const i of bxs) for (const j of bzs) { u.off.value.set(-i * SIZE, -j * SIZE); r.render(this.scene, this.cam); }
      // far map: x in [-160,160], s in [-20, len+200]
      r.setRenderTarget(this.far); u.w.value = Math.max(w, 0.42); u.off.value.set(0, 0); u.org.value.set(-160, 20); u.ext.value.set(320, -(this.len + 220)); r.render(this.scene, this.cam);
    }
    this.queue.length = 0; r.setRenderTarget(old); r.autoClear = auto;
  }
  dispose() { this.near.dispose(); this.far.dispose(); }
}
