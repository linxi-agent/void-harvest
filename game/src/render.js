// Canvas rendering for VOID HARVEST: neon vector art drawn entirely with
// paths and gradients — no image assets. HUD layout follows the brief:
// score top-centre, wave top-left, hull (lives) top-right corner.
import { ARENA, VIEW, WEAPONS } from './world.js';

const COLORS = {
  cyan: '#5df2ff', pink: '#ff5df2', gold: '#ffe97a', green: '#7dffb0',
  red: '#ff6b6b', orange: '#ffb84d', ink: '#eaf6ff', dim: '#8fa3c8',
};

function glow(ctx, color, blur) { ctx.shadowColor = color; ctx.shadowBlur = blur; }
function noGlow(ctx) { ctx.shadowBlur = 0; }

export class Renderer {
  constructor(ctx) { this.ctx = ctx; }

  draw(world, time) {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, VIEW.w, VIEW.h);
    if (world.shake > 0.2) ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
    this.background(world, time);
    this.arenaFrame(time);
    for (const pk of world.pickups) this.pickup(pk, time);
    for (const e of world.enemies) this.enemy(e, time);
    if (world.state === 'title') for (const e of world.decor) this.enemy(e, time, true);
    this.bullets(world);
    if (world.player.alive && world.state !== 'title') this.player(world, time);
    if (world.state === 'title') this.titleShip(time);
    this.fx(world);
    ctx.restore();
    if (world.flash > 0) { ctx.fillStyle = `rgba(255,90,90,${Math.min(0.3, world.flash)})`; ctx.fillRect(0, 0, VIEW.w, VIEW.h); }
    this.hud(world, time);
    if (world.state === 'title') this.title(world, time);
    if (world.state === 'paused') this.paused();
    if (world.state === 'over') this.gameOver(world);
    if (world.bannerTimer > 0 && world.state === 'playing') this.banner(world);
  }

  background(world, time) {
    const ctx = this.ctx;
    const grad = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, 80, VIEW.w / 2, VIEW.h / 2, 760);
    grad.addColorStop(0, '#101736'); grad.addColorStop(0.55, '#0a0f2b'); grad.addColorStop(1, '#05060f');
    ctx.fillStyle = grad; ctx.fillRect(-24, -24, VIEW.w + 48, VIEW.h + 48);
    // Nebula washes
    for (const [x, y, r, c] of [[300, 180, 300, 'rgba(64,224,255,0.07)'], [980, 520, 340, 'rgba(255,64,200,0.06)'], [700, 140, 220, 'rgba(124,92,255,0.06)']]) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    for (const s of world.stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(s.tw));
      ctx.fillStyle = `rgba(220,240,255,${(a * s.z).toFixed(3)})`;
      ctx.fillRect(s.x, s.y, s.z * 2.2, s.z * 2.2);
    }
    // Arena grid
    ctx.strokeStyle = 'rgba(93,242,255,0.055)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = ARENA.x; x <= ARENA.x + ARENA.w; x += 64) { ctx.moveTo(x, ARENA.y); ctx.lineTo(x, ARENA.y + ARENA.h); }
    for (let y = ARENA.y; y <= ARENA.y + ARENA.h; y += 64) { ctx.moveTo(ARENA.x, y); ctx.lineTo(ARENA.x + ARENA.w, y); }
    ctx.stroke();
  }

  arenaFrame(time) {
    const ctx = this.ctx;
    const pulse = 0.65 + 0.35 * Math.sin(time * 2.2);
    glow(ctx, COLORS.cyan, 14 * pulse);
    ctx.strokeStyle = 'rgba(93,242,255,0.85)'; ctx.lineWidth = 2.5;
    ctx.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    noGlow(ctx);
    ctx.strokeStyle = 'rgba(255,93,242,0.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(ARENA.x - 7, ARENA.y - 7, ARENA.w + 14, ARENA.h + 14);
    ctx.fillStyle = COLORS.cyan;
    for (const [x, y] of [[ARENA.x, ARENA.y], [ARENA.x + ARENA.w, ARENA.y], [ARENA.x, ARENA.y + ARENA.h], [ARENA.x + ARENA.w, ARENA.y + ARENA.h]]) {
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  shipShape(x, y, angle, scale, hullColor, accent) {
    const ctx = this.ctx;
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
    glow(ctx, hullColor, 12);
    ctx.beginPath();
    ctx.moveTo(22, 0); ctx.lineTo(-10, 11); ctx.lineTo(-16, 5); ctx.lineTo(-13, 0); ctx.lineTo(-16, -5); ctx.lineTo(-10, -11);
    ctx.closePath();
    ctx.fillStyle = '#0d1b33'; ctx.fill();
    ctx.strokeStyle = hullColor; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-6, 5); ctx.lineTo(-6, -5); ctx.closePath();
    ctx.fillStyle = accent; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-10, 11); ctx.lineTo(-20, 17); ctx.lineTo(-14, 4); ctx.closePath();
    ctx.moveTo(-10, -11); ctx.lineTo(-20, -17); ctx.lineTo(-14, -4); ctx.closePath();
    ctx.fillStyle = hullColor; ctx.fill();
    noGlow(ctx); ctx.restore();
  }

  player(world, time) {
    const ctx = this.ctx, p = world.player;
    if (p.invuln > 0 && Math.floor(time * 14) % 2 === 0 && p.dashTime <= 0) ctx.globalAlpha = 0.45;
    // Engine flame
    const flame = 10 + p.thrust * 16 + Math.sin(time * 40) * 3;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    const g = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
    g.addColorStop(0, 'rgba(255,233,122,0.95)'); g.addColorStop(1, 'rgba(255,107,53,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-13, 5); ctx.lineTo(-14 - flame, 0); ctx.lineTo(-13, -5); ctx.closePath(); ctx.fill();
    ctx.restore();
    this.shipShape(p.x, p.y, p.angle, 1, COLORS.cyan, COLORS.gold);
    ctx.globalAlpha = 1;
    if (p.shield > 0) {
      glow(ctx, COLORS.green, 16);
      ctx.strokeStyle = 'rgba(125,255,176,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 30 + Math.sin(time * 5) * 2, 0, Math.PI * 2); ctx.stroke();
      noGlow(ctx);
    }
    if (p.dashTime > 0) {
      ctx.strokeStyle = 'rgba(93,242,255,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p.x - p.vx * 0.06, p.y - p.vy * 0.06); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
  }

  titleShip(time) {
    const bob = Math.sin(time * 1.6) * 8;
    this.shipShape(VIEW.w / 2, 400 + bob, -Math.PI / 2, 1.5, COLORS.cyan, COLORS.gold);
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(255,184,77,0.8)';
    ctx.beginPath(); ctx.moveTo(VIEW.w / 2 - 7, 424 + bob); ctx.lineTo(VIEW.w / 2, 448 + bob + Math.sin(time * 30) * 4); ctx.lineTo(VIEW.w / 2 + 7, 424 + bob); ctx.closePath(); ctx.fill();
  }

  enemy(e, time, decor = false) {
    const ctx = this.ctx;
    ctx.save(); ctx.translate(e.x, e.y);
    const flash = e.flash > 0.3;
    if (e.kind === 'drifter' || e.kind === 'mini') {
      ctx.rotate(e.angle);
      glow(ctx, COLORS.pink, 12);
      ctx.beginPath(); ctx.moveTo(e.r, 0); ctx.lineTo(-e.r * 0.8, e.r * 0.75); ctx.lineTo(-e.r * 0.4, 0); ctx.lineTo(-e.r * 0.8, -e.r * 0.75); ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#2a0f2e'; ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : COLORS.pink; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.arc(2, 0, e.r * 0.28, 0, Math.PI * 2); ctx.fillStyle = COLORS.pink; ctx.fill();
    } else if (e.kind === 'weaver') {
      ctx.rotate(e.angle + Math.PI / 2);
      glow(ctx, '#b48cff', 12);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + e.t * 2; const x = Math.cos(a) * e.r, y = Math.sin(a) * e.r; i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#1c1238'; ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#b48cff'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fillStyle = '#e2d4ff'; ctx.fill();
    } else if (e.kind === 'spitter') {
      ctx.rotate(e.angle);
      glow(ctx, COLORS.orange, 12);
      ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2);
      ctx.fillStyle = flash ? '#ffffff' : '#331c08'; ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : COLORS.orange; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(e.r * 0.5, -5); ctx.lineTo(e.r + 9, 0); ctx.lineTo(e.r * 0.5, 5); ctx.closePath();
      ctx.fillStyle = COLORS.orange; ctx.fill();
      ctx.beginPath(); ctx.arc(-3, 0, 6, 0, Math.PI * 2); ctx.fillStyle = '#ffe2b0'; ctx.fill();
    } else if (e.kind === 'splitter') {
      ctx.rotate(e.angle);
      glow(ctx, COLORS.green, 12);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; const x = Math.cos(a) * e.r, y = Math.sin(a) * e.r; i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#0c2b1a'; ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : COLORS.green; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.strokeStyle = '#d8ffe9'; ctx.stroke();
    } else if (e.kind === 'boss') {
      ctx.rotate(e.angle);
      glow(ctx, COLORS.pink, 22);
      ctx.beginPath();
      ctx.moveTo(58, 0); ctx.lineTo(26, 34); ctx.lineTo(-30, 44); ctx.lineTo(-52, 18); ctx.lineTo(-52, -18); ctx.lineTo(-30, -44); ctx.lineTo(26, -34);
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#2b0a2e'; ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : COLORS.pink; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(6, 0, 19, 0, Math.PI * 2);
      ctx.fillStyle = '#ff2e88'; ctx.fill();
      ctx.beginPath(); ctx.arc(6, 0, 10 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd7f4'; ctx.fill();
      for (const sy of [-30, 30]) { ctx.beginPath(); ctx.arc(-6, sy, 8, 0, Math.PI * 2); ctx.fillStyle = COLORS.orange; ctx.fill(); }
      noGlow(ctx);
      ctx.rotate(-e.angle);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('DREADNOUGHT', 0, -e.r - 12);
    }
    noGlow(ctx);
    ctx.restore();
    if (!decor && e.kind !== 'boss' && e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(e.x - e.r, e.y - e.r - 10, e.r * 2, 3.5);
      ctx.fillStyle = COLORS.pink; ctx.fillRect(e.x - e.r, e.y - e.r - 10, e.r * 2 * Math.max(0, e.hp / e.maxHp), 3.5);
    }
  }

  pickup(pk, time) {
    const ctx = this.ctx;
    const bob = Math.sin(pk.t * 4) * 3;
    const blink = pk.life < 2.5 && Math.floor(time * 8) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.35;
    ctx.save(); ctx.translate(pk.x, pk.y + bob); ctx.rotate(pk.t * 2.4);
    if (pk.kind === 'core') {
      glow(ctx, COLORS.gold, 14);
      ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 0); ctx.lineTo(0, 11); ctx.lineTo(-8, 0); ctx.closePath();
      ctx.fillStyle = '#3a2f05'; ctx.fill(); ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fillStyle = COLORS.gold; ctx.fill();
    } else if (pk.kind === 'repair') {
      glow(ctx, COLORS.green, 14);
      ctx.fillStyle = '#0c2b1a'; ctx.strokeStyle = COLORS.green; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = COLORS.green; ctx.fillRect(-2.5, -7, 5, 14); ctx.fillRect(-7, -2.5, 14, 5);
    } else if (pk.kind === 'shield') {
      glow(ctx, COLORS.green, 14);
      ctx.beginPath(); ctx.arc(0, 0, 11, Math.PI * 0.15, Math.PI * 1.85);
      ctx.strokeStyle = COLORS.green; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fillStyle = '#d8ffe9'; ctx.fill();
    } else {
      glow(ctx, COLORS.cyan, 14);
      ctx.fillStyle = '#0d1b33'; ctx.strokeStyle = COLORS.cyan; ctx.lineWidth = 2;
      ctx.strokeRect(-10, -10, 20, 20); ctx.fillRect(-10, -10, 20, 20);
      ctx.fillStyle = COLORS.cyan;
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 3); ctx.lineTo(1.5, 3); ctx.lineTo(1.5, 7); ctx.lineTo(-1.5, 7); ctx.lineTo(-1.5, 3); ctx.lineTo(-5, 3); ctx.closePath(); ctx.fill();
    }
    noGlow(ctx); ctx.restore(); ctx.globalAlpha = 1;
  }

  bullets(world) {
    const ctx = this.ctx;
    glow(ctx, COLORS.cyan, 10);
    ctx.strokeStyle = '#d9fbff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath();
    for (const b of world.bullets) { ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016); ctx.lineTo(b.x, b.y); }
    ctx.stroke();
    glow(ctx, COLORS.orange, 10);
    ctx.fillStyle = '#ffd9a0';
    for (const b of world.foeBullets) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); }
    noGlow(ctx);
  }

  fx(world) {
    const ctx = this.ctx;
    for (const r of world.rings) {
      ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
      ctx.strokeStyle = r.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const pt of world.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const f of world.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = `800 ${f.size}px system-ui, sans-serif`;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  heart(x, y, filled) {
    const ctx = this.ctx;
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.bezierCurveTo(-11, -2, -7, -11, 0, -5);
    ctx.bezierCurveTo(7, -11, 11, -2, 0, 7);
    if (filled) { glow(ctx, COLORS.red, 10); ctx.fillStyle = COLORS.red; ctx.fill(); }
    else { ctx.strokeStyle = 'rgba(255,107,107,0.45)'; ctx.lineWidth = 1.6; ctx.stroke(); }
    noGlow(ctx); ctx.restore();
  }

  hud(world, time) {
    const ctx = this.ctx, p = world.player;
    if (world.state === 'title') return;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.dim; ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('S C O R E', VIEW.w / 2, 26);
    glow(ctx, COLORS.cyan, 12);
    ctx.fillStyle = COLORS.ink; ctx.font = '900 38px system-ui, sans-serif';
    ctx.fillText(world.score.toLocaleString('en-US'), VIEW.w / 2, 62);
    noGlow(ctx);
    if (world.multiplier > 1) {
      ctx.fillStyle = COLORS.gold; ctx.font = '900 20px system-ui, sans-serif';
      ctx.fillText(`×${world.multiplier}`, VIEW.w / 2 + 118, 58);
    }
    // Wave, top-left
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.dim; ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('WAVE', 40, 26);
    ctx.fillStyle = COLORS.ink; ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText(String(Math.max(1, world.wave)), 40, 58);
    ctx.fillStyle = COLORS.dim; ctx.font = '600 13px system-ui, sans-serif';
    const left = world.enemies.length + world.spawnQueue.length;
    ctx.fillText(world.boss ? 'DREADNOUGHT' : `${left} HOSTILES`, 86, 56);
    // Hull lives, top-right corner
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.dim; ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('HULL', VIEW.w - 40, 26);
    for (let i = 0; i < p.maxHull; i++) this.heart(VIEW.w - 52 - i * 27, 48, i < p.hull);
    if (p.shield > 0) { ctx.fillStyle = COLORS.green; ctx.font = '800 13px system-ui, sans-serif'; ctx.fillText('AEGIS UP', VIEW.w - 40, 72); }
    // Bottom bar: combo + weapon + dash
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.dim; ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('COMBO', 40, VIEW.h - 22);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(40, VIEW.h - 16, 180, 7);
    ctx.fillStyle = COLORS.gold; ctx.fillRect(40, VIEW.h - 16, 180 * Math.max(0, world.comboTimer / 3), 7);
    ctx.fillStyle = COLORS.ink; ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(world.combo > 0 ? `${world.combo} CHAIN` : '—', 230, VIEW.h - 9);
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.ink; ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(WEAPONS[p.weapon].name, VIEW.w - 40, VIEW.h - 22);
    ctx.fillStyle = COLORS.dim; ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(p.dashCd <= 0 ? 'DASH READY [SHIFT]' : `DASH ${p.dashCd.toFixed(1)}s`, VIEW.w - 40, VIEW.h - 6);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(143,163,200,0.75)'; ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText('WASD MOVE · MOUSE AIM · HOLD FIRE · SHIFT DASH · P PAUSE · M MUTE', VIEW.w / 2, VIEW.h - 6);
    // Boss HP
    if (world.boss) {
      const b = world.boss, w = 520, x = VIEW.w / 2 - w / 2, y = 70;
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(x, y, w, 9);
      glow(ctx, COLORS.pink, 10);
      ctx.fillStyle = COLORS.pink; ctx.fillRect(x, y, w * Math.max(0, b.hp / b.maxHp), 9);
      noGlow(ctx);
      ctx.fillStyle = COLORS.dim; ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillText('DREADNOUGHT HULL', VIEW.w / 2, y + 22);
    }
    void time;
  }

  banner(world) {
    const ctx = this.ctx;
    const a = Math.min(1, world.bannerTimer / 0.5, (2.2 - world.bannerTimer) / 0.3 + 0.2);
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.textAlign = 'center';
    glow(ctx, COLORS.pink, 18);
    ctx.fillStyle = COLORS.ink; ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText(world.banner, VIEW.w / 2, 150);
    noGlow(ctx); ctx.globalAlpha = 1;
  }

  title(world, time) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.dim; ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('N E O N   A R E N A   A R C A D E', VIEW.w / 2, 150);
    glow(ctx, COLORS.cyan, 26);
    ctx.fillStyle = COLORS.ink; ctx.font = '900 92px system-ui, sans-serif';
    ctx.fillText('VOID HARVEST', VIEW.w / 2, 238);
    noGlow(ctx);
    glow(ctx, COLORS.pink, 16);
    ctx.fillStyle = COLORS.pink; ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText('REAP THE VOID · CHAIN THE COMBO · OUTLAST THE DREADNOUGHT', VIEW.w / 2, 278);
    noGlow(ctx);
    const blink = Math.sin(time * 3.4) > -0.25;
    if (blink) {
      ctx.fillStyle = COLORS.gold; ctx.font = '900 26px system-ui, sans-serif';
      ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW.w / 2, 510);
    }
    ctx.fillStyle = COLORS.ink; ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText('WASD / ARROWS — MOVE      MOUSE — AIM      HOLD MOUSE / SPACE — FIRE', VIEW.w / 2, 552);
    ctx.fillText('SHIFT — DASH THROUGH DANGER      P — PAUSE      M — MUTE', VIEW.w / 2, 580);
    ctx.fillStyle = COLORS.dim; ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('Harvest gold cores to raise your multiplier. Grab AEGIS shields, HULL repairs and weapon upgrades.', VIEW.w / 2, 614);
    ctx.fillText('Every fifth wave the DREADNOUGHT arrives. How deep can you harvest?', VIEW.w / 2, 640);
    if (world.best > 0) {
      ctx.fillStyle = COLORS.gold; ctx.font = '800 17px system-ui, sans-serif';
      ctx.fillText(`BEST HARVEST  ${world.best.toLocaleString('en-US')}`, VIEW.w / 2, 676);
    }
    // Score / lives preview so the cover shot shows the full HUD language
    ctx.fillStyle = COLORS.dim; ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.fillText('WAVE 1 · SURVIVE', 40, 34);
    ctx.textAlign = 'right'; ctx.fillText('HULL', VIEW.w - 40, 26);
    for (let i = 0; i < 3; i++) this.heart(VIEW.w - 52 - i * 27, 48, true);
    ctx.textAlign = 'center'; ctx.fillStyle = COLORS.dim; ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('S C O R E', VIEW.w / 2, 26);
    ctx.fillStyle = COLORS.ink; ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText('0', VIEW.w / 2, 58);
  }

  paused() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4,6,18,0.72)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.ink; ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2 - 10);
    ctx.fillStyle = COLORS.dim; ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('Press P or ESC to resume · M to mute', VIEW.w / 2, VIEW.h / 2 + 30);
  }

  gameOver(world) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4,6,18,0.66)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    const pw = 560, ph = 380, px = VIEW.w / 2 - pw / 2, py = VIEW.h / 2 - ph / 2;
    glow(ctx, COLORS.pink, 20);
    ctx.strokeStyle = COLORS.pink; ctx.lineWidth = 2.5;
    ctx.fillStyle = 'rgba(10,14,36,0.92)';
    ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 18); ctx.fill(); ctx.stroke();
    noGlow(ctx);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.red; ctx.font = '900 56px system-ui, sans-serif';
    ctx.fillText('GAME OVER', VIEW.w / 2, py + 78);
    ctx.fillStyle = COLORS.dim; ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText('FINAL SCORE', VIEW.w / 2, py + 118);
    glow(ctx, COLORS.cyan, 14);
    ctx.fillStyle = COLORS.ink; ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText(world.score.toLocaleString('en-US'), VIEW.w / 2, py + 182);
    noGlow(ctx);
    ctx.font = '600 18px system-ui, sans-serif'; ctx.fillStyle = COLORS.ink;
    ctx.fillText(`Waves survived  ${world.wave}      Hostiles reaped  ${world.kills}`, VIEW.w / 2, py + 226);
    ctx.fillText(`Cores harvested  ${world.cores}      Best  ${world.best.toLocaleString('en-US')}`, VIEW.w / 2, py + 256);
    ctx.fillStyle = COLORS.gold; ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText('PRESS R OR CLICK TO HARVEST AGAIN', VIEW.w / 2, py + 312);
    ctx.fillStyle = COLORS.dim; ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('The void keeps what it takes. Take it back.', VIEW.w / 2, py + 342);
  }
}
