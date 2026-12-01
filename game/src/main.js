// VOID HARVEST entry point: fixed-timestep loop, state transitions and the
// deterministic screenshot scenes (?shot=title|play|boss|over&seed=N).
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { makeRng, seedFromUrl } from './rng.js';
import { VIEW, World } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(location.search);
const shot = (params.get('shot') || params.get('scene') || '').toLowerCase();
const seed = seedFromUrl();
const rng = makeRng(seed);
const sound = new SoundBank();
const world = new World(rng, sound);
const input = new Input(canvas, VIEW);
const renderer = new Renderer(ctx);

const STEP = 1 / 60;
let last = performance.now();
let acc = 0;
let elapsed = 0;
let announced = '';

function announce(text) {
  if (text === announced) return;
  announced = text;
  status.textContent = text;
}

function scriptedPilot(tick) {
  // A simple deterministic pilot for screenshot scenes: orbit the arena centre,
  // aim at the nearest hostile and keep firing.
  const p = world.player;
  const cx = VIEW.w / 2, cy = VIEW.h / 2 + 30;
  const orbit = tick * 0.011;
  const tx = cx + Math.cos(orbit) * 230, ty = cy + Math.sin(orbit) * 130;
  let ax = tx - p.x, ay = ty - p.y;
  const len = Math.hypot(ax, ay) || 1; ax /= len; ay /= len;
  let aim = { x: p.x + Math.cos(p.angle) * 200, y: p.y + Math.sin(p.angle) * 200 };
  let best = Infinity;
  for (const e of world.enemies) {
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < best) { best = d; aim = { x: e.x + e.vx * 0.12, y: e.y + e.vy * 0.12 }; }
  }
  return { axis: { x: ax, y: ay }, aim, firing: true, dash: tick % 240 === 200 };
}

function runTicks(n, pilot = true) {
  for (let i = 0; i < n; i++) world.update(STEP, input, pilot ? scriptedPilot(world.tick) : null);
}

function placeEnemy(kind, x, y) {
  const e = world.makeEnemy(kind);
  e.x = x; e.y = y;
  world.enemies.push(e);
  return e;
}
function clearFlashes() { for (const e of world.enemies) e.flash = 0; }

function setupShot(name) {
  sound.muted = true;
  if (name === 'title' || name === 'start') {
    world.state = 'title';
    runTicks(40, false);
    world.decor.forEach((e, i) => { if (e.y > 450) e.y = 170 + i * 26; });
    return;
  }
  world.startGame();
  if (name === 'play') {
    world.wave = 2;
    world.enemies = [];
    world.spawnQueue = [];
    world.score = 12400; world.kills = 18; world.cores = 9;
    world.combo = 16; world.comboTimer = 3; world.multiplier = 4;
    world.player.weapon = 1; world.player.x = 520; world.player.y = 400;
    placeEnemy('drifter', 780, 290);
    placeEnemy('drifter', 850, 470);
    placeEnemy('weaver', 700, 200);
    placeEnemy('spitter', 950, 350);
    placeEnemy('splitter', 880, 560);
    placeEnemy('drifter', 300, 250);
    placeEnemy('weaver', 250, 500);
    placeEnemy('spitter', 1030, 210);
    placeEnemy('mini', 640, 540);
    placeEnemy('mini', 680, 560);
    world.pickups.push(
      { kind: 'core', x: 620, y: 320, vx: 0, vy: 0, t: 1, life: 11 },
      { kind: 'core', x: 665, y: 470, vx: 0, vy: 0, t: 2, life: 11 },
      { kind: 'shield', x: 430, y: 290, vx: 0, vy: 0, t: 1.4, life: 11 },
      { kind: 'weapon', x: 790, y: 400, vx: 0, vy: 0, t: 0.6, life: 11 },
    );
    runTicks(65);
    placeEnemy('weaver', 430, 180);
    placeEnemy('drifter', 190, 430);
    placeEnemy('drifter', 1050, 540);
    world.foeBullets.push(
      { x: 900, y: 330, vx: -240, vy: 40, r: 5, life: 3 },
      { x: 860, y: 380, vx: -240, vy: 10, r: 5, life: 3 },
      { x: 980, y: 250, vx: -200, vy: 90, r: 5, life: 3 },
    );
    world.burst(760, 300, '#ff5df2', 18, 280, 0.6, 4);
    world.burst(360, 520, '#5df2ff', 12, 220, 0.5, 3);
    clearFlashes();
    world.bannerTimer = 0;
    return;
  }
  if (name === 'boss') {
    world.wave = 5;
    world.enemies = [];
    world.spawnQueue = [];
    world.score = 48250; world.kills = 74; world.cores = 31;
    world.combo = 31; world.comboTimer = 3; world.multiplier = 7;
    world.player.weapon = 2; world.player.hull = 2; world.player.shield = 1;
    world.player.x = 400; world.player.y = 430;
    const boss = placeEnemy('boss', 920, 360); boss.hp = Math.floor(boss.maxHp * 0.62);
    world.boss = boss;
    placeEnemy('drifter', 750, 230);
    placeEnemy('weaver', 790, 510);
    placeEnemy('spitter', 1030, 180);
    placeEnemy('drifter', 670, 380);
    world.pickups.push(
      { kind: 'core', x: 540, y: 530, vx: 0, vy: 0, t: 1, life: 11 },
      { kind: 'core', x: 620, y: 250, vx: 0, vy: 0, t: 2, life: 11 },
      { kind: 'repair', x: 480, y: 300, vx: 0, vy: 0, t: 0.5, life: 11 },
    );
    runTicks(70);
    boss.burstCd = 0;
    runTicks(16);
    placeEnemy('drifter', 760, 560);
    placeEnemy('weaver', 300, 220);
    world.burst(820, 300, '#ffb84d', 14, 260, 0.55, 4);
    clearFlashes();
    world.banner = 'WAVE 5 — DREADNOUGHT'; world.bannerTimer = 1.4;
    return;
  }
  if (name === 'over' || name === 'end') {
    world.wave = 7;
    world.score = 67900; world.kills = 112; world.cores = 44;
    world.player.weapon = 3;
    for (const kind of ['drifter', 'spitter', 'weaver', 'splitter', 'drifter']) { const e = world.makeEnemy(kind); world.enemies.push(e); }
    runTicks(90);
    world.player.invuln = 0; world.player.shield = 0; world.player.hull = 1;
    world.hurtPlayer();
    runTicks(26, false);
    return;
  }
}

if (shot) setupShot(shot);

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  elapsed += dt;

  if (!shot) {
    if (input.takePressed('m')) { sound.unlock(); announce(sound.toggleMute() ? 'Sound muted' : 'Sound on'); }
    if (world.state === 'title') {
      if (input.takePressed('enter') || input.takeClick()) { sound.unlock(); world.startGame(); announce('Wave 1. Survive.'); }
    } else if (world.state === 'playing') {
      if (input.takePressed('p') || input.takePressed('escape')) { world.state = 'paused'; announce('Paused'); }
      if (input.takeClick()) sound.unlock();
    } else if (world.state === 'paused') {
      if (input.takePressed('p') || input.takePressed('escape') || input.takePressed('enter')) { world.state = 'playing'; announce('Resumed'); }
    } else if (world.state === 'over') {
      if (input.takePressed('r') || input.takePressed('enter') || input.takeClick()) { sound.unlock(); world.startGame(); announce('Wave 1. Survive.'); }
    }
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 5) {
      world.update(STEP, input);
      acc -= STEP; guard++;
    }
    if (guard === 5) acc = 0;
    input.endFrame();
    if (world.state === 'playing') announce(`Score ${world.score}. Wave ${world.wave}. Hull ${world.player.hull}.`);
  } else {
    // Screenshot scenes hold their composed state; only the clock advances so
    // twinkles and title blinking stay alive in the render.
    world.updateFx(STEP);
    for (const s of world.stars) s.tw += STEP * 2;
  }

  renderer.draw(world, elapsed);
  window.__voidHarvestReady = true;
}

window.__voidHarvest = {
  snapshot: () => world.snapshot(),
  start: () => { sound.unlock(); world.startGame(); },
  world,
};
requestAnimationFrame(frame);
