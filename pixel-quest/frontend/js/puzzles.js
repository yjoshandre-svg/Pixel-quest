// Puzzle window and the seven kinds of puzzles:
//   connect  click devices in the order the data travels        repair   find the fault, then time the fix
//   sort     put each card in the right group                    cipher   strong password, then crack a code
//   match    connect each item with its partner                  program  write a program for a small robot
//   order    put the lines of a program in the right order       choice   finish the code
import { shuffle } from './utils.js';
import { sprites } from './sprites.js';
import { $, iconCanvas } from './ui.js';
import { play } from './audio.js';

let onDone = null; // callback(solved) while a puzzle is open
let solved = false;
let token = 0; // stops animations of an older puzzle

export function initPuzzle() {
  $('puzzle-close').addEventListener('click', () => closePuzzle(true));
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape' || !onDone) return;
    e.stopImmediatePropagation(); // this Escape must not also pause the game
    closePuzzle(true);
  });
}

// notify = false: just hide it (the player left the level)
export function closePuzzle(notify = false) {
  const done = onDone;
  onDone = null;
  token++;
  $('puzzle').hidden = true;
  if (notify && done) done(solved);
}

function feedback(text, cls = '') {
  $('puzzle-feedback').textContent = text;
  $('puzzle-feedback').className = `puzzle-feedback ${cls}`;
}

const good = (text) => { play('coin'); feedback(text, 'good'); };
const bad = (text) => { play('wrong'); feedback(text, 'bad'); };

function el(tag, cls, text = '') {
  const node = document.createElement(tag);
  node.className = cls;
  if (tag === 'button') node.type = 'button';
  node.textContent = text;
  return node;
}

function button(cls, text, onClick) {
  const b = el('button', cls, text);
  b.addEventListener('click', () => !solved && onClick(b));
  return b;
}

function flash(node) {
  node.classList.remove('bad');
  void node.offsetWidth; // restart the animation
  node.classList.add('bad');
}

// ---- connect -------------------------------------------------------------------------------
const SPOTS = [[14, 24], [50, 18], [86, 24], [16, 76], [84, 76], [50, 80]]; // percent of the board

function connect(board, puzzle, win) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  board.append(svg);
  const cables = (spots, cls) => {
    svg.replaceChildren();
    for (let i = 1; i < spots.length; i++) {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      const [[x1, y1], [x2, y2]] = [spots[i - 1], spots[i]];
      Object.entries({ x1, y1, x2, y2 }).forEach(([k, v]) => line.setAttribute(k, `${v}%`));
      line.setAttribute('class', cls);
      svg.appendChild(line);
    }
  };
  let connected = [];
  const spots = shuffle(SPOTS);
  shuffle([...puzzle.path, ...puzzle.extra]).forEach(([name, sprite], i) => {
    const btn = button('device', '', () => {
      if (btn.classList.contains('on')) return;
      if (name !== puzzle.path[connected.length][0]) {
        connected = [];
        board.querySelectorAll('.device').forEach((d) => d.classList.remove('on'));
        flash(btn);
        cables([], '');
        bad(`${name} does not come next, so the connection was reset. Read the clue and try again!`);
        return;
      }
      connected.push(spots[i]);
      btn.classList.remove('bad');
      btn.classList.add('on');
      const done = connected.length === puzzle.path.length;
      cables(connected, done ? 'cable live' : 'cable');
      if (done) win();
      else good(`${name} connected! ${connected.length}/${puzzle.path.length}`);
    });
    btn.dataset.name = name;
    btn.style.left = `${spots[i][0]}%`;
    btn.style.top = `${spots[i][1]}%`;
    btn.append(iconCanvas(sprites[sprite]), el('span', '', name));
    board.append(btn);
  });
  feedback('Click the devices in the order the data travels.');
}

// ---- sort ----------------------------------------------------------------------------------
function sort(board, puzzle, win) {
  const queue = shuffle(puzzle.cards);
  const total = queue.length;
  const card = el('div', 'sort-card');
  const bins = el('div', 'sort-bins');
  const show = () => { card.textContent = queue[0][0]; };
  puzzle.bins.forEach((name, bin) => bins.append(button('btn small bin', name, () => {
    const [text, right, why] = queue.shift();
    if (bin === right) {
      if (!queue.length) {
        card.textContent = 'ALL SORTED!';
        win();
        return;
      }
      good(`Correct! ${why} (${total - queue.length}/${total})`);
    } else {
      queue.push([text, right, why]); // comes back later
      flash(card);
      bad(`Not quite. ${why}`);
    }
    show();
  })));
  board.append(card, bins);
  show();
  feedback('Choose the right group for each card.');
}

// ---- match ---------------------------------------------------------------------------------
function match(board, puzzle, win) {
  const left = el('div', 'match-col');
  const right = el('div', 'match-col');
  let chosen = null;
  let done = 0;
  for (const [item, , sprite] of shuffle(puzzle.pairs)) {
    const b = button('option match-item', '', () => {
      if (b.disabled) return;
      left.querySelectorAll('.chosen').forEach((c) => c.classList.remove('chosen'));
      b.classList.add('chosen');
      chosen = { item, b };
      feedback(`Where does ${item} belong?`);
    });
    if (sprite) b.append(iconCanvas(sprites[sprite]));
    b.append(el('span', '', item));
    b.dataset.item = item;
    left.append(b);
  }
  for (const [item, slot] of shuffle(puzzle.pairs)) {
    const b = button('option match-slot', slot, () => {
      if (b.disabled) return;
      if (!chosen) {
        feedback('First choose something on the left.');
        return;
      }
      if (chosen.item !== item) {
        flash(b);
        bad(`${chosen.item} does not belong there. Try another place!`);
        return;
      }
      chosen.b.disabled = b.disabled = true;
      chosen.b.classList.replace('chosen', 'right');
      b.classList.add('right');
      chosen = null;
      if (++done === puzzle.pairs.length) win();
      else good(`${item} fits! ${done}/${puzzle.pairs.length}`);
    });
    b.dataset.item = slot;
    right.append(b);
  }
  board.append(left, right);
  board.classList.add('match-board');
  feedback('Click something on the left, then its partner on the right.');
}

// ---- choice (also the first part of repair and cipher) -------------------------------------
function choice(board, puzzle, win) {
  let round = 0;
  const show = () => {
    const r = puzzle.rounds[round];
    const code = el('pre', 'code', r.code);
    const list = el('div', 'choices');
    shuffle(r.options).forEach((text) => {
      const b = button('option', text, () => {
        if (text !== r.options[0]) {
          flash(b);
          bad(r.hint || 'Not quite. Think about it step by step and try again!');
          return;
        }
        round++;
        if (round === puzzle.rounds.length) {
          win();
          return;
        }
        show();
        good(`Correct! ${r.why}`);
      });
      b.dataset.choice = text;
      list.append(b);
    });
    board.replaceChildren(code, list);
    list.firstChild.focus();
  };
  show();
  feedback(puzzle.rounds.length > 1 ? `${puzzle.rounds.length} challenges. Choose the right answer.` : 'Choose the right answer.');
}

// ---- repair: diagnosis, then stop the needle in the green area -----------------------------
function repair(board, puzzle, win) {
  const mine = token;
  choice(board, { rounds: [puzzle.fault] }, () => {
    const need = puzzle.hits || 2;
    let hits = 0;
    let t = 0;
    let last = performance.now();
    const bar = el('div', 'timing');
    const zone = el('i', 'zone');
    const needle = el('i', 'needle');
    bar.append(zone, needle);
    const pos = () => 50 + Math.sin(t) * 48;
    let from = 35;
    const place = () => {
      from = 12 + Math.random() * 50;
      zone.style.left = `${from}%`;
    };
    const btn = button('btn small', 'FIX!', () => {
      const x = pos();
      if (x < from || x > from + 26) {
        flash(bar);
        bad('Missed! Press when the needle is in the green area.');
        return;
      }
      hits++;
      if (hits === need) {
        win();
        return;
      }
      good(`Good timing! ${hits}/${need}`);
      place();
    });
    const step = (now) => {
      if (mine !== token || solved) return;
      t += Math.min(0.05, (now - last) / 1000) * (2 + hits * 0.5); // faster after each hit, without a jump
      last = now;
      needle.style.left = `${pos()}%`;
      requestAnimationFrame(step);
    };
    place();
    board.replaceChildren(el('p', 'subtitle', 'STEP 2: REPAIR IT'), bar, btn);
    btn.focus();
    good(`${puzzle.fault.why} Now press FIX! (or SPACE) when the needle is in the green area.`);
    requestAnimationFrame(step);
  });
}

// ---- cipher: strong password, then turn the dial until the word makes sense ----------------
const shiftWord = (word, n) => [...word].map((ch) => String.fromCharCode(65 + ((ch.charCodeAt(0) - 65 + n + 26) % 26))).join('');

function cipher(board, puzzle, win) {
  choice(board, { rounds: puzzle.rounds }, () => {
    let dial = 0;
    const secret = shiftWord(puzzle.word, puzzle.shift);
    const word = el('div', 'cipher-word');
    const info = el('p', 'hint');
    const turn = (n) => {
      dial = (dial + n + 26) % 26;
      word.textContent = shiftWord(secret, -dial);
      info.textContent = `Dial: move every letter back by ${dial}`;
    };
    const row = el('div', 'btn-row');
    row.append(
      button('btn small alt', '- 1', () => turn(-1)),
      button('btn small', 'UNLOCK', () => {
        if (dial === puzzle.shift) win();
        else {
          flash(word);
          bad('Still scrambled. Turn the dial until you can read an IT word.');
        }
      }),
      button('btn small alt', '+ 1', () => turn(1)),
    );
    turn(0);
    board.replaceChildren(el('p', 'subtitle', 'STEP 2: DECRYPT THE CODE WORD'), word, info, row);
    row.lastChild.focus();
    good('Strong password! Now turn the dial to decrypt the secret word.');
  });
}

// ---- order: lines of a program -------------------------------------------------------------
function order(board, puzzle, win) {
  const program = el('div', 'program-lines');
  const pool = el('div', 'choices');
  let next = 0;
  const reset = () => {
    next = 0;
    program.replaceChildren(el('p', 'hint', 'YOUR PROGRAM (click the lines in order)'));
    pool.replaceChildren(...shuffle(puzzle.lines).map((line) => {
      const b = button('option code-line', line, () => {
        if (line !== puzzle.lines[next]) {
          reset();
          bad(`The program crashed at line ${next + 1}. ${puzzle.hint}`);
          return;
        }
        next++;
        b.remove();
        program.append(el('pre', 'code', line));
        if (next === puzzle.lines.length) win();
        else good(`Line ${next} is right!`);
      });
      b.dataset.choice = line;
      return b;
    }));
  };
  reset();
  board.append(program, pool);
  board.classList.add('order-board');
  feedback('Build the program from the first line to the last.');
}

// ---- program: drive a robot over a grid ----------------------------------------------------
export const COMMANDS = { FORWARD: 'FORWARD', LEFT: 'TURN LEFT', RIGHT: 'TURN RIGHT', LOOP: 'REPEAT 3x: FORWARD' };

// Runs a program without drawing. Returns every position and the result ('goal', 'crash' or 'lost').
export function runProgram(grid, program) {
  let r = grid.findIndex((row) => row.includes('S'));
  let c = grid[r].indexOf('S');
  let dir = 0; // 0 up, 1 right, 2 down, 3 left
  const path = [{ r, c, dir }];
  const moves = program.flatMap((k) => (k === 'LOOP' ? ['FORWARD', 'FORWARD', 'FORWARD'] : [k]));
  for (const m of moves) {
    if (m === 'LEFT') dir = (dir + 3) % 4;
    else if (m === 'RIGHT') dir = (dir + 1) % 4;
    else {
      r += [-1, 0, 1, 0][dir];
      c += [0, 1, 0, -1][dir];
      if (!grid[r] || !grid[r][c] || grid[r][c] === '#') return { path, result: 'crash' };
    }
    path.push({ r, c, dir });
  }
  return { path, result: grid[r][c] === 'G' ? 'goal' : 'lost' };
}

function program(board, puzzle, win) {
  const mine = token;
  let commands = [];
  let running = false;
  const field = el('div', 'grid');
  field.style.gridTemplateColumns = `repeat(${puzzle.grid[0].length}, 1fr)`;
  const cells = puzzle.grid.map((row) => [...row].map((ch) => {
    const cell = el('div', `cell${ch === '#' ? ' wall' : ch === 'G' ? ' goal' : ''}`);
    if (ch === 'G') cell.append(iconCanvas(sprites.star));
    field.append(cell);
    return cell;
  }));
  const bot = el('div', 'bot');
  bot.append(iconCanvas(sprites.robotFriend), el('i', 'nose'));
  const place = ({ r, c, dir }) => {
    cells[r][c].append(bot);
    bot.dataset.dir = dir;
  };
  const list = el('ol', 'program-list');
  const draw = () => {
    list.replaceChildren(...Array.from({ length: puzzle.slots }, (_, i) => el('li', commands[i] ? 'on' : '', commands[i] ? COMMANDS[commands[i]] : '...')));
  };
  const side = el('div', 'program-side');
  const tools = el('div', 'program-tools');
  for (const key of Object.keys(COMMANDS)) {
    const b = button('btn small alt', COMMANDS[key], () => {
      if (running) return;
      if (commands.length >= puzzle.slots) {
        bad(`Only ${puzzle.slots} lines fit. Use REPEAT to save space!`);
        return;
      }
      commands.push(key);
      play('click');
      draw();
    });
    b.dataset.command = key;
    tools.append(b);
  }
  const clear = button('btn small red', 'CLEAR', () => { if (!running) { commands = []; draw(); place(runProgram(puzzle.grid, []).path[0]); } });
  const run = button('btn small', 'RUN', () => {
    if (running || !commands.length) return;
    running = true;
    const { path, result } = runProgram(puzzle.grid, commands);
    feedback('Running your program...');
    let i = 0;
    const step = () => {
      if (mine !== token) return;
      if (i < path.length) {
        place(path[i++]);
        play('click');
        setTimeout(step, 170);
        return;
      }
      running = false;
      if (result === 'goal') win();
      else {
        bad(result === 'crash' ? 'CRASH! The robot hit a wall. Debug your program and run it again.' : 'The robot did not reach the star. Change your algorithm.');
        commands = [];
        draw();
        setTimeout(() => mine === token && place(path[0]), 500);
      }
    };
    step();
  });
  tools.append(clear, run);
  run.dataset.command = 'RUN';
  side.append(list, tools);
  board.append(field, side);
  board.classList.add('program-board');
  place(runProgram(puzzle.grid, []).path[0]);
  draw();
  feedback('Add commands, then press RUN.');
}

const TYPES = { connect, sort, match, choice, repair, cipher, order, program };

export function openPuzzle(puzzle, done) {
  onDone = done;
  solved = false;
  token++;
  $('puzzle-title').textContent = puzzle.title;
  $('puzzle-task').textContent = puzzle.task;
  $('puzzle-clue').textContent = puzzle.clue;
  $('puzzle-close').textContent = 'LEAVE';
  $('puzzle-close').className = 'btn small alt';
  const board = $('puzzle-board');
  board.className = `puzzle-board type-${puzzle.type}`;
  board.replaceChildren();
  $('puzzle').hidden = false;
  $('puzzle').scrollTop = 0;
  TYPES[puzzle.type](board, puzzle, () => {
    solved = true;
    play('connect');
    feedback(puzzle.learn, 'good');
    $('puzzle-close').textContent = 'DONE! CONTINUE';
    $('puzzle-close').className = 'btn small';
    $('puzzle-close').focus();
  });
  const first = board.querySelector('button');
  if (first) first.focus();
}
