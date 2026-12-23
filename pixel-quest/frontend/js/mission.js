// Mission engine: runs the stages, objects, objectives and the boss of any level.
// The content of each world is in missions/level1.js ... level5.js.
//
// Map letters:  # wall   o x obstacles   . floor   S start   E exit gate
//               > < ^ v conveyor belts   = ~ laser gates (take turns)   other letters: objects (see "legend")
// Object kinds: npc     talk to it (E)
//               use     E: optional puzzle or dialogue, then a mission step is done
//               rune    floor plate, walk over them in the right order
//               switch  E: press them in the right order
//               charge  stand next to it until it is charged, while enemies attack
//               terminal  used in boss fights to expose the weak spot
import { TILE, COLS, ROWS, LIVES, center, tileRect } from './config.js';
import { distance, shuffle, clamp, hitsObstacle, centeredRect } from './utils.js';
import { Boss } from './boss.js';
import { createEnemies, ENEMY_TYPES } from './enemies.js';
import { MISSIONS } from './missions/index.js';

const USE_RANGE = 56;
const BELT_SPEED = 85;
export const BELTS = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] };
const LASER_TIME = 1.5; // seconds on, then the same time off

export function readStage(stage) {
  const out = { solids: [], floor: [], belts: [], lasers: [], entities: [], spawn: null, exit: null };
  stage.map.forEach((row, r) => [...row].forEach((ch, c) => {
    const p = center(c, r);
    if (ch === '#') out.solids.push({ ...tileRect(c, r), wall: true });
    else if (ch === 'o' || ch === 'x') out.solids.push({ ...tileRect(c, r), pick: ch === 'o' ? 0 : 1 });
    else if (BELTS[ch]) out.belts.push({ c, r, ...p, dir: BELTS[ch] });
    else if (ch === '=' || ch === '~') out.lasers.push({ c, r, ...p, group: ch === '=' ? 0 : 1 });
    else if (ch === 'S') out.spawn = p;
    else if (ch === 'E') out.exit = p;
    else if (ch !== '.') out.entities.push({ solid: true, ...stage.legend[ch], c, r, ...p });
    else out.floor.push({ c, r, ...p });
  }));
  return out;
}

export class Mission {
  constructor(game, levelId, savedSteps = []) {
    this.game = game;
    this.def = MISSIONS[levelId - 1];
    this.steps = new Set(savedSteps.filter((s) => s in this.def.points));
    this.t = 0;
    // Continue at the first stage that is not finished
    const open = this.def.stages.findIndex((s) => !this.stagePassed(s));
    this.loadStage(open < 0 ? this.def.stages.length - 1 : open);
  }

  static points(levelId, steps) {
    return steps.reduce((sum, s) => sum + (MISSIONS[levelId - 1].points[s] || 0), 0);
  }

  has(step) { return this.steps.has(step); }
  hasAll(list = []) { return list.every((s) => this.has(s)); }
  stagePassed(s) { return s.exit !== 'win' && this.hasAll(s.needs) && this.hasAll(s.boss ? [s.boss.step] : []) && (!s.escape || this.has(s.escape.step)); }
  get last() { return this.index === this.def.stages.length - 1; }

  // ---- Stage ------------------------------------------------------------------------------
  loadStage(index) {
    this.index = index;
    this.stage = this.def.stages[index];
    this.map = readStage(this.stage);
    this.entities = this.map.entities.map((e) => ({ ...e, cooldown: 0, charge: 0 }));
    this.near = null;
    this.boss = null;
    this.outro = 0;
    this.banner = 2.6;
    this.waves = this.stage.waves ? { n: 0, wait: 2.5, on: !this.stage.waves.after || this.has(this.stage.waves.after) } : null;
    if (this.waves && this.has(this.stage.waves.step)) this.waves = null;
    this.countdown = this.stage.escape && !this.has(this.stage.escape.step) ? this.stage.escape.time : 0;
    this.friend = this.stage.friend ? { ...this.stage.friend, x: this.map.spawn.x - 30, y: this.map.spawn.y, scared: 0, walkT: 0 } : null;
    this.pressed = [];
    this.order = this.stage.switches ? shuffle(this.stage.switches) : [];
    this.runeOn = null;
    this.refresh();
  }

  refresh() {
    const solid = this.entities.filter((e) => e.solid && !this.gone(e));
    this.obstacles = [...this.map.solids, ...solid.map((e) => tileRect(e.c, e.r))];
  }

  gone(e) { return Boolean(e.gone && this.has(e.step)); }

  get exitOpen() {
    if (!this.map.exit || this.waves || (this.stage.boss && !this.has(this.stage.boss.step))) return false;
    return this.hasAll(this.stage.needs);
  }

  get fighting() { return Boolean(this.boss && this.boss.hp > 0); }

  spawnTiles() { return this.map.floor; }

  avoid() { return [this.map.spawn, ...this.entities, ...(this.map.exit ? [this.map.exit] : [])]; }

  // ---- Objectives -------------------------------------------------------------------------
  objectives() {
    return this.def.objectives.map(({ text, steps }) => {
      if (!steps) return { text, done: this.game.state === 'won' };
      const n = steps.filter((s) => this.has(s)).length;
      return { text: steps.length > 1 ? `${text} ${n}/${steps.length}` : text, done: n === steps.length };
    });
  }

  objective() {
    if (this.fighting) return this.boss.weak > 0 ? this.boss.def.weakTip : this.boss.shielded || this.boss.def.guard === 'dizzy' ? this.boss.def.tip : 'Fight! Dodge the red areas with SHIFT!';
    if (this.waves && this.waves.on) return `Survive! Wave ${Math.max(1, this.waves.n)}/${this.stage.waves.list.length}`;
    if (this.countdown > 0) return this.stage.escape.text;
    if (this.friend && this.friend.scared > 0) return `${this.friend.name} is scared! Go back and stand next to him!`;
    const next = this.objectives().find((o) => !o.done);
    if (this.stage.goal && !this.exitOpen) {
      const hint = this.stage.goal.find(([step]) => !this.has(step));
      if (hint) return hint[1];
    }
    if (this.exitOpen) return this.last ? this.stage.exitText || 'Go to the shining gate!' : 'The gate is open! Go to the next area!';
    return next ? next.text : 'Go to the shining gate!';
  }

  complete(step) {
    if (this.has(step)) return;
    this.steps.add(step);
    const { game } = this;
    game.addPoints(this.def.points[step], game.player.x, game.player.y - 10);
    this.refresh();
    game.hooks.onStep([...this.steps]);
    game.hooks.onMission(this);
    if (this.waves && this.stage.waves.after === step) this.waves.on = true;
  }

  // ---- Every frame ------------------------------------------------------------------------
  update(dt, player) {
    const { game } = this;
    this.t += dt;
    this.banner = Math.max(0, this.banner - dt);
    for (const e of this.entities) e.cooldown = Math.max(0, e.cooldown - dt);
    this.findNear(player);
    this.updateFloor(dt, player);
    if (game.state !== 'playing') return;
    this.updateCharge(dt, player);
    this.updateWaves(dt);
    if (this.friend) this.updateFriend(dt, player);
    if (this.countdown > 0) this.updateCountdown(dt);
    if (this.stage.boss) this.updateBoss(dt, player);
    if (game.state !== 'playing') return;
    const { exit } = this.map;
    if (this.exitOpen && distance(player.x, player.y, exit.x, exit.y) < 30) this.useExit();
  }

  findNear(player) {
    let best = USE_RANGE;
    this.near = null;
    for (const e of this.entities) {
      const d = distance(e.x, e.y, player.x, player.y);
      if (d < best && this.usable(e)) {
        best = d;
        this.near = e;
      }
    }
  }

  usable(e) {
    if (e.kind === 'npc') return true;
    if (e.kind === 'use') return !this.has(e.step);
    if (e.kind === 'switch') return !this.has(this.stage.switchStep) && !this.pressed.includes(e.id);
    if (e.kind === 'terminal') return this.fighting && this.boss.shielded && e.cooldown <= 0;
    return false;
  }

  updateFloor(dt, player) {
    const { game } = this;
    // Conveyor belts push the player
    const belt = this.map.belts.find((b) => Math.abs(b.x - player.x) < 16 && Math.abs(b.y - player.y) < 16);
    if (belt && player.dashT <= 0) {
      const nx = player.x + belt.dir[0] * BELT_SPEED * dt;
      const ny = player.y + belt.dir[1] * BELT_SPEED * dt;
      if (!hitsObstacle(centeredRect(nx, ny, player.size), game.obstacles)) {
        player.x = nx;
        player.y = ny;
      }
    }
    // Lasers
    if (this.map.lasers.some((l) => this.laserOn(l) && Math.abs(l.x - player.x) < 18 && Math.abs(l.y - player.y) < 18)) game.hurtPlayer();
    // Runes: walk over them in the right order
    const rune = this.entities.find((e) => e.kind === 'rune' && Math.abs(e.x - player.x) < 18 && Math.abs(e.y - player.y) < 18);
    if (rune && rune.id !== this.runeOn && !this.has(rune.step) && !this.pressed.includes(rune.id)) {
      const runes = this.stage.runes;
      if (!this.hasAll(rune.needs)) game.hooks.onFact(rune.blocked);
      else if (runes[this.pressed.length] === rune.id) {
        this.pressed.push(rune.id);
        game.hooks.sound('switch');
        game.addText(rune.id, rune.x, rune.y - 12);
        if (this.pressed.length === runes.length) {
          game.hooks.sound('door');
          game.hooks.onFact(rune.fact);
          this.complete(rune.step);
        }
      } else {
        this.pressed = [];
        game.hooks.sound('wrong');
        game.addText('RESET!', rune.x, rune.y - 12);
        game.hooks.onFact(rune.hint);
      }
    }
    this.runeOn = rune ? rune.id : null;
  }

  laserOn(l) { return Math.floor(this.t / LASER_TIME + l.group) % 2 === 0; }

  updateCharge(dt, player) {
    const e = this.entities.find((k) => k.kind === 'charge' && !this.has(k.step) && this.hasAll(k.needs) && distance(k.x, k.y, player.x, player.y) < 64);
    if (!e) return;
    if (!e.charge) this.game.summon(e.spawn, 8, e);
    e.charge += dt;
    if (e.charge >= e.time) {
      this.game.hooks.sound('connect');
      this.game.hooks.onFact(e.fact);
      this.complete(e.step);
    }
  }

  updateWaves(dt) {
    const w = this.waves;
    if (!w || !w.on || this.game.enemies.length) return;
    const { list, step } = this.stage.waves;
    if (w.n >= list.length) {
      this.waves = null;
      this.game.hooks.onFact(this.stage.waves.fact);
      this.complete(step);
      return;
    }
    w.wait -= dt;
    if (w.wait > 0) return;
    w.wait = 1.8;
    const { game } = this;
    game.enemies = createEnemies(list[w.n], this.spawnTiles(), game.player, 170, { stun: 0.9 });
    const mini = list[w.n].find((type) => ENEMY_TYPES[type].name);
    if (w.n) game.dropHeart();
    if (w.n && mini) game.dropHeart();
    game.addText(mini ? `${ENEMY_TYPES[mini].name}!` : `WAVE ${w.n + 1}!`, game.player.x, game.player.y - 26);
    game.hooks.sound('warn');
    w.n++;
    game.hooks.onMission(this);
  }

  // The rescued friend walks behind the player. Enemies scare him: go back to help.
  updateFriend(dt, player) {
    const f = this.friend;
    const d = distance(f.x, f.y, player.x, player.y);
    if (f.scared > 0) {
      if (d < 46) f.scared = 0;
      return;
    }
    if (this.game.enemies.some((e) => e.stun <= 0 && distance(e.x, e.y, f.x, f.y) < 24)) {
      f.scared = 1;
      this.game.addText('HELP!', f.x, f.y - 20);
      this.game.hooks.sound('wrong');
      this.game.hooks.onMission(this);
      return;
    }
    f.moving = d > 38;
    if (!f.moving) return;
    f.walkT += dt;
    f.facing = player.x < f.x ? -1 : 1;
    // He follows the path of the player, so he never gets stuck
    f.path = (f.path || []).concat({ x: player.x, y: player.y }).slice(-400);
    let step = 200 * dt;
    while (f.path.length && step > 0) {
      const [p] = f.path;
      const k = distance(f.x, f.y, p.x, p.y);
      if (k <= step) {
        f.x = p.x;
        f.y = p.y;
        step -= k;
        f.path.shift();
      } else {
        f.x += ((p.x - f.x) / k) * step;
        f.y += ((p.y - f.y) / k) * step;
        step = 0;
      }
    }
  }

  updateCountdown(dt) {
    this.countdown -= dt;
    if (this.countdown > 0) return;
    const { game } = this;
    game.addText('LOCKED!', game.player.x, game.player.y - 20);
    game.invuln = 0;
    game.player.shieldT = 0;
    game.player.dashT = 0;
    game.hurtPlayer();
    if (game.state !== 'playing') return;
    this.countdown = this.stage.escape.time; // try again from the start of the corridor
    Object.assign(game.player, this.map.spawn);
  }

  useExit() {
    const { game, stage } = this;
    if (this.friend && (this.friend.scared > 0 || distance(this.friend.x, this.friend.y, game.player.x, game.player.y) > 110)) {
      if (!this.waitTold) game.hooks.onFact(`Wait! ${this.friend.name} must come with you!`);
      this.waitTold = true;
      return;
    }
    if (stage.escape && this.countdown > 0) {
      this.countdown = 0;
      this.complete(stage.escape.step);
    }
    if (this.last) {
      game.finish(true, 'exit');
      return;
    }
    game.hooks.sound('door');
    game.enterStage(this.index + 1);
  }

  // ---- Boss -------------------------------------------------------------------------------
  updateBoss(dt, player) {
    const { game, stage } = this;
    if (this.has(stage.boss.step) || !this.hasAll(stage.boss.needs)) return;
    if (!this.boss) {
      this.boss = new Boss(stage.boss.id, game);
      // The terminals need a moment to start, so the player sees the boss attack first.
      this.entities.filter((e) => e.kind === 'terminal').forEach((e, i) => { e.cooldown = 3 + i * 3; });
      game.lives = LIVES; // fair start
      game.hooks.sound('door');
      game.hooks.onMission(this);
      game.talk({ name: this.boss.def.name, sprite: this.boss.def.sprite, lines: this.boss.def.intro });
      return;
    }
    if (this.outro > 0) { // victory sequence: explosions, then the reward
      this.outro -= dt;
      if (Math.floor((this.outro + dt) * 6) !== Math.floor(this.outro * 6)) {
        game.burst(this.boss.x + (Math.random() - 0.5) * 80, this.boss.y + (Math.random() - 0.5) * 80, ['#ffffff', '#ffcf33', '#ff4f6a', '#3de0ff'], 18);
        game.shake = 0.2;
        game.hooks.sound('enemyHit');
      }
      if (this.outro <= 0) {
        game.burst(this.boss.x, this.boss.y, ['#ffffff', '#ffcf33', '#ff4f9a', '#7dffcf', '#3de0ff'], 120);
        game.shake = 0.6;
        game.hooks.sound('win');
        game.hooks.onFact(stage.boss.fact);
        this.complete(stage.boss.step);
        if (stage.boss.after) game.talk(stage.boss.after);
      }
      return;
    }
    const mood = `${this.boss.weak > 0}${this.boss.shielded}`;
    this.boss.update(dt, player);
    if (`${this.boss.weak > 0}${this.boss.shielded}` !== mood) game.hooks.onMission(this);
    if (this.boss.touches(player)) game.hurtPlayer();
  }

  damageBoss(amount) {
    const { game, boss, stage } = this;
    if (!this.fighting) return;
    const done = boss.damage(amount);
    if (!done) {
      game.addText('BLOCKED!', boss.x, boss.y - 40);
      game.hooks.sound('shield');
      return;
    }
    game.hooks.sound('enemyHit');
    game.addText(`-${done}`, boss.x + (Math.random() - 0.5) * 50, boss.y - 36);
    if (boss.hp > 0) return;
    game.hazards.clear();
    game.enemies = [];
    game.player.jam = 0;
    if (!stage.boss.final) {
      this.outro = 1.6;
      return;
    }
    // Final challenge: the boss is only defeated when the program is right.
    game.openPuzzle(stage.boss.final, () => {
      this.complete(stage.boss.finalStep);
      this.outro = 2.6;
    }, () => {
      boss.hp = 5;
      game.addText('IT REBOOTS!', boss.x, boss.y - 40);
    });
  }

  // ---- E key ------------------------------------------------------------------------------
  interact() {
    const e = this.near;
    const { game } = this;
    if (!e) return;
    const say = (lines, extra) => game.talk({ name: e.name, sprite: e.portrait || e.sprite, lines, ...extra });
    if (e.kind === 'npc') {
      const d = e.talk(this);
      say(d.lines, d.accept ? { accept: true, done: (yes) => yes && this.complete(d.accept) } : {});
    } else if (e.kind === 'use') {
      if (!this.hasAll(e.needs)) {
        say([e.blocked || 'Something else must be done first. Check your mission list!']);
        return;
      }
      const finish = () => {
        this.complete(e.step);
        game.burst(e.x, e.y, ['#7dffcf', '#ffcf33', '#ffffff'], 16);
        if (e.after) say(e.after);
        else if (e.fact) game.hooks.onFact(e.fact);
        if (e.win) game.finish(true, 'done');
      };
      if (e.puzzle) game.openPuzzle(e.puzzle, finish);
      else {
        game.hooks.sound('connect');
        finish();
      }
    } else if (e.kind === 'switch') this.press(e);
    else if (e.kind === 'terminal') this.useTerminal(e);
  }

  useTerminal(e) {
    const { game, boss } = this;
    game.hooks.sound('connect');
    game.burst(e.x, e.y, ['#ffe14d', '#ffffff'], 14);
    if (boss.def.guard === 'core') {
      e.cooldown = 999; // stays active until the core closes again
      const left = this.entities.filter((k) => k.kind === 'terminal' && k.cooldown < 900).length;
      if (left) {
        game.addText(`${3 - left}/3`, e.x, e.y - 20);
        return;
      }
    } else e.cooldown = boss.def.recharge;
    boss.expose();
    game.hooks.onFact(this.stage.terminalFact);
    game.hooks.onMission(this);
  }

  press(e) {
    const { game, stage } = this;
    if (!this.hasAll(stage.switchNeeds)) {
      game.talk({ name: e.name, sprite: 'switchOff', lines: [stage.switchBlocked] });
      return;
    }
    if (e.id !== this.order[this.pressed.length]) {
      this.pressed = [];
      game.hooks.sound('wrong');
      game.addText('RESET!', e.x, e.y - 10);
      game.hooks.onFact('Wrong order! All switches are off. Read the rules again');
      return;
    }
    this.pressed.push(e.id);
    game.hooks.sound('switch');
    if (this.pressed.length < this.order.length) return;
    game.hooks.sound('door');
    game.hooks.onFact(stage.switchFact);
    this.complete(stage.switchStep);
  }
}

// Used by the tests: every walkable tile of a stage
export function reachable(stage) {
  const map = readStage(stage);
  const solids = [...map.solids, ...map.entities.filter((e) => e.solid)];
  const blocked = new Set(solids.map((o) => `${o.c},${o.r}`));
  const start = [Math.floor(map.spawn.x / TILE), Math.floor(map.spawn.y / TILE)];
  const seen = new Set([start.join()]);
  const queue = [start];
  while (queue.length) {
    const [c, r] = queue.shift();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const key = `${c + dc},${r + dr}`;
      if (clamp(c + dc, 0, COLS - 1) !== c + dc || clamp(r + dr, 0, ROWS - 1) !== r + dr || blocked.has(key) || seen.has(key)) continue;
      seen.add(key);
      queue.push([c + dc, r + dr]);
    }
  }
  return { map, seen, blocked };
}
