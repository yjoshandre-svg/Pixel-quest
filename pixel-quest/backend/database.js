// SQLite database setup, using the SQLite that is built into Node.js (node:sqlite, Node 22.13+).
// No extra package or C++ compiler is needed.
// The database file is created automatically the first time the server starts.
const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'database', 'pixelquest.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS scores (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    username        TEXT    NOT NULL,
    score           INTEGER NOT NULL,
    coins_collected INTEGER NOT NULL,
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_scores_score ON scores (score DESC);

  -- One row per player. Names are not case sensitive, the same as the leaderboard.
  CREATE TABLE IF NOT EXISTS players (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    username   TEXT    NOT NULL COLLATE NOCASE UNIQUE,
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  -- One row per player per level they have beaten.
  -- pending_score_id points to a won run whose quiz has not been passed yet.
  CREATE TABLE IF NOT EXISTS level_progress (
    player_id        INTEGER NOT NULL REFERENCES players(id),
    level            INTEGER NOT NULL CHECK (level BETWEEN 1 AND 5),
    best_score       INTEGER NOT NULL DEFAULT 0,
    best_quiz        INTEGER NOT NULL DEFAULT 0,
    stars            INTEGER NOT NULL DEFAULT 0,
    completed_at     TEXT,
    pending_score_id INTEGER REFERENCES scores(id),
    pending_lives    INTEGER,
    PRIMARY KEY (player_id, level)
  );

  -- Mission records: NPC mission accepted, puzzles solved, boss defeated.
  -- active = 1: part of the mission being played now (the checkpoint after a refresh).
  CREATE TABLE IF NOT EXISTS mission_steps (
    player_id          INTEGER NOT NULL REFERENCES players(id),
    level              INTEGER NOT NULL,
    step               TEXT    NOT NULL,
    times_completed    INTEGER NOT NULL DEFAULT 1,
    active             INTEGER NOT NULL DEFAULT 1,
    first_completed_at TEXT    NOT NULL DEFAULT (datetime('now')),
    last_completed_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (player_id, level, step)
  );

  -- Badges. A row exists when the badge is unlocked.
  CREATE TABLE IF NOT EXISTS achievements (
    player_id   INTEGER NOT NULL REFERENCES players(id),
    achievement TEXT    NOT NULL,
    earned_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (player_id, achievement)
  );

  -- Every quiz attempt (passed or failed).
  CREATE TABLE IF NOT EXISTS quiz_results (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id       INTEGER NOT NULL REFERENCES players(id),
    level           INTEGER NOT NULL,
    correct_answers INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    passed          INTEGER NOT NULL,
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`);

// Upgrade databases made by the first version of the game: old scores stay and count as level 1.
if (!db.prepare('PRAGMA table_info(scores)').all().some((c) => c.name === 'level')) {
  db.exec('ALTER TABLE scores ADD COLUMN level INTEGER NOT NULL DEFAULT 1');
}

module.exports = { db, DB_PATH };
