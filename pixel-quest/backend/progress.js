// Player progress: database queries shared by the routes.
const { db } = require('./database');
const { LEVELS, LEVEL_COUNT, XP_PER_STAR } = require('./data/levels');
const { syncAchievements } = require('./achievements');

const NAME_RE = /^[A-Za-z0-9 _-]{1,12}$/;
const NAME_ERROR = 'Username must be 1-12 characters: letters, numbers, spaces, - or _.';

// Returns the trimmed name, or '' when it is not valid.
function cleanUsername(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  return NAME_RE.test(name) ? name : '';
}

const selectPlayer = db.prepare('SELECT id, username FROM players WHERE username = ?');
const insertPlayer = db.prepare('INSERT INTO players (username) VALUES (?)');
const selectRow = db.prepare('SELECT * FROM level_progress WHERE player_id = ? AND level = ?');
const selectRows = db.prepare('SELECT * FROM level_progress WHERE player_id = ?');
const sumCoins = db.prepare(
  'SELECT COALESCE(SUM(coins_collected), 0) AS n FROM scores WHERE username = ? COLLATE NOCASE'
);
const upsertPending = db.prepare(`
  INSERT INTO level_progress (player_id, level, pending_score_id, pending_lives) VALUES (?, ?, ?, ?)
  ON CONFLICT (player_id, level) DO UPDATE SET
    pending_score_id = excluded.pending_score_id, pending_lives = excluded.pending_lives
`);

const selectSteps = db.prepare(
  'SELECT step FROM mission_steps WHERE player_id = ? AND level = ? AND active = 1 ORDER BY rowid'
);
const closeSteps = db.prepare('UPDATE mission_steps SET active = 0 WHERE player_id = ? AND level = ?');

const sumQuiz = db.prepare(`
  SELECT COALESCE(SUM(correct_answers), 0) AS correct, COALESCE(SUM(total_questions), 0) AS total
  FROM quiz_results WHERE player_id = ?
`);

const findPlayer = (username) => selectPlayer.get(username);

function ensurePlayer(username) {
  if (!findPlayer(username)) insertPlayer.run(username);
  return findPlayer(username);
}

const getLevelRow = (playerId, level) => selectRow.get(playerId, level);

// Level 1 is always open. Any other level opens when the one before it is completed.
function isUnlocked(playerId, level) {
  if (level === 1) return true;
  const previous = getLevelRow(playerId, level - 1);
  return Boolean(previous && previous.completed_at);
}

const savePendingWin = (playerId, level, scoreId, lives) => upsertPending.run(playerId, level, scoreId, lives);

const getMissionSteps = (playerId, level) => selectSteps.all(playerId, level).map((r) => r.step);

// The mission is won: its records stay, but the next game starts a new mission.
const closeMission = (playerId, level) => closeSteps.run(playerId, level);

// Player rank by experience points
const RANKS = [[0, 'ROOKIE'], [100, 'EXPLORER'], [300, 'TECHNICIAN'], [600, 'ENGINEER'], [1000, 'CYBER AGENT'], [2000, 'CODE MASTER']];

function getProgress(player) {
  const rows = new Map(selectRows.all(player.id).map((r) => [r.level, r]));
  const levels = [];
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const r = rows.get(level);
    const unlocked = level === 1 || levels[level - 2].completed;
    levels.push({
      level,
      name: LEVELS[level].name,
      unlocked,
      completed: Boolean(r && r.completed_at),
      completed_at: r ? r.completed_at : null,
      quiz_pending: Boolean(r && r.pending_score_id),
      stars: r ? r.stars : 0,
      best_score: r ? r.best_score : 0,
      best_quiz: r ? r.best_quiz : 0,
      mission_steps: getMissionSteps(player.id, level),
    });
  }
  const sum = (key) => levels.reduce((total, l) => total + l[key], 0);
  const xp = levels.reduce((total, l) => total + (l.completed ? LEVELS[l.level].xp : 0) + l.stars * XP_PER_STAR, 0);
  const progress = {
    username: player.username,
    xp,
    rank: RANKS.filter(([min]) => xp >= min).pop()[1],
    quiz: { ...sumQuiz.get(player.id) },
    current_level: levels.filter((l) => l.unlocked).length,
    completed_levels: levels.filter((l) => l.completed).length,
    total_coins: sumCoins.get(player.username).n,
    total_score: sum('best_score'),
    total_stars: sum('stars'),
    levels,
  };
  return { ...progress, achievements: syncAchievements(player.id, progress) };
}

module.exports = {
  cleanUsername, NAME_ERROR, findPlayer, ensurePlayer, getLevelRow, isUnlocked, savePendingWin, getProgress,
  getMissionSteps, closeMission,
};
