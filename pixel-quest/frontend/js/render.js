// Rendering: draws the map, items, enemies, player and effects onto the canvas.
import { TILE, COLS, ROWS, MAP_W, MAP_H } from './config.js';
import { sprites } from './sprites.js';
import {
  drawMissionGround, drawEntity, drawBoss, drawMissionTop, drawSlash, drawTrail, drawHazards, drawShots, drawFriend, label,
} from './render-mission.js';

// Small seeded random generator so the map decoration is the same every time.
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// The map of a stage never changes, so it is drawn once into an off-screen canvas.
export function buildMapCanvas(level, map, seed = 0) {
  const { theme } = level;
  const c = document.createElement('canvas');
  c.width = MAP_W;
  c.height = MAP_H;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const rnd = seeded(1337 + seed * 77);
  const P = 4; // one "art pixel" = 4 screen pixels

  // Checkered ground
  for (let r = 0; r < ROWS; r++) {
    for (let col = 0; col < COLS; col++) {
      g.fillStyle = theme.ground[(r + col) % 2];
      g.fillRect(col * TILE, r * TILE, TILE, TILE);
    }
  }
  // Ground patches
  for (let i = 0; i < 7; i++) {
    const px = Math.floor(rnd() * (MAP_W / P - 8)) * P;
    const py = Math.floor(rnd() * (MAP_H / P - 6)) * P;
    g.fillStyle = theme.patch[0];
    g.fillRect(px + P, py, P * 4, P * 3);
    g.fillRect(px, py + P, P * 6, P);
    g.fillStyle = theme.patch[1];
    g.fillRect(px + P * 2, py + P, P * 2, P);
  }
  // Speckles
  for (let i = 0; i < 420; i++) {
    g.fillStyle = theme.speck[rnd() < 0.5 ? 0 : 1];
    g.fillRect(Math.floor((rnd() * MAP_W) / P) * P, Math.floor((rnd() * MAP_H) / P) * P, P, P);
  }
  // Tufts
  g.fillStyle = theme.tuft;
  for (let i = 0; i < 60; i++) {
    const x = Math.floor((rnd() * MAP_W) / P) * P;
    const y = Math.floor((rnd() * MAP_H) / P) * P;
    g.fillRect(x, y, P, P * 2);
    g.fillRect(x + P * 2, y + P, P, P);
  }
  // Circuit lines (digital worlds)
  if (theme.trace) {
    for (let i = 0; i < 16; i++) {
      let x = Math.floor((rnd() * MAP_W) / TILE) * TILE + 16;
      let y = Math.floor((rnd() * MAP_H) / TILE) * TILE + 16;
      g.fillStyle = theme.trace;
      g.globalAlpha = 0.3;
      g.fillRect(x - P, y - P, P * 3, P * 3);
      for (let k = 0; k < 3; k++) {
        const len = TILE * (1 + Math.floor(rnd() * 3));
        if (k % 2 === 0) { g.fillRect(x + P, y, len, P); x += len; } else { g.fillRect(x, y + P, P, len); y += len; }
      }
      g.fillRect(x - P, y - P, P * 3, P * 3);
      g.globalAlpha = 1;
    }
  }
  // Flowers (forest)
  const petals = theme.flowers || [];
  for (let i = 0; i < (petals.length ? 46 : 0); i++) {
    const x = Math.floor((rnd() * (MAP_W - 16)) / P) * P + 4;
    const y = Math.floor((rnd() * (MAP_H - 16)) / P) * P + 4;
    g.fillStyle = petals[Math.floor(rnd() * petals.length)];
    g.fillRect(x, y, P, P);
    g.fillRect(x - P, y, P, P);
    g.fillRect(x + P, y, P, P);
    g.fillRect(x, y - P, P, P);
    g.fillRect(x, y + P, P, P);
    g.fillStyle = '#ffcf33';
    g.fillRect(x, y, P, P);
  }
  // Start pad
  const sx = map.spawn.x - TILE / 2;
  const sy = map.spawn.y - TILE / 2;
  [theme.pad[0], theme.pad[1], theme.pad[2]].forEach((color, i) => {
    g.fillStyle = color;
    g.fillRect(sx + i * P, sy + i * P, TILE - i * P * 2, TILE - i * P * 2);
  });

  // Walls and obstacles
  for (const o of map.solids) {
    if (o.wall) g.drawImage(sprites[level.wall], o.x, o.y, TILE, TILE);
    else {
      shadow(g, o.x + TILE / 2, o.y + TILE - 3, 13, 5);
      g.drawImage(sprites[level.obstacleSprites[o.pick]], o.x, o.y, TILE, TILE);
    }
  }

  // Map border
  g.fillStyle = theme.border;
  g.fillRect(0, 0, MAP_W, P);
  g.fillRect(0, MAP_H - P, MAP_W, P);
  g.fillRect(0, 0, P, MAP_H);
  g.fillRect(MAP_W - P, 0, P, MAP_H);
  return c;
}

function drawCoin(ctx, coin, t, sprite, spins) {
  const bob = Math.sin(t * 4 + coin.phase) * 3;
  const sx = spins ? Math.max(0.18, Math.abs(Math.cos(t * 3 + coin.phase))) : 1; // coins spin
  shadow(ctx, coin.x, coin.y + 11, 8 * (0.6 + sx * 0.4), 3);
  const w = 32 * sx;
  ctx.drawImage(sprite, coin.x - w / 2, coin.y - 18 + bob, w, 32);
}

function drawEnemy(ctx, e, t) {
  const size = e.name ? 64 : 32; // mini-bosses are big
  const h = size * (1 + Math.sin(t * 8 + e.phase) * 0.06);
  shadow(ctx, e.x, e.y + size * 0.38, size * 0.35, 4);
  ctx.save();
  ctx.translate(e.x, e.y + size * 0.44);
  if (e.vx < 0) ctx.scale(-1, 1);
  if (e.summoned && e.stun > 0.35) ctx.globalAlpha = 0.5; // still appearing
  else if (e.stun > 0 || (e.aim > 0 && Math.floor(t * 14) % 2)) ctx.filter = 'brightness(1.9)';
  ctx.drawImage(sprites[e.sprite], -size / 2, -h + 2, size, h);
  ctx.restore();
  if (e.stun > 0.6) label(ctx, 'z', e.x + 12, e.y - size / 2, '#3de0ff');
  if (e.hp < e.maxHp || e.name) {
    const w = e.name ? 60 : 26;
    const y = e.y - size * 0.75;
    ctx.fillStyle = '#0a0418';
    ctx.fillRect(e.x - w / 2, y, w, 6);
    ctx.fillStyle = '#ff4f6a';
    ctx.fillRect(e.x - w / 2 + 2, y + 2, (w - 4) * (e.hp / e.maxHp), 2);
    if (e.name) label(ctx, e.name, e.x, y - 5, '#ffb3d4', 8);
  }
}

function drawPlayer(ctx, game) {
  const p = game.player;
  const walking = p.moving && game.state === 'playing';
  const frame = walking && Math.floor(p.walkT * 9) % 2 === 1 ? sprites.playerB : sprites.playerA;
  const bob = walking ? -Math.abs(Math.sin(p.walkT * 18)) * 2 : 0;
  if (game.invuln > 0 && Math.floor(game.anim * 14) % 2 === 0) ctx.globalAlpha = 0.35;
  shadow(ctx, p.x, p.y + 13, 11, 4);
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.facing < 0) ctx.scale(-1, 1);
  ctx.drawImage(frame, -16, -20 + bob, 32, 32);
  ctx.restore();
  ctx.globalAlpha = 1;
  if (p.shieldT > 0) { // Firewall Shield
    ctx.fillStyle = p.shieldT < 0.8 && Math.floor(game.anim * 10) % 2 ? '#ff9a3d' : '#ffcf33';
    for (let i = 0; i < 10; i++) {
      const a = game.anim * 4 + (i * Math.PI) / 5;
      ctx.fillRect(Math.round(p.x + Math.cos(a) * 25) - 3, Math.round(p.y - 3 + Math.sin(a) * 25) - 3, 6, 6);
    }
  }
  if (p.jam > 0) label(ctx, 'JAMMED', p.x, p.y - 28, '#ff7a90', 8);
}

// Rings of the special abilities
function drawEffects(ctx, game) {
  const colors = { blast: '#7dff6a', emp: '#ffe14d', shield: '#ff9a3d' };
  for (const f of game.effects) {
    const k = f.age / 0.45;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = colors[f.id];
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n;
      const r = f.r * Math.min(1, k * 1.5);
      ctx.fillRect(Math.round(f.x + Math.cos(a) * r) - 5, Math.round(f.y + Math.sin(a) * r) - 5, 10, 10);
    }
  }
  ctx.globalAlpha = 1;
}

export function drawGame(ctx, game, mapCanvas) {
  ctx.save();
  ctx.clearRect(0, 0, MAP_W, MAP_H);
  if (game.shake > 0) {
    ctx.translate(Math.round((Math.random() - 0.5) * 8), Math.round((Math.random() - 0.5) * 8));
  }
  ctx.drawImage(mapCanvas, 0, 0);

  const { level, mission } = game;
  drawMissionGround(ctx, mission, level);
  drawHazards(ctx, game.hazards, game.anim);
  for (const c of game.coins) if (!c.collected) drawCoin(ctx, c, game.anim, sprites[level.item], level.item === 'coin');
  for (const h of game.hearts) ctx.drawImage(sprites.heart, h.x - 16, h.y - 16 + Math.sin(game.anim * 5) * 3, 32, 32);

  // Draw everything that stands on the ground back-to-front, so lower sprites overlap higher ones.
  const drawables = game.enemies.map((e) => ({ y: e.y, draw: () => drawEnemy(ctx, e, game.anim) }));
  drawables.push({ y: game.player.y, draw: () => { drawTrail(ctx, game.player); drawPlayer(ctx, game); drawSlash(ctx, game.player); } });
  for (const e of mission.entities) if (e.kind !== 'rune') drawables.push({ y: e.y, draw: () => drawEntity(ctx, mission, e) });
  if (mission.boss && !mission.has(mission.stage.boss.step)) drawables.push({ y: mission.boss.y, draw: () => drawBoss(ctx, mission) });
  if (mission.friend) drawables.push({ y: mission.friend.y, draw: () => drawFriend(ctx, mission.friend, game.anim) });
  drawables.sort((a, b) => a.y - b.y).forEach((d) => d.draw());
  drawShots(ctx, game.hazards, game.anim);
  drawEffects(ctx, game);

  for (const b of game.bits) {
    ctx.globalAlpha = Math.max(0, 1 - b.age / b.life);
    ctx.fillStyle = b.color;
    ctx.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
  }
  ctx.globalAlpha = 1;
  drawMissionTop(ctx, mission);

  // Floating "+10" texts
  ctx.font = '12px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  for (const f of game.texts) {
    const k = f.age / 0.9;
    ctx.globalAlpha = Math.max(0, 1 - k);
    ctx.fillStyle = '#000';
    ctx.fillText(f.label, f.x + 2, f.y - 16 - k * 28 + 2);
    ctx.fillStyle = '#ffe14d';
    ctx.fillText(f.label, f.x, f.y - 16 - k * 28);
  }
  ctx.globalAlpha = 1;

  if (game.hitFlash > 0) {
    ctx.fillStyle = `rgba(255,40,60,${Math.min(0.4, game.hitFlash * 1.6)})`;
    ctx.fillRect(0, 0, MAP_W, MAP_H);
  }
  ctx.restore();
}
