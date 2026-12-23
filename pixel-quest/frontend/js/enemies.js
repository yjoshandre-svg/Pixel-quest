// Enemies: types, spawning and behaviour (ai):
//   wander    walks in random directions
//   patrol    walks straight and turns around at walls
//   chase     follows the player when he is near
//   shoot     walks around and shoots at the player
//   charge    stops, blinks, then rushes at the player
//   teleport  jumps to a new place near the player, then follows him
import { MAP_W, MAP_H } from './config.js';
import { rand, distance, shuffle, centeredRect, hitsObstacle, rectsOverlap } from './utils.js';

export const ENEMY_TYPES = {
  // Byte Forest
  slime: { sprite: 'enemyPurple', hp: 1, speed: 70, ai: 'wander' },
  redSlime: { sprite: 'enemyRed', hp: 2, speed: 85, ai: 'patrol' },
  beetle: { sprite: 'beetle', hp: 2, speed: 78, ai: 'chase', range: 140 },
  // Hardware City
  robot: { sprite: 'robotOrange', hp: 2, speed: 85, ai: 'patrol' },
  drone: { sprite: 'drone', hp: 2, speed: 65, ai: 'shoot' },
  guard: { sprite: 'robotRed', hp: 3, speed: 70, ai: 'charge', range: 190 },
  // Network Kingdom
  dataBug: { sprite: 'dataBug', hp: 2, speed: 100, ai: 'wander' },
  dataRed: { sprite: 'dataBugRed', hp: 3, speed: 100, ai: 'chase', range: 170 },
  wraith: { sprite: 'wraith', hp: 3, speed: 70, ai: 'shoot' },
  // Cybersecurity Dungeon
  malware: { sprite: 'malware', hp: 3, speed: 108, ai: 'chase', range: 210 },
  phantom: { sprite: 'ghost', hp: 3, speed: 90, ai: 'teleport', range: 200 },
  worm: { sprite: 'worm', hp: 4, speed: 130, ai: 'patrol' },
  // Code Master Realm
  glitch: { sprite: 'glitch', hp: 3, speed: 105, ai: 'teleport', range: 240 },
  bug: { sprite: 'glitchPink', hp: 4, speed: 118, ai: 'chase', range: 240 },
  cube: { sprite: 'cube', hp: 4, speed: 75, ai: 'shoot' },
  // Mini-bosses of the final world
  miniSlime: { sprite: 'miniSlime', name: 'GLITCH SLIME', hp: 9, speed: 68, ai: 'chase', range: 900, size: 52, ring: true },
  miniBot: { sprite: 'miniBot', name: 'GLITCH BOT', hp: 11, speed: 70, ai: 'charge', range: 380, size: 52 },
  miniVirus: { sprite: 'miniVirus', name: 'GLITCH VIRUS', hp: 12, speed: 60, ai: 'teleport', range: 900, size: 52, burst: true },
};

export const ENEMY_SIZE = 22;
const MIN_SEPARATION = 90;

function pickDirection(e) {
  if (e.ai === 'patrol') {
    const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(Math.random() * 4)];
    e.vx = dx * e.speed;
    e.vy = dy * e.speed;
    e.turnTimer = Infinity; // patrols only turn when they hit something
  } else {
    const a = rand(0, Math.PI * 2);
    e.vx = Math.cos(a) * e.speed * 0.8;
    e.vy = Math.sin(a) * e.speed * 0.8;
    e.turnTimer = rand(1, 2.5);
  }
}

export function makeEnemy(type, x, y, { stun = 0, summoned = false } = {}) {
  const def = ENEMY_TYPES[type];
  const e = {
    ...def, type, x, y, maxHp: def.hp, size: def.size || ENEMY_SIZE, summoned,
    vx: 0, vy: 0, stun, turnTimer: 0, action: rand(1.5, 3), rush: 0, aim: 0, phase: rand(0, Math.PI * 2),
  };
  pickDirection(e);
  return e;
}

// list = enemy type names. They start far from the player and from each other.
export function createEnemies(list, tiles, from, safe = 200, options) {
  const free = shuffle(tiles).filter((t) => distance(t.x, t.y, from.x, from.y) >= safe);
  const picked = [];
  for (const t of free) {
    if (picked.length >= list.length) break;
    if (picked.every((p) => distance(p.x, p.y, t.x, t.y) >= MIN_SEPARATION)) picked.push(t);
  }
  for (const t of free) {
    if (picked.length >= list.length) break;
    if (!picked.includes(t)) picked.push(t);
  }
  return picked.map((t, i) => makeEnemy(list[i], t.x, t.y, options));
}

// ctx = { player, hazards, tiles, sound } (without it enemies only walk around)
function think(e, dt, ctx) {
  const d = distance(e.x, e.y, ctx.player.x, ctx.player.y);
  const angle = Math.atan2(ctx.player.y - e.y, ctx.player.x - e.x);
  const go = (speed) => {
    e.vx = Math.cos(angle) * speed;
    e.vy = Math.sin(angle) * speed;
    e.turnTimer = 0.4;
  };
  e.action -= dt;
  if (e.ai === 'chase' && d < e.range) go(e.speed);
  if (e.ai === 'shoot' && e.action <= 0) {
    e.action = 2.6;
    if (d < 340) ctx.hazards.shoot(e.x, e.y, angle, 140);
  }
  if (e.ai === 'charge') {
    if (e.aim > 0) { // blinking before the rush
      e.vx = e.vy = 0;
      e.aim -= dt;
      if (e.aim <= 0) {
        e.rush = 0.6;
        go(e.speed * 4);
        e.turnTimer = 0.6;
      }
    } else if (e.rush > 0) e.rush -= dt;
    else if (e.action <= 0 && d < e.range) {
      e.aim = 0.6;
      e.action = 2.8;
    }
  }
  if (e.ai === 'teleport') {
    if (e.action <= 0) {
      e.action = e.burst ? 2.6 : 3.4;
      const spots = ctx.tiles.filter((t) => {
        const k = distance(t.x, t.y, ctx.player.x, ctx.player.y);
        return k > 110 && k < 210;
      });
      if (d < e.range && spots.length) {
        const s = spots[Math.floor(Math.random() * spots.length)];
        e.x = s.x;
        e.y = s.y;
        e.stun = 0.45; // visible before it moves, so the player can react
        if (e.burst) for (let i = 0; i < 8; i++) ctx.hazards.shoot(e.x, e.y, (i * Math.PI) / 4, 130);
      }
    } else if (d < e.range) go(e.speed * 0.8);
  }
  if (e.ring && e.action <= 0) {
    e.action = 3;
    ctx.hazards.ring(e.x, e.y, 190);
  }
}

export function updateEnemies(list, dt, obstacles, ctx = null) {
  for (const e of list) {
    if (e.stun > 0) { // hit by the player, or just appeared
      e.stun -= dt;
      continue;
    }
    e.turnTimer -= dt;
    if (ctx) think(e, dt, ctx);
    if (e.turnTimer <= 0 && e.aim <= 0) pickDirection(e);

    const half = e.size / 2;
    // X axis
    let nx = e.x + e.vx * dt;
    if (nx < half || nx > MAP_W - half || hitsObstacle(centeredRect(nx, e.y, e.size), obstacles)) {
      e.vx = -e.vx; // bounce
      nx = e.x;
    }
    e.x = nx;
    // Y axis
    let ny = e.y + e.vy * dt;
    if (ny < half || ny > MAP_H - half || hitsObstacle(centeredRect(e.x, ny, e.size), obstacles)) {
      e.vy = -e.vy;
      ny = e.y;
    }
    e.y = ny;
  }
}

// Slightly smaller hitboxes than the sprites, so hits feel fair.
export function enemyTouchesPlayer(e, p) {
  return rectsOverlap(centeredRect(e.x, e.y, e.size - 4), centeredRect(p.x, p.y, p.size - 4));
}
