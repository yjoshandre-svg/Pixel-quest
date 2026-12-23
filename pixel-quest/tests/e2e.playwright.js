// OPTIONAL end-to-end test: plays ALL FIVE missions in a real browser against the real server.
// Needs Playwright:  npm i -D playwright && npx playwright install chromium
// Run with:          node tests/e2e.playwright.js
// Saves screenshots to ./screenshots/adventure
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { DatabaseSync } = require('node:sqlite');
const { QUESTIONS } = require('../backend/data/questions');

const PORT = Number(process.env.PORT) || 3100;
const URL = `http://localhost:${PORT}`;
const DB_FILE = path.join(os.tmpdir(), `pixelquest-e2e-${process.pid}.db`);
const SHOTS = path.join(__dirname, '..', 'screenshots', 'adventure');
fs.mkdirSync(SHOTS, { recursive: true });

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`PASS  ${name}`); }
  else { failed++; console.log(`FAIL  ${name} ${detail}`); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const query = (sql) => {
  const db = new DatabaseSync(DB_FILE, { readOnly: true });
  const rows = db.prepare(sql).all();
  db.close();
  return rows;
};

(async () => {
  const { MISSIONS } = await import(pathToFileURL(path.join(__dirname, '..', 'frontend', 'js', 'missions', 'index.js')).href);
  const { BOSSES } = await import(pathToFileURL(path.join(__dirname, '..', 'frontend', 'js', 'boss.js')).href);
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'backend', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), DB_PATH: DB_FILE }, stdio: 'ignore',
  });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`${URL}/api/health`)).ok) break; } catch (e) { /* wait */ }
    await sleep(100);
  }
  process.on('exit', () => server.kill()); // also when a check crashes
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 680 }, deviceScaleFactor: 1.5 })).newPage();
  page.setDefaultTimeout(8000);
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.stack}`));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('net::ERR_FAILED')) problems.push(`console: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`http ${r.status()}: ${r.url()}`); });

  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
  const game = (expr) => page.evaluate(`(() => { const g = window.pixelQuest.game; const m = g.mission; return ${expr}; })()`);
  const frames = (n = 3) => page.evaluate((k) => new Promise((res) => { let i = 0; const f = () => (++i >= k ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  const onScreen = (name) => page.waitForFunction((n) => document.body.dataset.screen === n, name, { timeout: 8000 });
  const text = (sel) => page.textContent(sel);
  // Runs the real game code faster than real time
  const forward = (secs) => page.evaluate((s) => { const g = window.pixelQuest.game; for (let i = 0; i < s * 60 && g.state === 'playing'; i++) g.update(1 / 60); }, secs);
  const protect = () => game('(g.invuln = 9999, 1)');

  // ---- Helpers that play the game through its real interface --------------------------------
  const closeDialogs = async () => {
    for (let i = 0; i < 6 && (await page.isVisible('#dialog')); i++) await page.click('#dialog-next');
  };
  // Stand next to an object (found by its mission step, id or kind) and press E.
  const use = async (key) => {
    await page.evaluate((k) => {
      const g = window.pixelQuest.game;
      const m = g.mission;
      const e = m.entities.find((x) => x.step === k) || m.entities.find((x) => x.id === k) || m.entities.find((x) => x.kind === k);
      const free = (x, y) => !m.obstacles.some((o) => x + 10 > o.x && x - 10 < o.x + 32 && y + 10 > o.y && y - 10 < o.y + 32);
      const [dx, dy] = [[0, 32], [0, -32], [32, 0], [-32, 0]].find(([a, b]) => free(e.x + a, e.y + b));
      g.invuln = 9999;
      g.enemies = g.enemies.filter((n) => Math.hypot(n.x - e.x, n.y - e.y) > 40);
      g.player.x = e.x + dx;
      g.player.y = e.y + dy;
      window.useTarget = e;
    }, key);
    await frames(3);
    const right = await page.evaluate(() => window.pixelQuest.game.mission.near === window.useTarget);
    if (!right) await page.evaluate(() => { window.pixelQuest.game.mission.near = window.useTarget; });
    await page.keyboard.press('e');
    await frames(2);
  };
  const allPuzzles = MISSIONS.flatMap((m) => m.stages.flatMap((s) => [...Object.values(s.legend).map((e) => e.puzzle), s.boss && s.boss.final])).filter(Boolean);
  const choose = (value) => page.locator(`#puzzle-board .option[data-choice=${JSON.stringify(value)}]`).click();

  // Solves the open puzzle by clicking in the real puzzle window.
  const solve = async (name = '') => {
    await page.waitForSelector('#puzzle:visible');
    const title = await text('#puzzle-title');
    const p = allPuzzles.find((k) => k.title === title);
    if (p.type === 'connect') for (const [d] of p.path) await page.click(`.device[data-name="${d}"]`);
    if (p.type === 'match') for (const [item, slot] of p.pairs) { await page.locator('.match-item').filter({ hasText: item }).first().click(); await page.locator(`.match-slot[data-item="${slot}"]`).click(); }
    if (p.type === 'sort') for (let i = 0; i < p.cards.length; i++) { const t = await text('.sort-card'); const [, bin] = p.cards.find((c) => c[0] === t); await page.locator('.bin').nth(bin).click(); }
    if (p.type === 'choice') for (const r of p.rounds) await choose(r.options[0]);
    if (p.type === 'repair') {
      await choose(p.fault.options[0]);
      for (let i = 0; i < p.hits; i++) {
        await page.evaluate(() => new Promise((res) => {
          const look = () => {
            const zone = parseFloat(document.querySelector('.zone').style.left);
            const x = parseFloat(document.querySelector('.needle').style.left);
            if (x > zone + 5 && x < zone + 20) { document.querySelector('#puzzle-board .btn').click(); res(); } else requestAnimationFrame(look);
          };
          look();
        }));
        if (i === 0 && name) await shot(name);
      }
    }
    if (p.type === 'cipher') {
      for (const r of p.rounds) await choose(r.options[0]);
      for (let i = 0; i < p.shift; i++) await page.click('#puzzle-board .btn-row button:nth-child(3)');
      if (name) await shot(name);
      await page.click('#puzzle-board .btn-row button:nth-child(2)');
    }
    if (p.type === 'order') for (const [i, line] of p.lines.entries()) { await choose(line); if (i === 3 && name) await shot(name); }
    if (p.type === 'program') {
      for (const c of ['LOOP', 'RIGHT', 'LOOP', 'LEFT', 'FORWARD']) await page.click(`[data-command="${c}"]`);
      await page.click('[data-command="RUN"]');
      await sleep(900);
      if (name) await shot(name);
    }
    await page.waitForFunction(() => document.getElementById('puzzle-close').textContent.startsWith('DONE'));
    if (name && ['connect', 'match', 'sort', 'choice'].includes(p.type)) await shot(name);
    check(`puzzle solved: ${title}`, (await text('#puzzle-feedback')) === p.learn);
    await page.click('#puzzle-close');
    await frames(2);
  };
  const doStep = async (step, name) => {
    await use(step);
    if (await page.isVisible('#puzzle')) await solve(name);
    await closeDialogs();
    check(`step done: ${step}`, await game(`m.has('${step}')`));
  };
  const exitStage = async () => {
    check(`gate open: ${await game('m.stage.name')}`, await game('m.exitOpen'));
    await game('(g.player.x = m.map.exit.x, g.player.y = m.map.exit.y + 5, 1)');
    await frames(4);
  };
  const play = async (level) => {
    await page.waitForSelector('#map-play:visible');
    await page.click(`.map-node[data-level="${level}"]`);
    await page.click('#map-play');
    await onScreen('game');
    await frames();
  };
  const answerQuiz = async (right) => {
    for (let i = 0; i < 3; i++) {
      await page.waitForFunction((n) => document.getElementById('quiz-progress').textContent === `QUESTION ${n}/3`, i + 1);
      const question = await text('#quiz-question');
      const found = [...QUESTIONS.values()].find((k) => k.question === question);
      const options = await page.$$eval('#quiz-options .option', (els) => els.map((e) => e.dataset.choice));
      await page.locator('#quiz-options .option').nth(i < right ? options.indexOf(found.answer) : options.findIndex((o) => o !== found.answer)).click();
      await page.waitForSelector('#quiz-next:visible');
      await page.click('#quiz-next');
    }
    await page.waitForFunction(() => /TRY AGAIN|PASSED|PERFECT/.test(document.getElementById('quiz-title').textContent));
  };

  // Fights the boss of the current stage with the real attack, terminals and boss code.
  const fightBoss = async (level) => {
    const def = BOSSES[MISSIONS[level - 1].stages.find((s) => s.boss).boss.id];
    await page.waitForFunction(() => window.pixelQuest.game.mission.boss);
    await frames(3);
    if (await page.isVisible('#dialog')) await shot(`${level}-boss-intro`);
    await closeDialogs();
    check(`BOSS ${level}: ${def.name} appears with full health`, (await game('m.boss.hp')) === def.hp && (await game('g.lives')) === 3);
    await protect();
    const hitBoss = () => page.evaluate(() => {
      const g = window.pixelQuest.game;
      const b = g.mission.boss;
      g.player.x = b.x; g.player.y = Math.min(b.y + 62, 540); g.player.dir = { x: 0, y: -1 }; g.player.attackCd = 0;
    }).then(() => page.keyboard.press('Space'));
    if (def.guard === 'terminal') {
      await hitBoss();
      check(`BOSS ${level}: shield blocks attacks`, (await game('m.boss.hp')) === def.hp);
    }
    // Let him use every attack of the first phase
    await game('(g.player.x = 400, g.player.y = 450, 1)');
    let pictures = 0;
    for (let i = 0; i < 60; i++) {
      await forward(0.4);
      if ((await game('g.hazards.zones.length + g.hazards.rings.length + g.hazards.shots.length')) > 3 && pictures < 2) { await shot(`${level}-boss-attack-${++pictures}`); await forward(1.5); }
      if ((await game('m.boss.used.size')) >= def.phases[0].attacks.length) break;
    }
    check(`BOSS ${level}: uses all attacks of phase 1`, (await game(`${JSON.stringify(def.phases[0].attacks)}.every((a) => m.boss.used.has(a))`)));
    // A real hit costs one life
    await game('(g.hazards.clear(), g.enemies = [], g.invuln = 0, g.lives = 3, g.player.shieldT = 0, g.player.dashT = 0, g.hazards.shoot(g.player.x, g.player.y, 0, 1), 1)');
    await frames(3);
    check(`BOSS ${level}: attacks cost a life`, (await game('g.lives')) === 2);
    await protect();
    const phases = new Set();
    let weakShown = false;
    for (let i = 0; i < 400 && (await game('m.fighting')); i++) {
      const phase = await game('m.boss.phase');
      if (phase && !phases.has(phase)) { // let him use every attack of the new phase
        const list = def.phases[phase].attacks;
        await game('(m.boss.used.clear(), g.player.x = 400, g.player.y = 460, 1)');
        for (let k = 0; k < 40 && !(await game(`${JSON.stringify(list)}.every((x) => m.boss.used.has(x))`)); k++) await forward(0.5);
        check(`BOSS ${level}: uses all attacks of phase ${phase + 1}`, await game(`${JSON.stringify(list)}.every((x) => m.boss.used.has(x))`), list.join());
        await shot(`${level}-boss-phase-${phase + 1}`);
      }
      phases.add(phase);
      if (await game('m.boss.shielded')) {
        await game('(m.entities.forEach((e) => { if (e.kind === "terminal" && e.cooldown < 900) e.cooldown = 0; }), 1)');
        const ids = level === 5 ? ['t1', 't2', 't3'] : ['t2'];
        for (const id of ids) { await use(id); }
        check(`BOSS ${level}: terminal${level === 5 ? 's open the core' : ' removes the shield'}`, (await game('m.boss.weak')) > 0);
      }
      await hitBoss();
      await frames(1);
      if (!weakShown && (await game('m.boss.weak')) > 0) { weakShown = true; await shot(`${level}-boss-weak`); }
      if (await page.isVisible('#puzzle')) break;
      if (def.guard === 'dizzy' && i % 4 === 3) await forward(0.5);
    }
    check(`BOSS ${level}: ${def.phases.length} phases`, phases.size === def.phases.length, [...phases].join());
  };

  // ==== Menu, name and World Map ==============================================================
  await page.goto(URL);
  await page.waitForSelector('#screen-menu.active');
  check('menu has all buttons', (await page.locator('.menu-buttons .btn').count()) === 6);
  await sleep(300);
  await shot('01-main-menu');
  for (const [name, file] of [['howto', '02-how-to-play'], ['credits', '03-credits'], ['leaderboard', '04-leaderboard-empty'], ['badges', '']]) {
    await page.click(`#screen-menu [data-goto="${name}"]`);
    await onScreen(name);
    await sleep(350);
    if (file) await shot(file);
    if (name === 'leaderboard') check('empty leaderboard message', (await text('#lb-body')).includes('NO SCORES YET'));
    if (name === 'badges') check('badges without a player', (await text('#badge-info')).includes('Play the game first'));
    await page.click(`#screen-${name} [data-goto="menu"]`);
  }
  await page.click('#screen-menu [data-goto="name"]');
  await page.click('#name-form button[type=submit]');
  check('empty name rejected', (await text('#name-error')).includes('enter a username'));
  await page.fill('#name-input', 'bad<name>');
  await page.click('#name-form button[type=submit]');
  check('invalid name rejected', (await text('#name-error')).length > 0);
  await page.fill('#name-input', 'Josh');
  await page.click('#name-form button[type=submit]');
  await page.waitForSelector('.map-node');
  check('World Map: only level 1 is open', (await page.locator('.map-node.locked').count()) === 4);
  await sleep(300);
  await shot('05-world-map-new');
  for (const n of [2, 3, 4, 5]) {
    await page.click(`.map-node[data-level="${n}"]`);
    check(`level ${n} is locked`, (await page.isDisabled('#map-play')) && (await text('#map-quest')).includes('to unlock'));
  }

  // ==== Basics: movement, pause, combat, abilities ============================================
  await play(1);
  check('mission tracker shows the mission', (await text('#mission-title')) === 'RESCUE THE LOST EXPLORER' && (await page.locator('#mission-list li').count()) === 7);
  await protect();
  const pos = () => game('({ x: g.player.x, y: g.player.y })');
  const a = await pos();
  await sleep(2600);
  await shot('10-level-1-forest');
  await page.keyboard.down('d'); await sleep(250); await page.keyboard.up('d');
  const b = await pos();
  await page.keyboard.down('ArrowLeft'); await sleep(250); await page.keyboard.up('ArrowLeft');
  check('WASD and arrow keys move the player', b.x > a.x + 20 && (await pos()).x < b.x - 20);
  await page.keyboard.press('p');
  const time = await game('g.timeLeft');
  await sleep(300);
  check('P pauses, timer stops', (await game('g.state')) === 'paused' && (await game('g.timeLeft')) === time);
  await shot('11-paused');
  await page.keyboard.press('Escape');
  await sleep(200);
  check('Escape resumes, timer runs', (await game('g.state')) === 'playing' && (await game('g.timeLeft')) < time);
  const place = (n, dx) => game(`(g.enemies = g.enemies.slice(0, ${n}), g.enemies.forEach((e, i) => { e.ai = 'none'; e.vx = e.vy = 0; e.turnTimer = 99; e.hp = e.maxHp = 2; e.x = g.player.x + ${dx} + i; e.y = g.player.y; }), g.player.dir = { x: 1, y: 0 }, 1)`);
  await game('(g.player.x = 400, g.player.y = 304, 1)');
  await place(1, 34);
  await page.keyboard.press('Space');
  check('SPACE damages an enemy', (await game('g.enemies[0].hp')) === 1);
  await sleep(60);
  await shot('12-combat');
  await sleep(400);
  await place(1, 34);
  await game('(g.enemies[0].hp = 1, 1)');
  const before = await game('g.score');
  await page.keyboard.press('Space');
  await frames(2);
  check('defeated enemy gives 5 points', (await game('g.enemies.length')) === 0 && (await game('g.score')) === before + 5);
  await game('(g.player.x = 300, g.player.y = 304, g.player.dir = { x: 1, y: 0 }, 1)');
  await page.keyboard.press('Shift');
  await sleep(250);
  check('SHIFT dashes', (await pos()).x > 360 && (await game('g.player.dashCd')) > 0);
  await page.keyboard.press('2');
  check('only one ability in the first world', (await game('g.skill')) === 0 && (await game('g.abilityCount')) === 1);
  await game('(g.summon(["slime"], 5, g.player), g.enemies.forEach((e) => { e.hp = e.maxHp = 3; e.x = g.player.x + 70; e.y = g.player.y; e.stun = 5; }), 1)');
  await page.keyboard.press('q');
  check('Q: Antivirus Blast damages around the player', (await game('g.enemies[0].hp')) === 1 && (await game('g.player.skillCds[0]')) > 7);
  await sleep(120);
  await shot('13-antivirus-blast');
  await game('(g.enemies = [], 1)');

  // ==== LEVEL 1 ===============================================================================
  await use('clue1');
  check('L1: clues need the mission first', (await text('#dialog-text')).includes('Ask the Forest Guardian'));
  await closeDialogs();
  await use('npc');
  await page.click('#dialog-next');
  await shot('14-npc-mission');
  await page.click('#dialog-no');
  check('L1: mission can be declined', !(await game('m.has("accepted")')) && (await game('g.state')) === 'playing');
  await use('npc');
  await closeDialogs();
  check('L1: mission accepted', await game('m.has("accepted")'));
  for (const s of ['clue1', 'clue2']) await doStep(s);
  await use('creature1');
  await page.waitForSelector('#puzzle:visible');
  const card = await text('.sort-card');
  const lock = allPuzzles.find((p) => p.title === 'CAGE LOCK 1');
  await page.locator('.bin').nth(1 - lock.cards.find((c) => c[0] === card)[1]).click();
  check('L1: a wrong answer explains why', (await text('#puzzle-feedback')).startsWith('Not quite.'));
  await page.keyboard.press('Escape');
  check('L1: leaving a puzzle does not solve it', !(await game('m.has("creature1")')) && (await game('g.state')) === 'playing');
  await doStep('creature1', '15-sort-puzzle');
  // Refresh in the middle of the mission
  await sleep(200);
  await page.reload();
  await page.click('#screen-menu [data-goto="map"]');
  await page.waitForSelector('#map-play:visible');
  check('checkpoint: CONTINUE MISSION after a refresh', (await text('#map-play')) === 'CONTINUE MISSION');
  await play(1);
  check('checkpoint: steps are restored', await game('m.has("creature1") && !m.has("creature2")'));
  await protect();
  await doStep('creature2');
  const stepOn = async (id) => { await game(`(g.player.x = 60, g.player.y = 250, 1)`); await frames(2); await game(`(() => { const r = m.entities.find((e) => e.id === '${id}'); g.player.x = r.x; g.player.y = r.y; return 1; })()`); await frames(3); };
  await stepOn('INPUT');
  await stepOn('OUTPUT');
  check('L1: wrong stone resets the order', (await game('m.pressed.length')) === 0);
  for (const id of ['INPUT', 'PROCESS', 'OUTPUT']) await stepOn(id);
  check('L1: stones in order open the gate', await game('m.has("runes")'));
  await sleep(900);
  await game('(m.banner = 0, 1)');
  await frames(3);
  await shot('16-magic-stones');
  await exitStage();
  check('L1: second area', (await game('m.index')) === 1);
  await doStep('explorer');
  await fightBoss(1);
  await forward(3);
  await closeDialogs();
  check('L1: boss defeated', await game('m.has("boss")'));
  await exitStage();
  await protect();
  check('L1: escort starts with Leo', (await game('m.friend.name')) === 'Leo');
  await game('(g.enemies = [], 1)');
  await page.keyboard.down('w'); await sleep(500); await page.keyboard.up('w');
  await sleep(200);
  check('L1: Leo follows the player', await game('Math.hypot(m.friend.x - g.player.x, m.friend.y - g.player.y) < 60 && m.friend.y < 480'));
  await game('(m.banner = 0, 1)');
  await frames(3);
  await shot('17-escort');
  await game('(m.friend.scared = 1, g.player.x = m.map.exit.x, g.player.y = m.map.exit.y, 1)');
  await frames(4);
  check('L1: cannot leave without Leo', (await game('g.state')) === 'playing');
  await game('(g.player.x = m.friend.x + 20, g.player.y = m.friend.y, 1)');
  await frames(3);
  check('L1: standing next to Leo calms him', (await game('m.friend.scared')) === 0);
  await game('(m.friend.x = m.map.exit.x - 30, m.friend.y = m.map.exit.y, m.friend.path = [], 1)');
  await game('(g.player.x = m.map.exit.x, g.player.y = m.map.exit.y, 1)');
  await onScreen('mission');
  await sleep(500);
  await shot('18-mission-complete');
  check('L1: mission complete, all objectives done', (await page.locator('#mc-list li.done').count()) === 7);

  // Quiz: fail, leave, come back, retry, pass
  await page.click('#mc-quiz');
  await answerQuiz(1);
  check('quiz 1/3 fails with a review', (await text('#quiz-title')) === 'TRY AGAIN: 1/3' && (await page.locator('.review').count()) === 3);
  await shot('19-quiz-try-again');
  await page.reload();
  await page.click('#screen-menu [data-goto="map"]');
  await page.waitForSelector('#map-quiz:visible');
  check('failed quiz: level 2 stays locked, quiz still waits', (await page.locator('.map-node.locked').count()) === 4);
  await page.click('#map-quiz');
  await answerQuiz(2);
  check('retry: 2/3 passes', (await text('#quiz-title')) === 'PASSED: 2/3');
  await page.click('#quiz-next');
  await onScreen('victory');
  await sleep(1200);
  check('L1 victory: title, XP, badge, new world', (await text('#vic-title')) === 'THE FOREST IS SAFE!' && /\+1\d\d XP/.test(await text('#vic-xp')) && (await text('#vic-badges')).includes('FOREST HERO') && (await text('#vic-unlock')).includes('HARDWARE CITY'));
  await shot('20-victory-level-1');
  const row = query('SELECT * FROM scores')[0];
  check('final score saved in SQLite', row.score === Number(await text('#vic-score')) && row.level === 1);

  // Pictures of a new area: wait until its name banner is gone
  const areaShot = async (name) => { await game('(m.banner = 0, 1)'); await frames(3); await shot(name); };
  const finishLevel = async (level) => {
    await onScreen('mission');
    await page.click('#mc-quiz');
    await answerQuiz(3);
    await page.click('#quiz-next');
    await onScreen('victory');
    await sleep(1100);
    check(`L${level}: victory screen "${MISSIONS[level - 1].victory}"`, (await text('#vic-title')) === MISSIONS[level - 1].victory);
    await shot(`20-victory-level-${level}`);
  };
  const next = async (level) => { await page.click('#vic-next'); await play(level); await protect(); };

  // ==== LEVEL 2 ===============================================================================
  await next(2);
  await sleep(200);
  await areaShot('30-level-2-city');
  await game('(g.enemies = [], g.player.x = 300, g.player.y = 176, 1)');
  await forward(0.5);
  check('L2: conveyor belt pushes the player', (await pos()).x > 330);
  await page.keyboard.press('2');
  await game('(g.summon(["guard"], 5, g.player), g.enemies.forEach((e) => { e.x = g.player.x + 60; e.y = g.player.y; e.stun = 0; }), 1)');
  await page.keyboard.press('q');
  check('Q: EMP freezes enemies', (await game('g.skill')) === 1 && (await game('g.enemies[0].stun')) > 2);
  await use('npc'); await closeDialogs();
  for (const s of ['cpu', 'ram', 'storage']) await doStep(s);
  await doStep('identify', '31-build-the-computer');
  await doStep('machine1', '32-repair-machine');
  for (const s of ['machine2', 'machine3', 'core']) await doStep(s);
  await exitStage();
  await fightBoss(2);
  await forward(3);
  await use('restore');
  await finishLevel(2);

  // ==== LEVEL 3 ===============================================================================
  await next(3);
  await sleep(200);
  await areaShot('40-level-3-network');
  await page.keyboard.press('3');
  await page.keyboard.press('q');
  const lives = await game('(g.invuln = 0, g.hurtPlayer(), g.lives)');
  check('Q: Firewall Shield protects', lives === 3 && (await game('g.player.shieldT')) > 2);
  await protect();
  await use('A');
  check('L3: switches need power', (await text('#dialog-text')).includes('no power'));
  await closeDialogs();
  await use('npc'); await closeDialogs();
  await use('node1');
  await page.click('.device[data-name="INTERNET"]');
  check('L3: wrong cable resets', (await text('#puzzle-feedback')).includes('reset'));
  await solve('41-network-puzzle');
  await doStep('node2');
  await doStep('node3');
  await use('robot');
  await page.click('#dialog-next');
  const order = await game('m.order');
  check('L3: Ping explains the rules', (await text('#dialog-text')).includes(`IF switch ${order[0]} is ON, THEN you may press switch ${order[1]}`));
  await shot('42-switch-rules');
  await closeDialogs();
  await use(order[2]);
  check('L3: wrong switch resets', (await game('m.pressed.length')) === 0);
  for (const k of order) await use(k);
  check('L3: switches solved', await game('m.has("switches")'));
  await sleep(200);
  await shot('43-network-restored');
  await exitStage();
  await fightBoss(3);
  await forward(3);
  await exitStage();
  await finishLevel(3);

  // ==== LEVEL 4 ===============================================================================
  await next(4);
  await sleep(200);
  await areaShot('50-level-4-dungeon');
  await use('npc'); await closeDialogs();
  await doStep('phishing', '51-phishing');
  for (const n of [1, 2, 3]) {
    await game(`(() => { const e = m.entities.find((x) => x.step === 'firewall${n}'); g.player.x = e.x + 34; g.player.y = e.y; return 1; })()`);
    await protect();
    await forward(1);
    if (n === 1) { check('L4: charging a firewall attracts malware', (await game('g.enemies.length')) >= 2); await shot('52-firewall-station'); }
    await forward(4.5);
    check(`L4: firewall ${n} charged`, await game(`m.has('firewall${n}')`));
  }
  await doStep('cipher', '53-cipher');
  await exitStage();
  await protect();
  for (let w = 1; w <= 3; w++) {
    await forward(3);
    check(`L4: wave ${w} attacks`, (await game('g.enemies.length')) === MISSIONS[3].stages[1].waves.list[w - 1].length);
    if (w === 2) await shot('54-malware-wave');
    await game('(g.damageEnemies(g.enemies.slice(), 99), 1)');
  }
  await forward(1);
  check('L4: waves survived', await game('m.has("waves")'));
  await exitStage();
  check('L4: lockdown countdown runs', (await game('m.countdown')) > 30);
  await sleep(300);
  await areaShot('55-lockdown');
  await game('(g.invuln = 0, g.lives = 3, g.enemies = [], 1)');
  await page.evaluate(() => { const g = window.pixelQuest.game; const l = g.mission.map.lasers.find((k) => g.mission.laserOn(k)); g.player.x = l.x; g.player.y = l.y; });
  await frames(2);
  check('L4: lasers cost a life', (await game('g.lives')) === 2);
  await game('(g.player.x = 200, g.player.y = 500, m.countdown = 0.01, 1)');
  await frames(3);
  check('L4: too slow = lose a life and start the corridor again', (await game('g.lives')) === 1 && (await game('m.countdown')) > 35 && (await pos()).x > 650);
  await protect();
  await exitStage();
  check('L4: escaped', await game('m.has("escape") && m.index === 3'));
  await fightBoss(4);
  await game('(g.player.jam = 0, g.player.dashCd = 0, g.player.jam = 3, 1)');
  await forward(3);
  await game('(g.player.jam = 3, g.player.dashCd = 0, g.player.dashT = 0, 1)');
  await page.keyboard.press('Shift');
  check('L4: jammed abilities do not work', (await game('g.player.dashT')) === 0);
  await use('restore');
  await finishLevel(4);

  // ==== LEVEL 5: the final exam ===============================================================
  await next(5);
  await sleep(200);
  await areaShot('60-level-5-echo-of-the-forest');
  await use('npc'); await closeDialogs();
  await doStep('spirit1');
  await doStep('spirit2');
  await use('robot');
  await page.click('[data-command="RIGHT"]');
  await page.click('[data-command="FORWARD"]');
  await page.click('[data-command="RUN"]');
  await page.waitForFunction(() => document.getElementById('puzzle-feedback').textContent.includes('CRASH'));
  check('L5: a wrong program crashes and can be fixed', true);
  await sleep(600);
  await solve('61-program-the-robot');
  await exitStage();
  await protect();
  await sleep(200);
  await areaShot('62-maze-of-machines');
  await doStep('hardware', '63-hardware-exam');
  await doStep('network', '64-network-exam');
  await exitStage();
  await protect();
  await sleep(200);
  await areaShot('65-maze-of-the-hacker');
  await doStep('types', '66-data-types');
  await doStep('logic', '67-logic');
  await doStep('security');
  await exitStage();
  await protect();
  for (let w = 1; w <= 3; w++) {
    await forward(3);
    const mini = await game('(g.enemies.find((e) => e.name) || {}).name');
    check(`L5: mini-boss ${w}: ${mini}`, Boolean(mini));
    await shot(`68-mini-boss-${w}`);
    await game('(g.damageEnemies(g.enemies.slice(), 99), 1)');
  }
  await forward(1);
  check('L5: guards defeated', await game('m.has("guards")'));
  for (const s of ['system1', 'system2', 'system3']) await doStep(s);
  await exitStage();
  await fightBoss(5);
  await page.waitForSelector('#puzzle:visible');
  await page.keyboard.press('Escape');
  check('L5: leaving the final program reboots the boss', (await game('m.boss.hp')) === 5 && (await game('m.fighting')));
  await game('(m.boss.weak = 5, m.boss.hp = 1, 1)');
  await game('(g.player.x = m.boss.x, g.player.y = m.boss.y + 60, g.player.dir = { x: 0, y: -1 }, g.player.attackCd = 0, 1)');
  await page.keyboard.press('Space');
  await solve('69-final-program');
  await sleep(400);
  await shot('70-boss-defeated');
  await forward(4);
  await closeDialogs();
  check('L5: Ultimate Glitch defeated', await game('m.has("final") && m.has("boss")'));
  await exitStage();
  await finishLevel(5);
  await page.click('#vic-next');
  await onScreen('finale');
  await sleep(900);
  await shot('71-finale');
  check('finale: five worlds, badges, learning result', (await page.locator('#fin-worlds > div').count()) === 5 && (await text('#fin-badges')).includes('PIXEL LEGEND') && /^\d+%$/.test(await text('#fin-quiz')));

  // ==== After the game ========================================================================
  await page.reload();
  await page.click('#screen-menu [data-goto="badges"]');
  await page.waitForSelector('.badge-card');
  await sleep(350);
  await shot('72-badges');
  check('badges are saved with their date', (await page.locator('.badge-card:not(.locked) .date').count()) >= 7);
  await page.click('#screen-badges [data-goto="menu"]');
  await page.click('#screen-menu [data-goto="map"]');
  await page.waitForSelector('.map-node.done');
  await sleep(300);
  await shot('73-world-map-complete');
  check('all five worlds stay completed after a refresh', (await page.locator('.map-node.done').count()) === 5);
  check('mission records are in SQLite', query('SELECT COUNT(*) AS n FROM mission_steps')[0].n === MISSIONS.reduce((n, m) => n + Object.keys(m.points).length, 0));

  // Game over: by lives and by time, checkpoint message, retry
  await play(1);
  await game('(g.addPoints(10, 0, 0), g.lives = 1, g.invuln = 0, g.player.shieldT = 0, g.hurtPlayer(), 1)');
  await onScreen('gameover');
  await page.waitForSelector('#go-status.ok');
  await shot('80-game-over');
  check('game over by lives, score saved', (await text('#go-reason')).includes('LIVES'));
  await page.click('#screen-gameover [data-again]');
  await onScreen('game');
  await game('(g.invuln = 99, g.timeLeft = 0.05, 1)');
  await onScreen('gameover');
  check('game over by time', (await text('#go-reason')).includes('TIME'));
  await page.click('#screen-gameover [data-goto="map"]');

  // Server problems
  await page.waitForSelector('#map-play:visible');
  await page.route('**/api/players', (r) => r.abort());
  await page.click('#screen-map .btn-row [data-goto="menu"]');
  await page.click('#screen-menu [data-goto="map"]');
  await page.waitForSelector('#map-retry:visible');
  await page.unroute('**/api/players');
  await page.click('#map-retry');
  await page.waitForSelector('.map-node.done');
  check('map recovers after a connection error', true);
  await page.click('#screen-map [data-goto="name"]');
  await page.fill('#name-input', 'Ana');
  await page.click('#name-form button[type=submit]');
  await page.waitForFunction(() => document.getElementById('map-player').textContent === 'Ana');
  check('another player has separate progress', (await page.locator('.map-node.locked').count()) === 4);
  await page.click('#screen-map .btn-row [data-goto="menu"]');
  await page.route('**/api/leaderboard', (r) => r.abort());
  await page.click('#screen-menu [data-goto="leaderboard"]');
  await page.waitForSelector('#lb-retry');
  await page.unroute('**/api/leaderboard');
  await page.click('#lb-retry');
  await page.waitForSelector('.lb-row.rank-1');
  await sleep(300);
  await shot('81-leaderboard');
  check('leaderboard shows real saved scores', (await text('#lb-body')).includes('Josh'));
  await page.click('#btn-music');
  check('music button', (await text('#btn-music')) === 'MUSIC: ON');
  await page.click('#btn-music');
  await page.click('#btn-sfx');
  check('sound button', (await text('#btn-sfx')) === 'SFX: OFF');

  check('no browser errors, page errors or failed requests', problems.length === 0, problems.join('\n'));
  await browser.close();
  server.kill();
  for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) fs.rmSync(f, { force: true });
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
