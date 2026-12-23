// Everything that can hurt the player besides touching an enemy:
//   shots  small projectiles
//   zones  marked areas on the floor: a warning first, then dangerous for a moment
//   rings  shockwaves that grow (dash through them or run away)
import { MAP_W, MAP_H } from './config.js';
import { distance, centeredRect, rectsOverlap, hitsObstacle } from './utils.js';

export class Hazards {
  constructor() {
    this.clear();
  }

  clear() {
    this.shots = [];
    this.zones = [];
    this.rings = [];
  }

  shoot(x, y, angle, speed, { homing = 0, color = '#ff4f9a', life = 6 } = {}) {
    this.shots.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, size: 12, homing, color, life });
  }

  // shape: { r } for a circle or { w, h } for a box, with x and y as the centre
  zone(shape, { warn = 0.8, active = 0.35, look = 'fire' } = {}) {
    this.zones.push({ ...shape, warn, warnTotal: warn, active, look });
  }

  ring(x, y, max, speed = 190) {
    this.rings.push({ x, y, r: 16, max, speed });
  }

  update(dt, player, obstacles) {
    for (const s of this.shots) {
      s.life -= dt;
      if (s.homing > 0) { // turns towards the player for a while
        s.homing -= dt;
        const want = Math.atan2(player.y - s.y, player.x - s.x);
        const speed = Math.hypot(s.vx, s.vy);
        s.vx += (Math.cos(want) * speed - s.vx) * Math.min(1, dt * 2.2);
        s.vy += (Math.sin(want) * speed - s.vy) * Math.min(1, dt * 2.2);
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    this.shots = this.shots.filter((s) => s.life > 0 && s.x > 0 && s.x < MAP_W && s.y > 0 && s.y < MAP_H
      && !hitsObstacle(centeredRect(s.x, s.y, 4), obstacles));
    for (const z of this.zones) {
      if (z.warn > 0) z.warn -= dt;
      else z.active -= dt;
    }
    this.zones = this.zones.filter((z) => z.warn > 0 || z.active > 0);
    for (const r of this.rings) r.r += r.speed * dt;
    this.rings = this.rings.filter((r) => r.r < r.max);
  }

  // True when the player is hit. A shot disappears after it hits.
  hits(p) {
    const box = centeredRect(p.x, p.y, p.size - 6);
    const shot = this.shots.find((s) => rectsOverlap(box, centeredRect(s.x, s.y, s.size - 2)));
    if (shot) {
      this.shots = this.shots.filter((s) => s !== shot);
      return true;
    }
    if (this.zones.some((z) => z.warn <= 0 && (z.r
      ? distance(p.x, p.y, z.x, z.y) < z.r + 4
      : Math.abs(p.x - z.x) < z.w / 2 + 5 && Math.abs(p.y - z.y) < z.h / 2 + 5))) return true;
    return this.rings.some((r) => Math.abs(distance(p.x, p.y, r.x, r.y) - r.r) < 9);
  }
}
