# Pixel Quest - Submission Guide (IT 18)

## A. Short project explanation (say this to your instructor)
"Pixel Quest: The Digital Adventure is an educational 2D pixel-art game with five worlds. In each world the player helps a character, solves IT puzzles and fights a unique boss. World 1 teaches hardware and software, world 2 computer parts, world 3 networking and world 4 cybersecurity. World 5 is a final exam disguised as an adventure: it mixes the challenges of all worlds and ends with a programming puzzle. It is a full-stack project: HTML5 Canvas and JavaScript, a Node.js and Express REST API, and a SQLite database. All art is drawn in code and the sounds are generated, so there are no copyright issues."

## B. Demonstration script (about 6 minutes)
**Prepare before the demo:** play with one player name until at least world 3 is open, so you can show later worlds.
1. **Start.** Terminal: `npm start`. Open http://localhost:3000.
2. **New player.** Play Game, try an empty name (validation), then enter a new name.
3. **World Map.** Level 1 is open, 2-5 are locked. Click a locked world.
4. **Byte Forest.** Talk to Oakley (E), accept the mission, show the mission tracker, search the backpack, fight a slime (SPACE), dash (SHIFT), Antivirus Blast (Q).
5. **Checkpoint.** Refresh the browser (F5). The World Map shows CONTINUE MISSION, because every step is saved in SQLite.
6. **Prepared player.** Change player. Show the World Map with stars, then a boss fight or a network puzzle in world 3.
7. **Badges.** Main menu > Badges: names, dates, XP and rank.
8. **Database.** Open `http://localhost:3000/api/progress/YOURNAME` and show `pixelquest.db` in DB Browser for SQLite (`players`, `mission_steps`, `level_progress`, `quiz_results`, `achievements`, `scores`).
9. **Leaderboard**, then **tests**: `npm test` -> 32 tests pass.

## C. Screenshots to capture
Ready-made pictures of all five worlds, puzzles, bosses and result screens are in `screenshots/adventure/`. Also take these yourself:
1. Terminal with `npm start` running
2. Terminal with `npm test` passing
3. `/api/progress/YOURNAME` in the browser
4. The SQLite tables in DB Browser
5. The project folder in VS Code

## D. Possible instructor questions and simple answers
**How is it educational?**
Players read an IT fact with every item they collect, and the quiz asks about the same ideas. A wrong answer shows the correct one with a simple explanation, and the next world only opens after passing.

**How does level unlocking work?**
A level is unlocked when the previous one has a `completed_at` date in the `level_progress` table. That date is only set when the server receives a won run and then a passed quiz. The server also refuses scores for locked levels, so changing the page in the browser does not help.

**How do the bosses work?**
All five use one boss engine, a small state machine: move, warn, attack. Each boss has its own list of attacks, phases, movement and weakness in `boss.js`. For example, the Mega Robot has armor until the player uses a repair terminal.

**How is a level built?**
Each level is one file in `frontend/js/missions/`. The map is written as text, one letter per tile, and a legend says what each letter is: an NPC, a puzzle, a terminal. One mission engine runs all five files, so a new level needs data and not a new engine.

**How do you know the difficulty is fair?**
Simulated players with good, average and weak reactions fought every boss 40 times. The average player wins 100% in world 1 and 60% in world 5. The numbers are in PROGRESS.md.

**Why is level 5 a final exam?**
It repeats a harder challenge from every world: sorting devices, diagnosing hardware, building a network, spotting phishing and decrypting a word. Then come data types, conditions, loops and functions. The last boss is only defeated when the program is in the right order.

**How is mission progress saved?**
Every finished step (mission accepted, node repaired, switches, boss) is one row in the `mission_steps` table. The server checks that the earlier steps are done, and a level can only be won when all its steps are saved.

**Where are the quiz answers checked?**
On the server. `GET /api/quiz/:level` sends 3 random questions without the answers, and `POST /api/quiz/submit` grades them and saves the result.

**Why did you choose this project?**
I wanted a game that is fun for children and also teaches what IT students learn first. An adventure game covers everything needed: movement, collision, enemies, bosses, puzzles, score, plus a backend and database for progress and the leaderboard. It fits the 2D Game Development category.

**How does the game work?**
A `requestAnimationFrame` loop runs about 60 times per second. Each frame it updates the player (keyboard), enemies, coins, collisions, timer and score, then redraws the canvas. Movement uses delta time (seconds since last frame) so speed is the same on any computer. A state machine (`playing`, `paused`, `won`, `lost`) controls what is allowed.

**Why HTML Canvas?**
Canvas draws pixels directly and is fast, which suits a game with many moving sprites. It needs no plugin or framework, works in every browser, and `image-rendering: pixelated` keeps the pixel art sharp.

**How does the backend work?**
`server.js` starts an Express server. It serves the game files and exposes a REST API for scores, the leaderboard, player progress and quizzes (see README). The routes validate input and use SQL queries through Node's built-in SQLite module (`node:sqlite`).

**How does SQLite store scores?**
SQLite is a database in a single file (`backend/database/pixelquest.db`). The `scores` table has `id`, `username`, `score`, `coins_collected`, `level`, `created_at`. `players`, `level_progress` and `quiz_results` store the progress. Each finished game inserts one row, and the leaderboard query groups by player, takes the best score, sorts descending and returns the top 10.

**How does the frontend communicate with the backend?**
`api.js` uses `fetch()` to send JSON to `/api/scores` when a game ends, load and submit quizzes, to read `/api/leaderboard` when the leaderboard opens. Errors (server offline, timeout, invalid data) are caught and shown as friendly messages with a Retry button.

**What makes it full-stack?**
Frontend (HTML/CSS/JS/Canvas) + backend (Node/Express REST API) + database (SQLite), all connected: a game result travels browser -> API -> database -> API -> leaderboard screen.

**What challenges did you face?**
- Collision: moving X and Y separately so the player slides along obstacles instead of sticking.
- Fair spawning: coins and enemies only on free tiles, never on obstacles, enemies far from the player (and a test proves every tile is reachable).
- Preventing duplicate score saves (one save per run on the client, plus a duplicate check on the server).
- Timer and pause: the timer only runs while the state is `playing`, and stops when the game ends.
- Making original pixel art without downloading assets: sprites are text maps drawn onto small canvases.

## E. Final checklist
- [ ] `npm install` then `npm start` works on your computer
- [ ] Game plays start to finish (win once and lose once)
- [ ] Score appears on the leaderboard after a game
- [ ] Data is still there after refresh and after restarting the server
- [ ] `npm test` passes
- [ ] Credits screen shows your correct name (edit `frontend/index.html`, search for "Josh")
- [ ] Screenshots captured (section C)
- [ ] Zip the project WITHOUT the `node_modules` folder (the teacher can run `npm install`)
- [ ] Rehearse the demo script once
