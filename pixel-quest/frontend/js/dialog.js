// NPC dialogue box: portrait, name, text, and CONTINUE or ACCEPT / NOT NOW buttons.
import { $ } from './ui.js';
import { sprites } from './sprites.js';
import { play } from './audio.js';

let current = null; // { lines, index, accept, done }
let openedAt = 0;

export function initDialog() {
  $('dialog-next').addEventListener('click', () => next(true));
  $('dialog-no').addEventListener('click', () => next(false));
  window.addEventListener('keydown', (e) => {
    // The key press that opened the dialogue must not also skip the first line.
    if (current && e.code === 'KeyE' && !e.repeat && performance.now() - openedAt > 150) next(true);
  });
}

function show() {
  const { lines, index, accept } = current;
  const last = index === lines.length - 1;
  $('dialog-text').textContent = lines[index];
  $('dialog-next').textContent = last ? (accept ? 'ACCEPT MISSION' : 'OK') : 'CONTINUE';
  $('dialog-no').hidden = !(last && accept);
  $('dialog-next').focus();
  play('talk');
}

function next(yes) {
  if (!current) return;
  if (current.index < current.lines.length - 1) {
    current.index++;
    show();
    return;
  }
  const { done } = current;
  closeDialog();
  done(yes);
}

export function closeDialog() {
  current = null;
  $('dialog').hidden = true;
}

export function openDialog({ name, sprite, lines, accept = false, done }) {
  current = { lines, index: 0, accept, done };
  openedAt = performance.now();
  $('dialog-name').textContent = name;
  const c = $('dialog-portrait');
  c.width = sprites[sprite].width; // bosses are 32x32
  c.height = c.width;
  c.getContext('2d').drawImage(sprites[sprite], 0, 0);
  $('dialog').hidden = false;
  show();
}
