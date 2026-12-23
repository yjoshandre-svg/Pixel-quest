// Animated pixel-art night scene behind the menus (low-resolution canvas scaled up with CSS).
import { sprites } from './sprites.js';

const W = 256;
const H = 144;
const SKY = ['#0d0620', '#150a35', '#1e1048', '#2b1560', '#3d1b73', '#59237f'];

export function startMenuBackground(canvas) {
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;

  const stars = Array.from({ length: 80 }, () => ({
    x: Math.floor(Math.random() * W),
    y: Math.floor(Math.random() * 76),
    p: Math.random() * 6.28,
    big: Math.random() < 0.15,
  }));
  const coins = Array.from({ length: 5 }, (_, i) => ({
    x: 24 + i * 50 + Math.random() * 14,
    y: 40 + Math.random() * 26,
    p: Math.random() * 6.28,
  }));
  let t = 0;

  function hills(base, amp, freq, speed, color) {
    g.fillStyle = color;
    for (let x = 0; x < W; x++) {
      const k = (x + t * speed) * freq;
      const y = Math.floor(base + Math.sin(k) * amp + Math.sin(k * 2.3) * amp * 0.4);
      g.fillRect(x, y, 1, H - y);
    }
  }

  function pines(base, spacing, speed, color, size) {
    g.fillStyle = color;
    const span = W + spacing * 2;
    for (let i = 0; i < Math.ceil(span / spacing); i++) {
      const x = (((i * spacing - t * speed) % span) + span) % span - spacing;
      for (let row = 0; row < size; row++) {
        const half = Math.floor(row * 0.9) + 1;
        g.fillRect(Math.floor(x - half), base - size * 2 + row * 2, half * 2, 2);
      }
      g.fillRect(Math.floor(x - 1), base - 2, 2, 3);
    }
  }

  function draw() {
    SKY.forEach((c, i) => {
      const h = Math.ceil((H * 0.62) / SKY.length);
      g.fillStyle = c;
      g.fillRect(0, i * h, W, h + 1);
    });
    for (const s of stars) {
      if (Math.sin(t * 2 + s.p) > -0.3) {
        g.fillStyle = '#fff7c2';
        g.fillRect(s.x, s.y, s.big ? 2 : 1, s.big ? 2 : 1);
      }
    }
    // Moon
    for (let dy = -9; dy <= 9; dy++) {
      for (let dx = -9; dx <= 9; dx++) {
        if (dx * dx + dy * dy <= 81) {
          g.fillStyle = dx * dx + dy * dy > 60 ? '#f3d98a' : '#ffe9a8';
          g.fillRect(214 + dx, 26 + dy, 1, 1);
        }
      }
    }
    hills(84, 8, 0.03, 1.5, '#2a1a5e');
    hills(96, 6, 0.045, 3, '#1c5a45');
    pines(104, 26, 5, '#123a2a', 7);
    g.fillStyle = '#2f7a43';
    g.fillRect(0, 118, W, H - 118);
    g.fillStyle = '#46995a';
    g.fillRect(0, 118, W, 2);
    g.fillStyle = '#276a3a';
    for (let x = 0; x < W; x += 9) g.fillRect((x + Math.floor(t * 8)) % W, 128 + (x % 3) * 4, 3, 1);

    // Floating coins
    for (const c of coins) {
      const sx = Math.max(0.2, Math.abs(Math.cos(t * 3 + c.p)));
      g.drawImage(sprites.coin, c.x + 8 - 8 * sx, c.y + Math.sin(t * 3 + c.p) * 3, 16 * sx, 16);
    }
    // A little hero chased by a slime, walking along the ground
    const heroX = ((t * 18) % (W + 80)) - 40;
    const hop = Math.abs(Math.sin(t * 16)) * 2;
    g.drawImage(Math.floor(t * 8) % 2 ? sprites.playerB : sprites.playerA, heroX, 106 - hop, 16, 16);
    g.drawImage(sprites.enemyPurple, heroX - 44, 107 + Math.sin(t * 8) * 1.5, 16, 16);
    pines(126, 41, 12, '#0e2a17', 9);
  }

  draw();
  setInterval(() => {
    if (document.hidden || document.body.dataset.screen === 'game') return;
    t += 0.1;
    draw();
  }, 100);
}
