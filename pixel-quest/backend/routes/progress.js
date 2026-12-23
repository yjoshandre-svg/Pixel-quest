// REST routes for players and their saved progress.
const express = require('express');
const { cleanUsername, NAME_ERROR, findPlayer, ensurePlayer, getProgress } = require('../progress');

const router = express.Router();

// POST /api/players - creates the player, or loads the existing one, and returns the progress
router.post('/players', (req, res) => {
  const username = cleanUsername((req.body || {}).username);
  if (!username) return res.status(400).json({ error: NAME_ERROR });
  res.json(getProgress(ensurePlayer(username)));
});

// GET /api/progress/:username
router.get('/progress/:username', (req, res) => {
  const username = cleanUsername(req.params.username);
  if (!username) return res.status(400).json({ error: NAME_ERROR });
  const player = findPlayer(username);
  if (!player) return res.status(404).json({ error: 'Player not found.' });
  res.json(getProgress(player));
});

module.exports = router;
