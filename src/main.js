import './style.css';
import * as THREE from 'three';
import { U, SUN, setDay } from './world/air.js';
import { World } from './world/world.js';
import { buildSky } from './world/sky.js';
import { CELL } from './world/field.js';
import { clamp, damp, lerp, smooth } from './world/rand.js';
import { Ride, autopilot } from './game/ride.js';
import { Rider, loadRider } from './game/rider.js';
import { loadBranch } from './world/trees.js';
import { loadRock, loadRange } from './world/sky.js';
import { Spray } from './game/spray.js';
import { Chase, film } from './game/camera.js';
import { Input } from './game/input.js';
import { Post } from './fx/post.js';
import { Sound } from './fx/audio.js';
import { drawYear, fit, clock, nice } from './ui/graph.js';
import { makeCard, dropCard, wireShare, sharing } from './ui/share.js';
import sample from './data/prodhosh.json';
import { ART, FAMOUS, bundled, fromPaste, amount } from './data/bring.js';

const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search), DEBUG = params.has('debug');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('view');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); }
catch { document.body.dataset.mode = 'home'; $('err').textContent = 'This browser has WebGL turned off, so the mountain cannot load.'; throw new Error('no webgl'); }
renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.3, 16000);
const sun = new THREE.DirectionalLight('#fff', 4), hemi = new THREE.HemisphereLight('#9cf', '#fed', 1); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -66, right: 66, top: 66, bottom: -66, near: 10, far: 420 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.2;
const sky = buildSky(); scene.add(sun, sun.target, hemi, sky);
const spray = new Spray(), post = new Post(renderer, scene, cam), sound = new Sound(), input = new Input(canvas), chase = new Chase(cam); scene.add(spray.group);

let world, ride, rider, ghost, ghostRun = null, mode = 'boot', T = 0, scale = 1, day = 0.3, dayGoal = 0.3, tape = [], tapeT = 0, lineT = 0, clip = 0, endT = 0, busy = false, hintStep = 0, hintT = 0, attract = true, bot = params.has('bot');
const setMode = (m) => { mode = m; document.body.dataset.mode = m; };
const num = (n) => n.toLocaleString('en-GB');

function envFromSky() { const s = new THREE.Scene(), p = new THREE.PMREMGenerator(renderer), k = buildSky(); s.add(k); const t = p.fromScene(s, 0, 0.1, 10).texture; scene.environment = t; p.dispose(); }

async function enter(data) {
  const [geo, branch, rock, range] = await Promise.all([loadRider(), loadBranch(), loadRock(), loadRange()]); if (world) { world.dispose(); rider.root.removeFromParent(); ghost.root.removeFromParent(); }
  world = new World(data, renderer, { branch, rock, range }); scene.add(world.group); ride = new Ride(world.field, onRide);
  rider = new Rider(geo, world.year, false, world.field); ghost = new Rider(geo, world.year, true, world.field); ghost.root.visible = false; scene.add(rider.root, ghost.root);
  try { ghostRun = JSON.parse(localStorage.getItem('fl:best2:' + data.user.toLowerCase())); if (ghostRun && ghostRun.to !== world.year.to) ghostRun.tape = null; } catch { ghostRun = null; }
}

// ── loader: one turn down the fall line ─────────────────────
const bed = document.querySelector('#load .cut'), dot = document.querySelector('#load circle'), bedLen = bed.ownerSVGElement ? bed.getTotalLength() : 0; let loadAt = 0, loadTo = 0;
function drawLoad(dt) { loadAt = damp(loadAt, loadTo, 5, dt); bed.style.strokeDashoffset = 1 - loadAt; const q = bed.getPointAtLength(loadAt * bedLen); dot.setAttribute('cx', q.x); dot.setAttribute('cy', q.y); }
const loading = (p, text) => { loadTo = p; if (text !== undefined) $('load-t').textContent = text; };

// ── sequence ────────────────────────────────────────────────
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function tween(sec, fn) { return new Promise((done) => { tweens.add({ t: 0, sec: calm ? Math.min(sec, 0.6) : sec, fn, done }); }); }
const tweens = new Set();

function home() {
  dropCard(); setMode('home'); attract = true; input.on = false; address(''); U.uPaper.value = 0; U.uRise.value = 1; U.uInk.value = 1; ghost.root.visible = false;
  ride.reset(); world.trail.reset(); world.cells.reset(); const s = 330, x = world.field.pisteX(s); ride.pos.set(x, world.field.height(x, s), -s); ride.start(); ride.vel.set(0, -4, -15); clip = 0; world.trees.force(); day = dayGoal = 0.52; canvas.style.cursor = '';
  $('caption').textContent = `On screen: @${world.year.user}`;
}
const ERR = { invalid: 'That is not a valid GitHub username', notfound: 'No GitHub account has that name', nograph: 'That account has no public contribution graph', busy: 'GitHub is busy. Try again in a minute', unreachable: 'GitHub did not answer. Check your connection and try again' };
const address = (name) => { if (!ART) name ? history.pushState(null, '', '/' + name + location.search) : history.replaceState(null, '', '/' + location.search); else try { history.replaceState(null, '', name && bundled(name) ? '#' + name : location.pathname + location.search); } catch { /* the frame may refuse */ } };
async function open(user, given) {
  if (busy) return; if (ART && !given && !(given = bundled(user))) return bring(user); bring(); busy = true; $('err').textContent = ''; $('user').setAttribute('aria-invalid', 'false'); $('user').removeAttribute('aria-describedby'); sound.start(); sound.press();
  loadAt = 0; loading(0.45, `Reading @${user}`); setMode('load'); const white = tween(0.5, (t) => { U.uPaper.value = t; });
  try {
    let data = given; const own = user.toLowerCase() === sample.user.toLowerCase();
    if (!data) try { const r = await fetch('/api/contributions?user=' + encodeURIComponent(user)); const j = await r.json().catch(() => ({ error: 'unreachable' })); if (!r.ok) throw new Error(j.error); data = j; } catch (e) { if (own) data = sample; else throw new Error(ERR[e.message] ? e.message : 'unreachable'); }
    loading(1); await white; await wait(420); address(data.user); await reveal(data);
  } catch (e) {
    if (!ERR[e.message]) console.error(e); await white; home(); $('err').textContent = ERR[e.message] ?? 'Something broke while building the mountain'; $('user').setAttribute('aria-invalid', 'true'); $('user').setAttribute('aria-describedby', 'err'); $('user').focus(); }
  finally { busy = false; }
}

const over = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 14 };
function overhead() {
  const L = world.field.L, portrait = cam.aspect < 0.8, fov = 14, k = 2 * Math.tan((fov * Math.PI) / 360), D = portrait ? L / 0.62 / k : L / 0.8 / (k * cam.aspect);
  over.p.set(0, U.uFlatY.value + D, -L / 2 + (portrait ? -L * 0.06 : 0)); const m = new THREE.Matrix4().lookAt(over.p, new THREE.Vector3(0, U.uFlatY.value, over.p.z), portrait ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(-1, 0, 0)); over.q.setFromRotationMatrix(m); over.fov = fov; over.portrait = portrait;
  cam.position.copy(over.p); cam.quaternion.copy(over.q); cam.fov = fov; cam.near = 30; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
const v = new THREE.Vector3(), v2 = new THREE.Vector3();
const project = (x, s) => { v.set(x, U.uFlatY.value, -s).project(cam); return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight]; };
function labels() {
  const F = world.field, Y = world.year, [x0, y0] = project(over.portrait ? 119 : -119, 0), [, y1] = project(over.portrait ? 119 : 119, over.portrait ? F.L : 0), put = (id, x, y) => { $(id).style.left = x + 'px'; $(id).style.top = y + 'px'; };
  const top = Math.min(y0, y1), h = $('c-user'); h.textContent = '@' + Y.user; const left = over.portrait ? 24 : x0; put('c-user', left, Math.max(20, top - h.offsetHeight - 58)); $('c-total').style.left = left + 'px'; $('c-total').style.top = top - 46 + 'px';
  $('c-facts').textContent = `${Math.round(F.drop)} m of drop, ${F.kickers.length} jumps, ${num(F.trees.filter((t) => t.cell >= 0).length)} trees`; put('c-facts', left, Math.max(y0, y1) + 44);
  $('c-months').replaceChildren(...Y.months.map((m) => { const e = document.createElement('span'), [x, y] = project(119, m.s); e.textContent = nice(m.date, { month: 'short' }); e.style.left = (over.portrait ? x - 52 : x) + 'px'; e.style.top = (over.portrait ? y - 8 : y + 10) + 'px'; return e; }));
}
async function reveal(data) {
  attract = false; setMode('blank'); await wait(320);
  await enter(data); U.uRise.value = 0; U.uPaper.value = 1; U.uInk.value = 0; rider.root.visible = false; ride.reset(); day = dayGoal = 0; overhead(); world.trees.force(); labels(); await wait(60); setMode('graph');
  const Y = world.year; let wk = -1; await tween(1.9, (t) => { U.uInk.value = t; const w = Math.floor(t * Y.weeks); if (w > wk && w < Y.weeks) { wk = w; sound.week(Y.totals[w], Math.max(...Y.totals), w / Y.weeks); } $('c-total').textContent = num(Math.round(Y.total * (1 - (1 - t) ** 3))) + ' contributions in the last year'; }); await wait(calm ? 700 : 900);
  setMode('rise'); sound.rise(); rider.place(ride, 0.016); chase.snap(ride, world.field);
  const L = world.field.L, tan = (f) => Math.tan((f * Math.PI) / 360), end = { p: cam.position.clone(), l: chase.look.clone(), fov: cam.fov }, wide = !over.portrait;
  const mid = { p: new THREE.Vector3(wide ? 1080 : 620, wide ? 300 : 420, -L * (wide ? 0.5 : 0.1)), l: new THREE.Vector3(0, -430, -L * 0.5), fov: wide ? 50 : 66 }, from = new THREE.Vector3(0, U.uFlatY.value, over.p.z), look = new THREE.Vector3(), up0 = over.portrait ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(-1, 0, 0);
  await tween(7.4, (t) => {
    U.uRise.value = smooth(0.03, 0.56, t); U.uPaper.value = 1 - smooth(0.24, 0.56, t); rider.root.visible = t > 0.6;
    // tilt off the page as the lens opens, so the chart keeps its size while it stands up
    const a = smooth(0, 0.5, t), f = Math.exp(lerp(Math.log(tan(over.fov)), Math.log(tan(mid.fov)), a)), d0 = over.p.distanceTo(from), d1 = mid.p.distanceTo(mid.l), dist = lerp(d0 * tan(over.fov), d1 * tan(mid.fov), a) / f;
    look.lerpVectors(from, mid.l, a); v.copy(over.p).sub(from).normalize().lerp(v2.copy(mid.p).sub(mid.l).normalize(), a).normalize(); cam.position.copy(look).addScaledVector(v, dist); cam.fov = (Math.atan(f) * 360) / Math.PI; cam.up.copy(up0).lerp(v2.set(0, 1, 0), a).normalize();
    // then fly up the ridge and settle behind the rider
    const b = smooth(0.5, 0.985, t); if (b > 0) { cam.position.lerp(end.p, 1 - (1 - b) ** 1.7); cam.position.y += Math.sin(b * Math.PI) * 70; look.lerp(end.l, 1 - (1 - b) ** 1.3); cam.fov = lerp(cam.fov, end.fov, b); if (Math.abs(cam.position.x) < 230) cam.position.y = Math.max(cam.position.y, world.field.height(cam.position.x, -cam.position.z) + 1.4); }
    cam.near = lerp(30, 0.3, smooth(0.45, 0.6, t)); cam.lookAt(look); cam.updateProjectionMatrix();
  }); cam.up.set(0, 1, 0); cam.near = 0.3;
  U.uRise.value = 1; U.uPaper.value = 0; toGate();
}
function toGate() { dropCard(); photo.best = 0; lit.clear(); ride.reset(); world.trail.reset(); world.cells.reset(); rider.root.visible = true; chase.snap(ride, world.field); world.trees.force(); tape = []; tapeT = 0; day = dayGoal = 0; input.on = true; post.u.get('uVeil').value = 0; ghost.root.visible = false; setMode('gate'); canvas.focus({ preventScroll: true }); hintStep = 0; hintT = 0; }
function drop() { if (mode !== 'gate') return; sound.start(); sound.gate(); ride.start(); setMode('ride'); input.k.delete('j'); lineT = 0; hud(true); showHint(); }
async function again() { setMode('fade'); await tween(0.3, (t) => { post.u.get('uVeil').value = t; }); toGate(); drop(); tween(0.5, (t) => { post.u.get('uVeil').value = 1 - t; }); }

// ── riding ──────────────────────────────────────────────────
function onRide(kind, a) {
  if (kind === 'day') { world.cells.light(a.id); lit.set(a.id, T); if (!attract) sound.day(a.c.level, a.c.dow); }
  if (kind === 'land') { spray.burst(ride.pos, ride.vel, 26 + a.force * 11, 0.35 + a.force * 0.075); chase.shake = Math.min(1.5, a.force * 0.09); }
  if (kind === 'crash') { spray.burst(ride.pos, ride.vel, 220, 1); chase.shake = 1.6; }
  if (attract) return;
  if (kind === 'pop') sound.pop(); if (kind === 'land') sound.land(clamp(a.force / 10)); if (kind === 'thread') sound.thread(clamp(a, -1, 1)); if (kind === 'grab') sound.grab();
  if (kind === 'crash') { sound.crash(); flash({ tree: 'Tree', rock: 'Rock' }[a] ?? 'Washed out', 'Back up in a second', true); }
  if (kind === 'trick') { sound.trick(a.combo + 1); flash(a.name, `+${num(a.pts)}${a.combo > 1 ? ` at ${a.combo}×` : ''}${a.clean ? '' : ', sketchy'}`, !a.clean); }
  if (kind === 'finish') { endT = 0; sound.trick(4); setTimeout(results, calm ? 600 : 2100); }
}
const lit = new Map();
function flash(t, s, dull) { const e = $('trick'); e.children[0].textContent = t; e.children[1].textContent = s; e.className = dull ? 'sketch' : ''; void e.offsetWidth; e.classList.add('on'); }
const HINTS = [[['A', 'D'], 'Carve', 'Drag left and right to carve', () => input.used.has('l') || input.used.has('r')], [['Space'], 'Hold, then let go to jump', 'Hold the right side, let go to jump', () => input.used.has('j')], [['A', 'D', 'W', 'S'], 'Spin and flip in the air', 'In the air, drag to spin and flip', () => ride.airs > 0], [['Shift'], 'Grab in the air', 'Hold the right side in the air to grab', () => input.used.has('g') || ride.grabTime > 0.2]];
function showHint() { const h = HINTS[hintStep], e = $('hint'); if (!h || bot) { e.classList.remove('on'); return; } e.replaceChildren(...(input.isTouch ? [] : h[0].map((k) => Object.assign(document.createElement('kbd'), { textContent: k }))), input.isTouch ? h[2] : h[1]); e.classList.add('on'); hintT = 0; }

let shown = {}, wdth = 0; const set = (id, t) => { if (shown[id] !== t) { shown[id] = t; $(id).textContent = t; } };
function hud(force, dt = 0.016) {
  if (force) shown = {};
  const Y = world.year, F = world.field, s = clamp(ride.s, 0, F.L - 1), c = F.at(ride.pos.x, ride.s);
  if (c) { set('h-date', nice(c.date)); set('h-count', amount(c, Y)); } else if (ride.s < 0) { set('h-date', nice(Y.from)); set('h-count', ''); } else if (ride.s > F.L) { set('h-date', 'Today'); set('h-count', ''); }
  set('h-time', clock(ride.time, 1)); set('h-speed', String(Math.round(ride.speed * 3.6)));
  wdth = damp(wdth, clamp((ride.speed - 6) / 24), 5, dt); $('h-speed').style.fontStretch = Math.round(88 + wdth * 37) + '%'; // the figure widens as you go faster
  const small = innerWidth < 640, W = small ? innerWidth - 60 : 424, H = Math.ceil((W / Y.weeks) * 7) + 4;
  drawYear(fit($('rail'), W, H), Y, { y: H - 2, width: W, focus: s / CELL, days: ride.days, since: lit, now: T, line: ride.line, head: [ride.pos.x, s], stroke: 2 });
}
const FIELDS = ['yaw', 'edge', 'slip', 'spin', 'flip', 'crouch', 'grab', 'stance', 'speed', 'down', 'tumble'];
function record(dt) { tapeT += dt; if (tapeT < 1 / 15) return; tapeT -= 1 / 15; const r = (n) => Math.round(n * 100) / 100; tape.push([r(ride.pos.x), r(ride.pos.y), r(ride.pos.z), ride.grounded ? 1 : 0, ...FIELDS.map((f) => r(f === 'crouch' ? rider.s.crouch : ride[f]))]); }
const G = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), fwd: Ride.prototype.fwd, charge: 0, compress: 0, tuck: 0, brake: 0, tLand: 0.3, spinRate: 0, flipRate: 0, time: 0 };
function playGhost(dt) {
  const tp = ghostRun?.tape, on = tp && mode === 'ride' && ride.live; if (!on) { ghost.root.visible = false; set('h-ghost', ''); return; }
  const f = ride.time * 15, i = Math.floor(f); if (i >= tp.length - 1) { ghost.root.visible = false; return; } const a = tp[i], b = tp[i + 1], u = f - i;
  G.pos.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)); G.grounded = !!a[3]; FIELDS.forEach((n, k) => { G[n] = Math.abs(b[k + 4] - a[k + 4]) > 2.5 ? b[k + 4] : lerp(a[k + 4], b[k + 4], u); }); G.stance = a[11]; world.field.normal(G.pos.x, -G.pos.z, G.up); ghost.place(G, dt); ghost.root.visible = G.pos.distanceTo(cam.position) > 5;
  const gap = -G.pos.z - ride.s; set('h-ghost', Math.abs(gap) < 1 ? 'level' : `${Math.abs(Math.round(gap))} m ${gap > 0 ? 'behind' : 'ahead'}`);
}

function results() {
  if (mode !== 'ride') return; const Y = world.year, old = ghostRun?.time, best = !old || ride.time < old; setMode('end'); input.on = false; $('hint').classList.remove('on');
  if (best && !bot) { ghostRun = { time: ride.time, to: Y.to, tape }; try { localStorage.setItem('fl:best2:' + Y.user.toLowerCase(), JSON.stringify(ghostRun)); } catch { /* storage full or blocked */ } }
  $('e-user').textContent = `@${Y.user}`; $('e-time').textContent = clock(ride.time); $('e-best').textContent = !old ? 'First run' : best ? `${(old - ride.time).toFixed(2)} s faster than your best` : `Your best is ${clock(old)}`;
  drawEnd(); const rows = [Y.active && ['days ridden', `${ride.days.size} of ${Y.active}`], ['top speed', `${Math.round(ride.top * 3.6)} km/h`], ride.airMeters && ['longest jump', `${Math.round(ride.airMeters)} m`], ride.bestTrick && ['best trick', ride.bestTrick.name], ride.score && ['points', num(ride.score)]].filter(Boolean);
  $('e-stats').replaceChildren(...rows.map(([a, b]) => { const d = document.createElement('div'); d.append(Object.assign(document.createElement('dt'), { textContent: a }), Object.assign(document.createElement('dd'), { textContent: b })); return d; })); shotFrom = { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov }; endT = 0; $('again').focus({ preventScroll: true });
  if (!photo.best) snapHero(); makeCard(photo.cv, Y, ride);
}
// The card's photograph: one extra frame from beside the rider, taken at the top of the biggest jump.
const photo = { cv: Object.assign(document.createElement('canvas'), { width: 1528, height: 860 }), best: 0 };
function snapHero() {
  const p = cam.position.clone(), q = cam.quaternion.clone(), { fov, aspect } = cam, rush = post.u.get('uRush').value, side = ride.pos.x > 0 ? 1 : -1, F = world.field, W = canvas.width, H = canvas.height, tall = W < H, w = Math.min(tall ? H : W, (tall ? W : H) * (1528 / 860)), k = 1528 / w;
  cam.position.set(ride.pos.x + 2.3 * side, 0, ride.pos.z + 3.6); cam.position.y = Math.max(ride.pos.y + 0.3, F.height(cam.position.x, -cam.position.z) + 0.5); cam.up.set(0, 1, 0); cam.fov = tall ? (Math.atan(Math.tan((28 * Math.PI) / 180) / aspect) * 360) / Math.PI : 56; cam.lookAt(ride.pos.x, ride.pos.y + 0.8, ride.pos.z); cam.rotateY(0.3); if (tall) cam.rotateZ(Math.PI / 2); // an upright screen turns the camera on its side to use every pixel
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  world.terrain.update(cam.position, false); world.trees.update(cam, false); world.rocks.update(cam.position, false); post.u.get('uRush').value = 0; post.render(0); const g = photo.cv.getContext('2d'); if (tall) g.setTransform(0, -k, k, 0, 764 - (H * k) / 2, 430 + (W * k) / 2); else g.setTransform(k, 0, 0, k, 764 - (W * k) / 2, 430 - (H * k) / 2); g.drawImage(canvas, 0, 0);
  cam.position.copy(p); cam.quaternion.copy(q); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); post.u.get('uRush').value = rush;
}
function drawEnd() { const Y = world.year, W = $('end').clientWidth - parseFloat(getComputedStyle($('end')).paddingLeft) * 2, H = Math.ceil((W / Y.weeks) * 7); drawYear(fit($('e-map'), W, H), Y, { y: H, width: W, focus: 1e4, days: ride.days, line: ride.line, stroke: Math.max(2, W / 380) }); }
let shotFrom; const eq = new THREE.Quaternion(), em = new THREE.Matrix4(), ep = new THREE.Vector3(), et = new THREE.Vector3();
function lookBack(dt) {
  endT += dt; const F = world.field, L = F.L, e = calm ? 1 : smooth(0, 6.5, endT), wide = cam.aspect > 1; ep.set(-30 + Math.sin(endT * 0.05) * 18, F.height(0, L + 160) + 74, -(L + 330)); et.set(0, F.height(0, L * 0.6) - (wide ? 200 : 240), -L * 0.6); em.lookAt(ep, et, cam.up.set(0, 1, 0)); eq.setFromRotationMatrix(em);
  cam.position.lerpVectors(shotFrom.p, ep, e); cam.position.y += Math.sin(e * Math.PI) * 46; cam.quaternion.slerpQuaternions(shotFrom.q, eq, smooth(0, 1, e)); cam.fov = lerp(shotFrom.fov, wide ? 46 : 62, e); cam.updateProjectionMatrix();
}

// ── frame ───────────────────────────────────────────────────
let last = 0, acc = 0, slow = 1, avg = 14, dprK = 1, frames = 0; const old = new THREE.Vector3(); let hadGround = false;
const STEP = 1 / 120;
function simulate(dt) {
  acc += dt; let k = 0;
  while (acc >= STEP && k++ < 12) {
    acc -= STEP; const c = attract || bot ? autopilot(ride, attract ? 1.25 : 1) : input.read(!ride.grounded); old.copy(ride.pos); hadGround = ride.grounded && ride.down <= 0; ride.step(STEP, c);
    if (hadGround && ride.grounded && ride.down <= 0 && ride.live && old.distanceToSquared(ride.pos) > 1e-5 && old.distanceToSquared(ride.pos) < 4) { const w = 0.15 + Math.min(0.5, Math.abs(ride.slip) * 0.42 + ride.brake * 0.5); track.a ??= old.clone(); track.w = w; if (track.a.distanceToSquared(ride.pos) > 0.05) { world.trail.stamp(track.a.x, track.a.z, ride.pos.x, ride.pos.z, w, 0.62 + 0.38 * Math.min(1, Math.abs(ride.edge) + 0.3)); track.a.copy(ride.pos); } } else track.a = null;
  }
}
const track = { a: null };
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (!world || mode === 'boot') return; advance(raw); if (!document.hidden) tune(raw);
}
function advance(raw) {
  const paused = mode === 'stop' || mode === 'back'; const dt0 = Math.min(raw, 0.05), dt = paused ? 0 : dt0; T += dt; U.uTime.value = T; spray.begin();
  for (const w of [...tweens]) { w.t += dt0; const t = Math.min(1, w.t / w.sec); w.fn(t); if (t >= 1) { tweens.delete(w); w.done(); } }
  const riding = attract || mode === 'ride' || mode === 'end', F = world.field;
  if (riding && !paused) {
    const float = !attract && !calm && !ride.grounded && ride.airTime > 0.3 && ride.tLand > 0.42 && ride.airTime + ride.tLand > 1.15; slow = damp(slow, float ? 0.66 : attract ? 0.86 : 1, 6, dt); simulate(dt * slow);
    if (attract && ride.s > F.L - 260) home(); if (mode === 'ride') { record(dt * slow); lineT += dt; if (lineT > 0.12) { lineT = 0; if (ride.s > 0 && ride.s < F.L) ride.line.push([ride.pos.x, ride.s]); } dayGoal = smooth(0.02, 1, clamp(ride.s / F.L)); hintT += dt; const h = HINTS[hintStep]; if (h && hintT > 1.2 && (h[3]() || hintT > 9)) { hintStep++; showHint(); } }
    spray.board(ride, dt * slow);
  }
  if (mode === 'end') dayGoal = 1;
  day = damp(day, dayGoal, 1.2, dt); setDay(lerp(day, 0.1, U.uMap.value), sun, hemi); scene.environmentIntensity = lerp(1, 0.35, U.uNight.value);
  world.cells.update(dt); world.props.update(T);
  if (!paused) { rider.place(ride, Math.max(dt * slow, 1e-4)); playGhost(Math.max(dt * slow, 1e-4)); }
  if (attract) { clip += dt; film(cam, ride, F, clip); } else if (mode === 'ride' || mode === 'gate') { if (!paused) chase.update(ride, F, dt * slow); } else if (mode === 'end') lookBack(dt); else if (mode === 'stop') frameStop(dt0);
  cam.updateMatrixWorld();
  const focus = ride.pos; U.uFocus.value.copy(focus).z -= 24; U.uRider.value.copy(focus).y += U.uMap.value > 0.02 ? 1e5 : 0.9; const tx = 132 / 2048; sun.target.position.set(Math.round(focus.x / tx) * tx, Math.round((focus.y - 8) / tx) * tx, Math.round((focus.z - 24) / tx) * tx); sun.position.copy(sun.target.position).addScaledVector(SUN, 200);
  if (mode === 'ride' && !ride.grounded && ride.vel.y < 0 && ride.airTime > 0.45 && ride.airTime + ride.tLand > photo.best + 0.15 && !photo.up) { photo.best = ride.airTime + ride.tLand; photo.up = true; snapHero(); } if (ride.grounded) photo.up = false;
  world.trail.flush(ride.pos.x, ride.pos.z); const aerial = mode === 'graph' || mode === 'rise' || mode === 'blank' || U.uMap.value > 0.02; world.terrain.update(cam.position, aerial); world.trees.update(cam, aerial); world.far.update(aerial); world.rocks.update(cam.position, aerial); spray.flush(); spray.size(renderer.domElement.height, cam.fov);
  const rush = mode === 'ride' && !calm ? clamp((ride.speed - 17) / 14) : 0; post.u.get('uRush').value = damp(post.u.get('uRush').value, rush, paused ? 9 : 4, dt0); if (mode === 'ride') hud(false, dt); sound.tick(ride, paused ? 'pause' : mode === 'end' ? 'finish' : mode, day);
  sun.visible = true; renderer.shadowMap.autoUpdate = !aerial && !paused; post.render(dt0);
}
function tune(dt) { avg = lerp(avg, dt * 1000, 0.05); if (++frames % 45) return; if (avg > 18 && dprK > 0.5) { dprK = Math.max(0.5, dprK * 0.85); resize(); } else if (avg < 11 && dprK < 1) { dprK = Math.min(1, dprK * 1.08); resize(); } }
function resize() { const w = innerWidth, h = innerHeight; if (!w || !h) return; cam.aspect = w / h; cam.updateProjectionMatrix(); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7) * dprK * (params.has('dpr') ? +params.get('dpr') : 1)); renderer.setSize(w, h, false); post.composer.setSize(w, h, false); if (mode === 'graph') { overhead(); labels(); } if (mode === 'end') drawEnd(); }
addEventListener('resize', resize);

// ── controls ────────────────────────────────────────────────
$('go').addEventListener('submit', (e) => { e.preventDefault(); const u = $('user').value.trim().replace(/^@|^https?:\/\/github\.com\//i, '').replace(/\/.*$/, ''); open(u || world.year.user); });
$('gate').addEventListener('click', drop); canvas.addEventListener('pointerdown', () => { if (mode === 'gate' && input.isTouch) drop(); }); if (input.isTouch) $('gate').lastElementChild.textContent = 'Tap to drop in'; $('user').addEventListener('input', () => sound.key()); addEventListener('pointerdown', () => sound.start(), { once: true }); $('again').addEventListener('click', again); $('pause').addEventListener('click', () => pause());
$('other').addEventListener('click', async () => { setMode('fade'); await tween(0.4, (t) => { post.u.get('uVeil').value = t; }); home(); $('user').value = ''; tween(0.6, (t) => { post.u.get('uVeil').value = 1 - t; }); $('user').focus(); });
wireShare({ press: () => sound.press(), save: (name, blobOf) => { sound.shutter(); save(name, blobOf); } });
addEventListener('keydown', (e) => { if (e.target.closest?.('input') || sharing()) return; if (mode === 'gate' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); drop(); } else if (e.repeat) return; else if (e.code === 'Escape' || e.code === 'KeyP') mode === 'stop' ? resume() : pause(); else if (mode === 'stop' && (e.code === 'Space' || e.code === 'Enter') && e.target === document.body) resume(); else if (mode === 'stop' && e.code === 'KeyM') show(stop.view === 'map' ? 'photo' : 'map'); else if (e.code === 'KeyR' && (mode === 'end' || (mode === 'ride' && !ride.done))) again(); else if (e.code === 'KeyM') sound.toggle(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.ctx?.suspend(); } else sound.ctx?.resume(); }); addEventListener('blur', () => { if (!DEBUG) pause(); }); if (!ART) addEventListener('popstate', () => location.reload());

// ── pause: a frozen frame you can walk around, and the year from above ──
const ICON = { map: 'M3 5.5 7.7 3.5l4.6 2 4.7-2v11l-4.7 2-4.6-2-4.7 2zM7.7 3.5v11M12.3 5.5v11', photo: 'M3 6.5h3.2l1.4-2h4.8l1.4 2H17v9.3H3zM12.8 10.9a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 0 1 5.6 0z' };
const stop = { view: 'photo', yaw: 0, pitch: 0.2, dist: 6, gy: 0, gp: 0.2, gd: 6, blend: 1, from: null, zoom: 1, gz: 1, at: 0.5, ga: 0.5, back: null, preset: '' };
const snap = () => ({ p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov });
const SHOTS = { Follow: [0.2, 6.2], Front: [0.1, 4.4, 0.35], Close: [0.02, 3, -0.45], Wide: [0.3, 17, 0.9] };
// Follow sits behind the direction of travel; the others face the rider's chest, however far they have spun
function aim(n) { const [pitch, dist, turn] = SHOTS[n]; let a = 0; if (turn !== undefined) { rider.body.getWorldDirection(v); a = Math.atan2(-v.x, v.z) + turn - stop.base; } stop.gy = stop.yaw + Math.atan2(Math.sin(a - stop.yaw), Math.cos(a - stop.yaw)); stop.gp = pitch; stop.gd = dist; }
function pause() { if (mode !== 'ride' || ride.done) return; input.k.clear(); stop.back = snap(); setMode('stop'); $('s-sound').setAttribute('aria-pressed', String(!sound.muted)); const o = v.copy(cam.position).sub(ride.pos); stop.base = Math.atan2(chase.dir.x, -chase.dir.z); stop.dist = stop.gd = o.length(); stop.yaw = stop.gy = 0; stop.pitch = stop.gp = Math.asin(clamp(o.y / o.length(), -1, 1)); show('photo'); stop.preset = 'Follow'; segments(); $('s-go').focus({ preventScroll: true }); }
function show(view) {
  stop.view = view; stop.from = snap(); stop.blend = 0; const map = view === 'map'; $('s-title').textContent = map ? 'Year map' : 'Paused'; $('s-swap').lastElementChild.textContent = map ? 'Photo' : 'Year map'; $('s-swap').querySelector('path').setAttribute('d', ICON[map ? 'photo' : 'map']); $('s-swap').setAttribute('aria-label', map ? 'Photo' : 'Year map');
  $('s-sub').textContent = `@${world.year.user}`; stop.pick = null; U.uPick.value.set(-9, -9); if (map) { stop.zoom = stop.gz = 1; stop.at = stop.ga = 0.5; stop.preset = 'Year'; } else stop.preset = ''; segments(); caption(); sound.swish(map ? 260 : 1500, map ? 1500 : 260, 0.8, 0.16);
}
function streak() { let best = [0, 0], run = 0; world.year.cells.forEach((c, i) => { if (!c) return; run = c.level ? run + 1 : 0; if (run > best[0]) best = [run, i]; }); return best; }
function segments() {
  const Y = world.year, map = stop.view === 'map', names = map ? ['Year', 'You', 'Best day', 'Streak'] : Object.keys(SHOTS);
  $('s-seg').replaceChildren(...names.map((n) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.setAttribute('aria-pressed', String(stop.preset === n)); b.onclick = () => { stop.preset = n; sound.press(); if (map) { const top = Y.cells.reduce((m, c) => (c && c.count > (m?.count ?? 0) ? c : m), null), st = streak(); stop.gz = n === 'Year' ? 1 : n === 'Streak' ? 2.6 : 3.4; stop.ga = n === 'Year' ? 0.5 : n === 'You' ? clamp(ride.s / world.field.L) : n === 'Best day' ? ((top?.week ?? 0) + 0.5) / Y.weeks : (st[1] / 7 - st[0] / 14) / Y.weeks; stop.pick = n === 'Best day' ? top : null; stop.note = n === 'Streak' ? st[0] ? [`${st[0]} day${st[0] > 1 ? 's' : ''} in a row`, `Ending ${nice(Y.cells[st[1]].date)}`] : ['No streak yet', 'A year of open powder'] : null; pickCell(); } else aim(n); segments(); caption(); }; return b; }));
}
const pickCell = () => { const c = stop.pick; U.uPick.value.set(c ? c.week + 0.5 : -9, c ? c.dow + 0.5 : -9); };
function caption() { const c = stop.pick ?? world.field.at(ride.pos.x, ride.s), map = stop.view === 'map'; const t = map && stop.note ? stop.note : map ? [c ? nice(c.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Off the chart', c ? amount(c, world.year) : ''] : [`${clock(ride.time)}, ${Math.round(ride.speed * 3.6)} km/h`, input.isTouch ? 'Drag to look around' : 'Drag to look around, scroll to zoom']; $('s-a').textContent = t[0]; $('s-b').textContent = t[1]; }
const gp = new THREE.Vector3(), gl = new THREE.Vector3(), gq = new THREE.Quaternion(), gm = new THREE.Matrix4(), plan = { n: new THREE.Vector3(), t: new THREE.Vector3(), len: 1 };
function planFrame() { const F = world.field, a = F.height(0, 0), b = F.height(0, F.L), d = Math.hypot(F.L, a - b); plan.len = d; plan.t.set(0, (b - a) / d, -F.L / d); plan.n.set(0, F.L / d, (b - a) / d); }
function frameStop(dt) {
  const F = world.field, map = stop.view === 'map', k = 1 - Math.exp(-7 * dt); let fov, near = 0.3; stop.blend = Math.min(1, stop.blend + dt / (calm ? 0.01 : map ? 1.5 : 0.9)); const e = stop.blend < 0.5 ? 4 * stop.blend ** 3 : 1 - (-2 * stop.blend + 2) ** 3 / 2;
  if (map) {
    planFrame(); stop.zoom += (stop.gz - stop.zoom) * k; stop.at += (stop.ga - stop.at) * k; fov = 16; const tall = cam.aspect < 0.8, h = Math.tan((fov * Math.PI) / 360) * 2, D = (plan.len / 0.86 / (tall ? h * 0.66 : h * cam.aspect)) / stop.zoom, c = clamp(stop.at) * F.L; gl.set(0, lerp(F.height(0, 0), F.height(0, F.L), c / F.L), -c); gp.copy(gl).addScaledVector(plan.n, D); gm.lookAt(gp, gl, tall ? v.copy(plan.t).negate() : v.set(-1, 0, 0)); gq.setFromRotationMatrix(gm); near = 12;
  } else {
    stop.yaw += (stop.gy - stop.yaw) * k; stop.pitch += (stop.gp - stop.pitch) * k; stop.dist += (stop.gd - stop.dist) * k; const a = stop.base + stop.yaw, c = Math.cos(stop.pitch); gl.copy(ride.pos); gl.y += 0.8; gp.set(gl.x - Math.sin(a) * c * stop.dist, gl.y + Math.sin(stop.pitch) * stop.dist, gl.z + Math.cos(a) * c * stop.dist); gp.y = Math.max(gp.y, F.height(gp.x, -gp.z) + 0.35); gm.lookAt(gp, gl, v.set(0, 1, 0)); gq.setFromRotationMatrix(gm); fov = 42 * (cam.aspect < 0.8 ? 1.3 : 1);
  }
  const f = stop.from; cam.position.lerpVectors(f.p, gp, e); cam.quaternion.slerpQuaternions(f.q, gq, e); cam.fov = lerp(f.fov, fov, e); cam.near = map ? lerp(0.3, near, smooth(0.5, 1, e)) : 0.3; cam.updateProjectionMatrix(); U.uMap.value = damp(U.uMap.value, map ? 1 : 0, 5, dt); U.uDensity.value = lerp(0.000115, 0.000012, U.uMap.value); cam.updateMatrixWorld(); drawPlan(map ? smooth(0.75, 1, e) : 0);
}
let planOn = false;
function drawPlan(a) { // the line you rode, the way ahead and the months, over the live mountain
  if (!a && !planOn) return; planOn = a > 0; const g = fit($('plan'), innerWidth, innerHeight); if (!a) return; const F = world.field, P = (x, s) => { v.set(x, F.height(x, s) + 1, -s).project(cam); return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight]; };
  g.globalAlpha = a; g.lineCap = g.lineJoin = 'round'; const path = (pts, w, c) => { g.beginPath(); for (const p of pts) g.lineTo(...P(...p)); g.lineWidth = w; g.strokeStyle = c; g.stroke(); }, rest = []; for (let s = Math.max(0, ride.s); s < F.L; s += 12) rest.push([F.pisteX(s), s]);
  const done = [...ride.line, [ride.pos.x, clamp(ride.s, 0, F.L)]]; path(rest, 6, 'rgb(16 32 40 / .3)'); path(rest, 3, '#fff'); path(done, 8, 'rgb(16 32 40 / .3)'); path(done, 5, '#ff5a1c');
  const [hx, hy] = P(ride.pos.x, clamp(ride.s, 0, F.L)); g.beginPath(); g.arc(hx, hy, 9, 0, 7); g.fillStyle = '#ff5a1c'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke();
  g.font = '600 14px "Archivo Variable"'; g.textBaseline = 'middle'; g.textAlign = 'center'; const tall = cam.aspect < 0.8; for (const m of world.year.months) { const [x, y] = P(tall ? 119 : -119, m.s), t = nice(m.date, { month: 'short' }), w = g.measureText(t).width + 16, cx = tall ? Math.max(w / 2 + 6, x - w / 2 - 8) : x + w / 2, cy = tall ? y : y - 22; g.fillStyle = 'rgb(16 32 31 / .84)'; g.beginPath(); g.roundRect(cx - w / 2, cy - 13, w, 26, 8); g.fill(); g.fillStyle = '#fff'; g.fillText(t, cx, cy + 1); } g.globalAlpha = 1;
}
let drag = null; const ray = new THREE.Raycaster(), pt = new THREE.Vector2(), pinch = new Map();
canvas.addEventListener('pointerdown', (e) => { if (mode !== 'stop') return; canvas.setPointerCapture(e.pointerId); pinch.set(e.pointerId, [e.clientX, e.clientY]); drag = [e.clientX, e.clientY]; });
canvas.addEventListener('pointermove', (e) => {
  if (mode !== 'stop') return; const map = stop.view === 'map';
  if (pinch.size === 2 && pinch.has(e.pointerId)) { const gap = () => { const [a, b] = [...pinch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, was = gap(); pinch.set(e.pointerId, [e.clientX, e.clientY]); zoomBy(was / Math.max(1, gap())); return; }
  if (drag && pinch.has(e.pointerId)) { const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY]; pinch.set(e.pointerId, drag); if (map) stop.ga = clamp(stop.ga - (cam.aspect < 0.8 ? dy / innerHeight : dx / innerWidth) / 0.86 / stop.gz); else { stop.gy += dx * 0.0062; stop.gp = clamp(stop.gp + dy * 0.0045, -0.12, 1.35); } if (stop.preset && Math.abs(dx) + Math.abs(dy) > 1) { stop.preset = ''; segments(); } if (!map) return; }
  if (map) { pt.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(pt, cam); const o = ray.ray, F = world.field; let t = (F.height(0, F.L / 2) - o.origin.y) / o.direction.y; for (let i = 0; i < 8; i++) { const x = o.origin.x + o.direction.x * t, z = o.origin.z + o.direction.z * t; t = (F.height(x, -z) - o.origin.y) / o.direction.y; } const c = F.at(o.origin.x + o.direction.x * t, -(o.origin.z + o.direction.z * t)); if (c !== stop.pick) { stop.pick = c; stop.note = null; pickCell(); caption(); if (c) sound.key(); } }
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { pinch.delete(e.pointerId); drag = null; });
const zoomBy = (k) => { if (stop.view === 'map') stop.gz = clamp(stop.gz / k, 1, 9); else stop.gd = clamp(stop.gd * k, 1.9, 40); };
addEventListener('wheel', (e) => { if (mode === 'stop') { e.preventDefault(); zoomBy(Math.exp(clamp(e.deltaY, -80, 80) * 0.004)); } }, { passive: false });
function clearStop() { U.uMap.value = 0; U.uDensity.value = 0.000115; U.uPick.value.set(-9, -9); cam.near = 0.3; drawPlan(0); }
async function resume() { if (mode !== 'stop') return; sound.press(); setMode('back'); const f = snap(), m0 = U.uMap.value; await tween(stop.view === 'map' ? 1.1 : 0.55, (t) => { const e = t * t * (3 - 2 * t); cam.position.lerpVectors(f.p, stop.back.p, e); cam.quaternion.slerpQuaternions(f.q, stop.back.q, e); cam.fov = lerp(f.fov, stop.back.fov, e); cam.near = 0.3; U.uMap.value = m0 * (1 - e); U.uDensity.value = lerp(0.000115, 0.000012, U.uMap.value); cam.updateProjectionMatrix(); drawPlan(stop.view === 'map' ? 1 - smooth(0, 0.3, t) : 0); }); clearStop(); canvas.focus({ preventScroll: true }); setMode('ride'); slow = 0.12; }
async function save(name, blobOf) { post.render(0); const blob = await blobOf(); if (ART) { try { await files?.save({ filename: name, data: blob }); } catch { /* declined */ } return; } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
$('s-go').addEventListener('click', resume); $('s-swap').addEventListener('click', () => show(stop.view === 'map' ? 'photo' : 'map')); $('s-again').addEventListener('click', () => { clearStop(); again(); }); $('s-home').addEventListener('click', () => { clearStop(); $('other').click(); });
$('s-sound').addEventListener('click', () => $('s-sound').setAttribute('aria-pressed', String(!sound.toggle())));
$('s-save').addEventListener('click', () => { sound.shutter(); save(`fall-line-${stop.view}.png`, () => { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; const g = c.getContext('2d'); g.drawImage(canvas, 0, 0); if (stop.view === 'map') g.drawImage($('plan'), 0, 0, c.width, c.height); return new Promise((ok) => c.toBlob(ok, 'image/png')); }); });

// ── in a Claude artifact: famous years, or your own from the clipboard ──
let files = null, wanted = '';
function bring(name) { wanted = name ?? ''; $('home').classList.toggle('bring', !!name); if (!name) return; $('b-user').textContent = `@${name}`; $('b-link').href = `https://github.com/${encodeURIComponent(name)}`; $('b-link').textContent = `github.com/${name}`; $('b-note').textContent = ''; $('b-paste').value = ''; $('b-link').focus({ preventScroll: true }); }
if (ART) {
  document.body.classList.add('art'); const mac = /Mac|iP/.test(navigator.platform); for (const k of document.querySelectorAll('#b-steps .mod')) k.textContent = mac ? '\u2318' : 'Ctrl';
  $('famous').append(...FAMOUS.map((n) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = '@' + n; b.onclick = () => open(n); return b; }));
  $('b-back').onclick = () => { bring(); $('user').focus({ preventScroll: true }); };
  addEventListener('paste', (e) => { if (mode !== 'home') return; const html = e.clipboardData?.getData('text/html') ?? '', got = fromPaste(html, e.clipboardData?.getData('text/plain') ?? '', wanted); if (got) { e.preventDefault(); open(got.user, got); } else if (wanted) { e.preventDefault(); $('b-note').textContent = 'No graph in that copy. Select the whole profile page, then copy again'; } });
  (async () => { files = await window.claude?.use?.('downloads').catch(() => null) ?? null; document.body.classList.toggle('nosave', !files); })(); document.body.classList.add('nosave');
}

(async () => {
  let lt = performance.now(); const spin = () => { const n = performance.now(); drawLoad(Math.min(0.05, (n - lt) / 1000)); lt = n; requestAnimationFrame(spin); }; spin(); loading(0.35, ''); resize(); setDay(0.3, sun, hemi); envFromSky(); await document.fonts.load('700 40px "Archivo Variable"').catch(() => {}); loading(0.8); await Promise.all([loadRider(), loadBranch(), loadRock(), loadRange()]); loading(1); await wait(420); await enter(sample); const deep = decodeURIComponent(ART ? location.hash.slice(1) : location.pathname.slice(1).split('/')[0]);
  post.u.get('uVeil').value = 1; home(); requestAnimationFrame(frame); tween(0.9, (t) => { post.u.get('uVeil').value = 1 - t; }); if (deep && (!ART || bundled(deep))) { $('user').value = deep; open(deep); }
  if (DEBUG) window.fl = { sound, pause, resume, show, stop, get ride() { return ride; }, get world() { return world; }, get mode() { return mode; }, get avg() { return avg; }, advance, cam, U, renderer, home, toGate, drop, results, chase, setBot(b) { bot = b; }, setDay(d) { day = dayGoal = d; } };
})();
