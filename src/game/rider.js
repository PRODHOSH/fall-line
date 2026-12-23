import { bytes } from '../data/bytes.js';
import * as THREE from 'three';
import { BONES } from './skeleton.js';
import { dress, U } from '../world/air.js';
import { clamp, damp, lerp } from '../world/rand.js';

const V = THREE.Vector3, Q = THREE.Quaternion, X = new V(1, 0, 0), Yv = new V(0, 1, 0), Z = new V(0, 0, 1);
const REST = Object.fromEntries(BONES.map((b) => [b[0], new V(b[2], b[3], b[4])])), PAR = Object.fromEntries(BONES.map((b) => [b[0], b[1]]));
let geoP;
export const loadRider = () => (geoP ??= bytes('rider').then((b) => {
  const [n, m] = new Uint32Array(b, 0, 2); let o = 8; const g = new THREE.BufferGeometry(), take = (T, c) => { const a = new T(b, o, c); o += a.byteLength; return a; };
  g.setAttribute('position', new THREE.BufferAttribute(take(Float32Array, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, n * 4), 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4, true));
  g.setIndex(new THREE.BufferAttribute(take(Uint32Array, m), 1)); g.setAttribute('aPart', new THREE.BufferAttribute(take(Uint8Array, n), 1)); return g;
}));

function boardGeo() {
  const NL = 48, NW = 10, L = 0.79, p = [], uv = [], idx = [], g = new THREE.BufferGeometry();
  for (const top of [1, 0]) for (let i = 0; i <= NL; i++) for (let j = 0; j <= NW; j++) {
    const u = (i / NL) * 2 - 1, a = Math.abs(u), z = u * L, tip = clamp((a - 0.76) / 0.24), w = (0.123 + 0.022 * (a / 0.76) ** 2 * (a < 0.76 ? 1 : 1)) * Math.sqrt(Math.max(0, 1 - tip ** 2.4)), v = (j / NW) * 2 - 1;
    p.push(v * w, 0.012 + 0.115 * tip ** 1.8 + 0.006 * (1 - a) + (top ? 0.013 : 0), z); uv.push(j / NW, i / NL);
  }
  const R = (NL + 1) * (NW + 1), q = (i, j, t) => t * R + i * (NW + 1) + j;
  for (let i = 0; i < NL; i++) for (let j = 0; j < NW; j++) { const a = q(i, j, 0), b = q(i, j + 1, 0), c = q(i + 1, j, 0), d = q(i + 1, j + 1, 0); idx.push(a, c, b, b, c, d); idx.push(a + R, b + R, c + R, b + R, d + R, c + R); }
  for (let i = 0; i < NL; i++) for (const j of [0, NW]) { const a = q(i, j, 0), b = q(i + 1, j, 0); j ? idx.push(a, b, a + R, b, b + R, a + R) : idx.push(a, a + R, b, b, a + R, b + R); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// The topsheet is your own graph.
function topsheet(year) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 1536; const g = cv.getContext('2d'); g.fillStyle = '#10201f'; g.fillRect(0, 0, 256, 1536);
  const col = ['#1d3331', '#9be9a8', '#40c463', '#30a14e', '#c9f7d2'], k = 1536 / (year.weeks + 2);
  for (const c of year.cells) if (c) { g.fillStyle = col[c.level]; g.beginPath(); g.roundRect(20 + c.dow * 31, (c.week + 1) * k + 2, 27, k - 4, 5); g.fill(); }
  g.fillStyle = '#f2541b'; g.fillRect(0, 0, 256, 60); g.fillRect(0, 1476, 256, 60);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const PAL = ['#e9561a', '#2b3848', '#121417', '#e6eaec', '#1b2228', '#ff8a3a', '#1a2126'];
export class Rider {
  constructor(geo, year, ghost = false, field = null) {
    this.field = field;
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.body.rotation.order = 'YXZ';
    const pal = PAL.map((c) => new THREE.Color(c)); this.snowy = { value: 0 };
    const mat = ghost
      ? dress(new THREE.MeshStandardMaterial({ color: '#9fd8ff', transparent: true, opacity: 0.4, roughness: 0.4, depthWrite: true }), { final: 'outgoingLight=mix(outgoingLight*.5,vec3(.55,.85,1.),.55)+pow(1.-abs(normal.z),2.)*vec3(.5,.8,1.);', key: 'ghost' })
      : dress(Object.assign(new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0, envMapIntensity: 0.55 }), { userData: { uniforms: { uPal: { value: pal }, uSnowy: this.snowy } } }), {
        vHead: 'attribute float aPart; varying float vPart; varying vec3 vO;', vert: 'vPart=aPart; vO=position;', fHead: 'varying float vPart; varying vec3 vO; uniform vec3 uPal[7]; uniform float uSnowy;', key: 'rider',
        color: `int pi=int(vPart+.5); diffuseColor.rgb=uPal[pi]; if(pi==0){ diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.92),smoothstep(.004,-.004,abs(vO.y-1.335)-.022)*step(abs(vO.x),.19)*.95); if(abs(vO.x)>.6) diffuseColor.rgb*=.3;
            float yoke=smoothstep(.003,-.003,1.405+.03*cos(vO.x*7.)-vO.y); diffuseColor.rgb*=mix(1.,.62,yoke*.55); float seam=min(abs(vO.y-1.405-.03*cos(vO.x*7.)),min(abs(vO.y-1.12),abs(abs(vO.x)-.16)+step(1.4,vO.y))); diffuseColor.rgb*=mix(.55,1.,smoothstep(.0,.006,seam)); }
          if(pi==1){ float kn=smoothstep(.13,.10,abs(vO.y-.5))*step(0.,vO.z); diffuseColor.rgb*=mix(1.,.72,kn); float sd=min(abs(abs(vO.x)-.205),abs(vO.y-.79)); diffuseColor.rgb*=mix(.6,1.,smoothstep(0.,.006,sd)); }
          diffuseColor.rgb*=.78+.44*vnoise(vO.xy*23.+vO.z*19.);
          float dust=smoothstep(.55,1.05,vnoise(vO.xy*150.+vO.z*110.)*.45+gnoise(vO.xy*17.+vO.z*13.)*.35+smoothstep(.62,.08,vO.y)*.85)*uSnowy; if(pi==5||pi==4) dust=0.; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.95),dust);`,
        normal: `if(pi==5){ roughnessFactor=.06; metalnessFactor=.85; } else if(pi==3){ roughnessFactor=.32; } else if(pi==2){ roughnessFactor=.55; } else { roughnessFactor=.62; 
          float wv=sin(vO.x*1700.)*sin(vO.y*1700.); vec3 wr=vec3(vnoise(vO.xy*46.)-.5,vnoise(vO.yz*46.+4.)-.5,0.); vec3 w2=vec3(gnoise(vO.xy*vec2(13.,24.)+vO.z*9.),gnoise(vO.yz*vec2(24.,13.)+vO.x*9.+7.),gnoise(vO.xy*31.)); normal=normalize(normal+wr*.24+w2*.62+wv*.02); }`,
        final: `{ float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.); vec3 V=normalize(cameraPosition-vW); outgoingLight+=uSunCol*(diffuseColor.rgb*.8+.1)*fr*(.12+.5*pow(max(dot(-V,uSunDir),0.),2.))*(1.-uNight*.8); if(pi==5) outgoingLight+=mix(vec3(.9,.25,.05),vec3(.2,.35,.9),smoothstep(-.4,.6,normal.y))*fr*.7+vec3(.10,.03,.01); }`,
      });
    this.bones = {}; for (const [n] of BONES) { const b = new THREE.Bone(); b.name = n; this.bones[n] = b; }
    for (const [n, p] of BONES) { const b = this.bones[n]; b.position.copy(REST[n]); if (p) { b.position.sub(REST[p]); this.bones[p].add(b); } }
    const mesh = new THREE.SkinnedMesh(geo, mat); mesh.frustumCulled = false; mesh.castShadow = !ghost; mesh.receiveShadow = !ghost; mesh.add(this.bones.hips); this.mesh = mesh;
    this.body.add(mesh); this.body.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(BONES.map((b) => this.bones[b[0]])));
    this.deck = new THREE.Group(); this.root.add(this.deck);
    const bg = boardGeo(), bm = ghost ? mat : dress(new THREE.MeshPhysicalMaterial({ map: topsheet(year), roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.12, side: THREE.DoubleSide, envMapIntensity: 0.6 }), {});
    const bd = new THREE.Mesh(bg, bm); bd.castShadow = !ghost; bd.frustumCulled = false; this.deck.add(bd);
    const bmat = ghost ? mat : dress(new THREE.MeshStandardMaterial({ color: '#0f1315', roughness: 0.5 }), {});
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.022, 0.13), bmat); b.position.set(0, 0.034, s * 0.27); b.rotation.y = s * 0.2; const h = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.082, 0.15, 14, 1, true, Math.PI * 1.15, Math.PI * 0.7), bmat); h.position.set(-0.022, 0.12, s * 0.27); h.material.side = THREE.DoubleSide; this.deck.add(b, h); }
    if (!geo.attributes.aPart) throw new Error('rider mesh');
    this.wq = {}; this.wp = {}; for (const [n] of BONES) { this.wq[n] = new Q(); this.wp[n] = new V(); }
    this.s = { crouch: 0.4, cv: 0, edge: 0, arm: 0, armV: 0, twist: 0, t: 0, lift: 0, face: 0, flap: 0 }; this.q = new Q();
  }
  // place a bone at p with rotation q (both in body space)
  put(n, p, q) { this.wp[n].copy(p); this.wq[n].copy(q); const b = this.bones[n], par = PAR[n]; if (par) { t1.copy(this.wq[par]).invert(); b.quaternion.copy(t1).multiply(q); if (n === 'hips') b.position.copy(p); } else { b.quaternion.copy(q); b.position.copy(p); } }
  tip(n, kid, out) { return out.copy(REST[kid]).sub(REST[n]).applyQuaternion(this.wq[n]).add(this.wp[n]); }
  limb(a, b, c, from, to, pole) {
    const la = REST[a].distanceTo(REST[b]), lb = REST[b].distanceTo(REST[c]); d1.copy(to).sub(from); let d = d1.length(); const max = (la + lb) * 0.998; if (d > max) { d1.multiplyScalar(max / d); d = max; } to = e1.copy(from).add(d1); d1.divideScalar(d || 1);
    const x = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, la * la - x * x)); p1.copy(pole).addScaledVector(d1, -pole.dot(d1)).normalize();
    k1.copy(from).addScaledVector(d1, x).addScaledVector(p1, h);
    this.put(a, from, aim(a, b, d2.copy(k1).sub(from), p1, qa)); this.put(b, k1, aim(b, c, d2.copy(to).sub(k1), p1, qb)); return to;
  }
  pose(st, dt) {
    const s = this.s, t = (s.t += dt), air = !st.grounded, sw = st.stance;
    const want = air ? (st.grab > 0.1 ? 0.95 : lerp(0.55, 0.2, clamp(st.tLand * 2)) + (Math.abs(st.flipRate) > 2 ? 0.45 : 0)) : 0.36 + st.charge * 0.5 + st.compress * 0.6 + st.tuck * 0.38 + Math.abs(st.edge) * 0.22 + st.brake * 0.1;
    s.cv += ((clamp(want, 0, 1.05) - s.crouch) * 190 - s.cv * 21) * dt; s.crouch += s.cv * dt; s.edge = damp(s.edge, st.edge, 12, dt); s.twist = damp(s.twist, air ? clamp(st.spinRate * 0.1, -0.6, 0.6) : st.edge * 0.35, 8, dt);
    s.armV += ((-st.edge * 0.5 + (air ? 0.65 : 0) - s.arm) * 70 - s.armV * 9) * dt; s.arm += s.armV * dt;
    const c = s.crouch, e = s.edge * sw, buzz = air ? 0 : Math.min(1, st.speed / 26) * 0.006, by = Math.sin(t * 47) * buzz + Math.sin(t * 31.3) * buzz;
    // char +x points down the board when riding regular
    this.body.rotation.y = Math.PI / 2 + (sw < 0 ? Math.PI : 0); this.deck.rotation.y = sw < 0 ? Math.PI : 0;
    const toe = Math.max(0, e), heel = Math.max(0, -e), lead = sw, look = lead;
    const hip = hipV.set(-0.02 * lead + (st.tuck * 0.04) * lead, lerp(0.93, 0.47, c) + 0.035 + by, -0.05 - 0.13 * c - heel * 0.17 + toe * 0.12);
    const bend = 0.12 + c * 0.72 - toe * 0.2 - heel * 0.05 + st.tuck * 0.22, tw = s.twist * sw;
    q1.setFromAxisAngle(Yv, look * 0.22 + tw * 0.3).multiply(q2.setFromAxisAngle(X, bend * 0.42)); this.put('hips', hip, q1);
    q1.copy(this.wq.hips).multiply(q2.setFromAxisAngle(Yv, look * 0.16 + tw * 0.4)).multiply(q2.setFromAxisAngle(X, bend * 0.36)); this.put('spine', this.tip('hips', 'spine', v1), q1);
    q1.copy(this.wq.spine).multiply(q2.setFromAxisAngle(Yv, look * 0.24 + tw * 0.5)).multiply(q2.setFromAxisAngle(X, bend * 0.22)).multiply(q2.setFromAxisAngle(Z, e * 0.12 * 0 + s.arm * 0.05)); this.put('chest', this.tip('spine', 'chest', v1), q1);
    const gaze = look * 1.12 + clamp(st.edge * 0.25 + (air ? st.spinRate * 0.08 : 0), -0.4, 0.4) * -1;
    qh.setFromAxisAngle(Yv, gaze).multiply(q2.setFromAxisAngle(X, air ? 0.3 : 0.12)); q1.copy(this.wq.chest).slerp(qh, 0.5); this.put('neck', this.tip('chest', 'neck', v1), q1); this.put('head', this.tip('neck', 'head', v1), qh);
    for (const [S, sd] of [['L', 1], ['R', -1]]) {
      const isLead = sd === lead, sh = this.tip('chest', 'uarm' + S, a1);
      hv.set(sd * 0.44, -0.2 + s.arm * 0.22 * (isLead ? 1 : 0.7) + (air ? 0.12 : 0), isLead ? 0.3 : 0.16).applyQuaternion(this.wq.chest);
      hv.x += Math.sin(t * 1.9 + sd) * 0.012; hv.y += Math.sin(t * 2.6 + sd * 2) * 0.014 + s.cv * -0.02;
      tuckV.set(sd * 0.1, -0.24, 0.26).applyQuaternion(this.wq.chest); hv.lerp(tuckV, st.tuck * 0.75);
      const target = b1.copy(sh).add(hv); if (st.brake > 0.05) target.y += 0.12 * st.brake;
      // reach the hands into the turn: the trailing one skims the snow
      if (!air) { const k = Math.abs(e); target.y -= k * (isLead ? 0.06 : 0.3); target.z += e * (isLead ? 0.16 : 0.34); target.x += lead * k * 0.05; }
      if (!isLead) target.lerp(gv.set(-lead * 0.03, 0.05, 0.13), st.grab); else if (st.grab > 0) target.lerp(gv.set(lead * 0.62, hip.y + 0.75, -0.2), st.grab);
      const end = this.limb('uarm' + S, 'larm' + S, 'hand' + S, sh, target, pole.set(sd * 0.45, -0.75, -0.6)); this.put('hand' + S, end, this.wq['larm' + S]);
      const foot = f1.set(sd * 0.27, 0.142, 0), hipJ = this.tip('hips', 'thigh' + S, a1); q3.setFromAxisAngle(Yv, sd * 0.2);
      this.limb('thigh' + S, 'shin' + S, 'foot' + S, hipJ, foot, pole.set(sd * 0.5, 0.05, 1)); this.put('foot' + S, foot, q3);
    }
    this.snowy.value = damp(this.snowy.value, clamp(0.25 + st.time * 0.01 + (st.down > 0 ? 0.6 : 0), 0, 0.85), 0.8, dt);
  }
  // board + body orientation in the world
  place(st, dt) {
    const s = this.s; this.root.position.copy(st.pos); st.fwd(fw); up.copy(st.up); fw.addScaledVector(up, -fw.dot(up)).normalize(); rt.crossVectors(fw, up).normalize();
    M.makeBasis(rt, up, bk.copy(fw).negate()); q1.setFromRotationMatrix(M); this.root.quaternion.copy(q1);
    const vis = -st.slip * 0.5 + st.brake * 1.25 * (st.edge < 0 ? -1 : 1), lean = -(s.edge * lerp(0.34, s.edge * st.stance < 0 ? 0.82 : 0.94, clamp(st.speed / 22)) + st.brake * 0.35 * (st.edge < 0 ? -1 : 1));
    s.face = damp(s.face, st.grounded ? vis : 0, 11, dt);
    if (st.down > 0) { const k = Math.min(1, (1.55 - st.down) * 5); this.root.quaternion.multiply(q2.setFromAxisAngle(X, -st.tumble)).multiply(q2.setFromAxisAngle(Z, 1.15 * k)); this.root.position.y += 0.18 + 0.35 * Math.abs(Math.sin(st.tumble * 0.5)); }
    else {
      if (!st.grounded) { off.set(0, 0.72, 0); this.root.position.addScaledVector(up, 0.72); this.root.quaternion.multiply(q2.setFromAxisAngle(Yv, -st.spin)).multiply(q2.setFromAxisAngle(X, -st.flip)); this.root.position.add(off.applyQuaternion(this.root.quaternion).negate()); }
      this.root.quaternion.multiply(q2.setFromAxisAngle(Yv, -s.face)).multiply(q2.setFromAxisAngle(Z, lean));
      if (st.grounded) this.root.position.addScaledVector(up, Math.abs(Math.sin(lean)) * 0.09);
      if (st.grounded && this.field) { let pen = 0; for (const [x, z] of FEEL) { off.set(x, 0.012, z).applyQuaternion(this.root.quaternion).add(this.root.position); pen = Math.max(pen, this.field.height(off.x, -off.z) - off.y); } s.lift = damp(s.lift, Math.min(0.3, Math.max(0, pen + 0.004)), 24, dt); this.root.position.y += s.lift; }
    }
    this.pose(st, dt);
  }
}
const FEEL = [-0.13, 0, 0.13].flatMap((x) => [-0.6, -0.3, 0, 0.3, 0.6].map((z) => [x, z]));
const t1 = new Q(), qa = new Q(), qb = new Q(), q1 = new Q(), q2 = new Q(), q3 = new Q(), qh = new Q(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4();
const [d1, d2, e1, p1, k1, v1, a1, b1, f1, hv, tuckV, gv, pole, hipV, fw, up, rt, bk, off, c1, c2, c3] = Array.from({ length: 22 }, () => new V());
function aim(a, b, dir, pol, out) { // rotate rest direction onto dir, keeping the joint's forward side toward the pole
  const basis = (d, p, m) => { c1.copy(d).normalize(); c2.copy(p).addScaledVector(c1, -p.dot(c1)).normalize(); c3.crossVectors(c1, c2); return m.makeBasis(c1, c2, c3); };
  const rp = a.includes('arm') ? new V(0, 0, -1) : Z; basis(dir, pol, M); basis(c3.copy(REST[b]).sub(REST[a]).clone(), rp, M2); M.multiply(M2.transpose()); return out.setFromRotationMatrix(M);
}
