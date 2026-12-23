// Draws the mission objects, bosses, hazards and combat effects.
import { TILE, MAP_W, MAP_H } from './config.js';
import { sprites } from './sprites.js';
import { slashPoint, ATTACK_TIME } from './combat.js';

const FONT = '"Press Start 2P", monospace';

export function label(ctx, text, x, y, color = '#ffe14d', size = 10) {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0a0418';
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) ctx.fillText(text, x + dx, y + dy);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// ---- Floor -------------------------------------------------------------------------------
// Cable from a network node to the exit: dark when broken, glowing with moving data when repaired.
function drawCable(ctx, node, target, live, t) {
  const side = node.x < target.x - 40 ? 38 : node.x > target.x + 40 ? -38 : 0;
  const y = target.y + 58;
  const points = [[node.x, node.y], [node.x + side, node.y], [node.x + side, y], [target.x, y], [target.x, target.y + 20]];
  let total = 0;
  const parts = [];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i - 1];
    const [x2, y2] = points[i];
    const len = Math.abs(x2 - x1) + Math.abs(y2 - y1);
    if (!len) continue;
    parts.push({ x1, y1, x2, y2, len, from: total });
    total += len;
    const rect = (w) => ctx.fillRect(Math.min(x1, x2) - w / 2, Math.min(y1, y2) - w / 2, Math.abs(x2 - x1) + w, Math.abs(y2 - y1) + w);
    if (live) {
      ctx.fillStyle = 'rgba(125,255,207,0.25)';
      rect(12);
    }
    ctx.fillStyle = live ? '#7dffcf' : '#0b2d3b';
    rect(4);
  }
  if (!live) return;
  ctx.fillStyle = '#ffffff';
  for (let d = (t * 110) % 70; d < total; d += 70) {
    const p = parts.find((k) => d < k.from + k.len) || parts[parts.length - 1];
    const k = (d - p.from) / p.len;
    ctx.fillRect(Math.round(p.x1 + (p.x2 - p.x1) * k) - 4, Math.round(p.y1 + (p.y2 - p.y1) * k) - 4, 8, 8);
  }
}

function drawGate(ctx, { x, y }, open, t) {
  if (open) {
    const glow = 30 + Math.round(Math.sin(t * 6) * 2) * 4;
    ctx.fillStyle = 'rgba(255,225,77,0.28)';
    ctx.fillRect(x - glow, y - glow, glow * 2, glow * 2);
  }
  ctx.drawImage(open ? sprites.gateOpen : sprites.gateClosed, x - 22, y - 22, 44, 44);
  if (!open) return;
  const ay = y + 32 + Math.round(Math.abs(Math.sin(t * 5)) * 6);
  ctx.fillStyle = '#ffe14d';
  for (let i = 0; i < 4; i++) ctx.fillRect(x - 2 - i * 4, ay + i * 4, 4 + i * 8, 4);
}

export function drawMissionGround(ctx, m) {
  const { t } = m;
  for (const b of m.map.belts) { // conveyor belts with moving arrows
    ctx.fillStyle = '#1a2238';
    ctx.fillRect(b.x - 16, b.y - 16, TILE, TILE);
    ctx.fillStyle = '#ffcf33';
    const k = Math.floor((t * 40) % TILE) - 16;
    const [dx, dy] = b.dir;
    for (const s of [-1, 0, 1]) {
      const p = k * (dx + dy);
      if (dx) ctx.fillRect(b.x + Math.max(-16, Math.min(12, p - Math.abs(s) * 4 * dx)), b.y + s * 6 - 2, 4, 4);
      else ctx.fillRect(b.x + s * 6 - 2, b.y + Math.max(-16, Math.min(12, p - Math.abs(s) * 4 * dy)), 4, 4);
    }
  }
  for (const e of m.entities) if (e.cable) drawCable(ctx, e, m.map.exit, m.has(e.step), t);
  for (const l of m.map.lasers) {
    const on = m.laserOn(l);
    const soon = !on && (t / 1.5) % 1 > 0.7; // blinks before it switches on
    ctx.fillStyle = on ? 'rgba(255,60,90,0.45)' : soon && Math.floor(t * 12) % 2 ? 'rgba(255,60,90,0.25)' : 'rgba(255,60,90,0.08)';
    ctx.fillRect(l.x - 14, l.y - 16, 28, TILE);
    ctx.fillStyle = on ? '#ffffff' : '#7a2038';
    ctx.fillRect(l.x - 2, l.y - 16, 4, TILE);
  }
  for (const e of m.entities) {
    if (e.kind === 'rune') {
      const on = m.has(e.step) || m.pressed.includes(e.id);
      const awake = m.hasAll(e.needs);
      ctx.fillStyle = '#1a1030';
      ctx.fillRect(e.x - 20, e.y - 20, 40, 40);
      ctx.fillStyle = on ? '#4cd964' : awake ? '#7b5cff' : '#3b3452';
      ctx.fillRect(e.x - 16, e.y - 16, 32, 32);
      ctx.fillStyle = on ? '#c9ffd4' : awake ? '#c9b8ff' : '#5b5278';
      ctx.fillRect(e.x - 8, e.y - 8, 16, 16);
      label(ctx, e.id, e.x, e.y + 34, on ? '#7dffcf' : '#ffffff', 8);
    }
    if (e.kind === 'charge' && !m.has(e.step) && m.hasAll(e.needs)) { // stand inside this area
      ctx.strokeStyle = e.charge ? '#7dff6a' : 'rgba(125,255,106,0.5)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(e.x - 60, e.y - 60, 120, 120);
      ctx.setLineDash([]);
    }
  }
  if (m.map.exit) drawGate(ctx, m.map.exit, m.exitOpen, t);
}

// ---- Hazards -----------------------------------------------------------------------------
const LOOKS = {
  fire: ['#ff8a3d', '#ffe14d'], branch: ['#7a4a22', '#4a7a24'], laser: ['#ff4f6a', '#ffffff'], fist: ['#e8642a', '#ffcf33'],
  data: ['#b45cff', '#ffffff'], virus: ['#3fae4a', '#a6ff8a'], glitch: ['#ff4f9a', '#3de0ff'],
};

export function drawHazards(ctx, h, t) {
  for (const z of h.zones) {
    const [main, light] = LOOKS[z.look];
    const w = z.r ? z.r * 2 : z.w;
    const hh = z.r ? z.r * 2 : z.h;
    const shape = (k) => {
      ctx.beginPath();
      if (z.r) ctx.arc(z.x, z.y, z.r * k, 0, Math.PI * 2);
      else ctx.rect(z.x - (w * (hh > w ? k : 1)) / 2, z.y - (hh * (hh > w ? 1 : k)) / 2, w * (hh > w ? k : 1), hh * (hh > w ? 1 : k));
      ctx.fill();
    };
    if (z.warn > 0) { // warning: a red area that fills up
      ctx.fillStyle = 'rgba(255,60,90,0.22)';
      shape(1);
      ctx.fillStyle = 'rgba(255,60,90,0.4)';
      shape(1 - z.warn / z.warnTotal);
      if (z.look === 'branch') ctx.drawImage(sprites.tree, z.x - 16, z.y - 40 - z.warn * 260, 32, 32);
      if (z.look === 'fist') {
        ctx.fillStyle = '#e8642a';
        ctx.fillRect(z.x - 18, z.y - 60 - z.warn * 240, 36, 36);
        ctx.fillStyle = '#ffcf33';
        ctx.fillRect(z.x - 18, z.y - 60 - z.warn * 240, 36, 8);
      }
    } else {
      ctx.globalAlpha = z.active > 1 ? 0.75 : 0.9;
      ctx.fillStyle = main;
      shape(1);
      ctx.fillStyle = light;
      if (z.look === 'virus') {
        for (let i = 0; i < 5; i++) ctx.fillRect(z.x + Math.cos(i * 2.4 + t) * z.r * 0.6 - 4, z.y + Math.sin(i * 2.4 + t) * z.r * 0.6 - 4, 8, 8);
      } else shape(0.4);
      ctx.globalAlpha = 1;
      if (z.look === 'branch') ctx.drawImage(sprites.tree, z.x - 24, z.y - 30, 48, 48);
    }
  }
  for (const r of h.rings) {
    const n = Math.max(12, Math.round(r.r / 5));
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n;
      ctx.fillStyle = i % 2 ? '#ffcf33' : '#ff8a3d';
      ctx.fillRect(Math.round(r.x + Math.cos(a) * r.r) - 6, Math.round(r.y + Math.sin(a) * r.r) - 6, 12, 12);
    }
  }
}

export function drawShots(ctx, h, t) {
  for (const s of h.shots) {
    ctx.fillStyle = '#0a0418';
    ctx.fillRect(s.x - 8, s.y - 8, 16, 16);
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x - 6, s.y - 6, 12, 12);
    ctx.fillStyle = Math.floor(t * 10) % 2 ? '#ffffff' : s.color;
    ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
  }
}

// ---- Objects -----------------------------------------------------------------------------
export function drawEntity(ctx, m, e) {
  if (m.gone(e)) return;
  const done = e.step && m.has(e.step);
  const blink = Math.floor(m.t * 3) % 2;
  let { sprite } = e;
  if (done && e.spriteDone) sprite = e.spriteDone;
  else if (e.spriteOff && !blink) sprite = e.spriteOff;
  if (e.kind === 'switch') sprite = m.has(m.stage.switchStep) || m.pressed.includes(e.id) ? 'switchOn' : 'switchOff';
  let ready = false;
  if (e.kind === 'terminal') {
    const active = m.boss && m.boss.def.guard === 'core' && e.cooldown > 900;
    ready = m.fighting && m.boss.shielded && e.cooldown <= 0;
    const set = e.sprite === 'station' ? ['stationOff', 'stationOn'] : ['terminalOff', 'terminalOn'];
    sprite = set[ready || active ? 1 : 0];
  }
  const next = m.stage.goal && m.stage.goal.find(([s]) => !m.has(s)); // the current target gets a "!"
  const target = !done && next && e.step === next[0] && e.kind !== 'rune';
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(e.x - 12, e.y + 11, 24, 5);
  if ((ready || (target && e.glow)) && blink) {
    ctx.fillStyle = 'rgba(255,225,77,0.35)';
    ctx.fillRect(e.x - 22, e.y - 22, 44, 44);
  }
  const bob = e.kind === 'npc' || e.glow ? Math.round(Math.sin(m.t * 3 + e.c)) : 0;
  ctx.drawImage(sprites[sprite], e.x - 16, e.y - 16 + bob, 32, 32);
  if (e.cage) {
    ctx.fillStyle = '#4a4f66';
    for (let i = 0; i < 4; i++) ctx.fillRect(e.x - 20 + i * 12, e.y - 20, 4, 40);
    ctx.fillStyle = '#8b8fa3';
    ctx.fillRect(e.x - 20, e.y - 22, 40, 5);
    ctx.fillRect(e.x - 20, e.y + 16, 40, 5);
  }
  if (e.kind === 'switch') label(ctx, e.id, e.x, e.y - 18, sprite === 'switchOn' ? '#7dffcf' : '#ffffff');
  const bar = (k, color) => {
    ctx.fillStyle = '#0a0418';
    ctx.fillRect(e.x - 20, e.y + 20, 40, 8);
    ctx.fillStyle = color;
    ctx.fillRect(e.x - 18, e.y + 22, 36 * k, 4);
  };
  if (e.kind === 'terminal' && m.fighting && e.cooldown > 0 && e.cooldown < 900) bar(1 - Math.min(1, e.cooldown / 8), '#ffcf33');
  if (e.kind === 'charge' && !done && e.charge) bar(e.charge / e.time, '#7dff6a');
  const talk = e.kind === 'npc' && !m.has('accepted');
  const ask = e.id === 'robot' && next && next[0] === 'switches';
  if ((target || talk || ask) && m.near !== e) label(ctx, '!', e.x, e.y - 24 - blink * 4, '#ffe14d', 16);
}

export function drawFriend(ctx, f, t) {
  const frame = f.moving && Math.floor(f.walkT * 9) % 2 ? f.spriteB : f.sprite;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(f.x - 10, f.y + 10, 20, 5);
  ctx.save();
  ctx.translate(f.x + (f.scared ? Math.round(Math.sin(t * 40) * 2) : 0), f.y);
  if (f.facing < 0) ctx.scale(-1, 1);
  ctx.drawImage(sprites[frame], -16, -20, 32, 32);
  ctx.restore();
  if (f.scared) label(ctx, 'HELP!', f.x, f.y - 26, '#ff7a90');
  else label(ctx, f.name.toUpperCase(), f.x, f.y - 24, '#ffe14d', 8);
}

export function drawBoss(ctx, m) {
  const { boss } = m;
  const weak = boss.weak > 0;
  const shake = boss.hurt > 0 || boss.warn > 0 || m.outro > 0 ? Math.round((Math.random() - 0.5) * 6) : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(boss.x - 36, boss.y + 42, 72, 8);
  ctx.save();
  if (boss.hurt > 0 || (m.outro > 0 && Math.floor(m.outro * 12) % 2)) ctx.filter = 'brightness(2.2)';
  else if (weak) ctx.filter = 'sepia(1) saturate(2.2) brightness(1.25)';
  else if (boss.frozen > 0) ctx.filter = 'grayscale(1) brightness(1.4)';
  if (boss.id === 'glitch' && !weak && Math.random() < 0.12) { // the glitch flickers
    ctx.globalAlpha = 0.6;
    ctx.drawImage(sprites.bossGlitch, boss.x - 48 + 14, boss.y - 48, 96, 96);
  }
  const bob = boss.def.move === 'walk' ? Math.abs(Math.sin(boss.moveT * 6)) * 4 : Math.sin(boss.t * 3) * 3;
  ctx.drawImage(sprites[boss.def.sprite], boss.x - 48 + shake, boss.y - 48 - bob, 96, 96);
  ctx.restore();
  if (m.outro > 0) return;
  if (boss.shielded) {
    ctx.strokeStyle = boss.id === 'megabot' ? `rgba(255,207,51,${0.6 + Math.sin(m.t * 6) * 0.2})` : `rgba(61,224,255,${0.5 + Math.sin(m.t * 6) * 0.2})`;
    ctx.lineWidth = 4;
    const n = { megabot: 4, server: 8, overlord: 6, glitch: 5 }[boss.id];
    ctx.beginPath();
    for (let i = 0; i <= n; i++) ctx.lineTo(boss.x + Math.cos((i + 0.5) * Math.PI * 2 / n) * 66, boss.y + Math.sin((i + 0.5) * Math.PI * 2 / n) * 66);
    ctx.stroke();
  } else if (weak) {
    label(ctx, boss.def.guard === 'dizzy' ? 'DIZZY! x2' : boss.def.guard === 'core' ? 'CORE OPEN!' : 'WEAK!', boss.x, boss.y - 58, '#ffe14d', 12);
    ctx.fillStyle = '#ffe14d';
    ctx.fillRect(boss.x - 30, boss.y + 54, 60 * Math.min(1, boss.weak / (boss.def.weak || 2.6)), 4);
  }
  if (boss.warn > 0) label(ctx, '!', boss.x, boss.y - 62, '#ff4f6a', 24);
}

// ---- Always readable, on top of everything else --------------------------------------------
export function drawMissionTop(ctx, m) {
  const { game } = m;
  if (m.near && game.state === 'playing') {
    const e = m.near;
    const y = e.y < 90 ? e.y + 44 : e.y - (e.kind === 'switch' ? 34 : 28);
    label(ctx, `[E] ${e.action || 'TALK'}`, Math.max(80, Math.min(MAP_W - 80, e.x)), y, '#ffffff');
  }
  if (m.countdown > 0) {
    const secs = Math.ceil(m.countdown);
    label(ctx, `LOCKDOWN ${secs}`, MAP_W / 2, 24, secs <= 10 && Math.floor(m.t * 4) % 2 ? '#ffffff' : '#ff4f6a', 16);
  }
  if (m.banner > 0) {
    ctx.globalAlpha = Math.min(1, m.banner);
    ctx.fillStyle = 'rgba(10,4,24,0.8)';
    ctx.fillRect(0, MAP_H / 2 - 44, MAP_W, 66);
    label(ctx, m.stage.name, MAP_W / 2, MAP_H / 2 - 4, '#ffe14d', 20);
    ctx.globalAlpha = 1;
  }
  if (!m.fighting) return;
  const { boss } = m;
  const w = 460;
  const x = (MAP_W - w) / 2;
  const y = game.player.y > MAP_H - 110 ? 30 : MAP_H - 38; // never covers the player
  ctx.fillStyle = 'rgba(10,4,24,0.8)';
  ctx.fillRect(x - 12, y - 26, w + 24, 56);
  label(ctx, boss.def.name, MAP_W / 2, y - 8, '#ff7a90', 12);
  ctx.fillStyle = '#ffcf33';
  ctx.fillRect(x - 4, y - 2, w + 8, 22);
  ctx.fillStyle = '#2a0a1a';
  ctx.fillRect(x, y + 2, w, 14);
  ctx.fillStyle = boss.weak > 0 ? '#ffe14d' : ['#4cd964', '#ff9a3d', '#ff4f6a'][boss.phase];
  ctx.fillRect(x, y + 2, Math.round(w * (boss.hp / boss.maxHp)), 14);
  ctx.fillStyle = '#ffcf33'; // phase marks
  for (const p of boss.def.phases) if (p.to) ctx.fillRect(x + Math.round(w * p.to) - 1, y + 2, 3, 14);
}

export function drawSlash(ctx, p) {
  if (p.attackT <= 0) return;
  const k = 1 - p.attackT / ATTACK_TIME;
  const base = Math.atan2(p.dir.y, p.dir.x);
  for (let i = 0; i < 9; i++) {
    const a = base - 1.1 + (2.2 * i) / 8;
    if (i / 8 > k + 0.4) break;
    const s = 4 + Math.round(Math.sin((i / 8) * Math.PI) * 6);
    ctx.fillStyle = i % 2 ? '#ffffff' : '#c9f7ff';
    ctx.fillRect(Math.round(p.x + Math.cos(a) * 30 - s / 2), Math.round(p.y + Math.sin(a) * 30 - s / 2), s, s);
  }
  const tip = slashPoint(p);
  ctx.fillStyle = 'rgba(201,247,255,0.25)';
  ctx.fillRect(tip.x - 12, tip.y - 12, 24, 24);
}

export function drawTrail(ctx, p) {
  for (const t of p.trail) {
    ctx.globalAlpha = 0.4 * (1 - t.age / 0.2);
    ctx.fillStyle = '#3de0ff';
    ctx.fillRect(t.x - 9, t.y - 16, 18, 28);
  }
  ctx.globalAlpha = 1;
}
