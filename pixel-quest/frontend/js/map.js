// World Map screen: five islands with lock / star status, and the briefing of the selected world.
import { LEVELS, getLevel } from './levels.js';
import { MISSIONS } from './missions/index.js';
import { BOSSES } from './boss.js';
import { sprites } from './sprites.js';
import { $, iconCanvas, starRow } from './ui.js';

const W = 480;
const H = 160;
// Island centres on the map picture
const NODES = [[52, 110], [146, 76], [240, 110], [334, 76], [428, 110]];

let progress = null;
let selected = 1;

function island(g, level, [cx, cy], unlocked) {
  const { theme } = level;
  g.globalAlpha = unlocked ? 1 : 0.45;
  // Rock under the island (gets narrower towards the bottom)
  for (let i = 0; i < 26; i += 2) {
    const half = Math.round(38 * Math.sqrt(1 - i / 28) / 2) * 2;
    g.fillStyle = i % 4 ? theme.border : theme.tuft;
    g.fillRect(cx - half, cy + 6 + i, half * 2, 2);
  }
  // Ground
  for (let y = -12; y <= 12; y += 2) {
    const half = Math.round(42 * Math.sqrt(1 - (y * y) / 170) / 2) * 2;
    g.fillStyle = y > 8 ? theme.ground[1] : theme.ground[0];
    g.fillRect(cx - half, cy + y, half * 2, 2);
    if (y === -12 || y === -10) { g.fillStyle = theme.speck[1]; g.fillRect(cx - half, cy + y, half * 2, 2); }
  }
  const [a, b = a] = level.obstacleSprites;
  g.drawImage(sprites[b], cx - 36, cy - 18, 16, 16);
  g.drawImage(sprites[a], cx + 20, cy - 16, 16, 16);
  g.drawImage(sprites[level.boss], cx - 4, cy - 14, 24, 24);
  g.drawImage(sprites[level.item], cx - 28, cy, 12, 12);
  g.globalAlpha = 1;
}

function drawMap() {
  const canvas = $('map-canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  ['#0d0620', '#150a35', '#1e1048', '#2b1560', '#3d1b73'].forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(0, i * 32, W, 32);
  });
  g.fillStyle = '#fff7c2';
  for (let i = 0; i < 70; i++) g.fillRect((i * 97) % W, (i * 53) % H, i % 9 ? 1 : 2, i % 9 ? 1 : 2);
  // Dotted path: gold where the next world is open
  for (let i = 0; i < NODES.length - 1; i++) {
    const [x1, y1] = NODES[i];
    const [x2, y2] = NODES[i + 1];
    g.fillStyle = progress.levels[i + 1].unlocked ? '#ffcf33' : '#5b4a86';
    for (let k = 0; k <= 12; k++) {
      g.fillRect(Math.round((x1 + ((x2 - x1) * k) / 12) / 2) * 2 - 1, Math.round((y1 + ((y2 - y1) * k) / 12) / 2) * 2, 4, 4);
    }
  }
  LEVELS.forEach((level, i) => island(g, level, NODES[i], progress.levels[i].unlocked));
}

function statusText(p) {
  if (!p.unlocked) return 'LOCKED';
  if (p.quiz_pending && !p.completed) return 'QUIZ READY';
  return p.completed ? 'COMPLETED' : 'PLAY NOW';
}

function drawNodes() {
  const box = $('map-nodes');
  box.replaceChildren();
  progress.levels.forEach((p, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.level = p.level;
    const state = !p.unlocked ? 'locked' : p.completed ? 'done' : 'current';
    btn.className = `map-node ${state}`;
    btn.style.left = `${(NODES[i][0] / W) * 100}%`;
    btn.style.top = `${(NODES[i][1] / H) * 100}%`;
    btn.setAttribute('aria-label', `Level ${p.level}: ${LEVELS[i].name}, ${statusText(p)}`);
    const badge = document.createElement('span');
    badge.className = 'badge';
    if (p.unlocked) badge.textContent = p.level;
    else badge.appendChild(iconCanvas(sprites.lock));
    btn.appendChild(badge);
    if (p.completed) btn.appendChild(starRow(p.stars));
    else {
      const label = document.createElement('span');
      label.className = 'node-status';
      label.textContent = statusText(p);
      btn.appendChild(label);
    }
    box.appendChild(btn);
  });
}

export function selectLevel(id) {
  selected = id;
  const level = getLevel(id);
  const p = progress.levels[id - 1];
  document.querySelectorAll('.map-node').forEach((n) => {
    n.classList.toggle('selected', Number(n.dataset.level) === id);
    n.setAttribute('aria-pressed', String(Number(n.dataset.level) === id));
  });
  $('map-name').textContent = `LEVEL ${id}: ${level.name}`;
  $('map-status').textContent = statusText(p);
  $('map-status').className = `map-status ${p.unlocked ? (p.completed ? 'done' : 'current') : 'locked'}`;
  const { boss } = MISSIONS[id - 1].stages.find((s) => s.boss);
  $('map-boss').textContent = p.unlocked ? `${BOSSES[boss.id].name} (${level.difficulty})` : `??? (${level.difficulty})`;
  $('map-learn').textContent = level.topic;
  $('map-quest').textContent = p.unlocked ? MISSIONS[id - 1].title : `Complete ${getLevel(id - 1).name} to unlock this world`;
  $('map-best').textContent = p.completed ? `${p.best_score} points, quiz ${p.best_quiz}/3` : '-';
  $('map-play').disabled = !p.unlocked;
  $('map-play').textContent = !p.unlocked ? 'LOCKED' : p.mission_steps.length ? 'CONTINUE MISSION' : p.completed ? 'PLAY AGAIN' : 'PLAY LEVEL';
  $('map-quiz').hidden = !p.quiz_pending;
}

export const getSelected = () => selected;

// Shows the saved progress. Selects the newest open world unless another one is given.
export function renderMap(data, focusLevel) {
  progress = data;
  $('map-player').textContent = data.username;
  $('map-progress').textContent = `${data.completed_levels}/5 WORLDS`;
  $('map-stars').textContent = `${data.total_stars}/15`;
  $('map-coins').textContent = data.total_coins;
  $('map-rank').textContent = data.rank;
  $('map-score').textContent = data.total_score;
  drawMap();
  drawNodes();
  selectLevel(focusLevel || data.current_level);
}
