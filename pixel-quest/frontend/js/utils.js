// Small helpers shared by the game modules.

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const rand = (min, max) => min + Math.random() * (max - min);
export const distance = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// Axis-aligned rectangle overlap (the collision test used everywhere).
export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function centeredRect(cx, cy, size) {
  return { x: cx - size / 2, y: cy - size / 2, w: size, h: size };
}

export function hitsObstacle(rect, obstacles) {
  return obstacles.some((o) => rectsOverlap(rect, o));
}

export function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

