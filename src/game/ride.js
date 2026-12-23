// Board physics. Fixed 120 Hz steps; the ground is the height field, everything else is momentum.
import * as THREE from 'three';
import { clamp, damp, lerp } from '../world/rand.js';
import { CELL, HALF } from '../world/field.js';

const G = 13.2, V = THREE.Vector3, PI = Math.PI;
const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
const n = new V(), f = new V(), r = new V(), t = new V();

export class Ride {
  constructor(field, on = () => {}) { this.field = field; this.on = on; this.pos = new V(); this.vel = new V(); this.up = new V(0, 1, 0); this.prev = new V(); this.near = []; this.reset(); }
  reset() {
    const s = -26; this.pos.set(0, this.field.height(0, s), -s); this.vel.set(0, 0, 0); this.field.normal(0, s, this.up);
    Object.assign(this, { yaw: 0, edge: 0, yawRate: 0, grounded: true, charge: 0, held: false, spin: 0, flip: 0, spinRate: 0, flipRate: 0, airTime: 0, grab: 0, grabTime: 0, stance: 1, slip: 0, down: 0, tumble: 0, time: 0, live: false, done: false, compress: 0, brake: 0, tuck: 0, tLand: 1, top: 0, score: 0, combo: 1, comboT: 0, airs: 0, bestTrick: null, crashes: 0, airMeters: 0, land: 0, powder: false, lastCell: -2 });
    this.days = new Set(); this.blank = new Set(); this.threaded = new Set(); this.line = [];
  }
  get s() { return -this.pos.z; }
  get speed() { return this.vel.length(); }
  heading() { return Math.atan2(this.vel.x, -this.vel.z); }
  fwd(out, yaw = this.yaw) { return out.set(Math.sin(yaw), 0, -Math.cos(yaw)); }
  start() { this.live = true; this.vel.set(0, -0.3, -7.5); }

  step(dt, c) {
    if (!this.live) return;
    const F = this.field, p = this.pos, v = this.vel;
    if (!this.done) this.time += dt;
    this.comboT -= dt; if (this.comboT < 0) this.combo = 1;
    this.compress = damp(this.compress, 0, 5, dt); this.land = damp(this.land, 0, 4, dt);
    if (this.down > 0) return this.fallen(dt);
    const steer = this.done ? clamp(-p.x * 0.03 - this.yaw * 2, -0.6, 0.6) : clamp(c.steer, -1, 1);
    this.brake = damp(this.brake, this.done ? 0.8 : this.grounded && c.back ? 1 : 0, 7, dt);
    this.tuck = damp(this.tuck, !this.done && c.fwd && this.grounded ? 1 : 0, 6, dt);

    if (this.grounded) {
      F.normal(p.x, this.s, n); this.up.lerp(n, 1 - Math.exp(-14 * dt)).normalize();
      const sp = v.length();
      this.edge = damp(this.edge, steer, Math.abs(steer) > Math.abs(this.edge) ? 7.5 : 9, dt);
      const reach = clamp((1.5 - Math.sign(this.edge) * this.yaw) / 0.6); // resist turning back uphill
      this.yawRate = this.edge * lerp(2.5, 1.32, clamp(sp / 30)) * (1 - 0.25 * this.tuck) * reach;
      this.yaw += this.yawRate * dt;
      if (sp > 1.5) this.yaw += wrap(this.heading() - this.yaw) * (1 - Math.abs(this.edge)) * 2.2 * dt;
      if (Math.abs(steer) < 0.1) this.yaw -= this.yaw * 0.35 * dt;
      this.fwd(f).addScaledVector(n, -f.dot(n)).normalize(); r.crossVectors(f, n).normalize();

      v.addScaledVector(t.set(0, -G, 0).addScaledVector(n, G * n.y), dt);
      let vf = v.dot(f), vs = v.dot(r);
      const e0 = vf * vf + vs * vs, k = Math.exp(-lerp(7.5, 2.6, this.brake) * dt), vs1 = vs * k;
      vf = Math.sign(vf || 1) * Math.sqrt(Math.max(0, vf * vf + (vs * vs - vs1 * vs1) * 0.93)); vs = vs1;
      this.slip = damp(this.slip, clamp(vs / (sp + 2) * 3, -1, 1), 10, dt);
      const drag = (0.0044 * (1 - 0.24 * this.tuck)) * e0 + 0.32 + 0.7 * Math.abs(this.edge) + this.brake * (this.done ? 13 : 10.5);
      const q = Math.max(0, 1 - (drag * dt) / Math.max(0.6, Math.sqrt(e0)));
      v.copy(f).multiplyScalar(vf * q).addScaledVector(r, vs * q);

      if (c.jump && !this.done) { this.charge = Math.min(1, this.charge + dt / 0.55); this.held = true; }
      else if (this.held) { this.held = false; this.pop(3.3 + 3.9 * this.charge); this.charge = 0; }
    } else this.fly(dt, c, steer);

    this.prev.copy(p); p.addScaledVector(v, dt);
    const lim = 205; if (Math.abs(p.x) > lim) { p.x = clamp(p.x, -lim, lim); v.x *= 0.5; }
    this.contact(dt); this.touch();
    if (v.length() > this.top) this.top = v.length();
    if (!this.done && this.s > F.finish) { this.done = true; this.on('finish'); }
  }

  pop(power) { this.vel.y += power; this.leave(true); this.pos.y += 0.05; this.on('pop', power); }
  leave(popped) { if (!this.grounded) return; Object.assign(this, { grounded: false, spin: 0, flip: 0, spinRate: this.yawRate * 0.6, flipRate: 0, airTime: 0, grabTime: 0, popped, spun: 0, flipped: 0 }); this.off = { x: this.pos.x, z: this.pos.z, yaw: this.yaw }; }

  fly(dt, c, steer) {
    const v = this.vel; this.airTime += dt; v.y -= G * dt;
    this.charge = 0; this.held = false; this.edge = damp(this.edge, 0, 5, dt); this.slip = damp(this.slip, 0, 5, dt);
    // look ahead along the arc to know how long is left
    let tl = 0; for (; tl < 3; tl += 0.06) { const x = this.pos.x + v.x * tl, z = this.pos.z + v.z * tl, y = this.pos.y + v.y * tl - 0.5 * G * tl * tl; if (y < this.field.height(x, -z)) break; } this.tLand = tl;
    const flipIn = (c.fwd ? 1 : 0) - (c.back ? 1 : 0), brave = this.airTime > 0.12;
    const ease = (angle, step) => { const err = Math.round(angle / step) * step - angle; return clamp(err / clamp(tl * 0.6, 0.1, 0.5), -7, 7); };
    const spinGoal = brave && Math.abs(steer) > 0.2 && !(tl < 0.28 && Math.abs(Math.sin(this.spin)) < 0.55) ? steer * 6.1 : ease(this.spin, PI);
    const flipGoal = brave && flipIn && !(tl < 0.3 && Math.cos(this.flip) > 0.75) ? flipIn * 6.0 : ease(this.flip, 2 * PI);
    this.spinRate = damp(this.spinRate, spinGoal, 7, dt); this.flipRate = damp(this.flipRate, flipGoal, 7, dt);
    this.spin += this.spinRate * dt; this.flip += this.flipRate * dt;
    this.grab = damp(this.grab, c.grab && tl > 0.16 ? 1 : 0, 9, dt); if (this.grab > 0.6) { if (!this.grabTime) this.on('grab'); this.grabTime += dt; }
    this.yaw += wrap(this.heading() - this.yaw) * 2.5 * dt; this.up.lerp(t.set(0, 1, 0), 1 - Math.exp(-1.6 * dt)).normalize();
  }

  contact(dt) {
    const F = this.field, p = this.pos, v = this.vel, y = F.height(p.x, this.s), gap = p.y - y;
    if (this.grounded) {
      F.normal(p.x, this.s, n); const vn = v.dot(n);
      if (gap > 0.05 && vn > 2.1) { this.leave(false); return; }
      p.y = y; const sp = v.length(); if (vn < -1.2) this.compress = Math.max(this.compress, clamp(-vn / 9)); v.addScaledVector(n, -vn); if (vn < 0) v.setLength(lerp(v.length(), sp, 0.9));
      return;
    }
    if (gap > 0) return;
    p.y = y; F.normal(p.x, this.s, n); const vn = -v.dot(n), half = Math.round(this.spin / PI), spinErr = Math.abs(this.spin - half * PI), flipErr = Math.abs(wrap(this.flip));
    v.addScaledVector(n, vn); this.grounded = true; this.compress = clamp(0.25 + vn / 11); this.land = clamp(vn / 9); this.grab = 0;
    if (this.airTime > 0.35 && (flipErr > 1.15 || spinErr > 1.0)) return this.crash('landing');
    if (vn > 8) v.multiplyScalar(1 - clamp((vn - 8) * 0.03, 0, 0.3));
    this.on('land', { force: vn, air: this.airTime });
    if (half & 1) this.stance *= -1;
    if (this.airTime > 0.45) this.judge(half, spinErr, flipErr);
    this.spin = this.flip = 0; this.yaw = wrap(this.yaw);
  }

  judge(half, spinErr, flipErr) {
    const flips = Math.round(this.flip / (2 * PI)), turns = Math.abs(half) * 180, err = Math.max(spinErr, flipErr), clean = err < 0.3;
    let pts = Math.round(this.airTime * 60) + Math.abs(half) * 140 + Math.abs(flips) * 420 + Math.round(this.grabTime * 160);
    const parts = [];
    if (flips) parts.push((Math.abs(flips) > 1 ? 'Double ' : '') + (flips > 0 ? 'frontflip' : 'backflip'));
    if (turns) parts.push(`${flips ? '' : (half * this.stance < 0 ? 'Frontside ' : 'Backside ')}${turns}`);
    if (this.grabTime > 0.22) parts.push(parts.length ? 'indy' : 'Indy grab');
    const trick = parts.length > 0, m = Math.hypot(this.pos.x - this.off.x, this.pos.z - this.off.z); this.airs++; this.airMeters = Math.max(this.airMeters, m);
    if (!clean) { pts = Math.round(pts * 0.6); this.vel.multiplyScalar(0.86); } else if (trick) this.vel.setLength(this.vel.length() + 1.6);
    pts *= this.combo; this.score += pts;
    const name = parts.length ? parts[0][0].toUpperCase() + parts.join(' ').slice(1) : 'Air';
    if (trick || this.airTime > 0.8) this.on('trick', { name, pts, clean, combo: this.combo, air: this.airTime, m });
    if (trick) { if (!this.bestTrick || pts > this.bestTrick.pts) this.bestTrick = { name, pts }; this.combo = Math.min(5, this.combo + 1); this.comboT = 9; }
  }

  touch() {
    const F = this.field, p = this.pos, s = this.s, sp = this.speed, c = F.at(p.x, s), id = c ? c.week * 7 + c.dow : -1;
    if (id !== this.lastCell) { this.lastCell = id; if (c) { if (c.level) { if (!this.days.has(id)) { this.days.add(id); this.score += 10 + c.level * 10; this.on('day', { c, id }); } else this.on('over', { c }); } else { this.blank.add(id); this.on('blank', { c }); } } }
    this.powder = Math.abs(p.x - F.pisteX(s)) > 9; if (this.done) return;
    for (const o of F.solids(s, this.near)) {
      const dx = p.x - o.x, dz = p.z + o.s, d = Math.hypot(dx, dz); if (d > o.r + 1.8 || p.y > o.y + o.h * 0.85) continue;
      if (d < o.r + 0.24) { if (sp > 6) { v3.set(dx / (d || 1), 0, dz / (d || 1)); this.vel.multiplyScalar(0.35).addScaledVector(v3, 3); return this.crash(o.o.tall ? 'rock' : 'tree'); } p.x += (dx / (d || 1)) * 0.3; }
      else if (sp > 13 && !this.threaded.has(o.o)) { this.threaded.add(o.o); this.score += 25; this.on('thread', o.x - p.x); }
    }
  }
  crash(why) { if (this.down > 0) return; this.down = 1.55; this.tumble = 0; this.crashes++; this.combo = 1; this.grounded = true; this.on('crash', why); }
  fallen(dt) {
    const p = this.pos, v = this.vel; this.down -= dt; const e = Math.min(1, this.speed / 9); this.tumble += dt * 9 * e;
    v.y = 0; v.multiplyScalar(Math.exp(-1.9 * dt)); p.addScaledVector(v, dt); p.y = this.field.height(p.x, this.s);
    if (this.down <= 0) { const s = this.s + 3; p.set(this.field.pisteX(s), this.field.height(this.field.pisteX(s), s), -s); this.yaw = Math.atan((this.field.pisteX(s + 8) - this.field.pisteX(s)) / 8); this.fwd(v).multiplyScalar(9.5); Object.assign(this, { spin: 0, flip: 0, tumble: 0, edge: 0, down: 0, stance: 1, slip: 0 }); this.on('up'); }
  }
}
const v3 = new V();

// Rides the piste on its own: the landing page, and play-testing.
export function autopilot(ride, style = 1) {
  const s = ride.s, F = ride.field, a = 12 + ride.speed * 0.62, k = F.kickers.find((q) => q.s > s - 2 && q.s < s + 46);
  const tx = F.pisteX(s + a) + (k ? 0 : Math.sin(s / 17) * 4.2 * style), want = Math.atan2(tx - ride.pos.x, a), c = { steer: 0, fwd: false, back: false, jump: false, grab: false };
  if (ride.grounded) { c.steer = clamp((want - ride.yaw) * 3.4, -1, 1); c.jump = !!k && k.s - s < 18 && k.s - s > 1.2; c.fwd = !!k && k.s - s > 18; }
  else if (ride.airTime > 0.1 && ride.tLand > 0.45) { const i = Math.floor((ride.off?.z ?? 0) / 40) & 3; if (i === 0) c.back = true; else c.steer = i === 1 ? 1 : -1; c.grab = i !== 0; }
  return c;
}
