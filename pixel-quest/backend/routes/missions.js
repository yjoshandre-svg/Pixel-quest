// REST route for mission progress (NPC mission accepted, puzzles solved, boss defeated).
const express = require('express');
const { db } = require('../database');
const { LEVELS } = require('../data/levels');
const { cleanUsername, NAME_ERROR, ensurePlayer, isUnlocked, getMissionSteps } = require('../progress');

const router = express.Router();

// "active" steps belong to the mission that is being played now. They are the checkpoint.
const saveStep = db.prepare(`
  INSERT INTO mission_steps (player_id, level, step) VALUES (?, ?, ?)
  ON CONFLICT (player_id, level, step) DO UPDATE SET
    times_completed = times_completed + 1, last_completed_at = datetime('now'), active = 1
  WHERE active = 0
`);

// POST /api/missions - { username, level, steps: ['accepted', 'node1', ...] }
// Sending a step that is already saved changes nothing, so it is safe to retry.
router.post('/missions', (req, res) => {
  const { username: rawName, level, steps } = req.body || {};
  const username = cleanUsername(rawName);
  if (!username) return res.status(400).json({ error: NAME_ERROR });
  const rules = Number.isInteger(level) ? LEVELS[level] : null;
  if (!rules) return res.status(400).json({ error: 'Unknown level.' });
  if (!Array.isArray(steps) || !steps.length || !steps.every((s) => typeof s === 'string' && Object.hasOwn(rules.steps, s))) {
    return res.status(400).json({ error: 'Unknown mission step.' });
  }
  const player = ensurePlayer(username);
  if (!isUnlocked(player.id, level)) {
    return res.status(403).json({ error: 'This level is locked. Complete the previous level first.' });
  }
  const done = new Set([...getMissionSteps(player.id, level), ...steps]);
  if (![...done].every((s) => rules.steps[s].every((need) => done.has(need)))) {
    return res.status(409).json({ error: 'Finish the earlier mission steps first.' });
  }
  for (const step of new Set(steps)) saveStep.run(player.id, level, step);
  res.json({ level, steps: getMissionSteps(player.id, level) });
});

module.exports = router;
