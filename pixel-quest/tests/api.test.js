// Backend tests: starts the real server on a temporary SQLite file and calls the REST API.
// Run with:  npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const PORT = 3999;
const BASE = `http://localhost:${PORT}`;
const DB_FILE = path.join(os.tmpdir(), `pixelquest-test-${Date.now()}.db`);
let server;

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch (e) { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Server did not start');
}

const post = (body) =>
  fetch(`${BASE}/api/scores`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

before(async () => {
  server = spawn(process.execPath, [path.join(__dirname, '..', 'backend', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), DB_PATH: DB_FILE },
    stdio: 'ignore',
  });
  await waitForServer();
});

after(() => {
  server.kill();
  for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) fs.rmSync(f, { force: true });
});

test('GET /api/health reports ok', async () => {
  const res = await fetch(`${BASE}/api/health`);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.status, 'ok');
});

test('empty leaderboard returns an empty list', async () => {
  const data = await (await fetch(`${BASE}/api/leaderboard`)).json();
  assert.deepEqual(data.leaderboard, []);
});

test('POST /api/scores saves a score in SQLite', async () => {
  const res = await post({ username: 'Alice', score: 130, coins_collected: 10 });
  assert.equal(res.status, 201);
  const db = new DatabaseSync(DB_FILE, { readOnly: true });
  const row = db.prepare('SELECT * FROM scores WHERE username = ?').get('Alice');
  db.close();
  assert.equal(row.score, 130);
  assert.equal(row.coins_collected, 10);
  assert.ok(row.created_at);
});

test('rejects invalid usernames and scores', async () => {
  const bad = [
    { username: '', score: 100, coins_collected: 10 },
    { username: '   ', score: 100, coins_collected: 10 },
    { username: 'x'.repeat(13), score: 100, coins_collected: 10 },
    { username: '<script>', score: 100, coins_collected: 10 },
    { username: 'Bob', score: 'lots', coins_collected: 10 },
    { username: 'Bob', score: 100, coins_collected: 11 },
    { username: 'Bob', score: 5000, coins_collected: 10 },
    { username: 'Bob', score: 10, coins_collected: 10 },
    { username: 'Bob', score: -10, coins_collected: 0 },
    { username: 'Bob' },
  ];
  for (const body of bad) {
    const res = await post(body);
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  const res = await fetch(`${BASE}/api/scores`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{not json' });
  assert.equal(res.status, 400);
});

test('an identical submission sent twice is stored only once', async () => {
  await post({ username: 'Dupe', score: 50, coins_collected: 5 });
  const second = await post({ username: 'Dupe', score: 50, coins_collected: 5 });
  assert.equal(second.status, 200);
  const db = new DatabaseSync(DB_FILE, { readOnly: true });
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM scores WHERE username = 'Dupe'").get();
  db.close();
  assert.equal(n, 1);
});

test('leaderboard is sorted, ranked, limited to 10 and uses real database rows', async () => {
  for (let i = 1; i <= 12; i++) {
    await post({ username: `P${i}`, score: i * 10, coins_collected: i });
    if (i >= 11) continue;
  }
  // P11 / P12 have more than 10 coins, which is rejected, so top rows are the valid ones.
  const data = await (await fetch(`${BASE}/api/leaderboard`)).json();
  const rows = data.leaderboard;
  assert.ok(rows.length <= 10);
  assert.equal(rows[0].rank, 1);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].score >= rows[i].score);
  assert.equal(rows[0].username, 'Alice'); // 130 is the best saved score
});

test('each player appears once with their best score', async () => {
  await post({ username: 'Repeat', score: 40, coins_collected: 4 });
  await post({ username: 'repeat', score: 90, coins_collected: 8 });
  const rows = (await (await fetch(`${BASE}/api/leaderboard`)).json()).leaderboard;
  const mine = rows.filter((r) => r.username.toLowerCase() === 'repeat');
  assert.equal(mine.length, 1);
  assert.equal(mine[0].score, 90);
});

test('unknown API routes return JSON 404', async () => {
  const res = await fetch(`${BASE}/api/nope`);
  assert.equal(res.status, 404);
  assert.ok((await res.json()).error);
});

test('the frontend is served at /', async () => {
  const res = await fetch(`${BASE}/`);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Pixel Quest/);
});
