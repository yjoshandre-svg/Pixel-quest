// REST routes for the educational quizzes. Answers are checked here, on the server.
const express = require('express');
const { db } = require('../database');
const { QUESTIONS } = require('../data/questions');
const {
  LEVELS, LEVEL_COUNT, MAX_LIVES, POINTS_PER_COIN, QUIZ_SIZE, QUIZ_PASS, QUIZ_BONUS,
} = require('../data/levels');
const { cleanUsername, NAME_ERROR, findPlayer, getLevelRow, getProgress } = require('../progress');

const router = express.Router();

const insertResult = db.prepare(`
  INSERT INTO quiz_results (player_id, level, correct_answers, total_questions, passed) VALUES (?, ?, ?, ?, ?)
`);
const selectScore = db.prepare('SELECT score, coins_collected FROM scores WHERE id = ?');
const addBonus = db.prepare('UPDATE scores SET score = score + ? WHERE id = ?');
const completeLevel = db.prepare(`
  UPDATE level_progress SET
    best_score = MAX(best_score, ?), best_quiz = MAX(best_quiz, ?), stars = MAX(stars, ?),
    completed_at = COALESCE(completed_at, datetime('now')),
    pending_score_id = NULL, pending_lives = NULL
  WHERE player_id = ? AND level = ?
`);

function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// GET /api/quiz/:level - random questions, without the correct answers
router.get('/quiz/:level', (req, res) => {
  const level = Number(req.params.level);
  if (!LEVELS[level]) return res.status(404).json({ error: 'Unknown level.' });
  const bank = [...QUESTIONS.values()].filter((q) => q.level === level);
  const questions = shuffle(bank).slice(0, QUIZ_SIZE)
    .map((q) => ({ id: q.id, question: q.question, options: shuffle(q.options) }));
  res.json({ level, pass: QUIZ_PASS, questions });
});

// POST /api/quiz/check - instant feedback for one answer: { id, choice }
router.post('/quiz/check', (req, res) => {
  const { id, choice } = req.body || {};
  const q = QUESTIONS.get(id);
  if (!q || !q.options.includes(choice)) return res.status(400).json({ error: 'Unknown question or answer.' });
  res.json({ correct: choice === q.answer, answer: q.answer, explanation: q.explanation });
});

// POST /api/quiz/submit - grades and saves a quiz: { username, level, answers: [{ id, choice }] }
// Passing it completes the level, gives the rewards and unlocks the next level.
router.post('/quiz/submit', (req, res) => {
  const { username: rawName, level, answers } = req.body || {};
  const username = cleanUsername(rawName);
  if (!username) return res.status(400).json({ error: NAME_ERROR });
  if (!Number.isInteger(level) || !LEVELS[level]) return res.status(400).json({ error: 'Unknown level.' });

  const valid = Array.isArray(answers) && answers.length === QUIZ_SIZE
    && new Set(answers.map((a) => a && a.id)).size === QUIZ_SIZE
    && answers.every((a) => {
      const q = a && QUESTIONS.get(a.id);
      return q && q.level === level && q.options.includes(a.choice);
    });
  if (!valid) return res.status(400).json({ error: `Send ${QUIZ_SIZE} different answers for this level.` });

  const player = findPlayer(username);
  const row = player && getLevelRow(player.id, level);
  if (!row || !row.pending_score_id) {
    return res.status(409).json({ error: 'Finish the quest of this level before taking its quiz.' });
  }

  const review = answers.map(({ id, choice }) => {
    const q = QUESTIONS.get(id);
    return { question: q.question, choice, answer: q.answer, correct: choice === q.answer, explanation: q.explanation };
  });
  const correct = review.filter((r) => r.correct).length;
  const passed = correct >= QUIZ_PASS;
  const oldXp = getProgress(player).xp;
  const oldBadges = new Set(getProgress(player).achievements.filter((a) => a.unlocked).map((a) => a.id));
  let rewards = null;

  db.exec('BEGIN'); // all of these changes are saved together, or none of them
  try {
    insertResult.run(player.id, level, correct, QUIZ_SIZE, passed ? 1 : 0);
    if (passed) {
      const run = selectScore.get(row.pending_score_id);
      const quizBonus = correct * QUIZ_BONUS;
      const finalScore = run.score + quizBonus;
      const noHits = row.pending_lives === MAX_LIVES;
      const perfectQuiz = correct === QUIZ_SIZE;
      // 1 star for completing, +1 for a perfect quiz, +1 for losing no lives
      const stars = 1 + (perfectQuiz ? 1 : 0) + (noHits ? 1 : 0);
      addBonus.run(quizBonus, row.pending_score_id); // the leaderboard shows the final score
      completeLevel.run(finalScore, correct, stars, player.id, level);
      const coinPoints = run.coins_collected * POINTS_PER_COIN;
      rewards = {
        coins: run.coins_collected,
        coin_points: coinPoints,
        action_bonus: run.score - coinPoints,
        quiz_bonus: quizBonus,
        final_score: finalScore,
        stars,
        perfect_quiz: perfectQuiz,
        no_hits: noHits,
        first_time: !row.completed_at,
        next_level: level < LEVEL_COUNT ? level + 1 : null,
      };
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  const progress = getProgress(player);
  if (rewards) {
    rewards.new_badges = progress.achievements.filter((a) => a.unlocked && !oldBadges.has(a.id));
    rewards.xp = progress.xp - oldXp;
  }
  res.json({ level, correct, total: QUIZ_SIZE, passed, review, rewards, progress });
});

module.exports = router;
