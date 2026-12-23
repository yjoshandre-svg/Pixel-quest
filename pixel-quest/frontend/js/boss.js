// Boss engine and the five bosses. A boss is a small state machine:
//   move -> warning ("!") -> attack -> move ...
// guard decides how it can be hurt:
//   dizzy     always, and double damage while it is dizzy after its own charge
//   terminal  only for a few seconds after the player used a terminal
//   core      free until the last phase, then ALL terminals are needed
import { MAP_W, MAP_H, TILE } from './config.js';
import { rand, distance, clamp, centeredRect, rectsOverlap } from './utils.js';

const CX = MAP_W / 2;
const inside = (v, max, m = 60) => clamp(v, m, max - m);

// ---- Attacks: (boss, player, hazards, game) ------------------------------------------------
const ATTACKS = {
  // Forest Guardian
  shockwave(b, p, h) { h.ring(b.x, b.y, 230); if (b.phase) b.later(0.7, () => h.ring(b.x, b.y, 230)); },
  branches(b, p, h) {
    h.zone({ x: p.x, y: p.y, r: 32 }, { warn: 0.95, look: 'branch' });
    for (let i = 0; i < 4 + b.phase * 2; i++) h.zone({ x: rand(60, MAP_W - 60), y: rand(70, MAP_H - 60), r: 32 }, { warn: 0.95, look: 'branch' });
  },
  charge(b, p) { b.rushTo(p.x, p.y, 330, 1); },
  // Mega Robot
  laser(b, p, h) {
    h.zone({ x: CX, y: p.y, w: MAP_W, h: 26 }, { warn: 0.85, active: 0.45, look: 'laser' });
    h.zone({ x: p.x, y: MAP_H / 2, w: 26, h: MAP_H }, { warn: 0.85, active: 0.45, look: 'laser' });
  },
  punch(b, p, h) {
    for (let i = 0; i < 2 + b.phase; i++) b.later(i * 0.55, () => h.zone({ x: p.x, y: p.y, r: 52 }, { warn: 0.6, active: 0.25, look: 'fist' }));
  },
  ram(b, p) { // rushes three times in straight lines
    const go = () => (Math.abs(p.x - b.x) > Math.abs(p.y - b.y) ? b.rushTo(p.x, b.y, 380, 0) : b.rushTo(b.x, p.y, 380, 0));
    go();
    b.later(0.9, go);
    if (b.phase) b.later(1.8, go);
  },
  // Corrupted Server
  burst(b, p, h) {
    const aim = Math.atan2(p.y - b.y, p.x - b.x);
    for (const s of b.phase ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.3, 0, 0.3]) h.shoot(b.x, b.y, aim + s, 175);
  },
  circle(b, p, h) {
    const n = b.phase ? 14 : 10;
    const start = rand(0, Math.PI);
    for (let i = 0; i < n; i++) h.shoot(b.x, b.y, start + (i * Math.PI * 2) / n, 135);
  },
  disrupt(b, p, h) { // network lanes: stand between them
    const from = rand(0, 1) < 0.5 ? 100 : 150;
    for (let y = from; y < MAP_H - 30; y += 100) h.zone({ x: CX, y, w: MAP_W, h: 34 }, { warn: 1, active: 0.5, look: 'data' });
  },
  summonData(b, p, h, game) { game.summon(['dataBug', 'dataRed'], 4, b); },
  // Malware Overlord
  virus(b, p, h) {
    for (let i = 0; i < 3 + b.phase; i++) b.later(i * 0.25, () => h.shoot(b.x, b.y, rand(0, Math.PI * 2), 125, { homing: 2.6, color: '#4cd964', life: 5 }));
  },
  infect(b, p, h) {
    h.zone({ x: p.x, y: p.y, r: 42 }, { warn: 1, active: 5, look: 'virus' });
    for (let i = 0; i < 2 + b.phase; i++) h.zone({ x: rand(70, MAP_W - 70), y: rand(80, MAP_H - 60), r: 42 }, { warn: 1, active: 5, look: 'virus' });
  },
  jam(b, p, h, game) {
    p.jam = 4;
    game.addText('ABILITIES JAMMED!', p.x, p.y - 20);
    ATTACKS.spiral(b, p, h);
  },
  spiral(b, p, h) {
    const start = rand(0, 6);
    const arms = b.phase ? 3 : 2;
    for (let i = 0; i < 12; i++) b.later(i * 0.11, () => { for (let k = 0; k < arms; k++) h.shoot(b.x, b.y, start + i * 0.42 + (k * Math.PI * 2) / arms, 140, { color: b.def.shot }); });
  },
  summonMalware(b, p, h, game) { game.summon(['malware', 'phantom'], 4, b); },
  // Ultimate Glitch
  blink(b, p, h) { // teleport, then fast shots
    b.teleport(p);
    b.later(0.35, () => { const a = Math.atan2(p.y - b.y, p.x - b.x); for (const s of [-0.22, 0, 0.22]) h.shoot(b.x, b.y, a + s, 230, { color: '#ffe14d' }); });
  },
  cross(b, p, h) {
    const start = rand(0, 1);
    for (const v of [115, 165]) for (let i = 0; i < 8; i++) h.shoot(b.x, b.y, start + (i * Math.PI) / 4 + (v > 120 ? 0.39 : 0), v, { color: '#ff4f9a' });
  },
  corrupt(b, p, h) { // broken floor tiles, always one under the player
    const size = TILE * 2;
    const spots = new Set([`${Math.floor(p.x / size)},${Math.floor(p.y / size)}`]);
    while (spots.size < 12 + b.phase * 5) spots.add(`${Math.floor(rand(0, 13))},${Math.floor(rand(0, 9))}`);
    for (const s of spots) {
      const [c, r] = s.split(',').map(Number);
      h.zone({ x: c * size + TILE, y: r * size + TILE, w: size - 6, h: size - 6 }, { warn: 1.05, active: 0.5, look: 'glitch' });
    }
  },
  summonGlitch(b, p, h, game) { game.summon(b.phase ? ['bug', 'cube'] : ['glitch'], b.phase ? 4 : 2, b); },
  collapse(b, p, h) { ATTACKS.corrupt(b, p, h); b.later(0.5, () => h.ring(b.x, b.y, 330)); },
};

// ---- The five bosses -----------------------------------------------------------------------
export const BOSSES = {
  guardian: {
    name: 'CORRUPTED FOREST GUARDIAN', sprite: 'bossGuardian', hp: 18, guard: 'dizzy', move: 'walk', speed: 42, wait: 2.1,
    phases: [{ to: 0.5, attacks: ['shockwave', 'branches', 'charge'] }, { to: 0, attacks: ['branches', 'shockwave', 'charge'] }],
    intro: ['GRRROOO! The corruption controls me. Nobody leaves this forest!', 'TIP: When he charges and stops, he is DIZZY. Hit him then for double damage!'],
    weakTip: 'He is dizzy! Double damage!', tip: 'Dodge the charge, then attack while he is dizzy!',
    shot: '#7dff6a',
  },
  megabot: {
    name: 'MALFUNCTIONING MEGA ROBOT', sprite: 'bossMegabot', hp: 18, guard: 'terminal', weak: 4.5, recharge: 8, move: 'slide', speed: 1, wait: 1.7,
    phases: [{ to: 0.5, attacks: ['laser', 'punch', 'ram'] }, { to: 0, attacks: ['punch', 'laser', 'ram'] }],
    intro: ['BEEP. ERROR 404: KINDNESS NOT FOUND. DESTROY INTRUDER!', 'TIP: His armor blocks everything. Use a glowing REPAIR TERMINAL (E) to switch it off, then attack!'],
    weakTip: 'The armor is off! Attack!', tip: 'Press E at a glowing repair terminal to remove his armor!',
    shot: '#ffcf33',
  },
  server: {
    name: 'CORRUPTED SERVER', sprite: 'boss', hp: 20, guard: 'terminal', weak: 4.5, recharge: 8, move: 'slide', speed: 1, wait: 1.5,
    phases: [
      { to: 0.66, attacks: ['burst', 'circle', 'disrupt'] },
      { to: 0.33, attacks: ['summonData', 'disrupt', 'burst', 'circle'] },
      { to: 0, attacks: ['circle', 'disrupt', 'burst', 'summonData'] },
    ],
    intro: ['BZZT! I am the server now. No more data for anyone!', 'TIP: Restart the network terminals (E) to expose his weak spot. Stand BETWEEN the data lanes!'],
    weakTip: 'The shield is down! Attack!', tip: 'Press E at a glowing network terminal to drop the shield!',
    shot: '#ff4f9a',
  },
  overlord: {
    name: 'MALWARE OVERLORD', sprite: 'bossOverlord', hp: 24, guard: 'terminal', weak: 4.5, recharge: 8, move: 'drift', speed: 1, wait: 1.35,
    phases: [
      { to: 0.66, attacks: ['virus', 'infect', 'spiral'] },
      { to: 0.33, attacks: ['summonMalware', 'infect', 'jam', 'virus'] },
      { to: 0, attacks: ['jam', 'infect', 'virus', 'spiral', 'summonMalware'] },
    ],
    intro: ['HA HA HA! I infected every file in this place. You are next!', 'TIP: Run to an ANTIVIRUS STATION (E) to weaken him. He can jam your dash and abilities, so keep moving!'],
    weakTip: 'Antivirus works! Attack!', tip: 'Press E at a glowing antivirus station to weaken him!',
    shot: '#4cd964',
  },
  glitch: {
    name: 'THE ULTIMATE GLITCH', sprite: 'bossGlitch', hp: 36, guard: 'core', weak: 7, recharge: 0, move: 'teleport', speed: 1, wait: 1.15,
    phases: [
      { to: 0.67, attacks: ['blink', 'cross', 'summonGlitch'], say: '' },
      { to: 0.34, attacks: ['spiral', 'corrupt', 'blink', 'summonGlitch', 'cross'], say: 'PHASE 2: FASTER!' },
      { to: 0, attacks: ['collapse', 'spiral', 'blink', 'corrupt'], say: 'PHASE 3: THE ARENA IS UNSTABLE!' },
    ],
    intro: ['I AM EVERY BUG. EVERY CRASH. EVERY ERROR. YOUR UNIVERSE ENDS HERE!', 'TIP: Use everything you learned. At the end he hides his core: activate ALL THREE system terminals!'],
    weakTip: 'The core is open! Attack!', tip: 'Activate all 3 system terminals to open the core!',
    shot: '#3de0ff',
  },
};

const WARN_TIME = 0.55;
export const BOSS_SIZE = 72;

export class Boss {
  constructor(id, game) {
    this.def = BOSSES[id];
    this.id = id;
    this.game = game;
    this.x = CX;
    this.y = 150;
    this.maxHp = this.def.hp;
    this.hp = this.maxHp;
    this.phase = 0;
    this.weak = 0;
    this.t = 0;
    this.moveT = 0;
    this.wait = 1.8;
    this.warn = 0;
    this.nextAttack = '';
    this.count = 0;
    this.rush = null; // { vx, vy, t, dizzy }
    this.timers = [];
    this.hurt = 0;
    this.frozen = 0;
    this.used = new Set(); // attack names, for the tests
  }

  get shielded() {
    if (this.weak > 0) return false;
    return this.def.guard === 'terminal' || (this.def.guard === 'core' && this.phase === 2);
  }

  later(t, run) { this.timers.push({ t, run }); }

  // Weakness exposed: the boss is stunned for a moment.
  expose(time = this.def.weak) {
    this.weak = time;
    this.warn = 0;
    this.rush = null;
    this.timers = [];
    this.wait = 0.8;
  }

  // Returns the damage that was done (0 = blocked).
  damage(amount) {
    if (this.shielded || this.hp <= 0) return 0;
    const done = this.def.guard === 'dizzy' && this.weak > 0 ? amount * 2 : amount;
    this.hp = Math.max(0, this.hp - done);
    this.hurt = 0.15;
    if (this.hp > 0 && this.hp / this.maxHp <= this.def.phases[this.phase].to) this.startPhase(this.phase + 1);
    return done;
  }

  startPhase(n) {
    this.phase = n;
    this.weak = 0;
    this.timers = [];
    this.wait = 1.6;
    this.game.onBossPhase(this);
  }

  rushTo(x, y, speed, dizzy) {
    const d = distance(this.x, this.y, x, y) || 1;
    this.rush = { vx: ((x - this.x) / d) * speed, vy: ((y - this.y) / d) * speed, t: Math.min(1, (d + 50) / speed), dizzy };
  }

  teleport(p) {
    for (let i = 0; i < 30; i++) {
      const x = rand(90, MAP_W - 90);
      const y = rand(90, MAP_H - 110);
      if (distance(x, y, p.x, p.y) > 170) {
        this.game.burst(this.x, this.y, ['#3de0ff', '#ff4f9a'], 16);
        this.x = x;
        this.y = y;
        return;
      }
    }
  }

  move(dt, p) {
    const { move, speed } = this.def;
    const fast = 1 + this.phase * 0.3;
    this.moveT += dt * fast;
    if (move === 'walk') {
      const d = distance(this.x, this.y, p.x, p.y);
      if (d > 70) {
        this.x += ((p.x - this.x) / d) * speed * fast * dt;
        this.y += ((p.y - this.y) / d) * speed * fast * dt;
      }
    } else if (move !== 'teleport') { // slide along the top, or drift in an "8"
      const tx = CX + Math.sin(this.moveT * 0.9 * speed) * 230;
      const ty = 150 + (move === 'drift' ? Math.sin(this.moveT * 1.8) * 70 : 0);
      this.x += (tx - this.x) * Math.min(1, dt * 3);
      this.y += (ty - this.y) * Math.min(1, dt * 3);
    }
  }

  update(dt, player) {
    this.t += dt;
    this.hurt = Math.max(0, this.hurt - dt);
    if (this.frozen > 0) { this.frozen -= dt; return; } // EMP
    const due = this.timers.filter((k) => (k.t -= dt) <= 0);
    this.timers = this.timers.filter((k) => k.t > 0);
    due.forEach((k) => k.run());
    if (this.weak > 0) {
      this.weak = Math.max(0, this.weak - dt);
      if (this.weak === 0) this.game.onBossShield(this);
      return;
    }
    if (this.rush) {
      this.x = inside(this.x + this.rush.vx * dt, MAP_W);
      this.y = inside(this.y + this.rush.vy * dt, MAP_H);
      this.rush.t -= dt;
      if (this.rush.t <= 0) {
        const { dizzy } = this.rush;
        this.rush = null;
        if (dizzy) this.expose(2.6);
      }
      return;
    }
    if (this.warn > 0) {
      this.warn -= dt;
      if (this.warn <= 0) {
        this.used.add(this.nextAttack);
        ATTACKS[this.nextAttack](this, player, this.game.hazards, this.game);
        this.game.hooks.sound('zap');
        this.wait = this.def.wait * (1 - this.phase * 0.15) + (this.timers.length ? this.timers[this.timers.length - 1].t : 0);
      }
      return;
    }
    if (!this.timers.length) this.move(dt, player);
    this.wait -= dt;
    if (this.wait <= 0) {
      const { attacks } = this.def.phases[this.phase];
      this.nextAttack = attacks[this.count++ % attacks.length]; // patterns take turns
      this.warn = WARN_TIME;
      this.game.hooks.sound('warn');
    }
  }

  touches(p) {
    return this.weak <= 0 && this.frozen <= 0
      && rectsOverlap(centeredRect(p.x, p.y, p.size - 6), centeredRect(this.x, this.y, BOSS_SIZE - 16));
  }
}
