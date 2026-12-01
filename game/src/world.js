// VOID HARVEST simulation: entities, waves, combat and scoring. Pure logic —
// rendering and audio live in their own modules and only read this state.
export const VIEW = { w: 1280, h: 720 };
export const ARENA = { x: 36, y: 84, w: VIEW.w - 72, h: VIEW.h - 120 };

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist2 = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; };

export const WEAPONS = [
  { name: 'PULSE GUN', rate: 7, pellets: 1, spread: 0.03, damage: 1, pierce: 0, speed: 760 },
  { name: 'TWIN REAPER', rate: 8, pellets: 2, spread: 0.09, damage: 1, pierce: 0, speed: 780 },
  { name: 'TRIAD LANCE', rate: 8, pellets: 3, spread: 0.16, damage: 1, pierce: 1, speed: 800 },
  { name: 'VOID RAIL', rate: 10, pellets: 4, spread: 0.2, damage: 2, pierce: 2, speed: 860 },
];

export class World {
  constructor(rng, sound) {
    this.rng = rng;
    this.sound = sound;
    this.reset();
  }

  reset() {
    this.state = 'title'; // title | playing | paused | over
    this.tick = 0;
    this.score = 0;
    this.best = 0;
    try { this.best = Number(localStorage.getItem('void-harvest-best') || 0) || 0; } catch { this.best = 0; }
    this.wave = 0;
    this.kills = 0;
    this.cores = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.banner = '';
    this.bannerTimer = 0;
    this.shake = 0;
    this.flash = 0;
    this.bullets = [];
    this.foeBullets = [];
    this.enemies = [];
    this.pickups = [];
    this.particles = [];
    this.rings = [];
    this.floaters = [];
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.betweenTimer = 0;
    this.boss = null;
    this.player = {
      x: VIEW.w / 2, y: VIEW.h / 2 + 60, vx: 0, vy: 0, r: 16,
      angle: -Math.PI / 2, hull: 3, maxHull: 5, shield: 0, invuln: 0,
      weapon: 0, fireCd: 0, dashCd: 0, dashTime: 0, thrust: 0, alive: true,
    };
    this.stars = Array.from({ length: 170 }, () => ({
      x: this.rng.range(0, VIEW.w), y: this.rng.range(0, VIEW.h),
      z: this.rng.range(0.25, 1), tw: this.rng.range(0, TAU),
    }));
    this.decor = [];
    for (let i = 0; i < 9; i++) this.decor.push(this.makeEnemy(this.rng.pick(['drifter', 'weaver', 'spitter']), true));
  }

  startGame() {
    const best = this.best;
    this.reset();
    this.best = best;
    this.state = 'playing';
    this.nextWave();
  }

  nextWave() {
    this.wave++;
    const w = this.wave;
    this.banner = w % 5 === 0 ? `WAVE ${w} — DREADNOUGHT` : `WAVE ${w}`;
    this.bannerTimer = 2.2;
    if (w % 5 === 0) {
      this.sound.bossAlarm();
      this.spawnQueue = [{ kind: 'boss', delay: 1.2 }];
      const minions = 2 + Math.floor(w / 5);
      for (let i = 0; i < minions; i++) this.spawnQueue.push({ kind: 'drifter', delay: 3 + i * 2.5 });
    } else {
      this.sound.waveHorn();
      const budget = 5 + w * 3;
      this.spawnQueue = [];
      for (let i = 0; i < budget; i++) {
        let kind = 'drifter';
        const roll = this.rng.next();
        if (w >= 2 && roll < 0.22) kind = 'weaver';
        else if (w >= 3 && roll < 0.4) kind = 'spitter';
        else if (w >= 4 && roll < 0.52) kind = 'splitter';
        this.spawnQueue.push({ kind, delay: i * Math.max(0.35, 1.1 - w * 0.06) });
      }
    }
    this.spawnTimer = 0;
    this.betweenTimer = 0;
  }

  makeEnemy(kind, decor = false) {
    const edge = this.rng.int(0, 3);
    let x = VIEW.w / 2, y = VIEW.h / 2;
    if (edge === 0) { x = this.rng.range(ARENA.x, ARENA.x + ARENA.w); y = ARENA.y - 20; }
    if (edge === 1) { x = this.rng.range(ARENA.x, ARENA.x + ARENA.w); y = ARENA.y + ARENA.h + 20; }
    if (edge === 2) { x = ARENA.x - 20; y = this.rng.range(ARENA.y, ARENA.y + ARENA.h); }
    if (edge === 3) { x = ARENA.x + ARENA.w + 20; y = this.rng.range(ARENA.y, ARENA.y + ARENA.h); }
    if (decor) { x = this.rng.range(80, VIEW.w - 80); y = this.rng.range(120, VIEW.h - 80); }
    const w = Math.max(1, this.wave);
    const base = { kind, x, y, vx: 0, vy: 0, angle: this.rng.angle(), t: this.rng.range(0, 10), fireCd: this.rng.range(1, 2.4), flash: 0, decor };
    if (kind === 'drifter') return { ...base, r: 17, hp: 2 + Math.floor(w / 3), maxHp: 2 + Math.floor(w / 3), speed: 118 + w * 6, score: 100 };
    if (kind === 'weaver') return { ...base, r: 15, hp: 2, maxHp: 2, speed: 165 + w * 5, score: 150 };
    if (kind === 'spitter') return { ...base, r: 18, hp: 4 + Math.floor(w / 2), maxHp: 4 + Math.floor(w / 2), speed: 92, score: 200 };
    if (kind === 'splitter') return { ...base, r: 22, hp: 5, maxHp: 5, speed: 84, score: 200 };
    if (kind === 'mini') return { ...base, r: 11, hp: 1, maxHp: 1, speed: 210, score: 60 };
    // boss
    const hp = 90 + w * 14;
    return { ...base, x: VIEW.w - 240, y: VIEW.h / 2, r: 58, hp, maxHp: hp, speed: 46, score: 5000, phase: 0, burstCd: 2.2, summonCd: 6 };
  }

  burst(x, y, color, n = 16, speed = 260, life = 0.6, size = 3) {
    for (let i = 0; i < n; i++) {
      const a = this.rng.angle(), s = this.rng.range(speed * 0.25, speed);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: this.rng.range(life * 0.4, life), maxLife: life, color, size: this.rng.range(1.5, size + 1.5) });
    }
  }

  ring(x, y, color, maxR = 90) { this.rings.push({ x, y, r: 6, maxR, life: 0.45, maxLife: 0.45, color }); }
  floatText(x, y, text, color = '#aef7ff', size = 17) { this.floaters.push({ x, y, text, color, size, life: 1.1, maxLife: 1.1 }); }

  addScore(base, x, y, label) {
    const gained = Math.round(base * this.multiplier);
    this.score += gained;
    if (label) this.floatText(x, y - 14, `${label} +${gained}`, '#ffe97a', 16);
    return gained;
  }

  dropPickup(x, y) {
    const roll = this.rng.next();
    let kind = 'core';
    if (roll < 0.06) kind = 'repair';
    else if (roll < 0.14) kind = 'shield';
    else if (roll < 0.24) kind = 'weapon';
    this.pickups.push({ kind, x, y, vx: this.rng.range(-30, 30), vy: this.rng.range(-30, 30), t: 0, life: 11 });
  }

  killEnemy(e) {
    this.kills++;
    this.combo++;
    this.comboTimer = 3;
    this.multiplier = clamp(1 + Math.floor(this.combo / 5), 1, 9);
    const color = e.kind === 'boss' ? '#ff5df2' : e.kind === 'spitter' ? '#ffb84d' : '#5df2ff';
    this.burst(e.x, e.y, color, e.kind === 'boss' ? 90 : 20, e.kind === 'boss' ? 420 : 280, 0.7, 4);
    this.ring(e.x, e.y, color, e.kind === 'boss' ? 220 : 80);
    this.sound.explosion(e.kind === 'boss');
    this.shake = Math.min(16, this.shake + (e.kind === 'boss' ? 14 : 4));
    this.addScore(e.score, e.x, e.y, e.kind === 'boss' ? 'DREADNOUGHT DOWN' : '');
    if (e.kind === 'splitter') {
      for (let i = 0; i < 2; i++) { const m = this.makeEnemy('mini'); m.x = e.x + this.rng.range(-14, 14); m.y = e.y + this.rng.range(-14, 14); this.enemies.push(m); }
    }
    if (e.kind === 'boss') {
      this.boss = null;
      this.flash = 0.35;
      for (let i = 0; i < 5; i++) this.dropPickup(e.x + this.rng.range(-50, 50), e.y + this.rng.range(-40, 40));
      this.floatText(VIEW.w / 2, 180, 'DREADNOUGHT DESTROYED', '#ff5df2', 30);
    } else if (this.rng.chance(0.55)) this.dropPickup(e.x, e.y);
  }

  hurtPlayer() {
    const p = this.player;
    if (!p.alive || p.invuln > 0 || p.dashTime > 0) return;
    if (p.shield > 0) {
      p.shield = 0; p.invuln = 1.2;
      this.ring(p.x, p.y, '#7dffb0', 70);
      this.floatText(p.x, p.y - 30, 'SHIELD DOWN', '#7dffb0', 16);
      this.sound.shieldUp();
      return;
    }
    p.hull--;
    p.invuln = 1.6;
    this.combo = 0; this.multiplier = 1; this.comboTimer = 0;
    this.shake = Math.min(18, this.shake + 10);
    this.flash = 0.25;
    this.burst(p.x, p.y, '#ff6b6b', 26, 320, 0.7, 4);
    this.sound.hurt();
    if (p.hull <= 0) this.gameOver();
    else this.floatText(p.x, p.y - 30, 'HULL BREACH', '#ff6b6b', 17);
  }

  gameOver() {
    const p = this.player;
    p.alive = false;
    this.state = 'over';
    this.burst(p.x, p.y, '#aef7ff', 90, 460, 1.1, 5);
    this.ring(p.x, p.y, '#ffffff', 260);
    this.shake = 18;
    this.sound.explosion(true);
    this.sound.gameOver();
    if (this.score > this.best) {
      this.best = this.score;
      try { localStorage.setItem('void-harvest-best', String(this.best)); } catch { /* storage unavailable */ }
    }
  }

  update(dt, input, scripted = null) {
    this.tick++;
    this.shake = Math.max(0, this.shake - dt * 34);
    this.flash = Math.max(0, this.flash - dt);
    this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    for (const s of this.stars) { s.tw += dt * 2; s.y += dt * 6 * s.z; if (s.y > VIEW.h + 2) { s.y = -2; s.x = this.rng.range(0, VIEW.w); } }
    this.updateFx(dt);

    if (this.state === 'title') {
      for (const e of this.decor) { e.t += dt; e.x += Math.cos(e.angle) * 22 * dt; e.y += Math.sin(e.angle) * 22 * dt; e.angle += dt * 0.25; if (e.x < 40 || e.x > VIEW.w - 40) e.angle = Math.PI - e.angle; if (e.y < 110 || e.y > VIEW.h - 40) e.angle = -e.angle; }
      return;
    }
    if (this.state !== 'playing') return;

    const p = this.player;
    const axis = scripted ? scripted.axis : input.axis();
    const aim = scripted ? scripted.aim : { x: input.mouse.x, y: input.mouse.y };
    const firing = scripted ? scripted.firing : input.firing();
    const wantDash = scripted ? scripted.dash : input.dashing();

    p.angle = Math.atan2(aim.y - p.y, aim.x - p.x);
    const accel = 1500, maxSpeed = 330;
    p.vx += axis.x * accel * dt; p.vy += axis.y * accel * dt;
    p.vx *= Math.pow(0.0018, dt); p.vy *= Math.pow(0.0018, dt);
    const spd = Math.hypot(p.vx, p.vy);
    if (spd > maxSpeed) { p.vx = p.vx / spd * maxSpeed; p.vy = p.vy / spd * maxSpeed; }
    p.thrust = clamp(spd / maxSpeed, 0, 1);

    p.dashCd = Math.max(0, p.dashCd - dt);
    p.dashTime = Math.max(0, p.dashTime - dt);
    if (wantDash && p.dashCd <= 0 && (axis.x !== 0 || axis.y !== 0)) {
      p.dashTime = 0.18; p.dashCd = 1.6; p.invuln = Math.max(p.invuln, 0.22);
      p.vx += axis.x * 620; p.vy += axis.y * 620;
      this.sound.dash();
      this.ring(p.x, p.y, '#5df2ff', 56);
    }
    p.x = clamp(p.x + p.vx * dt, ARENA.x + p.r, ARENA.x + ARENA.w - p.r);
    p.y = clamp(p.y + p.vy * dt, ARENA.y + p.r, ARENA.y + ARENA.h - p.r);
    p.invuln = Math.max(0, p.invuln - dt);
    p.fireCd = Math.max(0, p.fireCd - dt);
    if (p.thrust > 0.25 && this.rng.chance(0.6)) {
      this.particles.push({ x: p.x - Math.cos(p.angle) * 16, y: p.y - Math.sin(p.angle) * 16, vx: -p.vx * 0.25 + this.rng.range(-24, 24), vy: -p.vy * 0.25 + this.rng.range(-24, 24), life: 0.35, maxLife: 0.35, color: '#ffb84d', size: 2.6 });
    }

    if (firing && p.fireCd <= 0 && p.alive) {
      const w = WEAPONS[p.weapon];
      p.fireCd = 1 / w.rate;
      for (let i = 0; i < w.pellets; i++) {
        const off = w.pellets === 1 ? 0 : (i / (w.pellets - 1) - 0.5) * w.spread * 2;
        const a = p.angle + off + this.rng.range(-0.012, 0.012);
        this.bullets.push({ x: p.x + Math.cos(a) * 20, y: p.y + Math.sin(a) * 20, vx: Math.cos(a) * w.speed + p.vx * 0.25, vy: Math.sin(a) * w.speed + p.vy * 0.25, r: 4, damage: w.damage, pierce: w.pierce, life: 1.1 });
      }
      this.sound.shoot();
    }

    // Spawning
    this.spawnTimer += dt;
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].delay <= this.spawnTimer) {
      const job = this.spawnQueue.shift();
      const e = this.makeEnemy(job.kind);
      this.enemies.push(e);
      if (job.kind === 'boss') this.boss = e;
      this.ring(e.x, e.y, '#ff5df2', 60);
    }
    if (this.spawnQueue.length === 0 && this.enemies.length === 0 && p.alive) {
      this.betweenTimer += dt;
      if (this.betweenTimer > 1.6) this.nextWave();
    } else this.betweenTimer = 0;

    // Combo decay
    if (this.comboTimer > 0) { this.comboTimer -= dt; if (this.comboTimer <= 0) { this.combo = 0; this.multiplier = 1; } }

    this.updateEnemies(dt);
    this.updateBullets(dt);
    this.updatePickups(dt);
    this.sound.updateMusic(this.boss !== null || this.enemies.length > 8);
  }

  updateEnemies(dt) {
    const p = this.player;
    for (const e of this.enemies) {
      e.t += dt; e.flash = Math.max(0, e.flash - dt * 6);
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (e.kind === 'drifter' || e.kind === 'mini') {
        e.vx += (dx / d * e.speed - e.vx) * dt * 2.2; e.vy += (dy / d * e.speed - e.vy) * dt * 2.2;
        e.angle = Math.atan2(e.vy, e.vx);
      } else if (e.kind === 'weaver') {
        const px = -dy / d, py = dx / d, sway = Math.sin(e.t * 5) * 150;
        e.vx = dx / d * e.speed + px * sway; e.vy = dy / d * e.speed + py * sway;
        e.angle = Math.atan2(e.vy, e.vx);
      } else if (e.kind === 'spitter') {
        const want = d > 320 ? 1 : d < 240 ? -1 : 0;
        e.vx = dx / d * e.speed * want + -dy / d * 36; e.vy = dy / d * e.speed * want + dx / d * 36;
        e.angle = Math.atan2(dy, dx);
        e.fireCd -= dt;
        if (e.fireCd <= 0 && d < 520) {
          e.fireCd = this.rng.range(1.6, 2.4);
          const a = Math.atan2(dy, dx);
          this.foeBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 265, vy: Math.sin(a) * 265, r: 5, life: 3 });
          this.sound.enemyShoot();
        }
      } else if (e.kind === 'splitter') {
        e.vx += (dx / d * e.speed - e.vx) * dt * 1.4; e.vy += (dy / d * e.speed - e.vy) * dt * 1.4;
        e.angle += dt * 1.4;
      } else if (e.kind === 'boss') {
        e.phase += dt;
        const tx = VIEW.w - 250 + Math.sin(e.phase * 0.5) * 60, ty = VIEW.h / 2 + Math.sin(e.phase * 0.8) * 130;
        e.vx += (tx - e.x) * dt * 0.7; e.vy += (ty - e.y) * dt * 0.7;
        e.vx *= Math.pow(0.05, dt); e.vy *= Math.pow(0.05, dt);
        e.angle = Math.atan2(dy, dx);
        e.burstCd -= dt; e.summonCd -= dt;
        if (e.burstCd <= 0) {
          e.burstCd = 2.4;
          const n = 16, base = e.phase;
          for (let i = 0; i < n; i++) { const a = base + i / n * TAU; this.foeBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, r: 5, life: 3.4 }); }
          const aimed = Math.atan2(dy, dx);
          for (let i = -1; i <= 1; i++) this.foeBullets.push({ x: e.x, y: e.y, vx: Math.cos(aimed + i * 0.14) * 300, vy: Math.sin(aimed + i * 0.14) * 300, r: 5, life: 3 });
          this.sound.enemyShoot();
        }
        if (e.summonCd <= 0 && this.enemies.length < 9) {
          e.summonCd = 7;
          for (let i = 0; i < 2; i++) { const m = this.makeEnemy('drifter'); m.x = e.x + this.rng.range(-70, 70); m.y = e.y + this.rng.range(-70, 70); this.enemies.push(m); }
        }
      }
      e.x += e.vx * dt; e.y += e.vy * dt;
      if (e.kind !== 'boss') { e.x = clamp(e.x, ARENA.x - 30, ARENA.x + ARENA.w + 30); e.y = clamp(e.y, ARENA.y - 30, ARENA.y + ARENA.h + 30); }
      if (p.alive && dist2(e, p) < (e.r + p.r - 3) ** 2) {
        this.hurtPlayer();
        e.hp -= 2; e.flash = 1;
        const push = 240; e.vx -= dx / d * push; e.vy -= dy / d * push;
        if (e.hp <= 0) e.dead = true;
      }
    }
    this.enemies = this.enemies.filter((e) => { if (e.dead) { this.killEnemy(e); return false; } return true; });
  }

  updateBullets(dt) {
    const p = this.player;
    for (const b of this.bullets) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.x < ARENA.x - 20 || b.x > ARENA.x + ARENA.w + 20 || b.y < ARENA.y - 20 || b.y > ARENA.y + ARENA.h + 20) b.life = 0;
      for (const e of this.enemies) {
        if (b.life <= 0 || e.dead) continue;
        if (dist2(b, e) < (b.r + e.r) ** 2) {
          e.hp -= b.damage; e.flash = 1;
          this.burst(b.x, b.y, '#ffffff', 4, 160, 0.25, 2);
          if (b.pierce > 0) b.pierce--; else b.life = 0;
          if (e.hp <= 0) e.dead = true;
        }
      }
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
    this.enemies = this.enemies.filter((e) => { if (e.dead) { this.killEnemy(e); return false; } return true; });

    for (const b of this.foeBullets) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (p.alive && dist2(b, p) < (b.r + p.r - 4) ** 2) { b.life = 0; this.hurtPlayer(); }
    }
    this.foeBullets = this.foeBullets.filter((b) => b.life > 0 && b.x > -30 && b.x < VIEW.w + 30 && b.y > -30 && b.y < VIEW.h + 30);
  }

  updatePickups(dt) {
    const p = this.player;
    for (const pk of this.pickups) {
      pk.t += dt; pk.life -= dt;
      const dx = p.x - pk.x, dy = p.y - pk.y, d = Math.hypot(dx, dy) || 1;
      if (d < 150 && p.alive) { pk.vx += dx / d * 900 * dt; pk.vy += dy / d * 900 * dt; }
      pk.vx *= Math.pow(0.02, dt); pk.vy *= Math.pow(0.02, dt);
      pk.x += pk.vx * dt; pk.y += pk.vy * dt;
      if (p.alive && d < p.r + 15) {
        pk.life = 0;
        if (pk.kind === 'core') {
          this.cores++;
          this.combo++; this.comboTimer = 3;
          this.multiplier = clamp(1 + Math.floor(this.combo / 5), 1, 9);
          this.addScore(50, pk.x, pk.y, 'CORE');
          this.sound.pickup(this.combo % 12);
        } else if (pk.kind === 'repair') {
          p.hull = Math.min(p.maxHull, p.hull + 1);
          this.floatText(pk.x, pk.y - 16, 'HULL +1', '#7dffb0', 18);
          this.sound.power();
        } else if (pk.kind === 'shield') {
          p.shield = 1;
          this.floatText(pk.x, pk.y - 16, 'AEGIS SHIELD', '#7dffb0', 18);
          this.sound.shieldUp();
        } else if (pk.kind === 'weapon') {
          p.weapon = Math.min(WEAPONS.length - 1, p.weapon + 1);
          this.floatText(pk.x, pk.y - 16, WEAPONS[p.weapon].name, '#ffe97a', 19);
          this.sound.power();
        }
        this.burst(pk.x, pk.y, '#ffe97a', 10, 200, 0.4, 3);
      }
    }
    this.pickups = this.pickups.filter((pk) => pk.life > 0);
  }

  updateFx(dt) {
    for (const pt of this.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= Math.pow(0.01, dt); pt.vy *= Math.pow(0.01, dt); pt.life -= dt; }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const r of this.rings) { r.life -= dt; r.r = r.maxR * (1 - r.life / r.maxLife); }
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const f of this.floaters) { f.y -= dt * 42; f.life -= dt; }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  snapshot() {
    return {
      state: this.state, score: this.score, wave: this.wave, hull: this.player.hull,
      enemies: this.enemies.length, kills: this.kills, multiplier: this.multiplier,
      weapon: WEAPONS[this.player.weapon].name, boss: this.boss !== null,
    };
  }
}
