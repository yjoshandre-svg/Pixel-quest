// Tests for levels, quizzes, rewards and saved progress. Uses a temporary database that starts
// as a VERSION 1 database (only the old scores table), so the upgrade is tested too.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { QUESTIONS } = require('../backend/data/questions');
const { LEVELS } = require('../backend/data/levels');

const PORT = 3998;
const BASE = `http://localhost:${PORT}`;
const DB_FILE = path.join(os.tmpdir(), `pixelquest-progress-${Date.now()}.db`);
let server;

async function startServer() {
  server = spawn(process.execPath, [path.join(__dirname, '..', 'backend', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), DB_PATH: DB_FILE }, stdio: 'ignore',
  });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`${BASE}/api/health`)).ok) return; } catch (e) { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Server did not start');
}
const stopServer = () => new Promise((r) => { server.once('exit', r); server.kill(); });

async function api(url, body) {
  const res = await fetch(BASE + url, body && {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}
const mission = (username, level, steps = Object.keys(LEVELS[level].steps)) => api('/api/missions', { username, level, steps });
const win = async (username, level, lives = 3, bonus = 20) => {
  await mission(username, level);
  return saveWin(username, level, lives, bonus);
};
const saveWin = (username, level, lives = 3, bonus = 20) => api('/api/scores', {
  username, level, won: true, lives, coins_collected: LEVELS[level].goal, score: LEVELS[level].goal * 10 + bonus,
});
// Takes a real quiz from the API and answers `right` questions correctly.
async function quiz(username, level, right) {
  const { data } = await api(`/api/quiz/${level}`);
  const answers = data.questions.map((q, i) => {
    const { answer } = QUESTIONS.get(q.id);
    return { id: q.id, choice: i < right ? answer : q.options.find((o) => o !== answer) };
  });
  return api('/api/quiz/submit', { username, level, answers });
}

before(async () => {
  const old = new DatabaseSync(DB_FILE);
  old.exec(`CREATE TABLE scores (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL, score INTEGER NOT NULL,
    coins_collected INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
    INSERT INTO scores (username, score, coins_collected) VALUES ('Veteran', 149, 10), ('Veteran', 125, 10);`);
  old.close();
  await startServer();
});
after(async () => {
  await stopServer();
  for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) fs.rmSync(f, { force: true });
});

test('a version 1 database is upgraded and keeps its scores', async () => {
  const { data } = await api('/api/leaderboard');
  assert.equal(data.leaderboard[0].username, 'Veteran');
  assert.equal(data.leaderboard[0].score, 149);
  const p = await api('/api/players', { username: 'veteran' });
  assert.equal(p.data.total_coins, 20);
});

test('a new player starts with only level 1 unlocked', async () => {
  const { status, data } = await api('/api/players', { username: 'Mia' });
  assert.equal(status, 200);
  assert.deepEqual(data.levels.map((l) => l.unlocked), [true, false, false, false, false]);
  assert.equal((await api('/api/players', { username: '<bad>' })).status, 400);
  assert.equal((await api('/api/progress/Nobody')).status, 404);
});

test('locked levels are refused by the server', async () => {
  for (const level of [2, 3, 4, 5]) assert.equal((await win('Mia', level)).status, 403);
  await mission('Mia', 1);
  assert.equal((await api('/api/scores', { username: 'Mia', level: 2, score: 10, coins_collected: 1 })).status, 403);
  assert.equal((await win('Mia', 1, 9)).status, 400);
  assert.equal((await api('/api/scores', { username: 'Mia', level: 6, score: 10, coins_collected: 1 })).status, 400);
  assert.equal((await api('/api/scores', { username: 'Leo', won: true, lives: 3, score: 50, coins_collected: 5 })).status, 400); // no mission done
});

test('the quiz sends 3 random questions with 4 options and no answers', async () => {
  const seen = new Set();
  for (let i = 0; i < 15; i++) {
    const { data } = await api('/api/quiz/3');
    assert.equal(data.questions.length, 3);
    for (const q of data.questions) {
      seen.add(q.id);
      assert.equal(q.options.length, 4);
      assert.deepEqual(Object.keys(q).sort(), ['id', 'options', 'question']);
    }
  }
  assert.ok(seen.size > 5);
  assert.equal((await api('/api/quiz/9')).status, 404);
});

test('answer check gives feedback and an explanation', async () => {
  const q = QUESTIONS.get('1-1');
  const good = await api('/api/quiz/check', { id: q.id, choice: q.answer });
  assert.equal(good.data.correct, true);
  const bad = await api('/api/quiz/check', { id: q.id, choice: q.options[1] });
  assert.equal(bad.data.correct, false);
  assert.equal(bad.data.answer, q.answer);
  assert.ok(bad.data.explanation);
  assert.equal((await api('/api/quiz/check', { id: 'x', choice: 'y' })).status, 400);
});

test('a quiz cannot be passed before the quest is finished', async () => {
  assert.equal((await quiz('Mia', 1, 3)).status, 409);
  assert.equal((await api('/api/quiz/submit', { username: 'Mia', level: 1, answers: [] })).status, 400);
});

test('failing the quiz keeps level 2 locked, retrying and passing unlocks it', async () => {
  assert.equal((await win('Mia', 1, 2, 30)).status, 201);
  for (const right of [0, 1]) {
    const { data } = await quiz('Mia', 1, right);
    assert.equal(data.passed, false);
    assert.equal(data.rewards, null);
    assert.equal(data.review.length, 3);
    assert.equal(data.progress.levels[1].unlocked, false);
    assert.equal(data.progress.levels[0].quiz_pending, true);
  }
  const { data } = await quiz('Mia', 1, 2);
  assert.equal(data.passed, true);
  assert.equal(data.rewards.action_bonus, 30);
  assert.equal(data.rewards.quiz_bonus, 20);
  assert.equal(data.rewards.final_score, 150);
  assert.equal(data.rewards.stars, 1); // lost a life and missed one question
  assert.equal(data.progress.levels[1].unlocked, true);
  assert.equal(data.progress.levels[2].unlocked, false);
  const board = (await api('/api/leaderboard')).data.leaderboard;
  assert.equal(board.find((r) => r.username === 'Mia').score, 150); // leaderboard has the final score
  assert.equal((await quiz('Mia', 1, 3)).status, 409); // rewards cannot be claimed twice
});

test('replaying improves stars but a worse run never lowers them', async () => {
  await win('Mia', 1, 3, 31);
  assert.equal((await quiz('Mia', 1, 3)).data.rewards.stars, 3);
  await win('Mia', 1, 1, 5);
  const { data } = await quiz('Mia', 1, 2);
  assert.equal(data.rewards.stars, 1);
  assert.equal(data.progress.levels[0].stars, 3);
  assert.equal(data.progress.levels[0].best_score, 161);
});

test('mission steps are checked, saved as a checkpoint, and needed to win', async () => {
  assert.equal((await mission('Mia', 3)).status, 403); // level 3 is still locked
  await win('Mia', 2);
  await quiz('Mia', 2, 2);
  assert.equal((await mission('Mia', 9, ['accepted'])).status, 400);
  assert.equal((await mission('Mia', 3, ['toString'])).status, 400);
  assert.equal((await mission('Mia', 3, ['hack'])).status, 400);
  assert.equal((await mission('Mia', 3, [])).status, 400);
  assert.equal((await mission('Mia', 3, ['boss'])).status, 409); // cannot skip to the boss
  assert.equal((await mission('Mia', 3, ['accepted'])).status, 200);
  assert.equal((await mission('Mia', 3, ['switches'])).status, 409);
  await mission('Mia', 3, ['node2']);
  await mission('Mia', 3, ['node2']); // sent twice, saved once
  const steps = async () => (await api('/api/progress/Mia')).data.levels[2].mission_steps;
  assert.deepEqual(await steps(), ['accepted', 'node2']);
  assert.equal((await saveWin('Mia', 3)).status, 400); // mission not complete
  await mission('Mia', 3);
  assert.equal((await saveWin('Mia', 3, 2, 200)).status, 201);
  assert.deepEqual(await steps(), []); // the next game starts a new mission
  const db = new DatabaseSync(DB_FILE, { readOnly: true });
  const rows = db.prepare('SELECT step, times_completed FROM mission_steps WHERE level = 3').all();
  db.close();
  assert.equal(rows.length, 6); // the records stay
  assert.ok(rows.every((r) => r.times_completed === 1));
});

test('badges unlock from real progress only', async () => {
  const { data } = await api('/api/players', { username: 'Newbie' });
  assert.equal(data.xp, 0);
  assert.equal(data.rank, 'ROOKIE');
  assert.ok(data.achievements.length === 11 && data.achievements.every((a) => !a.unlocked));
  await win('Newbie', 1);
  const passed = (await quiz('Newbie', 1, 3)).data;
  assert.equal(passed.rewards.xp, 160);
  assert.deepEqual(passed.rewards.new_badges.map((b) => b.id), ['forest_hero', 'perfect_student', 'untouchable']);
});

test('all five levels can be completed in order, and progress survives a server restart', async () => {
  for (const level of [2, 3, 4, 5]) {
    assert.equal((await win('Mia', level)).status, 201);
    const { data } = await quiz('Mia', level, 3);
    assert.equal(data.rewards.stars, 3);
    assert.equal(data.rewards.next_level, level < 5 ? level + 1 : null);
  }
  const before = (await api('/api/progress/mia')).data;
  assert.equal(before.completed_levels, 5);
  assert.equal(before.total_stars, 15);
  assert.equal(before.total_coins, 10 * 3 + 12 * 2 + 12 * 2 + 10 + 15);
  assert.equal(before.xp, 100 + 200 + 300 + 400 + 1000 + 15 * 20);
  assert.equal(before.rank, 'CODE MASTER');
  assert.ok(before.quiz.correct > 0 && before.quiz.total === 30);
  assert.ok(before.achievements.every((a) => a.unlocked && /^\d{4}-/.test(a.earned_at)));
  await stopServer();
  await startServer();
  assert.deepEqual((await api('/api/progress/Mia')).data, before);
  const db = new DatabaseSync(DB_FILE, { readOnly: true });
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM quiz_results').get().n, 11);
  db.close();
});
