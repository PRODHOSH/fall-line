export class Input {
  constructor(surface) {
    this.k = new Set(); this.touch = { id: null, x0: 0, steer: 0, jump: null, y: 0 }; this.isTouch = matchMedia('(pointer: coarse)').matches; this.used = new Set();
    const map = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'j', ShiftLeft: 'g', ShiftRight: 'g', KeyE: 'g' };
    addEventListener('keydown', (e) => { const m = map[e.code]; if (!m || !this.on || e.target.closest?.('input')) return; e.preventDefault(); this.k.add(m); this.used.add(m); });
    addEventListener('keyup', (e) => { if (map[e.code]) this.k.delete(map[e.code]); }); addEventListener('blur', () => this.k.clear());
    surface.addEventListener('pointerdown', (e) => { if (!this.on || e.pointerType === 'mouse') return; const t = this.touch; surface.setPointerCapture(e.pointerId); if (e.clientX < innerWidth * 0.6 && t.id === null) { t.id = e.pointerId; t.x0 = e.clientX; t.y0 = e.clientY; t.steer = t.y = 0; this.used.add('l'); } else { t.jump = e.pointerId; this.used.add('j'); } });
    surface.addEventListener('pointermove', (e) => { const t = this.touch; if (e.pointerId !== t.id) return; const w = 62; let d = e.clientX - t.x0; if (Math.abs(d) > w) { t.x0 = e.clientX - Math.sign(d) * w; d = Math.sign(d) * w; } t.steer = d / w; t.y = (e.clientY - t.y0) / 70; });
    const up = (e) => { const t = this.touch; if (e.pointerId === t.id) { t.id = null; t.steer = t.y = 0; } if (e.pointerId === t.jump) t.jump = null; }; surface.addEventListener('pointerup', up); surface.addEventListener('pointercancel', up);
  }
  read(air) {
    const k = this.k, t = this.touch, c = { steer: (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0) + t.steer, fwd: k.has('u') || t.y < -0.8, back: k.has('d') || t.y > 0.8, jump: k.has('j') || (!air && t.jump !== null), grab: k.has('g') || (air && t.jump !== null) };
    const p = navigator.getGamepads?.().find((g) => g?.connected); if (p) { const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0; if (Math.abs(x) > 0.12) c.steer += x; c.fwd ||= y < -0.5 || p.buttons[7]?.value > 0.3; c.back ||= y > 0.5 || p.buttons[6]?.value > 0.3; c.jump ||= p.buttons[0]?.pressed; c.grab ||= p.buttons[2]?.pressed || p.buttons[1]?.pressed; }
    return c;
  }
}
