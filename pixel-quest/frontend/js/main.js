// Entry point: connects the screens, the game and the backend API.
import { Game } from './game.js';
import { sprites } from './sprites.js';
import * as sound from './audio.js';
import { validateUsername, submitScore, fetchLeaderboard, loadPlayer, saveMission } from './api.js';
import * as ui from './ui.js';
import { startMenuBackground } from './background.js';
import { LEVELS, getLevel } from './levels.js';
import { renderMap, selectLevel, getSelected } from './map.js';
import { openDialog, closeDialog, initDialog } from './dialog.js';
import { openPuzzle, closePuzzle, initPuzzle } from './puzzles.js';
import { initQuiz, startQuiz, leaveQuiz } from './quiz.js';

const $ = ui.$;
const NAME_KEY = 'pq_name';

let username = '';
let runId = 0; // increases for every new game, so old async results can be ignored
let submittedRun = -1; // the run whose score is already saved (prevents duplicate submissions)
let submitting = false;
let lastResult = null;
let lbToken = 0;
let mapToken = 0;
let progress = null; // saved progress of the current player (from the database)

function loadName() {
  try {
    return localStorage.getItem(NAME_KEY) || '';
  } catch (e) {
    return '';
  }
}

function saveName(name) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch (e) {
    /* ignore */
  }
}

// ---- Game -------------------------------------------------------------------------------
const game = new Game($('game-canvas'), {
  sound: sound.play,
  onHud: handleHud,
  onFact: ui.showFact,
  onEnd: handleGameEnd,
  onTalk: openDialog,
  onPuzzle: openPuzzle,
  onMission: ui.showMission,
  onStep: handleStep,
});
initDialog();
initPuzzle();

function closeOverlays() {
  closeDialog();
  closePuzzle();
  ui.showPause(false);
}

// A mission step is done: remember it here and in the database (checkpoint).
function handleStep(steps) {
  progress.levels[game.level.id - 1].mission_steps = steps;
  // When this fails, the next step (or the end of the level) sends all steps again.
  saveMission(username, game.level.id, steps).catch(() => {});
}

function handleHud(info) {
  ui.renderHud(info);
  ui.updateObjective(game.mission.objective());
}

function startGame(levelId = game.level.id) {
  if (!progress || !progress.levels[levelId - 1].unlocked) return; // locked levels cannot start
  runId++;
  submitting = false;
  leaveQuiz();
  closeOverlays();
  ui.showLevel(getLevel(levelId));
  game.abilityCount = Math.min(3, progress.current_level); // a new ability for each world
  ui.showScreen('game');
  sound.play('start');
  game.start(levelId, progress.levels[levelId - 1].mission_steps);
}

function handleGameEnd(result) {
  lastResult = result;
  if (result.won) {
    // Mission complete: save the run, then take the quiz of this world.
    saveWin = createWinSaver(username, result);
    progress.levels[result.level - 1].mission_steps = []; // the next game is a new mission
    ui.showMissionComplete({ ...result, objectives: game.mission.objectives().map((o) => o.text) });
    saveWin().catch(() => {}); // the quiz screen tries again and shows the error
    return;
  }
  if (result.steps.length) saveMission(username, result.level, result.steps).catch(() => {});
  ui.showGameOver(result, username);
  if (result.score > 0) saveScore(runId, result);
  else ui.setSaveStatus('go', 'info', 'No points scored, so nothing was saved.');
}

let saveWin = null;

// Returns a function that saves a won run once, even when it is called several times.
function createWinSaver(name, result) {
  let saving = null;
  return () => {
    saving ||= (async () => {
      await saveMission(name, result.level, result.steps);
      await submitScore({ username: name, ...result });
    })().catch((err) => {
      saving = null; // allow a retry
      throw err;
    });
    return saving;
  };
}

function openQuiz() {
  ui.showScreen('quiz');
  startQuiz(username, lastResult.level, saveWin);
}
$('mc-quiz').addEventListener('click', openQuiz);

async function saveScore(run, result) {
  if (submittedRun === run || submitting) return; // never submit the same run twice
  submitting = true;
  ui.setSaveStatus('go', 'saving', 'SAVING SCORE...');
  try {
    await submitScore({ username, ...result });
    submittedRun = run;
    if (run === runId) ui.setSaveStatus('go', 'ok', 'SCORE SAVED TO LEADERBOARD!');
  } catch (err) {
    if (run === runId) ui.setSaveStatus('go', 'error', `NOT SAVED: ${err.message}`, true);
  } finally {
    if (run === runId) submitting = false;
  }
}

// ---- Quiz and rewards -------------------------------------------------------------------
let finishedLevel = 1;

initQuiz({
  onPassed(result) {
    progress = result.progress;
    ui.showLevelComplete(result, getLevel(result.level), LEVELS[result.level]);
    sound.play('start');
    finishedLevel = result.level;
  },
});

$('vic-next').addEventListener('click', () => {
  sound.play('click');
  if (finishedLevel < LEVELS.length) openMap(finishedLevel + 1);
  else {
    ui.showFinale(progress);
    sound.play('win');
  }
});
$('vic-replay').addEventListener('click', () => startGame(finishedLevel));

// ---- World Map --------------------------------------------------------------------------
async function openMap(focusLevel) {
  const token = ++mapToken;
  game.stop();
  leaveQuiz();
  closeOverlays();
  if (!username) username = loadName();
  if (validateUsername(username)) { // no player yet: ask for the name first
    username = '';
    ui.prepareNameScreen('');
    ui.showScreen('name');
    return;
  }
  ui.showScreen('map');
  $('map-content').hidden = true;
  $('map-message').hidden = false;
  $('map-message-text').textContent = 'LOADING YOUR PROGRESS...';
  $('map-retry').hidden = true;
  try {
    const data = await loadPlayer(username);
    if (token !== mapToken) return;
    progress = data;
    username = data.username; // same spelling as in the database
    $('map-message').hidden = true;
    $('map-content').hidden = false;
    renderMap(progress, focusLevel);
    if (document.body.dataset.screen === 'map') $('map-play').focus();
  } catch (err) {
    if (token !== mapToken) return;
    $('map-message-text').textContent = err.message;
    $('map-retry').hidden = false;
  }
}

$('map-nodes').addEventListener('click', (e) => {
  const node = e.target.closest('.map-node');
  if (!node) return;
  const id = Number(node.dataset.level);
  sound.play(progress.levels[id - 1].unlocked ? 'click' : 'wrong');
  selectLevel(id);
});
$('map-play').addEventListener('click', () => startGame(getSelected()));
$('map-quiz').addEventListener('click', () => {
  sound.play('click');
  ui.showScreen('quiz');
  startQuiz(username, getSelected());
});
$('map-retry').addEventListener('click', () => openMap());

// ---- Badges -----------------------------------------------------------------------------
async function openBadges() {
  const name = username || loadName();
  if (validateUsername(name)) {
    ui.showBadges(null, 'Play the game first to earn badges!');
    return;
  }
  ui.showBadges(null, 'LOADING...');
  try {
    ui.showBadges(await loadPlayer(name));
  } catch (err) {
    ui.showBadges(null, err.message);
  }
}

// ---- Pause ------------------------------------------------------------------------------
function pauseGame() {
  if (game.state !== 'playing') return;
  game.pause();
  ui.showPause(true);
  sound.play('pause');
}

function resumeGame() {
  if (game.state !== 'paused') return;
  game.resume();
  ui.showPause(false);
}

// ---- Leaderboard ------------------------------------------------------------------------
async function loadLeaderboard() {
  const token = ++lbToken;
  ui.showLeaderboardLoading();
  try {
    const rows = await fetchLeaderboard();
    if (token === lbToken) ui.showLeaderboardRows(rows, username);
  } catch (err) {
    if (token === lbToken) ui.showLeaderboardError(err.message);
  }
}

// ---- Navigation -------------------------------------------------------------------------
function go(name) {
  sound.play('click');
  if (name === 'map') {
    openMap();
    return;
  }
  mapToken++;
  game.stop();
  leaveQuiz();
  closeOverlays();
  if (name === 'name') ui.prepareNameScreen(username || loadName());
  ui.showScreen(name);
  if (name === 'leaderboard') loadLeaderboard();
  if (name === 'badges') openBadges();
}

document.querySelectorAll('[data-goto]').forEach((btn) => {
  btn.addEventListener('click', () => go(btn.dataset.goto));
});

$('name-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('name-input').value.trim().replace(/\s+/g, ' ');
  const error = validateUsername(name);
  if (error) {
    sound.play('hit');
    ui.showNameError(error);
    return;
  }
  username = name;
  saveName(name);
  sound.play('click');
  openMap();
});

$('btn-pause').addEventListener('click', pauseGame);
$('btn-resume').addEventListener('click', resumeGame);
$('btn-restart').addEventListener('click', () => startGame());
document.querySelectorAll('[data-again]').forEach((btn) => btn.addEventListener('click', () => startGame()));
$('go-retry').addEventListener('click', () => lastResult && saveScore(runId, lastResult));
$('lb-body').addEventListener('click', (e) => {
  if (e.target.id === 'lb-retry') loadLeaderboard();
});

window.addEventListener('keydown', (e) => {
  if (e.repeat || document.body.dataset.screen !== 'game') return;
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (game.state === 'playing') pauseGame();
    else if (game.state === 'paused') resumeGame();
  }
});

// Auto-pause when the player switches tabs or windows
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseGame();
});

// ---- Audio buttons ----------------------------------------------------------------------
function syncAudioButtons() {
  $('btn-sfx').textContent = `SFX: ${sound.isSfxOn() ? 'ON' : 'OFF'}`;
  $('btn-music').textContent = `MUSIC: ${sound.isMusicOn() ? 'ON' : 'OFF'}`;
  $('btn-sfx').setAttribute('aria-pressed', String(sound.isSfxOn()));
  $('btn-music').setAttribute('aria-pressed', String(sound.isMusicOn()));
}

$('btn-sfx').addEventListener('click', (e) => {
  sound.setSfx(!sound.isSfxOn());
  syncAudioButtons();
  sound.play('click');
  e.currentTarget.blur();
});
$('btn-music').addEventListener('click', (e) => {
  sound.setMusic(!sound.isMusicOn());
  syncAudioButtons();
  sound.play('click');
  e.currentTarget.blur();
});

// ---- Start-up ---------------------------------------------------------------------------
document.querySelectorAll('canvas[data-sprite]').forEach((c) => {
  c.width = 16;
  c.height = 16;
  c.getContext('2d').drawImage(sprites[c.dataset.sprite], 0, 0);
});

// Play sound on every normal menu button click
document.querySelectorAll('.btn[data-again], #btn-resume, #btn-restart, #btn-pause').forEach((b) => {
  b.addEventListener('click', () => sound.play('click'));
});

syncAudioButtons();
startMenuBackground($('bg'));
ui.showScreen('menu');
window.pixelQuest = { game }; // handy for testing in the browser console
