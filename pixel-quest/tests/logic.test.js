// Game-logic tests (no browser needed): movement, boundaries, coins, enemies, sprite maps.
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const load = (file) => import(pathToFileURL(path.join(__dirname, '..', 'frontend', 'js', file)).href);

test('every sprite map is 16x16 and uses only palette colours', async () => {
  const { SPRITE_DEFS } = await load('sprites.js');
  for (const [name, { map, pal }] of Object.entries(SPRITE_DEFS)) {
    assert.equal(map.length, 16, `${name} must have 16 rows`);
    map.forEach((row, i) => {
      assert.equal(row.length, 16, `${name} row ${i} must have 16 columns (has ${row.length})`);
      for (const ch of row) assert.ok(ch === '.' || pal[ch], `${name} row ${i} uses unknown colour "${ch}"`);
    });
  }
});

test('player cannot leave the map', async () => {
  const { createPlayer, updatePlayer } = await load('player.js');
  const { MAP_W, MAP_H } = await load('config.js');
  const p = createPlayer();
  for (const dir of ['left', 'up', 'right', 'down']) {
    for (let i = 0; i < 400; i++) updatePlayer(p, { [dir]: true }, 0.05, []);
  }
  assert.ok(p.x >= p.size / 2 && p.x <= MAP_W - p.size / 2);
  assert.ok(p.y >= p.size / 2 && p.y <= MAP_H - p.size / 2);
});

test('player moves at the same distance regardless of frame rate (delta time)', async () => {
  const { createPlayer, updatePlayer } = await load('player.js');
  const a = createPlayer();
  const b = createPlayer();
  for (let i = 0; i < 60; i++) updatePlayer(a, { left: true }, 1 / 60, []);
  for (let i = 0; i < 30; i++) updatePlayer(b, { left: true }, 1 / 30, []);
  assert.ok(Math.abs(a.x - b.x) < 0.01);
});

test('player is blocked by obstacles, also while dashing', async () => {
  const { createPlayer, updatePlayer } = await load('player.js');
  for (const speed of [1, 3]) {
    const p = createPlayer();
    p.x = 100; p.y = 100;
    const wall = [{ x: 140, y: 80, w: 32, h: 64 }];
    for (let i = 0; i < 100; i++) updatePlayer(p, { right: true }, 0.05, wall, speed);
    assert.ok(p.x + p.size / 2 <= 140 + 0.001, `player went into the wall (x=${p.x})`);
  }
});

test('every stage map is valid: 25x18, known letters, everything can be reached', async () => {
  const { MISSIONS } = await load('missions/index.js');
  const { reachable } = await load('mission.js');
  const { ENEMY_TYPES } = await load('enemies.js');
  const { SPRITE_DEFS } = await load('sprites.js');
  assert.equal(MISSIONS.length, 5);
  for (const m of MISSIONS) {
    for (const s of m.stages) {
      assert.equal(s.map.length, 18, s.name);
      for (const row of s.map) {
        assert.equal(row.length, 25, `${s.name}: ${row}`);
        for (const ch of row) assert.ok('#ox.SE><^v=~'.includes(ch) || s.legend[ch], `${s.name}: unknown letter ${ch}`);
      }
      const { map, seen, blocked } = reachable(s);
      for (const t of map.floor) assert.ok(seen.has(`${t.c},${t.r}`), `${s.name}: sealed tile ${t.c},${t.r}`);
      for (const e of map.entities) {
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => seen.has(`${e.c + a},${e.r + b}`));
        assert.ok(near, `${s.name}: ${e.name} cannot be reached`);
        if (e.sprite && e.sprite !== 'station') assert.ok(SPRITE_DEFS[e.sprite], e.sprite);
        for (const step of [e.step, ...(e.needs || [])].filter(Boolean)) assert.ok(step in m.points, `${s.name}: ${step}`);
      }
      assert.ok(blocked.size < 25 * 18);
      for (const type of [...(s.enemies || []), ...(s.waves ? s.waves.list.flat() : [])]) assert.ok(ENEMY_TYPES[type], type);
    }
  }
});

test('missions match the server rules (names, time, items, steps, points)', async () => {
  const { MISSIONS } = await load('missions/index.js');
  const { LEVELS } = await load('levels.js');
  const { TIME_BONUS_MAX, MAX_ENEMY_POINTS } = await load('config.js');
  const server = require('../backend/data/levels');
  assert.equal(TIME_BONUS_MAX, server.TIME_BONUS_MAX);
  assert.equal(MAX_ENEMY_POINTS, server.MAX_ENEMY_POINTS);
  MISSIONS.forEach((m, i) => {
    const rules = server.LEVELS[i + 1];
    const level = LEVELS[i];
    assert.equal(level.name, rules.name.toUpperCase());
    assert.equal(level.goal, rules.goal);
    assert.equal(level.time, rules.time);
    assert.deepEqual(Object.keys(m.points).sort(), Object.keys(rules.steps).sort());
    assert.equal(Object.values(m.points).reduce((a, b) => a + b), rules.points);
    assert.equal(m.stages.reduce((n, s) => n + (s.items || 0), 0), rules.goal, `${level.name}: items`);
    // every step has exactly one objective in the mission list
    const listed = m.objectives.flatMap((o) => o.steps || []);
    assert.deepEqual([...listed].sort(), Object.keys(m.points).sort());
    for (const f of level.facts) assert.ok(f.length <= 56, f);
  });
});

test('every level has its own boss, attacks, enemies and an NPC; difficulty goes up', async () => {
  const { MISSIONS } = await load('missions/index.js');
  const { BOSSES } = await load('boss.js');
  const { ENEMY_TYPES } = await load('enemies.js');
  const bosses = MISSIONS.map((m) => BOSSES[m.stages.find((s) => s.boss).boss.id]);
  assert.equal(new Set(bosses.map((b) => b.name)).size, 5);
  assert.equal(new Set(bosses.map((b) => b.sprite)).size, 5);
  const attacks = bosses.map((b) => new Set(b.phases.flatMap((p) => p.attacks)));
  attacks.forEach((a) => assert.ok(a.size >= 3));
  const all = attacks.flatMap((a) => [...a]);
  assert.deepEqual(all.filter((a, i) => all.indexOf(a) !== i), ['spiral'], 'only the final exam may repeat an attack');
  for (let i = 1; i < 5; i++) assert.ok(bosses[i].hp >= bosses[i - 1].hp && bosses[i].wait < bosses[i - 1].wait);
  const strength = MISSIONS.map((m) => Math.max(...m.stages.flatMap((s) => [...(s.enemies || []), ...(s.waves ? s.waves.list.flat() : [])]).map((t) => ENEMY_TYPES[t].hp)));
  for (let i = 1; i < 5; i++) assert.ok(strength[i] >= strength[i - 1]);
  for (const m of MISSIONS) assert.ok(m.stages.some((s) => Object.values(s.legend).some((e) => e.kind === 'npc')));
});

test('puzzles have valid content and can be solved', async () => {
  const { MISSIONS } = await load('missions/index.js');
  const { runProgram } = await load('puzzles.js');
  const puzzles = MISSIONS.flatMap((m) => m.stages.flatMap((s) => [...Object.values(s.legend).map((e) => e.puzzle), s.boss && s.boss.final])).filter(Boolean);
  assert.deepEqual([...new Set(puzzles.map((p) => p.type))].sort(), ['choice', 'cipher', 'connect', 'match', 'order', 'program', 'repair', 'sort']);
  for (const p of puzzles) {
    for (const key of ['title', 'task', 'clue', 'learn']) assert.ok(p[key], `${p.title}: ${key}`);
    for (const r of [...(p.rounds || []), ...(p.fault ? [p.fault] : [])]) assert.equal(new Set(r.options).size, r.options.length);
    if (p.type === 'sort') for (const [, bin, why] of p.cards) assert.ok(p.bins[bin] && why);
    if (p.type === 'connect') assert.ok(p.path.length + p.extra.length <= 6);
    if (p.type === 'order') assert.equal(new Set(p.lines).size, p.lines.length);
    if (p.type === 'program') {
      const program = ['LOOP', 'RIGHT', 'LOOP', 'LEFT', 'FORWARD'];
      assert.ok(program.length <= p.slots);
      assert.equal(runProgram(p.grid, program).result, 'goal');
      assert.equal(runProgram(p.grid, ['RIGHT', 'FORWARD']).result, 'crash');
      assert.equal(runProgram(p.grid, ['FORWARD']).result, 'lost');
    }
  }
});

test('items spawn on free tiles and are collected once', async () => {
  const { spawnCoins, collectCoins } = await load('coins.js');
  const { MISSIONS } = await load('missions/index.js');
  const { reachable } = await load('mission.js');
  const { rectsOverlap, centeredRect } = await load('utils.js');
  for (const m of MISSIONS) for (const s of m.stages.filter((k) => k.items)) {
    const { map } = reachable(s);
    for (let run = 0; run < 20; run++) {
      const coins = spawnCoins(s.items, map.floor, [map.spawn, ...map.entities]);
      assert.equal(coins.length, s.items);
      for (const c of coins) assert.ok(!map.solids.some((o) => rectsOverlap(centeredRect(c.x, c.y, c.size), o)));
      const p = { x: coins[0].x, y: coins[0].y, size: 20 };
      assert.ok(collectCoins(coins, p).length >= 1);
      assert.equal(collectCoins(coins, p).length, 0);
    }
  }
});

test('enemies spawn away from the player and never enter walls', async () => {
  const { createEnemies, updateEnemies, ENEMY_TYPES } = await load('enemies.js');
  const { Hazards } = await load('hazards.js');
  const { MISSIONS } = await load('missions/index.js');
  const { reachable } = await load('mission.js');
  const { rectsOverlap, centeredRect, distance } = await load('utils.js');
  const types = Object.keys(ENEMY_TYPES);
  for (const m of MISSIONS) for (const s of m.stages) {
    const { map } = reachable(s);
    const enemies = createEnemies(types.slice(0, 15), map.floor, map.spawn, 170);
    for (const e of enemies) assert.ok(distance(e.x, e.y, map.spawn.x, map.spawn.y) >= 170);
    const ctx = { player: { ...map.spawn }, hazards: new Hazards(), tiles: map.floor };
    for (let i = 0; i < 900; i++) {
      updateEnemies(enemies, 1 / 30, map.solids, ctx);
      for (const e of enemies) assert.ok(!map.solids.some((o) => rectsOverlap(centeredRect(e.x, e.y, e.size), o)), `${e.type} inside a wall in ${s.name}`);
    }
  }
});

test('hazards: warnings are safe, active zones, shots and rings hit', async () => {
  const { Hazards } = await load('hazards.js');
  const p = { x: 100, y: 100, size: 20 };
  const h = new Hazards();
  h.zone({ x: 100, y: 100, r: 30 }, { warn: 0.5, active: 0.2 });
  h.update(0.4, p, []);
  assert.equal(h.hits(p), false);
  h.update(0.15, p, []);
  assert.equal(h.hits(p), true);
  h.update(0.3, p, []);
  assert.equal(h.hits(p), false);
  h.shoot(60, 100, 0, 100);
  h.update(0.4, p, []);
  assert.equal(h.hits(p), true);
  assert.equal(h.shots.length, 0);
  h.ring(100, 200, 300, 100);
  h.update(0.84, p, []);
  assert.equal(h.hits(p), true);
});

test('question bank: 10 questions per level, 4 different answers, 1 correct, with explanation', () => {
  const { QUESTIONS } = require('../backend/data/questions');
  const all = [...QUESTIONS.values()];
  for (let level = 1; level <= 5; level++) assert.equal(all.filter((q) => q.level === level).length, 10);
  assert.equal(new Set(all.map((q) => q.question)).size, 50);
  for (const q of all) {
    assert.equal(new Set(q.options).size, 4, q.question);
    assert.equal(q.options.filter((o) => o === q.answer).length, 1);
    assert.ok(q.explanation.length > 20);
  }
});
