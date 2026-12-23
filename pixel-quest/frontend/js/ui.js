// UI: screens, HUD, result screens and the leaderboard table (everything that touches the DOM).
import { sprites } from './sprites.js';
import { LEVELS } from './levels.js';
import { MISSIONS } from './missions/index.js';

export const $ = (id) => document.getElementById(id);

export function iconCanvas(sprite) {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  c.className = 'icon';
  c.getContext('2d').drawImage(sprite, 0, 0);
  return c;
}

// A row of three stars, for example 2 gold and 1 empty
export function starRow(stars) {
  const row = document.createElement('span');
  row.className = 'stars';
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `${stars} of 3 stars`);
  for (let i = 1; i <= 3; i++) row.appendChild(iconCanvas(i <= stars ? sprites.star : sprites.starEmpty));
  return row;
}

// ---- Screens ----------------------------------------------------------------------------
export function showScreen(name) {
  document.querySelectorAll('.screen').forEach((el) => {
    const on = el.id === `screen-${name}`;
    el.classList.toggle('active', on);
    el.toggleAttribute('inert', !on);
  });
  document.body.dataset.screen = name;
  const panel = document.querySelector(`#screen-${name} .panel`);
  if (panel) panel.scrollTop = 0;
  const target = document.querySelector(`#screen-${name} [data-autofocus]`);
  if (target) target.focus({ preventScroll: true });
  else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}

export function showPause(on) {
  $('pause-overlay').hidden = !on;
  if (on) $('btn-resume').focus();
  else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}

// ---- HUD --------------------------------------------------------------------------------
let renderedLives = -1;
let renderedSkill = '';

export function renderHud(h) {
  $('hud-score').textContent = String(h.score).padStart(4, '0');
  $('hud-coins').textContent = `${h.coins}/${h.goal}`;
  const secs = Math.ceil(h.timeLeft);
  $('hud-time').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  $('hud-time-box').classList.toggle('danger', secs <= 10 && h.timeLeft > 0);
  $('hud-attack').style.height = `${Math.round(h.attack * 100)}%`;
  $('hud-dash').style.height = `${Math.round(h.dash * 100)}%`;
  $('hud-dash').parentElement.classList.toggle('ready', h.dash >= 1);
  $('hud-skill').style.height = `${Math.round(h.skill * 100)}%`;
  $('hud-skill').parentElement.classList.toggle('ready', h.skill >= 1 && !h.jam);
  $('hud-skill').parentElement.classList.toggle('jam', h.jam);
  $('hud-dash').parentElement.classList.toggle('jam', h.jam);
  if (h.skillIcon !== renderedSkill) {
    renderedSkill = h.skillIcon;
    const c = $('hud-skill-icon');
    c.width = 16;
    c.height = 16;
    c.getContext('2d').drawImage(sprites[h.skillIcon], 0, 0);
  }
  if (h.lives !== renderedLives) {
    renderedLives = h.lives;
    const box = $('hud-lives');
    box.replaceChildren();
    for (let i = 0; i < h.maxLives; i++) {
      box.appendChild(iconCanvas(i < h.lives ? sprites.heart : sprites.heartEmpty));
    }
  }
}

// Line under the HUD: the current objective, or the IT fact of the item that was just collected
let questText = null;
let factTimer = 0;

function setQuestLine(label, text, cls) {
  $('quest-label').textContent = label;
  $('quest-text').textContent = text;
  $('quest-line').className = `quest-line ${cls}`;
}

export function showLevel(level) {
  clearTimeout(factTimer);
  factTimer = 0;
  $('hud-level').textContent = level.id;
  $('hud-item-label').textContent = level.itemName;
}

// Mission tracker: left of the game, and on the pause screen
function objectiveList(objectives) {
  let current = true;
  return objectives.map((o) => {
    const li = document.createElement('li');
    li.className = o.done ? 'done' : current ? 'current' : '';
    if (!o.done) current = false;
    li.textContent = o.text;
    return li;
  });
}

export function showMission(mission) {
  const objectives = mission.objectives();
  const done = objectives.filter((o) => o.done).length;
  $('mission-title').textContent = mission.def.title;
  $('mission-count').textContent = `${done}/${objectives.length}`;
  $('mission-bar').style.width = `${(done / objectives.length) * 100}%`;
  $('mission-list').replaceChildren(...objectiveList(objectives));
  $('pause-mission').replaceChildren(...objectiveList(objectives));
  updateObjective(mission.objective());
}

// The current objective can change every frame (boss fights), so it is only drawn when it is new.
export function updateObjective(text) {
  if (text === questText) return;
  questText = text;
  if (!factTimer) setQuestLine('MISSION', questText, '');
}

export function showMissionComplete(r) {
  $('mc-title').textContent = MISSIONS[r.level - 1].title;
  $('mc-list').replaceChildren(...r.objectives.map((text) => {
    const li = document.createElement('li');
    li.className = 'done';
    li.textContent = text;
    return li;
  }));
  $('mc-enemies').textContent = r.defeated;
  $('mc-items').textContent = `${r.coins}/${r.goal}`;
  $('mc-time').textContent = `+${r.timeBonus}`;
  $('mc-score').textContent = r.score;
  showScreen('mission');
}

export function showFact(text) {
  clearTimeout(factTimer);
  setQuestLine('LEARN', text, 'learn');
  factTimer = setTimeout(() => {
    factTimer = 0;
    setQuestLine('MISSION', questText, '');
  }, 4000);
}

// ---- Name screen ------------------------------------------------------------------------
export function prepareNameScreen(lastName) {
  $('name-input').value = lastName || '';
  $('name-error').textContent = '';
}

export function showNameError(message) {
  $('name-error').textContent = message;
  const input = $('name-input');
  input.classList.remove('shake');
  void input.offsetWidth; // restart the animation
  input.classList.add('shake');
  input.focus();
}

// ---- Result screens ---------------------------------------------------------------------
export function showGameOver(r, username) {
  $('go-reason').textContent = r.reason === 'time' ? "TIME'S UP!" : 'OUT OF LIVES!';
  $('go-checkpoint').hidden = !r.steps.length;
  $('go-name').textContent = username;
  $('go-score').textContent = r.score;
  $('go-coins').textContent = `${r.coins}/${r.goal}`;
  showScreen('gameover');
}

// result = answer of POST /api/quiz/submit
export function showLevelComplete(result, level, nextLevel) {
  const r = result.rewards;
  $('vic-title').textContent = MISSIONS[level.id - 1].victory;
  $('vic-xp').textContent = `+${r.xp} XP`;
  $('vic-badges').replaceChildren(...r.new_badges.map((b) => badge(b)));
  $('vic-world').textContent = `LEVEL ${level.id}: ${level.name}`;
  $('vic-stars').replaceChildren(starRow(r.stars));
  $('vic-coin-label').textContent = `${level.itemName} COLLECTED`;
  $('vic-coins').textContent = `${r.coins}/${level.goal}`;
  $('vic-base').textContent = r.coin_points;
  $('vic-bonus').textContent = `+${r.action_bonus}`;
  $('vic-quiz').textContent = `${result.correct}/${result.total}`;
  $('vic-quiz-bonus').textContent = `+${r.quiz_bonus}`;
  $('vic-score').textContent = r.final_score;
  const goals = [['Level done', true], ['Perfect quiz', r.perfect_quiz], ['No lives lost', r.no_hits]];
  $('vic-goals').replaceChildren(...goals.map(([text, ok]) => {
    const el = document.createElement('span');
    el.className = ok ? 'ok' : '';
    el.append(iconCanvas(ok ? sprites.star : sprites.starEmpty), text);
    return el;
  }));
  $('vic-unlock').textContent = r.first_time && nextLevel ? `NEW WORLD UNLOCKED: ${nextLevel.name}!` : '';
  $('vic-next').textContent = nextLevel ? 'NEXT LEVEL' : 'FINISH QUEST';
  showScreen('victory');
}

// ---- Badges and finale ------------------------------------------------------------------
const BADGE_ICONS = {
  pixel_legend: 'playerA', first_treasure: 'coin', collector: 'packet', perfect_student: 'note', untouchable: 'iconShield', superstar: 'star',
};

function bossIcon(name, size = 32) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  c.className = 'icon boss-icon';
  c.getContext('2d').drawImage(sprites[name], 0, 0);
  return c;
}

function badge(b, full = false) {
  const box = document.createElement('div');
  box.className = `badge-card${b.unlocked ? '' : ' locked'}`;
  box.append(!b.unlocked ? iconCanvas(sprites.lock) : b.level ? bossIcon(LEVELS[b.level - 1].boss) : iconCanvas(sprites[BADGE_ICONS[b.id]]));
  const text = document.createElement('div');
  const name = document.createElement('b');
  name.textContent = b.name;
  text.append(name);
  if (full) {
    const info = document.createElement('p');
    info.textContent = b.text;
    const date = document.createElement('p');
    date.className = 'date';
    date.textContent = b.unlocked ? `Earned ${b.earned_at.slice(0, 10)}` : 'Locked';
    text.append(info, date);
  }
  box.append(text);
  return box;
}

export function showBadges(p, message = '') {
  $('badge-info').textContent = message || `${p.username}: ${p.achievements.filter((a) => a.unlocked).length}/${p.achievements.length} badges, ${p.xp} XP, rank ${p.rank}`;
  $('badge-list').replaceChildren(...(p ? p.achievements.map((b) => badge(b, true)) : []));
}

export function showFinale(p) {
  $('fin-worlds').replaceChildren(...p.levels.map((l, i) => {
    const box = document.createElement('div');
    const name = document.createElement('span');
    name.textContent = LEVELS[i].name;
    box.append(bossIcon(LEVELS[i].boss), name, starRow(l.stars));
    return box;
  }));
  $('fin-name').textContent = p.username;
  $('fin-rank').textContent = p.rank;
  $('fin-xp').textContent = `${p.xp} XP`;
  $('fin-score').textContent = p.total_score;
  $('fin-stars').textContent = `${p.total_stars}/15`;
  $('fin-quiz').textContent = `${Math.round((p.quiz.correct / Math.max(1, p.quiz.total)) * 100)}%`;
  const earned = p.achievements.filter((a) => a.unlocked);
  $('fin-badge-title').textContent = `BADGES ${earned.length}/${p.achievements.length}`;
  $('fin-badges').replaceChildren(...earned.map((b) => badge(b)));
  showScreen('finale');
  confetti();
}

// Falling pixel confetti on the final screen
function confetti() {
  const c = $('confetti');
  c.width = 320;
  c.height = 180;
  const g = c.getContext('2d');
  const colors = ['#ffcf33', '#3de0ff', '#ff4f9a', '#4cd964', '#ffffff', '#7b5cff'];
  const bits = Array.from({ length: 110 }, (_, i) => ({ x: Math.random() * 320, y: -Math.random() * 180, v: 25 + Math.random() * 45, c: colors[i % 6], p: Math.random() * 6 }));
  let last = performance.now();
  const step = (now) => {
    if (document.body.dataset.screen !== 'finale') return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    g.clearRect(0, 0, 320, 180);
    for (const b of bits) {
      b.y = b.y > 184 ? -4 : b.y + b.v * dt;
      g.fillStyle = b.c;
      g.fillRect(Math.round(b.x + Math.sin(b.y / 14 + b.p) * 5), Math.round(b.y), 3, 3);
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// kind: 'saving' | 'ok' | 'error' | 'info'
export function setSaveStatus(prefix, kind, text, showRetry = false) {
  const el = $(`${prefix}-status`);
  el.className = `save-status ${kind}`;
  el.textContent = text;
  $(`${prefix}-retry`).hidden = !showRetry;
}

// ---- Leaderboard ------------------------------------------------------------------------
function message(title, text, extraClass = '') {
  const box = document.createElement('div');
  box.className = `lb-msg ${extraClass}`;
  const t = document.createElement('p');
  t.className = 'lb-title';
  t.textContent = title;
  box.appendChild(t);
  if (text) {
    const p = document.createElement('p');
    p.textContent = text;
    box.appendChild(p);
  }
  return box;
}

export function showLeaderboardLoading() {
  $('lb-body').replaceChildren(message('LOADING...', '', 'blink'));
}

export function showLeaderboardError(text) {
  const box = message('CONNECTION ERROR', text, 'error');
  const retry = document.createElement('button');
  retry.id = 'lb-retry';
  retry.className = 'btn small';
  retry.textContent = 'RETRY';
  box.appendChild(retry);
  $('lb-body').replaceChildren(box);
}

function lbRow(cells, className) {
  const row = document.createElement('div');
  row.className = className;
  cells.forEach((text) => {
    const span = document.createElement('span');
    span.textContent = text;
    row.appendChild(span);
  });
  return row;
}

export function showLeaderboardRows(rows, me) {
  const body = $('lb-body');
  if (!rows.length) {
    body.replaceChildren(message('NO SCORES YET', 'Be the first hero to claim the top spot!'));
    return;
  }
  const table = document.createElement('div');
  table.className = 'lb-table';
  table.appendChild(lbRow(['RANK', 'PLAYER', 'SCORE', 'COINS'], 'lb-row lb-head'));
  rows.forEach((r) => {
    const mine = me && r.username.toLowerCase() === me.toLowerCase();
    const cls = `lb-row rank-${r.rank <= 3 ? r.rank : 'n'}${mine ? ' me' : ''}`;
    table.appendChild(lbRow([`#${r.rank}`, r.username, String(r.score), `${r.coins_collected}`], cls));
  });
  body.replaceChildren(table);
}
