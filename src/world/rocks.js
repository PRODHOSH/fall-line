// Cliffs and boulders. Each is a block cut by random planes, then bedded: hard layers stand
// proud, soft ones wear back, and snow settles on every ledge the shader finds.
import * as THREE from 'three';
import { dress } from './air.js';
import { perlin, rng, smooth } from './rand.js';

const KINDS = 6;
const shape = (seed) => {
  const r = rng(seed), n = perlin(seed + 1), m = perlin(seed + 2), cuts = [];
  for (let i = 0; i < 15; i++) { const y = r() * 1.5 - 0.62, a = (i / 15) * 6.283 + r() * 0.9, k = Math.sqrt(Math.max(0, 1 - y * y)); cuts.push([Math.cos(a) * k, y, Math.sin(a) * k, 0.66 + r() * 0.3]); }
  const tilt = (r() - 0.5) * 0.5, turn = r() * 6.283, tx = Math.cos(turn) * tilt, tz = Math.sin(turn) * tilt, beds = 5.5 + r() * 3;
  return (x, y, z) => {
    let d = 1.05; for (const c of cuts) { const q = x * c[0] + y * c[1] + z * c[2]; if (q > 0.05) d = Math.min(d, c[3] / q); }
    const px = x * d, py = y * d, pz = z * d, warp = n(px * 1.7 + pz, py * 1.6 - pz * 0.8) * 0.5;
    const b = (py + px * tx + pz * tz) * beds + warp * 1.6 + n(px * 4, pz * 4) * 0.25, f = b - Math.floor(b), id = Math.floor(b);
    const hard = n(id * 7.31, 3.7) * 0.9 + 0.5, ledge = smooth(0, 0.18, f) * (1 - smooth(0.72, 1, f) * 0.8);
    const crack = Math.max(0, 1 - Math.abs(n(Math.atan2(pz, px) * 2.6 + id * 0.7, py * 1.1)) * 9);
    return d * (0.9 + 0.085 * ledge * hard - 0.055 * crack + n(px * 2.3 + 9, py * 2.1 + pz * 2.3) * 0.17 + m(px * 6 + pz * 5, py * 6.5) * 0.055 + m(px * 14 - pz * 11, py * 15 + pz * 4) * 0.024);
  };
};
function mesh(fn, W, H) {
  const p = new Float32Array(W * (H + 1) * 3), idx = [];
  for (let i = 0, k = 0; i <= H; i++) for (let j = 0; j < W; j++) { const t = (i / H) * Math.PI, a = (j / W) * Math.PI * 2, s = Math.sin(t), x = Math.cos(a) * s, y = Math.cos(t), z = Math.sin(a) * s, d = fn(x, y, z); p[k++] = x * d; p[k++] = y * d; p[k++] = z * d; }
  for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) { const a = i * W + j, b = i * W + ((j + 1) % W), c = a + W, d = b + W; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

const FNS = Array.from({ length: KINDS }, (_, i) => shape(400 + i * 13));
export function buildRocks(field, rock) {
  const group = new THREE.Group(), list = field.rocks, o = new THREE.Object3D();
  const mat = dress(Object.assign(new THREE.MeshStandardMaterial({ roughness: 0.92, envMapIntensity: 0.3 }), { userData: { uniforms: { uRock: { value: rock } } } }), {
    world: 'wPos.y=mix(uFlatY-30.,wPos.y,riseAt(-wPos.z));',
    fHead: /* glsl */`uniform sampler2D uRock; float gSnow; float gH;
      vec3 tri(vec3 p,vec3 n,float s){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; p/=s; return texture2D(uRock,p.zy).rgb*w.x+texture2D(uRock,p.xz).rgb*w.y+texture2D(uRock,p.xy).rgb*w.z; }`,
    color: /* glsl */`float dd=length(vW-cameraPosition); if(dd<4.&&h21(gl_FragCoord.xy)>(dd-1.6)/2.4) discard;
      vec3 nw=inverseTransformDirection(normalize(vNormal),viewMatrix); vec3 t0=tri(vW,nw,9.), t1=tri(vW+3.,nw,2.3); float l0=dot(t0,vec3(.33)), l1=dot(t1,vec3(.33));
      gH=l0*.8+l1*.35; vec3 rk=t0*(.45+l1*3.2); float tone=vnoise(vW.xz*.07+vW.y*.21);
      rk*=mix(vec3(1.02,.96,.90),vec3(1.28,1.05,.84),tone)*1.05;
      float n=vnoise(vW.xz*1.3)*.5+vnoise(vW.xz*4.7+vW.y)*.3+vnoise(vW.xz*17.)*.2;
      gSnow=smoothstep(.50,.62,nw.y+(n-.5)*.42-(l1-.16)*.35); float dust=smoothstep(.12,.5,nw.y)*smoothstep(.55,.8,n)*.55; gSnow=max(gSnow,dust);
      diffuseColor.rgb=mix(rk,vec3(.88,.91,.955),gSnow);`,
    normal: /* glsl */`{ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1); float hh=gH*.55*(1.-gSnow)+gSnow*.10*vnoise(vW.xz*3.);
      vec3 gr=sign(det)*(dFdx(hh)*r1+dFdy(hh)*r2); normal=normalize(mix(normal,normalize(abs(det)*normal-gr),1.-smoothstep(30.,140.,dd))); }`,
    final: 'outgoingLight*=mix(.62+gH*1.6,1.,gSnow); outgoingLight+=uShade*gSnow*.06; { vec3 V=normalize(cameraPosition-vW); outgoingLight+=uSunCol*pow(max(dot(-V,uSunDir),0.),4.)*pow(1.-max(dot(normalize(normal),normalize(vViewPosition)),0.),3.)*mix(.18,.5,gSnow)*(1.-uNight); }',
  });
  const fine = [], coarse = [], per = Array.from({ length: KINDS }, () => []); list.forEach((r) => per[(r.seed * KINDS) | 0].push(r));
  FNS.forEach((fn, k) => { for (const [store, W, H] of [[fine, 168, 92], [coarse, 60, 34]]) { const m = new THREE.InstancedMesh(mesh(fn, W, H), mat, Math.max(1, per[k].length)); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; store.push(m); group.add(m); } });
  const mats = per.map((l) => l.map((r) => { o.position.set(r.x, r.y + r.r * r.tall * 0.22, -r.s); o.rotation.set(0, r.rot, 0); o.scale.set(r.r, r.r * r.tall, r.r * (r.wide ?? 1)); o.updateMatrix(); return o.matrix.clone(); }));
  let at = 1e9;
  return { group, update(cam, all) {
    if (Math.abs(cam.z - at) < 5 && !all) return; at = all ? 1e9 : cam.z;
    per.forEach((l, k) => { let a = 0, b = 0; l.forEach((r, i) => { const d = Math.hypot(r.x - cam.x, r.s + cam.z); if (!all && r.s + cam.z < -60 && d > 90) return; if (!all && d > 60 + r.r * 170) return; if (d < 5 + r.r * 13 && !all) fine[k].setMatrixAt(a++, mats[k][i]); else coarse[k].setMatrixAt(b++, mats[k][i]); }); fine[k].count = a; coarse[k].count = b; fine[k].instanceMatrix.needsUpdate = coarse[k].instanceMatrix.needsUpdate = true; });
  }, force() { at = 1e9; } };
}
