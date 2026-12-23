// REST routes for scores and the leaderboard.
const express = require('express');
const { db } = require('../database');
const {
  LEVELS, POINTS_PER_COIN, MAX_LIVES, TIME_BONUS_MAX, MAX_ENEMY_POINTS,
} = require('../data/levels');
const { cleanUsername, NAME_ERROR, ensurePlayer, isUnlocked, savePendingWin, getMissionSteps, closeMission } = require('../progress');

const router = express.Router();

const insertScore = db.prepare(
  'INSERT INTO scores (username, score, coins_collected, level) VALUES (?, ?, ?, ?)'
);

// Guards against the same result being submitted twice in a row (double click / retry).
const findRecentDuplicate = db.prepare(`
  SELECT id FROM scores
  WHERE username = ? COLLATE NOCASE AND score = ? AND coins_collected = ? AND level = ?
    AND created_at >= datetime('now', '-5 seconds')
  LIMIT 1
`);

// One row per player (their best score), highest first, top 10.
const selectLeaderboard = db.prepare(`
  SELECT username, MAX(score) AS score, coins_collected, created_at
  FROM scores
  GROUP BY username COLLATE NOCASE
  ORDER BY score DESC, created_at ASC
  LIMIT 10
`);

// POST /api/scores
// Saves the result of a run. "level" defaults to 1. A won run (won: true) also marks the
// level's quest as done, so its quiz can be taken.
router.post('/scores', (req, res) => {
  const body = req.body || {};
  const username = cleanUsername(body.username);
  const { score, coins_collected: coins, level = 1, won = false, lives } = body;

  if (!username) return res.status(400).json({ error: NAME_ERROR });
  const rules = Number.isInteger(level) ? LEVELS[level] : null;
  if (!rules) return res.status(400).json({ error: 'Unknown level.' });
  if (!Number.isInteger(coins) || coins < 0 || coins > rules.goal) {
    return res.status(400).json({ error: `coins_collected must be an integer from 0 to ${rules.goal}.` });
  }
  const base = coins * POINTS_PER_COIN; // the rest comes from the timer, enemies and mission steps
  if (!Number.isInteger(score) || score < base || score > base + TIME_BONUS_MAX + MAX_ENEMY_POINTS + rules.points) {
    return res.status(400).json({ error: 'Invalid score for the number of coins collected.' });
  }
  if (typeof won !== 'boolean') return res.status(400).json({ error: 'won must be true or false.' });
  if (won && (!Number.isInteger(lives) || lives < 1 || lives > MAX_LIVES)) {
    return res.status(400).json({ error: 'lives must be an integer from 1 to 3.' });
  }

  const player = ensurePlayer(username);
  if (!isUnlocked(player.id, level)) {
    return res.status(403).json({ error: 'This level is locked. Complete the previous level first.' });
  }

  const duplicateRun = () => findRecentDuplicate.get(username, score, coins, level);
  if (won && !duplicateRun()) {
    const done = getMissionSteps(player.id, level);
    if (!Object.keys(rules.steps).every((s) => done.includes(s))) {
      return res.status(400).json({ error: 'The mission of this level is not complete.' });
    }
  }

  const duplicate = duplicateRun();
  const id = duplicate ? duplicate.id : Number(insertScore.run(username, score, coins, level).lastInsertRowid);
  if (won) {
    savePendingWin(player.id, level, id, lives);
    closeMission(player.id, level);
  }

  const saved = { id, username, score, coins_collected: coins, level };
  if (duplicate) return res.status(200).json({ ...saved, duplicate: true });
  res.status(201).json(saved);
});

// GET /api/leaderboard
router.get('/leaderboard', (req, res) => {
  const rows = selectLeaderboard.all();
  res.json({
    leaderboard: rows.map((row, i) => ({ rank: i + 1, ...row })),
  });
});

module.exports = router;
