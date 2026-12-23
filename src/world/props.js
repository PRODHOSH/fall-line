import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dress, U } from './air.js';
import { CELL } from './field.js';
import { rng } from './rand.js';

const ORANGE = '#ff6d22', INK = '#14272b', WOOD = '#5a3b28', SNOW = '#e6eef6', STEEL = '#59656d';
const FLAT = { world: 'wPos.y=mix(uFlatY-6.,wPos.y,smoothstep(.35,1.,riseAt(-wPos.z)));' };
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function buildProps(field) {
  const group = new THREE.Group(), parts = [], glow = [], o = new THREE.Object3D(), c = new THREE.Color(), rand = rng(field.seed + 77);
  const add = (g, col, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, to = parts) => {
    g = g.index ? g.toNonIndexed() : g.clone(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); g.applyMatrix4(o.matrix);
    c.set(col); const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); to.push(g);
  };
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const h = field.height;

  // piste markers
  for (let s = 40; s < field.L - 10; s += 34) for (const side of [-1, 1]) { if (field.gorges.some((q) => s > q.s - 6 && s < q.e + 6)) continue; const x = field.pisteX(s) + side * 7.6, y = h(x, s); add(cyl, side > 0 ? ORANGE : INK, x, y + 0.75, -s, 0, 0, 0, 0.05, 1.7, 0.05); add(cyl, side > 0 ? ORANGE : SNOW, x, y + 1.5, -s, Math.PI / 2, 0, 0, 0.18, 0.04, 0.18); }

  // banners share one lettering atlas
  const rows = 16, cv = document.createElement('canvas'); cv.width = 2048; cv.height = 2048; const g = cv.getContext('2d'), signs = [];
  const line = (r, text, bg, fg, right) => { const y = r * 128; g.fillStyle = bg; g.fillRect(0, y, 2048, 128); g.fillStyle = fg; g.font = '700 92px "Archivo Variable"'; g.fontStretch = 'expanded'; g.textBaseline = 'middle'; g.textAlign = right ? 'left' : 'center'; g.fillText(text, right ? 70 : 1024, y + 68); if (right) { g.textAlign = 'right'; g.font = '500 62px "Archivo Variable"'; g.fillText(right, 1978, y + 68); } };
  const arch = (s, r, w, posts, bg) => {
    const x = field.pisteX(s), ya = h(x - w / 2, s), yb = h(x + w / 2, s), top = Math.max(ya, yb, h(x, s)) + 6.4;
    for (const [px, py] of [[x - w / 2, ya], [x + w / 2, yb]]) { const H = top + 1 - py + 1; add(box, posts, px, py - 1 + H / 2, -s, 0, 0, 0, 0.42, H, 0.42); add(box, posts, px, py + 1.4, -s + 0.9, 0.5, 0, 0, 0.26, 3.6, 0.26); add(box, SNOW, px, top + 1.08, -s, 0, 0, 0, 0.6, 0.18, 0.6); }
    add(box, bg, x, top, -s, 0, 0, 0, w - 0.4, 1.5, 0.16); add(box, SNOW, x, top + 0.82, -s, 0, 0, 0, w - 0.2, 0.16, 0.42);
    const p = new THREE.PlaneGeometry(w - 0.5, 1.4); const uv = p.attributes.uv; const span = Math.min(1, (w - 0.5) / 1.4 / 16); for (let i = 0; i < 4; i++) uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * span, 1 - (r + 1 - uv.getY(i)) / rows); p.translate(x, top, -s + 0.1); signs.push(p);
  };
  g.fillStyle = INK; g.fillRect(0, 0, 2048, 2048);
  const f = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  line(0, `@${field.year.user}`, ORANGE, '#fff'); arch(-14, 0, 15, WOOD, ORANGE);
  line(1, `${f(field.year.to)}`, ORANGE, '#fff'); arch(field.finish, 1, 24, WOOD, ORANGE);
  field.year.months.slice(0, 13).forEach((m, i) => { line(i + 2, MONTH[+m.date.slice(5, 7) - 1], INK, '#f3f8fa'); if (m.s > 60 && m.s < field.L - 40 && !field.kickers.some((k) => m.s > k.s - 25 && m.s < k.s + 80) && !field.gorges.some((q) => m.s > q.s - 8 && m.s < q.e + 8)) arch(m.s, i + 2, 18, WOOD, INK); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const signMesh = new THREE.Mesh(mergeGeometries(signs), dress(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, envMapIntensity: 0.2 }), { ...FLAT, final: 'outgoingLight=max(outgoingLight,diffuseColor.rgb*mix(1.25,.75,uNight));' })); group.add(signMesh);

  // kicker flags
  for (const k of field.kickers) for (const side of [-1, 1]) for (let i = 0; i < 1; i++) { const s = k.s - 1 - i * 6.5, x = k.x + side * 6.1, y = h(x, s); add(cyl, INK, x, y + 1.1, -s, 0, 0, side * -0.06, 0.05, 2.3, 0.05); add(box, ORANGE, x + side * 0.2, y + 1.98, -s, 0, 0, 0, 0.38, 0.5, 0.02); }

  // finish village
  const L = field.L, house = (x, s, w, d, hh, ry) => {
    const y = h(x, s) - 0.6, q = (dx, dy, dz) => { const a = Math.cos(ry), b = Math.sin(ry); return [x + dx * a + dz * b, y + dy, -s - dx * b + dz * a]; };
    add(box, '#6b6a6c', ...q(0, 0.7, 0), 0, ry, 0, w + 0.3, 1.8, d + 0.3); add(box, WOOD, ...q(0, 1.4 + hh / 2, 0), 0, ry, 0, w, hh, d);
    const a = 0.62, rl = (w / 2 + 1.2) / Math.cos(a), top = 1.4 + hh + (w / 2) * Math.tan(a) * 0.5;
    for (const sd of [-1, 1]) { const g2 = new THREE.BoxGeometry(rl, 0.22, d + 2.2); g2.rotateZ(-sd * a); add(g2, '#3a2a21', ...q(sd * (w / 4 + 0.35), top, 0), 0, ry, 0); const g3 = new THREE.BoxGeometry(rl + 0.1, 0.62, d + 2.4); g3.rotateZ(-sd * a); add(g3, SNOW, ...q(sd * (w / 4 + 0.35), top + 0.42, 0), 0, ry, 0); }
    const tri = new THREE.CylinderGeometry(0.01, 1, 1, 4, 1); tri.rotateY(Math.PI / 4); add(tri, WOOD, ...q(0, 1.4 + hh + w * 0.17, 0), 0, ry, 0, w * 0.7, w * 0.36, d * 0.7);
    add(box, '#77706b', ...q(w * 0.24, top + 2, -d * 0.2), 0, ry, 0, 0.9, 3, 0.9); add(box, SNOW, ...q(w * 0.24, top + 3.6, -d * 0.2), 0, ry, 0, 1.15, 0.3, 1.15);
    for (let fl = 0; fl < Math.floor(hh / 2.6); fl++) for (let i = 0; i < Math.floor(w / 2.4); i++) for (const sd of [1, -1]) { const dx = (i + 0.5) * (w / Math.floor(w / 2.4)) - w / 2; add(box, '#ffbd6b', ...q(dx, 2.9 + fl * 2.6, sd * (d / 2 + 0.02)), 0, ry, 0, 1.05, 1.25, 0.06, glow); add(box, '#2c1f18', ...q(dx, 2.9 + fl * 2.6, sd * (d / 2 + 0.05)), 0, ry, 0, 0.07, 1.25, 0.08); }
  };
  house(-40, L + 92, 13, 10, 6, 0.5); house(-62, L + 120, 9, 8, 5.4, 0.9); house(-30, L + 132, 10, 8, 5.4, 0.15); house(38, L + 98, 11, 9, 5.4, -0.6); house(60, L + 126, 14, 11, 8, -0.8); house(26, L + 142, 9, 8, 5.4, -0.15); house(-84, L + 96, 8, 7, 3, 1.1); house(84, L + 92, 8, 7, 3, -1.2);

  // chairlift
  const lx = 140, chairs = [], T = [];
  for (let s = 6; s < L + 60; s += 104) { const y = h(lx, s); T.push([s, y + 11]); add(cyl, STEEL, lx, y + 5, -s, 0, 0, 0, 0.62, 13, 0.62); add(box, STEEL, lx, y + 11.3, -s, 0, 0, 0, 6.4, 0.3, 0.42); for (const d of [-2.9, 2.9]) add(box, INK, lx + d, y + 11.15, -s, 0, 0, 0, 0.24, 0.4, 2.6); }
  const cable = (s) => { const i = Math.min(T.length - 2, Math.max(0, Math.floor((s - 6) / 104))), t = (s - T[i][0]) / 104; return T[i][1] + (T[i + 1][1] - T[i][1]) * t - 4 * 3.2 * t * (1 - t); };
  for (let s = 6; s < T.at(-1)[0]; s += 8) for (const d of [-2.9, 2.9]) { const a = cable(s), b = cable(s + 8); add(cyl, INK, lx + d, (a + b) / 2, -s - 4, Math.PI / 2 + Math.atan2(b - a, 8) * -1 + Math.PI, 0, 0, 0.055, Math.hypot(8, b - a), 0.055); }
  const chair = []; const ch = (...a) => add(...a, chair);
  add(cyl, STEEL, 0, -1.3, 0, 0, 0, 0, 0.06, 2.6, 0.06, chair); add(box, INK, 0, -2.7, 0.1, 0, 0, 0, 1.9, 0.1, 0.55, chair); add(box, ORANGE, 0, -2.3, 0.4, -0.15, 0, 0, 1.9, 0.62, 0.07, chair); add(box, SNOW, 0, -2.61, 0.08, 0, 0, 0, 1.8, 0.08, 0.5, chair);
  const N = 2 * Math.floor((T.at(-1)[0] - 6) / 26), span = T.at(-1)[0] - 6;
  const solid = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, envMapIntensity: 0.3 }), {
    ...FLAT, color: 'float cd=length(vW-cameraPosition); if(cd<4.5&&h21(gl_FragCoord.xy)>(cd-2.)/2.5) discard; vec3 nw=inverseTransformDirection(normalize(vNormal),viewMatrix); float sc=smoothstep(.55,.8,nw.y+.35*vnoise(vW.xz*3.)-.15); diffuseColor.rgb=mix(diffuseColor.rgb*(.8+.35*vnoise(vW.xy*vec2(2.,9.)+vW.z*3.)),vec3(.84,.89,.95),sc*.95);', final: 'outgoingLight+=uShade*.04*sc+diffuseColor.rgb*step(.5,diffuseColor.r-diffuseColor.b)*.8;' });
  const mesh = new THREE.Mesh(mergeGeometries(parts), solid); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
  const chairMesh = new THREE.InstancedMesh(mergeGeometries(chair), dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), FLAT), N); chairMesh.castShadow = true; chairMesh.frustumCulled = false; group.add(chairMesh);
  const lit = new THREE.Mesh(mergeGeometries(glow), dress(new THREE.MeshBasicMaterial({ vertexColors: true }), { ...FLAT, final: 'outgoingLight*=mix(1.1,5.5,uNight);' })); group.add(lit);
  return { group, update(t) { for (let i = 0; i < N; i++) { const up = i & 1, u = (((i >> 1) * 26 + t * 2.4) % span), s = 6 + (up ? span - u : u); o.position.set(lx + (up ? 2.9 : -2.9), cable(s), -s); o.rotation.set(Math.sin(t * 0.8 + i) * 0.05, up ? 0 : Math.PI, 0); o.scale.setScalar(1); o.updateMatrix(); chairMesh.setMatrixAt(i, o.matrix); } chairMesh.instanceMatrix.needsUpdate = true; } };
}
