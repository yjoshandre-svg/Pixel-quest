# PIXEL QUEST: The Digital Adventure

*Explore. Collect. Learn. Conquer!*

A retro pixel-art 2D arcade game with a full-stack backend. Built for **IT 18 - Individual Final Project (2D Game Development)**.

## Project description
Pixel Quest is an educational 2D adventure game that teaches children and beginner IT students basic Information Technology. Players explore **five worlds**. Each one has its own story, characters, puzzles, enemies and boss. Finishing the mission and passing a short quiz unlocks the next world. All progress is saved in a SQLite database.

| Level | World | Mission | Special gameplay | Boss | IT topic |
|---|---|---|---|---|---|
| 1 Easy | Byte Forest | Rescue the lost explorer | Clues, cages, magic stones, escort | Corrupted Forest Guardian | Hardware, software, input, output |
| 2 Normal | Hardware City | Save the city's main computer | Conveyor belts, building, repair minigames | Malfunctioning Mega Robot | CPU, RAM, storage, troubleshooting |
| 3 Hard | Network Kingdom | Restore the lost network | Cable puzzles, logic switches | Corrupted Server | IP, routers, switches, LAN/WAN, DNS |
| 4 Very hard | Cybersecurity Dungeon | Stop the malware invasion | Phishing case, firewall charging, enemy waves, timed laser escape | Malware Overlord | Phishing, passwords, encryption, firewalls |
| 5 Extreme | Code Master Realm | Save the digital universe | **Final exam:** a harder challenge from every world, then programming | The Ultimate Glitch (3 phases) | Variables, data types, IF, loops, functions |

## Objectives
- Build a complete, playable 2D top-down game with HTML5 Canvas.
- Demonstrate full-stack development: frontend + REST API + database.
- Persist scores and show a real leaderboard from the database.
- Use a consistent retro pixel-art style (all art is original and drawn in code).

## Technologies
| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, JavaScript (ES modules), HTML5 Canvas |
| Backend | Node.js, Express.js |
| Database | SQLite (built into Node.js, `node:sqlite`) |
| Audio | Web Audio API (synthesised sounds, no files) |
| Font | Press Start 2P (open font licence, included locally) |

## System requirements
- Node.js **22.13 or newer** (`node -v`) and npm
- A desktop browser (Chrome, Edge, Firefox) and a keyboard

## Installation
```bash
cd pixel-quest
npm install
```

## How to run
```bash
npm start
```
You should see:
```
Pixel Quest is running:  http://localhost:3000
Database file:           .../backend/database/pixelquest.db
```
Open **http://localhost:3000** in your browser. The database file is created automatically on first start. Use another port with `PORT=4000 npm start` (Windows PowerShell: `$env:PORT=4000; npm start`).

**Troubleshooting**
- *Menu opens but scores don't save / leaderboard says "CONNECTION ERROR"* - the server is not running. Run `npm start` and open the page through `http://localhost:3000` (not by double-clicking `index.html`).
- *"Port already in use"* - run on another port (see above).
- *Error about `node:sqlite`* - your Node is too old. Install the current LTS from nodejs.org (22.13 or newer).

## Controls
| Key | Action |
|---|---|
| W / Arrow Up | Move up |
| A / Arrow Left | Move left |
| S / Arrow Down | Move down |
| D / Arrow Right | Move right |
| Space | Attack |
| Shift | Data Dash (dodges every attack) |
| E | Talk to people, use objects |
| Q | Special ability |
| 1 / 2 / 3 | Choose the special ability |
| P or Esc | Pause / resume |

SFX can be muted and music turned on from the buttons at the top right (music is **off** by default).

## Game mechanics
- Level 1 is open from the start. The server also checks that locked levels cannot be played.
- **Completing a level = finish the mission AND pass the quiz** (2 of 3 questions, from a bank of 50). A failed quiz can be retried without playing the level again.
- **Checkpoints:** every mission step is saved. After losing or refreshing, the player continues from the last step.
- **3 lives.** The hearts are refilled when a boss fight starts, and bosses drop hearts when a new phase begins.
- **Special abilities (Q):** Antivirus Blast (damages everything around you), EMP Attack (freezes enemies, from world 2) and Firewall Shield (3 seconds of protection, from world 3). Each has a cooldown.
- **Enemies** have different behaviour: some wander, patrol, chase, shoot, charge or teleport. Later worlds have stronger ones.
- **Bosses** warn before every attack (red areas and "!"). Each has a weakness:
  - Forest Guardian: dizzy after his charge, takes double damage.
  - Mega Robot: armor, switched off with a repair terminal.
  - Corrupted Server: shield, dropped by restarting a network terminal. Summons data monsters.
  - Malware Overlord: weakened by antivirus stations. Infects the floor and jams abilities.
  - Ultimate Glitch: teleports; in phase 3 all three system terminals must be active to open his core. He is only defeated when the player writes the final program correctly.
- **Score** = mission steps + bonus items (10 each) + enemies (max. 100) + time bonus (max. 60) + 10 per correct quiz answer.
- **Stars:** 1 for completing the level, +1 for a perfect quiz, +1 for losing no lives.
- **Experience (XP), ranks and 11 badges.** Level 5 gives the most XP.
- The timer waits during dialogues and puzzles.

## Database structure
SQLite file: `backend/database/pixelquest.db`. Databases from version 1 are upgraded automatically at start-up and keep all their scores.

```sql
CREATE TABLE scores (            -- every finished run (leaderboard)
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL, score INTEGER NOT NULL, coins_collected INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  level INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE players (           -- one row per player
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE level_progress (    -- one row per player per level
  player_id INTEGER NOT NULL REFERENCES players(id), level INTEGER NOT NULL,
  best_score INTEGER, best_quiz INTEGER, stars INTEGER, completed_at TEXT,
  pending_score_id INTEGER REFERENCES scores(id), pending_lives INTEGER,  -- quest done, quiz not passed yet
  PRIMARY KEY (player_id, level)
);
CREATE TABLE mission_steps (     -- NPC mission accepted, puzzles solved, boss defeated
  player_id INTEGER NOT NULL REFERENCES players(id), level INTEGER NOT NULL, step TEXT NOT NULL,
  times_completed INTEGER, active INTEGER,        -- active = part of the mission being played now
  first_completed_at TEXT, last_completed_at TEXT,
  PRIMARY KEY (player_id, level, step)
);
CREATE TABLE achievements (      -- one row per unlocked badge
  player_id INTEGER NOT NULL REFERENCES players(id), achievement TEXT NOT NULL,
  earned_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (player_id, achievement)
);
CREATE TABLE quiz_results (      -- every quiz attempt
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL REFERENCES players(id), level INTEGER NOT NULL,
  correct_answers INTEGER NOT NULL, total_questions INTEGER NOT NULL, passed INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
```

## API endpoints
| Method | URL | Description |
|---|---|---|
| GET | `/api/health` | Server and database status |
| POST | `/api/players` | `{ username }`: creates or loads a player, returns the progress |
| GET | `/api/progress/:username` | Saved progress: levels, stars, totals, XP, rank, badges |
| POST | `/api/scores` | `{ username, score, coins_collected, level, won, lives }`: saves a run. `403` if the level is locked. `level` defaults to 1. |
| POST | `/api/missions` | `{ username, level, steps }`: saves mission steps. `409` if an earlier step is missing. |
| GET | `/api/leaderboard` | Top 10 players (best score per player) |
| GET | `/api/quiz/:level` | 3 random questions, without the answers |
| POST | `/api/quiz/check` | `{ id, choice }`: is it correct, plus the explanation |
| POST | `/api/quiz/submit` | `{ username, level, answers }`: grades and saves the quiz. Passing gives rewards and unlocks the next level. |

All input is validated on the server. Identical scores within 5 seconds are ignored (duplicate protection).

Try it: 
```bash
curl http://localhost:3000/api/health
curl -X POST http://localhost:3000/api/scores -H "Content-Type: application/json" -d '{"username":"Test","score":120,"coins_collected":10}'
curl http://localhost:3000/api/leaderboard
```

## Project structure
```
pixel-quest/
├── frontend/
│   ├── index.html              all screens
│   ├── css/style.css           retro arcade styling
│   ├── js/
│   │   ├── main.js             wires screens + game + API
│   │   ├── game.js             game loop, states, timer, score, win/lose
│   │   ├── missions/           level1.js ... level5.js: maps, story, puzzles, objectives
│   │   ├── mission.js          mission engine: stages, objects, objectives, boss, escort, waves
│   │   ├── boss.js             boss engine and the five bosses
│   │   ├── enemies.js          enemy types and behaviour
│   │   ├── hazards.js          shots, danger zones and shockwaves
│   │   ├── combat.js           attack, dash and special abilities
│   │   ├── puzzles.js          eight kinds of puzzles
│   │   ├── dialog.js           NPC dialogue box
│   │   ├── levels.js           look, bonus items and IT facts of each world
│   │   ├── map.js, quiz.js     World Map and quiz screens
│   │   ├── player.js, coins.js player movement, bonus items
│   │   ├── render.js, render-mission.js   canvas drawing
│   │   ├── sprites.js          pixel-art sprites (drawn from text maps)
│   │   ├── ui.js               HUD, screens, leaderboard table
│   │   ├── api.js              talks to the backend
│   │   ├── audio.js            sound effects and music
│   │   ├── background.js       animated menu background
│   │   ├── config.js, utils.js settings and helpers
│   └── assets/fonts/           Press Start 2P font
├── backend/
│   ├── server.js               Express server + static files
│   ├── database.js             SQLite connection, tables, upgrade of old databases
│   ├── progress.js             player progress, XP and rank
│   ├── achievements.js         badges, checked against saved data
│   ├── data/levels.js          level rules checked by the server
│   ├── data/questions.js       quiz question bank (50 questions)
│   ├── routes/                 scores.js, progress.js, missions.js, quiz.js
│   └── database/               SQLite file is created here
├── tests/                      automated tests
├── screenshots/                screenshots taken by the e2e test
├── docs/SUBMISSION_GUIDE.md    presentation, demo script, Q&A, checklist
├── CREDITS.md                  assets and licences
├── PROGRESS.md                 project status (for continuing work)
└── package.json
```

## Testing
```bash
npm test
```
Runs 32 automated tests: the REST API against a temporary SQLite database (scores, locked levels, mission steps, quizzes, badges, database upgrade) and the game content (all 16 maps can be walked, every puzzle can be solved, server and game rules match, enemies never enter walls).

Optional full browser test (plays all five missions, solves every puzzle and fights every boss, 184 checks, refreshes screenshots):
```bash
npm i -D playwright && npx playwright install chromium
node tests/e2e.playwright.js
```

Manual test checklist: enter a new name, level 1 open and 2-5 locked, accept the mission, free a creature, refresh and continue, defeat the boss, bring Leo to the exit, pass the quiz, level 2 opens, badge appears.

## Credits
Design and code: Josh. Pixel art: original, drawn in code. Sound: Web Audio synth. Font: Press Start 2P (SIL OFL, see `frontend/assets/fonts/`).
