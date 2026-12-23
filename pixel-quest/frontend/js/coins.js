// Coins and other bonus items: random placement on free map tiles, and collection.
import { distance, shuffle, centeredRect, rectsOverlap } from './utils.js';

export const COIN_SIZE = 20;
const MIN_FROM_SPAWN = 80;
const MIN_SEPARATION = 64;

// tiles = free tiles, avoid = points that must stay clear (spawn, mission objects, exit)
export function spawnCoins(count, tiles, avoid = []) {
  const free = shuffle(tiles).filter((t) => avoid.every((a, i) => distance(t.x, t.y, a.x, a.y) >= (i ? 40 : MIN_FROM_SPAWN)));
  const picked = [];
  for (const t of free) {
    if (picked.length >= count) break;
    if (picked.every((p) => distance(p.x, p.y, t.x, t.y) >= MIN_SEPARATION)) picked.push(t);
  }
  for (const t of free) {
    if (picked.length >= count) break;
    if (!picked.includes(t)) picked.push(t);
  }
  return picked.map((t) => ({
    // Small random offset, but always inside its own free tile (so never on an obstacle).
    x: t.x + (Math.random() - 0.5) * 10,
    y: t.y + (Math.random() - 0.5) * 10,
    size: COIN_SIZE,
    phase: Math.random() * Math.PI * 2,
    collected: false,
  }));
}

// Marks touched coins as collected and returns them.
export function collectCoins(coins, player) {
  const hits = [];
  const pr = centeredRect(player.x, player.y, player.size);
  for (const c of coins) {
    if (!c.collected && rectsOverlap(pr, centeredRect(c.x, c.y, c.size))) {
      c.collected = true;
      hits.push(c);
    }
  }
  return hits;
}
