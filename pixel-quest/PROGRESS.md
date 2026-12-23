# Pixel Quest: The Digital Adventure - Progress (resume point)

Run: `npm install` then `npm start` -> http://localhost:3000
Tests: `npm test` (32 pass), `node tests/e2e.playwright.js` (184 pass, plays all five levels)

## DONE and TESTED
- [x] Five missions with their own story, NPC, objectives, enemies, special gameplay and puzzles (16 areas)
- [x] Five different bosses with health bar, phases, warnings and a weakness
- [x] Level 5 as a final exam: one challenge from each world, programming puzzles, three mini-bosses, final program
- [x] Attack, dash and three special abilities with cooldowns
- [x] Mission tracker, checkpoints, XP, ranks, 11 badges, unique victory screens, finale
- [x] Rising difficulty, measured with simulated players

## Win rate of simulated players (used to balance the bosses)
| Player | L1 | L2 | L3 | L4 | L5 |
|---|---|---|---|---|---|
| Good | 100% | 100% | 100% | 100% | 100% |
| Average | 100% | 93% | 85% | 83% | 60% |
| Weak | 98% | 75% | 63% | 53% | 5% |

## NOT DONE
- [ ] Free asset packs (the download sites are blocked for Claude; attach the zip files, then update CREDITS.md)
- [ ] Minimap, hidden rooms, character customization, settings screen with volume

Notes: change a level in `frontend/js/missions/levelN.js`. Difficulty: `hp`, `wait` and `weak` in `boss.js`, and `hp` and `speed` in `enemies.js`. When steps, points, time or items change, also change `backend/data/levels.js` (npm test checks it).
