// Quiz screen: three questions, instant feedback, result and retry.
import { fetchQuiz, checkAnswer, submitQuiz } from './api.js';
import { getLevel } from './levels.js';
import { play } from './audio.js';
import { $ } from './ui.js';

let token = 0; // increases for every new quiz or when leaving, so old async results are ignored
let quiz = null; // { username, level, questions, index, answers }
let handlers = { onPassed() {} };
let nextAction = null; // what the main button of the quiz does right now

export function initQuiz(h) {
  handlers = h;
  $('quiz-next').addEventListener('click', () => nextAction && nextAction());
  $('quiz-options').addEventListener('click', (e) => {
    const btn = e.target.closest('.option');
    if (btn) answer(btn);
  });
  window.addEventListener('keydown', (e) => {
    if (document.body.dataset.screen !== 'quiz' || e.repeat) return;
    const n = Number(e.key);
    const btn = n >= 1 && n <= 4 ? document.querySelectorAll('#quiz-options .option')[n - 1] : null;
    if (btn && !btn.disabled) answer(btn);
  });
}

export function leaveQuiz() {
  token++;
  nextAction = null;
}

function setNext(label, action) {
  nextAction = action;
  $('quiz-next').hidden = !label;
  if (label) {
    $('quiz-next').textContent = label;
    $('quiz-next').focus();
  }
}

function layout({ progress = '', title = '', text = '', cls = '' }) {
  $('quiz-progress').textContent = progress;
  $('quiz-title').textContent = title;
  $('quiz-title').className = cls;
  $('quiz-question').textContent = text;
  $('quiz-options').replaceChildren();
  $('quiz-feedback').replaceChildren();
  $('quiz-feedback').className = 'quiz-feedback';
  $('screen-quiz').querySelector('.panel').scrollTop = 0;
  setNext('');
}

function showError(message, retry) {
  $('quiz-feedback').className = 'quiz-feedback bad';
  $('quiz-feedback').textContent = message;
  setNext('RETRY', retry);
}

// before: async step that must succeed first (saving the won run)
export async function startQuiz(username, level, before = null) {
  const mine = ++token;
  $('quiz-world').textContent = getLevel(level).name;
  layout({ title: 'KNOWLEDGE CHECK', text: 'Loading your questions...' });
  try {
    if (before) await before();
    const data = await fetchQuiz(level);
    if (mine !== token) return;
    quiz = { username, level, questions: data.questions, index: 0, answers: [] };
    showQuestion();
  } catch (err) {
    if (mine !== token) return;
    layout({ title: 'QUIZ NOT READY' });
    showError(err.message, () => startQuiz(username, level, before));
  }
}

function showQuestion() {
  const q = quiz.questions[quiz.index];
  layout({ progress: `QUESTION ${quiz.index + 1}/${quiz.questions.length}`, title: 'KNOWLEDGE CHECK', text: q.question });
  q.options.forEach((text, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option';
    btn.dataset.choice = text;
    const letter = document.createElement('b');
    letter.textContent = 'ABCD'[i];
    const label = document.createElement('span');
    label.textContent = text;
    btn.append(letter, label);
    $('quiz-options').appendChild(btn);
  });
  $('quiz-options').firstChild.focus();
}

async function answer(btn) {
  const mine = token;
  const q = quiz.questions[quiz.index];
  const { choice } = btn.dataset;
  const buttons = [...document.querySelectorAll('#quiz-options .option')];
  if (btn.disabled) return;
  buttons.forEach((b) => { b.disabled = true; });
  let result;
  try {
    result = await checkAnswer(q.id, choice);
  } catch (err) {
    if (mine !== token) return;
    buttons.forEach((b) => { b.disabled = false; });
    $('quiz-feedback').className = 'quiz-feedback bad';
    $('quiz-feedback').textContent = `${err.message} Choose your answer again.`;
    return;
  }
  if (mine !== token) return;
  quiz.answers.push({ id: q.id, choice });
  buttons.forEach((b) => {
    if (b.dataset.choice === result.answer) b.classList.add('right');
    else if (b === btn) b.classList.add('wrong');
    else b.classList.add('dim');
  });
  play(result.correct ? 'coin' : 'wrong');
  const head = document.createElement('b');
  head.textContent = result.correct ? 'CORRECT!' : 'NOT QUITE!';
  const text = document.createElement('p');
  text.textContent = result.explanation;
  $('quiz-feedback').className = `quiz-feedback ${result.correct ? 'good' : 'bad'}`;
  $('quiz-feedback').replaceChildren(head, text);
  const last = quiz.index === quiz.questions.length - 1;
  setNext(last ? 'SEE RESULT' : 'NEXT QUESTION', () => {
    if (last) finishQuiz();
    else {
      quiz.index++;
      showQuestion();
    }
  });
}

async function finishQuiz() {
  const mine = token;
  layout({ title: 'CHECKING...' });
  try {
    const result = await submitQuiz(quiz.username, quiz.level, quiz.answers);
    if (mine === token) showResult(result);
  } catch (err) {
    if (mine === token) showError(err.message, finishQuiz);
  }
}

function showResult(r) {
  const score = `${r.correct}/${r.total}`;
  const title = !r.passed ? `TRY AGAIN: ${score}` : r.correct === r.total ? `PERFECT SCORE: ${score}` : `PASSED: ${score}`;
  layout({
    title,
    cls: r.passed ? 'good' : 'bad',
    text: r.passed ? 'Great work! You know your IT.' : 'You need 2 correct answers. Read these, then try new questions!',
  });
  play(r.passed ? 'win' : 'lose');
  // Review: everything when failed, only the missed question when passed
  const list = r.review.filter((q) => !r.passed || !q.correct);
  for (const q of list) {
    const item = document.createElement('div');
    item.className = `review ${q.correct ? 'good' : 'bad'}`;
    const question = document.createElement('p');
    question.textContent = q.question;
    const right = document.createElement('b');
    right.textContent = `Answer: ${q.answer}`;
    const why = document.createElement('p');
    why.className = 'why';
    why.textContent = q.explanation;
    item.append(question, right, why);
    $('quiz-options').appendChild(item);
  }
  if (r.passed) setNext('CLAIM REWARDS', () => handlers.onPassed(r));
  else setNext('RETRY QUIZ', () => startQuiz(quiz.username, r.level));
}
