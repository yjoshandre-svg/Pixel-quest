// Game: state machine, game loop, timer, score, lives and win/lose rules.
// States: idle -> playing <-> paused | talk (dialogue or puzzle open) -> won | lost
import {
  MAP_W, MAP_H, LIVES, POINTS_PER_COIN, INVULN_TIME, MAX_ENEMY_POINTS, TIME_BONUS_MAX,
} from './config.js';
import { createPlayer, updatePlayer } from './player.js';
import { createEnemies, updateEnemies, enemyTouchesPlayer } from './enemies.js';
import { spawnCoins, collectCoins } from './coins.js';
import { buildMapCanvas, drawGame } from './render.js';
import { getLevel } from './levels.js';
import { Mission } from './mission.js';
import { Hazards } from './hazards.js';
import { BOSS_SIZE } from './boss.js';
import { distance, shuffle } from './utils.js';
import {
  resetCombat, tickCombat, startAttack, startDash, hurtEnemy, slashTouches, ABILITIES,
  DASH_SPEED, DASH_COOLDOWN, ATTACK_COOLDOWN, ENEMY_POINTS,
} from './combat.js';

const KEY_MAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export class Game {
  // hooks = { onHud(info), onFact(text), onEnd(result), sound(name), onTalk(dialogue),
  //           onPuzzle(puzzle, done), onMission(mission), onStep(steps) }
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    canvas.width = MAP_W;
    canvas.height = MAP_H;
    this.hooks = hooks;
    this.state = 'idle';
    this.raf = 0;
    this.endTimer = 0;
    this.last = 0;
    this.abilityCount = 1; // unlocked abilities (set by main.js)
    this.skill = 0; // selected ability
    this.dirs = { up: false, down: false, left: false, right: false };
    this.reset(1, []);
    this.drawFrame();

    // requestAnimationFrame game loop with delta time
    this.loop = (ts) => {
      this.raf = requestAnimationFrame(this.loop);
      // Never negative (possible on the first frame), and capped so a lag spike can't teleport things
      const dt = Math.min(Math.max(0, (ts - this.last) / 1000), 0.05);
      this.last = ts;
      if (this.state === 'playing') this.update(dt);
      else if (this.state !== 'paused' && this.state !== 'talk') this.tickEffects(dt);
      this.drawFrame();
    };

    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.clearInput());
  }

  // ---- State ----------------------------------------------------------------------------
  reset(levelId, savedSteps) {
    this.level = getLevel(levelId);
    this.score = Mission.points(levelId, savedSteps); // saved steps keep their points
    this.enemyPoints = 0;
    this.defeated = 0;
    this.hits = 0;
    this.coinsCollected = 0;
    this.timeLeft = this.level.time;
    this.lives = LIVES;
    this.invuln = 0;
    this.shake = 0;
    this.hitFlash = 0;
    this.anim = 0;
    this.result = null;
    this.player = createPlayer();
    resetCombat(this.player);
    this.mission = new Mission(this, levelId, savedSteps);
    this.setupStage();
    this.clearInput();
  }

  // Builds the current stage of the mission: map, player position, enemies and items.
  setupStage() {
    const { mission, player } = this;
    const { stage, map } = mission;
    this.mapCanvas = buildMapCanvas(this.level, map, mission.index);
    this.hazards = new Hazards();
    this.texts = [];
    this.bits = [];
    this.hearts = [];
    this.effects = [];
    Object.assign(player, map.spawn, { trail: [], jam: 0 });
    this.enemies = createEnemies(stage.enemies || [], mission.spawnTiles(), map.spawn, stage.safe || 190);
    this.coins = spawnCoins(Math.min(stage.items || 0, this.level.goal - this.coinsCollected), mission.spawnTiles(), mission.avoid());
  }

  enterStage(index) {
    this.mission.loadStage(index);
    this.setupStage();
    this.invuln = 1;
    this.hooks.onMission(this.mission);
  }

  start(levelId = this.level.id, savedSteps = []) {
    this.halt();
    this.reset(levelId, savedSteps); // a restart continues from the last saved step
    this.state = 'playing';
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
    this.hooks.onMission(this.mission);
    this.emitHud();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.clearInput();
  }

  resume() {
    if (this.state === 'paused') this.state = 'playing';
  }

  // Opens a dialogue. The game waits until it is closed.
  talk(dialogue) {
    this.wait();
    this.hooks.onTalk({
      ...dialogue,
      done: (yes) => {
        this.continue();
        if (dialogue.done) dialogue.done(yes);
      },
    });
  }

  openPuzzle(puzzle, onSolved, onLeave) {
    this.wait();
    this.hooks.onPuzzle(puzzle, (solved) => {
      this.continue();
      if (solved) onSolved();
      else if (onLeave) onLeave();
    });
  }

  wait() {
    this.state = 'talk';
    this.clearInput();
  }

  continue() {
    if (this.state === 'talk') this.state = 'playing';
  }

  halt() {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.endTimer);
    this.raf = 0;
  }

  stop() {
    this.halt();
    this.state = 'idle';
    this.clearInput();
  }

  get obstacles() { return this.mission.obstacles; }

  // ---- Input ----------------------------------------------------------------------------
  clearInput() {
    this.dirs.up = this.dirs.down = this.dirs.left = this.dirs.right = false;
  }

  onKey(e, down) {
    if (this.state === 'playing') {
      const action = {
        Space: () => this.attack(), KeyE: () => this.interact(), KeyQ: () => this.useSkill(),
        ShiftLeft: () => this.dash(), ShiftRight: () => this.dash(),
        Digit1: () => this.selectSkill(0), Digit2: () => this.selectSkill(1), Digit3: () => this.selectSkill(2),
      }[e.code];
      if (action) {
        e.preventDefault();
        if (down && !e.repeat) action();
        return;
      }
    }
    const dir = KEY_MAP[e.code];
    if (!dir) return;
    if (down && this.state !== 'playing') return; // no movement while paused / menus / game over
    this.dirs[dir] = down;
    if (this.state === 'playing') e.preventDefault(); // stop arrow keys from scrolling the page
  }

  // ---- Actions --------------------------------------------------------------------------
  attack() {
    const p = this.player;
    if (this.state !== 'playing' || !startAttack(p)) return;
    this.hooks.sound('attack');
    const hit = this.enemies.filter((e) => slashTouches(p, e, e.size));
    this.damageEnemies(hit, 1);
    const { mission } = this;
    if (mission.fighting && slashTouches(p, mission.boss, BOSS_SIZE)) mission.damageBoss(1);
  }

  damageEnemies(list, damage) {
    if (!list.length) return;
    this.hooks.sound('enemyHit');
    for (const e of list) hurtEnemy(e, damage, this.player.x, this.player.y, this.obstacles);
    const gone = list.filter((e) => e.hp <= 0);
    if (!gone.length) return;
    for (const e of gone) {
      this.defeated++;
      const points = Math.min(e.name ? 20 : ENEMY_POINTS, MAX_ENEMY_POINTS - this.enemyPoints);
      this.enemyPoints += points;
      this.addPoints(points, e.x, e.y);
      this.burst(e.x, e.y, ['#ffffff', '#ffcf33', '#b45cff'], e.name ? 50 : 14);
    }
    this.hooks.sound('defeat');
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  dash() {
    if (this.state === 'playing' && startDash(this.player)) this.hooks.sound('dash');
  }

  selectSkill(i) {
    if (i >= this.abilityCount || i === this.skill) return;
    this.skill = i;
    this.hooks.sound('click');
    this.hooks.onFact(`${ABILITIES[i].name}: ${ABILITIES[i].tip} (Q)`);
  }

  useSkill() {
    const p = this.player;
    const i = Math.min(this.skill, this.abilityCount - 1);
    if (this.state !== 'playing' || p.skillCds[i] > 0 || p.jam > 0) return;
    const a = ABILITIES[i];
    p.skillCds[i] = a.cooldown;
    const { mission } = this;
    const near = (r) => this.enemies.filter((e) => distance(e.x, e.y, p.x, p.y) < r + e.size / 2);
    const bossNear = mission.fighting && distance(mission.boss.x, mission.boss.y, p.x, p.y) < a.radius + BOSS_SIZE / 2;
    this.effects.push({ id: a.id, x: p.x, y: p.y, r: a.radius || 40, age: 0 });
    this.hooks.sound(a.id === 'shield' ? 'shield' : a.id === 'emp' ? 'zap' : 'connect');
    if (a.id === 'shield') p.shieldT = a.time;
    if (a.id === 'blast') {
      this.damageEnemies(near(a.radius), a.damage);
      this.hazards.shots = this.hazards.shots.filter((s) => distance(s.x, s.y, p.x, p.y) > a.radius);
      if (bossNear) mission.damageBoss(a.damage);
    }
    if (a.id === 'emp') {
      for (const e of near(a.radius)) e.stun = e.name ? 1.5 : a.stun;
      if (bossNear) mission.boss.frozen = 1.5;
    }
  }

  interact() {
    if (this.state === 'playing') this.mission.interact();
  }

  addText(label, x, y) {
    this.texts.push({ x, y, age: 0, label });
  }

  addPoints(points, x, y) {
    if (!points) return;
    this.score += points;
    this.addText(`+${points}`, x, y);
  }

  burst(x, y, colors, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 40 + Math.random() * 160;
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.4 + Math.random() * 0.5, size: 4 + (i % 3) * 2, color: colors[i % colors.length] });
    }
  }

  // New enemies near a point (boss, firewall station). Never more than `max` at the same time.
  summon(types, max, from) {
    const list = types.slice(0, Math.max(0, max - this.enemies.length));
    const tiles = this.mission.spawnTiles().filter((t) => distance(t.x, t.y, from.x, from.y) < 230);
    this.enemies.push(...createEnemies(list, tiles, this.player, 110, { stun: 0.9, summoned: true }));
  }

  dropHeart() {
    const tiles = shuffle(this.mission.spawnTiles().filter((t) => distance(t.x, t.y, this.player.x, this.player.y) > 80));
    if (tiles.length && this.lives < LIVES && this.hearts.length < 2) this.hearts.push({ x: tiles[0].x, y: tiles[0].y });
  }

  onBossPhase(boss) {
    this.hazards.clear();
    this.shake = 0.4;
    this.hooks.sound('door');
    this.burst(boss.x, boss.y, [boss.def.shot, '#ffffff'], 40);
    this.addText(boss.def.phases[boss.phase].say || 'HE IS ANGRY!', boss.x, boss.y - 60);
    this.dropHeart();
    for (const e of this.mission.entities) if (e.kind === 'terminal') e.cooldown = 1.5;
    this.hooks.onMission(this.mission);
  }

  onBossShield(boss) {
    this.hooks.sound('shield');
    if (boss.def.guard === 'core') for (const e of this.mission.entities) if (e.kind === 'terminal') e.cooldown = 1;
  }

  // Lose a life (with a short invulnerability window). Dash and shield protect the player.
  hurtPlayer() {
    const p = this.player;
    if (this.invuln > 0 || p.dashT > 0 || p.shieldT > 0 || this.state !== 'playing') return;
    this.lives--;
    this.hits++;
    this.invuln = INVULN_TIME;
    this.shake = 0.25;
    this.hitFlash = 0.25;
    this.hooks.sound('hit');
    if (this.lives <= 0) this.finish(false, 'lives');
  }

  // ---- Update ---------------------------------------------------------------------------
  tickEffects(dt) {
    this.anim += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    for (const f of this.texts) f.age += dt;
    this.texts = this.texts.filter((f) => f.age < 0.9);
    for (const f of this.effects) f.age += dt;
    this.effects = this.effects.filter((f) => f.age < 0.45);
    for (const b of this.bits) {
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.bits = this.bits.filter((b) => b.age < b.life);
  }

  update(dt) {
    this.tickEffects(dt);
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    const p = this.player;
    tickCombat(p, this.dirs, dt);
    if (p.dashT > 0) updatePlayer(p, p.dashDirs, dt, this.obstacles, DASH_SPEED);
    else updatePlayer(p, this.dirs, dt, this.obstacles);

    this.hazards.update(dt, p, this.mission.map.solids);
    updateEnemies(this.enemies, dt, this.obstacles, { player: p, hazards: this.hazards, tiles: this.mission.spawnTiles() });

    // Items -> score and an IT fact
    for (const c of collectCoins(this.coins, p)) {
      this.addPoints(POINTS_PER_COIN, c.x, c.y);
      this.coinsCollected++;
      this.hooks.sound('coin');
      const { facts } = this.level;
      this.hooks.onFact(facts[(this.coinsCollected - 1) % facts.length]);
    }
    this.hearts = this.hearts.filter((h) => {
      if (distance(h.x, h.y, p.x, p.y) > 24) return true;
      this.lives = Math.min(LIVES, this.lives + 1);
      this.addText('+1 HEART', h.x, h.y);
      this.hooks.sound('coin');
      return false;
    });

    this.mission.update(dt, p);
    if (this.state !== 'playing') return this.emitHud(); // a dialogue opened, or the level ended

    if (this.hazards.hits(p) || this.enemies.some((e) => e.stun <= 0 && enemyTouchesPlayer(e, p))) this.hurtPlayer();
    if (this.state !== 'playing') return this.emitHud();

    if (this.timeLeft <= 0) return this.finish(false, 'time');
    this.emitHud();
  }

  // Ends the level once. Calculates the result, then reports it a moment later.
  finish(won, reason) {
    if (this.state === 'won' || this.state === 'lost') return;
    this.state = won ? 'won' : 'lost';
    this.emitHud();
    this.clearInput();
    const timeBonus = won ? Math.floor((TIME_BONUS_MAX * this.timeLeft) / this.level.time) : 0;
    this.result = {
      level: this.level.id,
      won,
      reason,
      lives: this.hits ? Math.min(this.lives, LIVES - 1) : this.lives, // 3 = never hit
      defeated: this.defeated,
      steps: [...this.mission.steps],
      goal: this.level.goal,
      coins: this.coinsCollected,
      baseScore: this.score,
      timeBonus,
      score: this.score + timeBonus,
      timeTaken: Math.round((this.level.time - this.timeLeft) * 10) / 10,
    };
    this.hooks.sound(won ? 'win' : 'lose');
    this.endTimer = setTimeout(() => {
      this.halt();
      this.hooks.onEnd(this.result);
    }, 900);
  }

  emitHud() {
    const p = this.player;
    const i = Math.min(this.skill, this.abilityCount - 1);
    this.hooks.onHud({
      score: this.score,
      coins: this.coinsCollected,
      goal: this.level.goal,
      timeLeft: this.timeLeft,
      lives: this.lives,
      maxLives: LIVES,
      attack: 1 - p.attackCd / ATTACK_COOLDOWN,
      dash: 1 - p.dashCd / DASH_COOLDOWN,
      skill: 1 - p.skillCds[i] / ABILITIES[i].cooldown,
      skillIcon: ABILITIES[i].icon,
      jam: p.jam > 0,
    });
  }

  drawFrame() {
    drawGame(this.ctx, this, this.mapCanvas);
  }
}
