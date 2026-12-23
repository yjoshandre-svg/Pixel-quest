// Player: creation and movement (keyboard input -> position, with map and obstacle collision).
import { MAP_W, MAP_H, PLAYER_SPEED } from './config.js';
import { clamp, centeredRect, hitsObstacle } from './utils.js';

export const PLAYER_SIZE = 20;

export function createPlayer() {
  return { x: MAP_W / 2, y: MAP_H / 2, size: PLAYER_SIZE, facing: 1, moving: false, walkT: 0 };
}

// dirs = { up, down, left, right } booleans. Movement is scaled by delta time (dt, in seconds).
export function updatePlayer(p, dirs, dt, obstacles, speed = 1) {
  let dx = (dirs.right ? 1 : 0) - (dirs.left ? 1 : 0);
  let dy = (dirs.down ? 1 : 0) - (dirs.up ? 1 : 0);
  p.moving = dx !== 0 || dy !== 0;
  if (!p.moving) return;

  if (dx !== 0 && dy !== 0) {
    dx *= Math.SQRT1_2; // same speed in diagonals
    dy *= Math.SQRT1_2;
  }
  if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
  p.walkT += dt;

  const half = p.size / 2;
  const step = PLAYER_SPEED * speed * dt;

  // Move one axis at a time so the player can slide along walls and obstacles.
  const nx = clamp(p.x + dx * step, half, MAP_W - half); // map boundary
  if (!hitsObstacle(centeredRect(nx, p.y, p.size), obstacles)) p.x = nx;
  const ny = clamp(p.y + dy * step, half, MAP_H - half);
  if (!hitsObstacle(centeredRect(p.x, ny, p.size), obstacles)) p.y = ny;
}
