// Game settings in one place (easy to tweak and explain).
export const TILE = 32;
export const COLS = 25;
export const ROWS = 18;
export const MAP_W = COLS * TILE; // 800
export const MAP_H = ROWS * TILE; // 576

export const LIVES = 3;
export const POINTS_PER_COIN = 10;
export const INVULN_TIME = 1.5; // seconds of safety after being hit
export const PLAYER_SPEED = 190; // pixels per second
export const MAX_ENEMY_POINTS = 100; // most points per level for defeated enemies
export const TIME_BONUS_MAX = 60; // points when no time was used

export const center = (c, r) => ({ x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 });
export const tileRect = (c, r) => ({ c, r, x: c * TILE, y: r * TILE, w: TILE, h: TILE });
