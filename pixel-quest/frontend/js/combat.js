// Player combat: attack (SPACE), dash (SHIFT) and the special abilities (Q).
import { distance, centeredRect, hitsObstacle, clamp } from './utils.js';
import { MAP_W, MAP_H } from './config.js';

export const ATTACK_COOLDOWN = 0.35;
export const ATTACK_TIME = 0.18; // how long the slash is visible
export const DASH_COOLDOWN = 1.2;
export const DASH_TIME = 0.18;
export const DASH_SPEED = 3; // times the normal speed
export const ENEMY_POINTS = 5;
const REACH = 22; // distance from the player to the centre of the slash
const RADIUS = 32;

// Special abilities. The player gets a new one for each of the first three worlds.
export const ABILITIES = [
  { id: 'blast', name: 'ANTIVIRUS BLAST', icon: 'iconBlast', cooldown: 8, radius: 105, damage: 2, tip: 'damages everything around you' },
  { id: 'emp', name: 'EMP ATTACK', icon: 'iconEmp', cooldown: 12, radius: 230, stun: 3, tip: 'freezes nearby enemies for 3 seconds' },
  { id: 'shield', name: 'FIREWALL SHIELD', icon: 'iconShield', cooldown: 15, time: 3, tip: 'protects you for 3 seconds' },
];

export function resetCombat(p) {
  Object.assign(p, {
    dir: { x: 0, y: -1 }, attackT: 0, attackCd: 0, dashT: 0, dashCd: 0, dashDirs: null, trail: [],
    shieldT: 0, skillCds: [0, 0, 0], jam: 0,
  });
}

export function tickCombat(p, dirs, dt) {
  const x = (dirs.right ? 1 : 0) - (dirs.left ? 1 : 0);
  const y = (dirs.down ? 1 : 0) - (dirs.up ? 1 : 0);
  if (x || y) {
    const len = Math.hypot(x, y);
    p.dir = { x: x / len, y: y / len };
  }
  for (const key of ['attackT', 'attackCd', 'dashT', 'dashCd', 'shieldT', 'jam']) p[key] = Math.max(0, p[key] - dt);
  p.skillCds = p.skillCds.map((cd) => Math.max(0, cd - dt));
  if (p.dashT > 0) p.trail.push({ x: p.x, y: p.y, age: 0 });
  for (const t of p.trail) t.age += dt;
  p.trail = p.trail.filter((t) => t.age < 0.2);
}

export const slashPoint = (p) => ({ x: p.x + p.dir.x * REACH, y: p.y + p.dir.y * REACH });

// Returns false while the attack is still cooling down.
export function startAttack(p) {
  if (p.attackCd > 0) return false;
  p.attackCd = ATTACK_COOLDOWN;
  p.attackT = ATTACK_TIME;
  return true;
}

export function startDash(p) {
  if (p.dashCd > 0 || p.jam > 0) return false;
  p.dashCd = DASH_COOLDOWN;
  p.dashT = DASH_TIME;
  const { x, y } = p.dir;
  p.dashDirs = { left: x < -0.1, right: x > 0.1, up: y < -0.1, down: y > 0.1 };
  return true;
}

// Damages one enemy and pushes it away from (fromX, fromY).
export function hurtEnemy(e, damage, fromX, fromY, obstacles, stun = 0.35) {
  e.hp -= damage;
  e.stun = Math.max(e.stun, e.name ? 0.1 : stun); // mini-bosses are hard to stop
  const len = distance(e.x, e.y, fromX, fromY) || 1;
  const push = e.name ? 4 : 20;
  const half = e.size / 2;
  const nx = clamp(e.x + ((e.x - fromX) / len) * push, half, MAP_W - half);
  const ny = clamp(e.y + ((e.y - fromY) / len) * push, half, MAP_H - half);
  if (!hitsObstacle(centeredRect(nx, ny, e.size), obstacles)) {
    e.x = nx;
    e.y = ny;
  }
}

// Does the slash touch a square target?
export function slashTouches(p, target, size) {
  const s = slashPoint(p);
  const dx = Math.max(0, Math.abs(s.x - target.x) - size / 2);
  const dy = Math.max(0, Math.abs(s.y - target.y) - size / 2);
  return Math.hypot(dx, dy) < RADIUS;
}
