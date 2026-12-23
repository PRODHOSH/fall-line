import * as THREE from 'three';
import { clamp, damp, lerp } from '../world/rand.js';
const V = THREE.Vector3;
export class Chase {
  constructor(cam) { this.cam = cam; this.pos = new V(); this.look = new V(); this.dir = new V(0, 0, -1); this.fov = 60; this.shake = 0; this.roll = 0; this.t = 0; this.air = 0; this.y = 0; }
  goal(st, field, snap, dt) {
    const v = st.vel, h = Math.hypot(v.x, v.z); if (h > 2 && !st.done) { d.set(v.x / h, 0, v.z / h); } else d.set(0, 0, -1);
    this.dir.lerp(d, snap ? 1 : 1 - Math.exp(-3.4 * dt)).normalize(); this.air = snap ? 0 : damp(this.air, st.grounded ? 0 : 1, 3, dt);
    const sp = clamp(st.speed / 30), D = 4.9 + sp * 1.1 + this.air * 1.7 - st.charge * 0.45, H = 1.75 + sp * 0.05 + this.air * 0.5;
    p.copy(st.pos).addScaledVector(this.dir, -D); const slope = field.height(p.x, -p.z); p.y = Math.max(slope + 1.15, lerp(slope, st.pos.y, 0.55 + 0.45 * this.air) + H * 0.92);
    l.copy(st.pos).addScaledVector(this.dir, 5.2); l.y = st.pos.y + 0.55 - 0.9 * (1 - this.air); return { p, l };
  }
  snap(st, field) { const g = this.goal(st, field, true, 0); this.pos.copy(g.p); this.look.copy(g.l); this.fov = 60; this.apply(st, 0); }
  update(st, field, dt) {
    this.t += dt; const g = this.goal(st, field, false, dt);
    // follow velocity directly, spring only the offset, so speed never stretches the frame
    this.pos.addScaledVector(st.vel, st.down > 0 ? dt * 0.9 : dt); this.look.addScaledVector(st.vel, dt);
    const k = 1 - Math.exp(-7 * dt), ky = 1 - Math.exp(-9 * dt); this.pos.x += (g.p.x - this.pos.x) * k; this.pos.z += (g.p.z - this.pos.z) * k; this.pos.y += (g.p.y - this.pos.y) * ky; this.look.lerp(g.l, 1 - Math.exp(-9 * dt));
    this.pos.y = Math.max(this.pos.y, field.height(this.pos.x, -this.pos.z) + 0.8);
    this.fov = damp(this.fov, 58 + clamp((st.speed - 8) / 24) * 13 + st.tuck * 3 + this.air * 2, 2.4, dt); this.apply(st, dt);
  }
  apply(st, dt) {
    const c = this.cam; this.shake = damp(this.shake, 0, 6, dt); const a = this.shake * 0.12 + (st.grounded ? clamp(st.speed / 30) ** 2 * 0.006 : 0), t = this.t * 31;
    c.position.copy(this.pos); c.position.x += Math.sin(t * 1.3) * a; c.position.y += Math.sin(t * 1.7 + 1) * a; c.up.set(0, 1, 0); c.lookAt(this.look);
    this.roll = damp(this.roll, -st.edge * 0.075 * clamp(st.speed / 14), 4, dt); c.rotateZ(this.roll + Math.sin(t) * a * 0.12);
    const portrait = c.aspect < 0.8 ? 1.18 : 1; c.fov = Math.min(100, this.fov * portrait); c.updateProjectionMatrix();
  }
}
const d = new V(), p = new V(), l = new V();
// Film cameras for the landing page.
export function film(cam, st, field, t, out) {
  const T = 9, i = Math.floor(t / T) % 3, u = (t % T) / T, e = u * u * (3 - 2 * u), wide = cam.aspect > 1;
  const P = st.pos, off = [[lerp(3.6, 2.6, e), lerp(1.0, 1.5, e), lerp(-5.6, -3.4, e)], [lerp(-7, -4.8, e), lerp(3.2, 2.0, e), lerp(7.5, 5.5, e)], [lerp(5.2, 3.8, e), lerp(0.75, 1.2, e), lerp(4.6, 5.6, e)]][i];
  { const z = P.z + off[2], mid = field.pisteX(-z); d.set(Math.min(mid + 4.5, Math.max(mid - 4.5, P.x + off[0])), 0, z); } // stay on the piste, clear of the trees
  d.y = Math.max(P.y + off[1], field.height(d.x, -d.z) + 0.6);
  cam.position.copy(d); cam.up.set(0, 1, 0); l.set(P.x, P.y + 0.95, P.z); cam.lookAt(l); cam.fov = i === 1 ? 52 : 44; cam.updateProjectionMatrix();
  if (wide) cam.rotateY(i === 0 ? 0.24 : 0.22); else cam.rotateX(-0.12); return i;
}
