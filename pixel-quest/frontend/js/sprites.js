// Original pixel-art sprites. Each sprite is a 16x16 text map: every letter is a colour from
// the palette and "." is transparent. They are drawn onto tiny canvases once at start-up, so
// there are no image files that could be missing or broken.

const PLAYER_A = [
  '................',
  '.....kkkkkk.....',
  '....khhhhhhk....',
  '...khhhhhhhhk...',
  '...khsssssshk...',
  '...kssessessk...',
  '....ksssssk.....',
  '.....rrrrrr.....',
  '...kbbbrrbbbk...',
  '..kbbbbbbbbbbk..',
  '..ksbbbbbbbbsk..',
  '...kbbbbbbbbk...',
  '....kbbbbbbk....',
  '....kggkkggk....',
  '....kggk.kggk...',
  '....kkkk.kkkk...',
];
const PLAYER_B = PLAYER_A.slice(0, 14).concat(['...kggk...kggk..', '...kkkk...kkkk..']);

const SLIME = [
  '................',
  '................',
  '................',
  '.....kkkkkk.....',
  '...kkppppppkk...',
  '..kpplpppppppk..',
  '.kppplppppppppk.',
  '.kpwwpppppwwppk.',
  '.kpwepppppweppk.',
  '.kpppppkkpppppk.',
  '.kppppppppppppk.',
  '..kppppppppppk..',
  '...kkppppppkk...',
  '.....kkkkkk.....',
  '................',
  '................',
];

const COIN = [
  '................',
  '................',
  '.....kkkkkk.....',
  '....kyyyyyyk....',
  '...kyllyyyyok...',
  '..kylyyooyyyok..',
  '..kyyyyooyyyok..',
  '..kyyyyooyyyok..',
  '..kyyyyooyyyok..',
  '..kyyyyooyyyok..',
  '..kyyyyyyyyyok..',
  '....kooooook....',
  '.....kkkkkk.....',
  '................',
  '................',
  '................',
];

const ROCK = [
  '................',
  '................',
  '................',
  '......kkkk......',
  '....kkllllkk....',
  '...klllggggdk...',
  '..klllggggggdk..',
  '..klggggggggdk..',
  '.klggggggggggdk.',
  '.kggggggggggggk.',
  '.kggggggggggddk.',
  '.kgggggggggdddk.',
  '..kdddddddddddk.',
  '...kkkkkkkkkk...',
  '................',
  '................',
];

const TREE = [
  '.....kkkkkk.....',
  '...kkllllllkk...',
  '..kllllggllllk..',
  '.kllllgggggllkk.',
  '.klllgggggggggk.',
  'kllgggggggggggdk',
  'kgggggggggggdddk',
  'kggggggggggddddk',
  '.kgggggggggdddk.',
  '..kkdddddddddkk.',
  '....kkkbbkkk....',
  '.....kbbbbk.....',
  '.....kbbbbk.....',
  '.....kbbbbk.....',
  '....kkkkkkkk....',
  '................',
];

const HEART = [
  '................',
  '................',
  '...kkkk..kkkk...',
  '..krrrrkkrrrrk..',
  '.krrwwrrrrrrrrk.',
  '.krrwrrrrrrrrrk.',
  '.krrrrrrrrrrrrk.',
  '.krrrrrrrrrrrdk.',
  '..krrrrrrrrrdk..',
  '...krrrrrrrdk...',
  '....krrrrrdk....',
  '.....krrrdk.....',
  '......krdk......',
  '.......kk.......',
  '................',
  '................',
];

// Symmetric sprites: only the left half is written, the right half is its mirror image.
const mirror = (rows) => rows.map((row) => row + [...row].reverse().join(''));
const E = '........';

const CHIP = mirror([E, E, '....k.k.', '..kkkkkk', '..kggggg', '.kkgdddd', '..kgdlll', '.kkgdlyy',
  '.kkgdlyy', '..kgdlll', '.kkgdddd', '..kggggg', '..kkkkkk', '....k.k.', E, E]);
const PACKET = mirror([E, E, E, '.kkkkkkk', '.kwwwwww', '.klwwwww', '.kwlwwww', '.kwwlwww',
  '.kwwwlww', '.kwwwwll', '.kwwwwww', '.kwwwwww', '.kkkkkkk', E, E, E]);
const KEY = [
  '................',
  '................',
  '................',
  '................',
  '...kkkk.........',
  '..kyyyyk........',
  '.kyllyyykkkkkkk.',
  '.kylkkyyyyyyyyk.',
  '.kyykkyyooooook.',
  '.kyyyyyykkkokok.',
  '..kyyook..kkkk..',
  '...kkkk.........',
  '................',
  '................',
  '................',
  '................',
];
const CODE = mirror([E, E, '..kkkkkk', '.kpppppp', '.kpppwpp', '.kppwppp', '.kppwppp', '.kpwpppp',
  '.kpwpppp', '.kppwppp', '.kppwppp', '.kpppwpp', '.kdddddd', '..kkkkkk', E, E]);
const STAR = mirror([E, '.......k', '......ky', '......ky', '.....kyy', '.kkkkkyy', '.kyyyyyy', '..kyyyyy',
  '...kyyyy', '...kyyyy', '..kyyyyy', '..kyyykk', '..kyykk.', '..kkk...', E, E]);
const LOCK = mirror([E, E, '.....kkk', '....kggg', '....kgkk', '....kgk.', '..kkkkkk', '..kyyyyy',
  '..kyyyyy', '..kyyykk', '..kyyykk', '..kyyyyk', '..kooooo', '..kkkkkk', E, E]);
const ROBOT = mirror(['.......k', '......kr', '.......k', '..kkkkkk', '..kggggg', '..kgkkkk', '..kgkekk', '..kgkkkk',
  '..kggggg', '..kkkkkk', '.kkddddd', '.kgkdddr', '.kkkdddd', '...kkkkk', '...kgk..', '...kkk..']);
const BUG = mirror([E, '...k....', '....k..k', '....kkkk', '...kpppp', '..kppppp', '.kpwwppp', '.kpweppp',
  'kkpppppp', '.kpppkkk', 'kkppkwkw', '.kpppkkk', '..kppppp', '.k.kkkkk', 'k...k...', E]);
const GHOST = mirror([E, '.....kkk', '...kkppp', '..kppppp', '..kppppp', '.kpwwppp', '.kpweppp', '.kpweppp',
  '.kpppppp', '.kppppkk', '.kpppppp', '.kpppppp', '.kpppppp', '.kpkkppk', '.kk..kk.', E]);
const TOWER = mirror([E, '..kkkkkk', '..kggggg', '..kgdddd', '..kgdddd', '..kggggg', '..kgdddd', '..kggggg',
  '..kggggc', '..kggggc', '..kggggg', '..kgdgdg', '..kgdgdg', '..kggggg', '..kkkkkk', E]);
const SERVER = mirror([E, '.kkkkkkk', '.kgggggg', '.kgcgddd', '.kgggggg', '.kkkkkkk', '.kgggggg', '.kgcgddd',
  '.kgggggg', '.kkkkkkk', '.kgggggg', '.kgcgddd', '.kgggggg', '.kkkkkkk', '..kk....', E]);
const ROUTER = mirror([E, '..k.....', '..kk....', '...k....', '...k....', '...kk...', '....k...', '.kkkkkkk',
  '.kgggggg', '.kgggggg', '.kgcgcgc', '.kgggggg', '.kdddddd', '.kkkkkkk', '..kk....', E]);
const MONITOR = mirror([E, '.kkkkkkk', '.kgggggg', '.kgbbbbb', '.kgbbcbb', '.kgbcbbb', '.kgbbcbb', '.kgbbbbb',
  '.kgbbbbb', '.kgggggg', '.kkkkkkk', '......kg', '......kg', '...kkkkk', '...kgggg', '...kkkkk']);
const CRYSTAL = mirror(['.......k', '......kl', '......kl', '.....klg', '.....klg', '....klgg', '....klgg', '...klggg',
  '...klggg', '...klggg', '...kgggg', '...kgggd', '....kgdd', '....kkdd', '.....kkk', E]);
const WALL_ROWS = ['kkkkkkkkkkkkkkkk', 'lllllllklllllllk', 'gggggggkgggggggk', 'gggggggkgggggggk',
  'kkkkkkkkkkkkkkkk', 'lllklllllllkllll', 'gggkgggggggkgggg', 'gggkgggggggkgggg'];
const WALL = [...WALL_ROWS, ...WALL_ROWS];
const GATE = mirror(['...kkkkk', '..kggggg', '.kggbbbb', '.kgbbbbb', '.kgbbccc', '.kgbcbbb', '.kgbcbcc', '.kgbcbcb',
  '.kgbcbcb', '.kgbcbcc', '.kgbcbbb', '.kgbbccc', '.kgbbbbb', '.kgbbbbb', '.kgggggg', '.kkkkkkk']);

const OWL = mirror([E, '..k..kkk', '..kkkbbb', '..kbbbbb', '..kwwwbb', '..kwewbb', '..kwwwby', '..kbbbby', '.kbbblll', '.kbbllll',
  '.kbbllll', '.kbbblll', '..kbbbll', '...kbbbb', '....kyky', '....kkkk']);
const BUNNY = mirror([E, '...kk...', '..kwwk..', '..kwpk..', '..kwpk..', '..kwwkkk', '..kwwwww', '..kwewww', '..kwwwwp', '..kwwwww',
  '...kkwww', '..kwwwww', '..kwwwww', '..kwwwww', '..kkkkkk', E]);
const BEETLE = mirror([E, '..k.....', '...k..kk', '....kkrr', '...krrrr', '..kwwrrr', '..kwerrr', '.kkrrrrr', '.krrrrrk', 'krrdrrrk',
  '.krrrrrk', 'krrrrdrk', '.krrrrrk', '..krrrrk', '.k.kkkkk', 'k.......']);
const DRONE = mirror([E, 'kkkk....', '.wwwk...', '...kk.kk', '....kkgg', '...kgggg', '..kggggg', '..kggwww', '..kggwrr', '..kggwww',
  '...kgggg', '....kkdd', '......kd', '......kk', E, E]);
const WRAITH = mirror([E, '.....kkk', '...kkppp', '..kppppp', '..kpkkpp', '..kpkckp', '..kpkkpp', '..kppppp', '.kpppkkk', '.kpppppp',
  'kppppppp', 'kpppkppp', 'kppk.kpp', '.kk...kp', '.......k', E]);
const WORM = mirror([E, E, E, E, '....kkkk', '...kgggg', '..kgwwgg', '..kgwegg', '..kggggg', '.kgggkkk', '.kggdggd', 'kggdggdg',
  'kggdggdg', '.kkkkkkk', E, E]);
const CUBE = mirror([E, '.kkkkkkk', '.kyypppp', '.kyppppp', '.kppwwpp', '.kppwepp', '.kppwwpp', '.kpppppp', '.kpppkkk', '.kpppkww',
  '.kpppkkk', '.kpppppp', '.kpppppc', '.kppppcc', '.kkkkkkk', E]);
const RAM = mirror([E, E, E, E, 'kkkkkkkk', 'kggggggg', 'kgddgddg', 'kgddgddg', 'kgddgddg', 'kggggggg', 'kyykyyky', 'kkkkkkkk', E, E, E, E]);
const SSD = mirror([E, '..kkkkkk', '..kggggg', '..kgllll', '..kgllll', '..kgwwww', '..kgllll', '..kggggg', '..kggggg', '..kgdddd',
  '..kggggg', '..kggggg', '..kyykyy', '..kkkkkk', E, E]);
const BOARD = mirror(['.kkkkkkk', '.kgggggg', '.kgykkkk', '.kggkddd', '.kgykddd', '.kggkddd', '.kgykkkk', '.kgggggg', '.kgwwwww',
  '.kgggggg', '.kgwwwww', '.kgggggg', '.kgyygyy', '.kgggggg', '.kkkkkkk', E]);
const STATION = mirror(['...kkkkk', '..kggggg', '..kgcccc', '..kgcwww', '..kgcwww', '..kgcwww', '..kgccww', '..kgcccw', '..kgcccc',
  '..kggggg', '...kkddd', '...kdddd', '..kddddd', '..kddddd', '.kkkkkkk', E]);
const BACKPACK = mirror([E, E, '....kkkk', '...kk..k', '..kkkkkk', '..kbbbbb', '..kbbbbb', '..kbkkkk', '..kbkyyy', '..kbkkkk',
  '..kbbbbb', '..kdbbbb', '..kddddd', '..kkkkkk', E, E]);
const NOTE = mirror([E, E, '...kkkkk', '...kwwww', '...kwlll', '...kwwww', '...kwlll', '...kwwww', '...kwlll', '...kwwww', '...kwrrw',
  '...kwwww', '...kkkkk', E, E, E]);
const HEDGE_ROWS = ['lggglggglggglggg', 'gglggggdgglggggd', 'ggdgglggggdgglgg', 'dgggdgggdgggdggg'];
const HEDGE = [...HEDGE_ROWS, ...HEDGE_ROWS, ...HEDGE_ROWS, ...HEDGE_ROWS];
const SHIELD = mirror([E, '.kkkkkkk', '.kbbbbbb', '.kbwwwww', '.kbwwwww', '.kbwwwww', '.kbbwwww', '.kbbwwww', '..kbbwww', '..kbbbww',
  '...kbbbw', '....kbbb', '.....kkb', '.......k', E, E]);
const BOLT = ['................', '.......kkkk.....', '......kyyk......', '.....kyyk.......', '....kyyk........', '...kyykkkk......',
  '..kyyyyyyk......', '..kkkkyyk.......', '.....kyyk.......', '....kyyk........', '....kyk.........', '...kyk..........', '...kk...........',
  '................', '................', '................'].map((r) => `..${r.slice(0, 14)}`);

const PRINTER = mirror([E, E, '...kkkkk', '...kwwww', '...kwwww', '...kwwww', '.kkkkkkk', '.kgggggg', '.kgcgggg',
  '.kgggggg', '.kddkkkk', '.kddkwww', '.kkkkwww', '...kwwww', '...kkkkk', E]);
const CLOUD = mirror([E, E, '......kk', '....kkww', '...kwwww', '...kwwww', '.kkwwwww', 'kwwwwwww', 'kwwwwwww',
  'kwwwwwww', 'kllwwwww', '.kllllll', '..kkkkkk', E, E, E]);
const LEVER = mirror([E, '.....kkk', '....kbbb', '....kbww', '....kbbb', '.....kkk', '......kg', '......kg', '......kg',
  '......kg', '..kkkkkk', '.kdddddd', '.kdddddd', '.kdddddd', '.kkkkkkk', E]);

const SWORD = ['................', '............kkk.', '...........kwwk.', '..........kwwk..', '.........kwwk...', '........kwwk....',
  '.......kwwk.....', '..k...kwwk......', '..kk.kwwk.......', '...kykwk........', '....kyk.........', '...kbkyk........',
  '..kbk.kkk.......', '.kbk............', '.kk.............', '................'];
const BOOT = ['................', '................', '.....kkkkkk.....', '.....kbbbbk.....', '.....kbbbbk.....', 'www..kbbbbk.....',
  '.....kbbbbk.....', '..ww.kbbbbkk....', '.....kbbbbbbkk..', 'www..kbbbbbbbbk.', '.....kbbbbbbbbk.', '.....kyyyyyyyyk.',
  '.....kkkkkkkkkk.', '................', '................', '................'];

// The boss is 32x32. It is written as rectangles [x, y, width, height, colour]; the right half
// is the mirror image of the left half.
const BOSS_RECTS = [
  [2, 1, 4, 7, 'k'], [3, 2, 2, 5, 'r'], [5, 5, 3, 4, 'k'], // horns
  [4, 6, 12, 24, 'k'], [5, 7, 11, 22, 'g'], [5, 7, 11, 1, 'l'], // cabinet
  [6, 9, 10, 8, 'd'], [8, 11, 5, 4, 'e'], [10, 12, 2, 2, 'w'], [7, 10, 3, 1, 'k'], [9, 11, 4, 1, 'k'], // angry eyes
  [6, 18, 10, 6, 'd'], [7, 18, 2, 3, 'w'], [10, 18, 2, 3, 'w'], [13, 18, 2, 3, 'w'], [8, 22, 2, 2, 'w'], [12, 22, 2, 2, 'w'], // teeth
  [6, 25, 10, 1, 'd'], [7, 27, 2, 1, 'r'], [10, 27, 2, 1, 'c'], [13, 27, 2, 1, 'r'],
  [1, 12, 3, 3, 'k'], [0, 14, 3, 8, 'k'], [1, 15, 1, 6, 'c'], [2, 13, 2, 1, 'c'], [0, 21, 5, 4, 'k'], [1, 22, 3, 2, 'r'], // cable arms
  [6, 30, 5, 2, 'k'],
];

const PLAYER_PAL = { k: '#1a0f2e', h: '#6b3a1e', s: '#ffcf9a', e: '#1a0f2e', r: '#e8384f', b: '#2f7de1', g: '#5a3a1a' };
const SLIME_PURPLE = { k: '#1a0a2e', p: '#8a3ffc', l: '#c49bff', w: '#ffffff', e: '#1a0a2e' };
const SLIME_RED = { k: '#2e0a14', p: '#e8384f', l: '#ff9a9a', w: '#ffffff', e: '#2e0a14' };

export const SPRITE_DEFS = {
  playerA: { map: PLAYER_A, pal: PLAYER_PAL },
  playerB: { map: PLAYER_B, pal: PLAYER_PAL },
  enemyPurple: { map: SLIME, pal: SLIME_PURPLE },
  enemyRed: { map: SLIME, pal: SLIME_RED },
  coin: { map: COIN, pal: { k: '#6b3d00', y: '#ffcf33', l: '#fff3a0', o: '#e8951a' } },
  rock: { map: ROCK, pal: { k: '#1b1b2b', g: '#8b8fa3', l: '#c4c8d8', d: '#5b5f75' } },
  tree: { map: TREE, pal: { k: '#0e2a17', g: '#2e9a4a', l: '#5ed172', d: '#1d6b33', b: '#7a4a22' } },
  heart: { map: HEART, pal: { k: '#2a0a1a', r: '#ff3d6e', w: '#ffc2d4', d: '#c21f4f' } },
  // People and friends
  owl: { map: OWL, pal: { k: '#2a1608', b: '#8a5a2c', w: '#ffffff', e: '#1a0f2e', y: '#ffb52e', l: '#e8c88a' } },
  explorer: { map: PLAYER_A, pal: { ...PLAYER_PAL, h: '#c77d1a', r: '#ffe14d', b: '#3f9e4d' } },
  explorerB: { map: PLAYER_B, pal: { ...PLAYER_PAL, h: '#c77d1a', r: '#ffe14d', b: '#3f9e4d' } },
  technician: { map: PLAYER_A, pal: { ...PLAYER_PAL, h: '#d7dbe8', r: '#3de0ff', b: '#6a7bd6' } },
  specialist: { map: PLAYER_A, pal: { ...PLAYER_PAL, h: '#2b2340', r: '#4cd964', b: '#4a3a73' } },
  guide: { map: PLAYER_A, pal: { ...PLAYER_PAL, h: '#f4f0ff', r: '#ffcf33', b: '#e9e4ff', g: '#c77d1a' } },
  bunny: { map: BUNNY, pal: { k: '#4a3a5a', w: '#fff6ea', p: '#ff9ab8', e: '#1a0f2e' } },
  spirit: { map: BUNNY, pal: { k: '#1b6a88', w: '#c9f7ff', p: '#3de0ff', e: '#1a0f2e' } },
  // More enemies
  beetle: { map: BEETLE, pal: { k: '#1a2410', r: '#8fbf3a', d: '#4f7a1c', w: '#ffffff', e: '#e8384f' } },
  drone: { map: DRONE, pal: { k: '#0b1020', g: '#7f8fb8', d: '#4a5672', w: '#ffffff', r: '#e8384f' } },
  wraith: { map: WRAITH, pal: { k: '#0b2230', p: '#5fd8c0', c: '#ffe14d' } },
  worm: { map: WORM, pal: { k: '#240a2e', g: '#d65cff', d: '#8a2fb0', w: '#ffffff', e: '#1a0f2e' } },
  cube: { map: CUBE, pal: { k: '#0a0418', p: '#3a49c9', y: '#8fa0ff', w: '#ffffff', e: '#e8384f', c: '#3de0ff' } },
  miniSlime: { map: SLIME, pal: { k: '#0a2e24', p: '#2fd6a0', l: '#b8ffe6', w: '#ffffff', e: '#e8384f' } },
  miniBot: { map: ROBOT, pal: { k: '#2a1500', g: '#ffcf33', d: '#c77d1a', e: '#e8384f', r: '#ff4f9a' } },
  miniVirus: { map: BUG, pal: { k: '#2e0a14', p: '#ff3d6e', w: '#ffffff', e: '#1a0f2e' } },
  // Mission objects
  ram: { map: RAM, pal: { k: '#0a1f14', g: '#2fb566', d: '#1a1a2e', y: '#ffcf33' } },
  ssd: { map: SSD, pal: { k: '#0b1020', g: '#6f7c9c', l: '#e4ecf5', w: '#3de0ff', d: '#4a5672', y: '#ffcf33' } },
  board: { map: BOARD, pal: { k: '#0a1f14', g: '#1d6b45', y: '#ffcf33', d: '#0c1626', w: '#7f8fb8' } },
  boardDone: { map: BOARD, pal: { k: '#0a1f14', g: '#2fb566', y: '#ffcf33', d: '#3de0ff', w: '#eafff6' } },
  machineBad: { map: TOWER, pal: { k: '#1a0610', g: '#8a6a70', d: '#4a2a33', c: '#ff4f6a' } },
  machineGood: { map: TOWER, pal: { k: '#04241a', g: '#9fd8bd', d: '#4f9a7a', c: '#eafff6' } },
  coreOff: { map: MONITOR, pal: { k: '#0b1020', g: '#6f7c9c', b: '#101830', c: '#e8384f' } },
  coreOn: { map: MONITOR, pal: { k: '#0b1020', g: '#e4ecf5', b: '#0f5a3a', c: '#7dffcf' } },
  stationOff: { map: STATION, pal: { k: '#0b0714', g: '#6b5f88', c: '#3b1a2a', w: '#8a3a4f', d: '#4a4066' } },
  stationOn: { map: STATION, pal: { k: '#0b0714', g: '#c4c8d8', c: '#1d6b33', w: '#c9ffd4', d: '#6b7390' } },
  backpack: { map: BACKPACK, pal: { k: '#2a1608', b: '#c9682c', d: '#8a4218', y: '#ffcf33' } },
  note: { map: NOTE, pal: { k: '#4a3a2a', w: '#fff6dc', l: '#b8a888', r: '#e8384f' } },
  hedge: { map: HEDGE, pal: { l: '#3f9e4d', g: '#236b34', d: '#164a24' } },
  cityWall: { map: WALL, pal: { k: '#141c30', l: '#7f93c4', g: '#4d5f8f' } },
  codeWall: { map: WALL, pal: { k: '#1e0a38', l: '#b678f0', g: '#7a3fb8' } },
  iconBlast: { map: STAR, pal: { k: '#0a3a18', y: '#7dff6a' } },
  iconEmp: { map: BOLT, pal: { k: '#0a0418', y: '#ffe14d' } },
  iconShield: { map: SHIELD, pal: { k: '#0a0418', b: '#e8642a', w: '#ffcf33' } },
  engineer: { map: PLAYER_A, pal: { ...PLAYER_PAL, h: '#ffcf33', r: '#ffffff', b: '#ff8a3d' } },
  robotFriend: { map: ROBOT, pal: { k: '#0b1020', g: '#c9f7ff', d: '#3da8d8', e: '#4cd964', r: '#ff4f9a' } },
  nodeBroken: { map: SERVER, pal: { k: '#1a0610', g: '#6b5260', d: '#33202b', c: '#ff4f6a' } },
  nodeOff: { map: SERVER, pal: { k: '#1a0610', g: '#574450', d: '#33202b', c: '#4a1020' } },
  nodeFixed: { map: SERVER, pal: { k: '#04241a', g: '#4fc79a', d: '#1b5a45', c: '#eafff6' } },
  switchOff: { map: LEVER, pal: { k: '#0a0418', b: '#8a8fa8', w: '#c4c8d8', g: '#6f7388', d: '#4a4f66' } },
  switchOn: { map: LEVER, pal: { k: '#0a0418', b: '#4cd964', w: '#eafff6', g: '#a3a8bd', d: '#258a3a' } },
  terminalOff: { map: MONITOR, pal: { k: '#0b1020', g: '#5f6b88', b: '#101830', c: '#33415f' } },
  terminalOn: { map: MONITOR, pal: { k: '#0b1020', g: '#ffe98a', b: '#5a3a00', c: '#ffffff' } },
  sword: { map: SWORD, pal: { k: '#0a0418', w: '#e4ecf5', y: '#ffcf33', b: '#a5642a' } },
  boot: { map: BOOT, pal: { k: '#0a0418', w: '#ffffff', y: '#ffcf33', b: '#e8384f' } },
  printer: { map: PRINTER, pal: { k: '#0b1020', w: '#ffffff', g: '#aab4cc', d: '#5f6b88', c: '#4cd964' } },
  cloud: { map: CLOUD, pal: { k: '#1b2a4a', w: '#ffffff', l: '#9fd4ff' } },
  netWall: { map: WALL, pal: { k: '#06202b', l: '#3f9dbd', g: '#22637c' } },
  chip: { map: CHIP, pal: { k: '#0a1f14', g: '#2fb566', d: '#1a1a2e', l: '#7a7f99', y: '#ffcf33' } },
  packet: { map: PACKET, pal: { k: '#1a0f3c', w: '#ffffff', l: '#ff8a3d' } },
  key: { map: KEY, pal: { k: '#4a2a00', y: '#ffcf33', l: '#fff3a0', o: '#e8951a' } },
  code: { map: CODE, pal: { k: '#0a0418', p: '#19b8d8', w: '#ffffff', d: '#0e6f8a' } },
  star: { map: STAR, pal: { k: '#6b3d00', y: '#ffcf33' } },
  starEmpty: { map: STAR, pal: { k: '#150a22', y: '#3b2b52' } },
  lock: { map: LOCK, pal: { k: '#1a0f2e', g: '#c4c8d8', y: '#ffcf33', o: '#c77d1a' } },
  robotOrange: { map: ROBOT, pal: { k: '#1b1020', g: '#ff9a3d', d: '#b35a14', e: '#7dffcf', r: '#ffe14d' } },
  robotRed: { map: ROBOT, pal: { k: '#1b1020', g: '#e8384f', d: '#94182c', e: '#ffe14d', r: '#ffe14d' } },
  dataBug: { map: BUG, pal: { k: '#1a0a2e', p: '#b45cff', w: '#ffffff', e: '#1a0a2e' } },
  dataBugRed: { map: BUG, pal: { k: '#2e0a14', p: '#ff5a5a', w: '#ffffff', e: '#2e0a14' } },
  ghost: { map: GHOST, pal: { k: '#1b2a4a', p: '#d6ecff', w: '#ffffff', e: '#e8384f' } },
  malware: { map: BUG, pal: { k: '#0a2410', p: '#4cd964', w: '#ffffff', e: '#e8384f' } },
  glitch: { map: GHOST, pal: { k: '#3a2a00', p: '#ffd84d', w: '#ffffff', e: '#1a0a2e' } },
  glitchPink: { map: BUG, pal: { k: '#3a0a24', p: '#ff4f9a', w: '#ffffff', e: '#1a0a2e' } },
  tower: { map: TOWER, pal: { k: '#0b1020', g: '#aab4cc', d: '#5f6b88', c: '#4cd964' } },
  server: { map: SERVER, pal: { k: '#061a24', g: '#5a7894', d: '#2c4359', c: '#7dffcf' } },
  router: { map: ROUTER, pal: { k: '#061a24', g: '#e4ecf5', d: '#9fb0c4', c: '#4cd964' } },
  monitor: { map: MONITOR, pal: { k: '#0b1020', g: '#c4cbe0', b: '#182448', c: '#3de0ff' } },
  crystal: { map: CRYSTAL, pal: { k: '#12062a', l: '#f0eaff', g: '#a894e8', d: '#6d58b8' } },
  wall: { map: WALL, pal: { k: '#15101f', l: '#8a7fa8', g: '#665b85' } },
  gateClosed: { map: GATE, pal: { k: '#0a0418', g: '#6f7388', b: '#1a1030', c: '#7a2038' } },
  gateOpen: { map: GATE, pal: { k: '#0a0418', g: '#ffcf33', b: '#1b97b8', c: '#c9f7ff' } },
  heartEmpty: { map: HEART, pal: { k: '#150a22', r: '#3b2b52', w: '#4a3a63', d: '#2a1d3f' } },
};

function build({ map, pal }) {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const g = c.getContext('2d');
  map.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = pal[row[x]];
      if (color) {
        g.fillStyle = color;
        g.fillRect(x, y, 1, 1);
      }
    }
  });
  return c;
}

// Bosses are written the same way: rectangles for the left half, mirrored to the right.
const GUARDIAN = [
  [3, 3, 13, 10, 'k'], [1, 6, 4, 6, 'k'], [4, 4, 12, 8, 'g'], [2, 7, 3, 4, 'g'], [6, 1, 4, 3, 'k'], [7, 2, 2, 2, 'l'], [6, 5, 4, 2, 'l'], [12, 4, 3, 2, 'l'], [3, 8, 2, 1, 'l'], // leaves
  [6, 12, 10, 17, 'k'], [7, 12, 9, 16, 'b'], [9, 14, 1, 12, 'd'], [13, 22, 1, 6, 'd'], // trunk
  [9, 14, 5, 5, 'k'], [10, 15, 3, 3, 'e'], [11, 16, 1, 1, 'w'], // eyes
  [10, 21, 6, 4, 'k'], [11, 22, 1, 2, 'w'], [14, 22, 1, 2, 'w'], // mouth
  [0, 16, 7, 3, 'k'], [1, 17, 6, 1, 'b'], [0, 12, 3, 5, 'k'], [1, 13, 1, 4, 'b'], // branch arms
  [2, 28, 7, 3, 'k'], [3, 28, 6, 1, 'b'], [10, 29, 4, 2, 'k'], // roots
];
const MEGABOT = [
  [11, 0, 2, 4, 'k'], [11, 0, 2, 2, 'r'], [7, 3, 9, 10, 'k'], [8, 4, 8, 8, 'g'], [8, 4, 8, 1, 'l'], [9, 6, 7, 4, 'd'], [11, 7, 3, 2, 'e'], [10, 11, 6, 1, 'k'], // head
  [0, 11, 8, 8, 'k'], [1, 12, 6, 6, 'y'], [1, 12, 6, 1, 'w'], [2, 15, 4, 1, 'k'], // shoulders
  [5, 13, 11, 12, 'k'], [6, 14, 10, 10, 'g'], [6, 14, 10, 1, 'l'], [11, 16, 5, 5, 'd'], [13, 17, 3, 3, 'e'], [7, 22, 8, 1, 'd'], // body
  [0, 19, 5, 8, 'k'], [1, 20, 3, 6, 'r'], [1, 20, 3, 1, 'w'], // fists
  [4, 25, 10, 6, 'k'], [5, 26, 8, 4, 'd'], [6, 27, 2, 2, 'g'], [10, 27, 2, 2, 'g'], // tracks
];
const OVERLORD = [
  [14, 0, 2, 4, 'k'], [15, 1, 1, 2, 'c'], [6, 2, 3, 4, 'k'], [7, 3, 1, 3, 'c'], [1, 8, 4, 3, 'k'], [2, 9, 3, 1, 'c'], [0, 16, 4, 3, 'k'], [1, 17, 3, 1, 'c'], [2, 24, 4, 3, 'k'], [3, 25, 3, 1, 'c'], // spikes
  [6, 5, 10, 22, 'k'], [4, 8, 4, 16, 'k'], [7, 6, 9, 20, 'g'], [5, 9, 3, 14, 'g'], [8, 7, 5, 2, 'l'], [6, 10, 1, 4, 'l'], // round body
  [7, 11, 7, 6, 'k'], [8, 12, 5, 4, 'e'], [11, 13, 2, 2, 'w'], [6, 9, 5, 2, 'k'], [9, 10, 4, 2, 'k'], // angry eyes
  [14, 17, 2, 2, 'k'], [8, 20, 8, 5, 'k'], [9, 20, 2, 2, 'w'], [12, 20, 2, 2, 'w'], [15, 20, 1, 2, 'w'], [10, 23, 2, 2, 'w'], [13, 23, 2, 2, 'w'], // teeth
  [8, 27, 3, 4, 'k'], [9, 27, 1, 3, 'g'], [13, 27, 3, 5, 'k'], [14, 27, 1, 4, 'g'],
];
const GLITCH = [
  [13, 0, 3, 3, 'k'], [10, 2, 6, 3, 'k'], [7, 5, 9, 3, 'k'], [4, 8, 12, 14, 'k'], [7, 22, 9, 3, 'k'], [10, 25, 6, 3, 'k'], [13, 28, 3, 3, 'k'], // diamond
  [14, 1, 2, 2, 'p'], [11, 3, 5, 2, 'p'], [8, 6, 8, 2, 'c'], [5, 9, 11, 3, 'g'], [5, 12, 11, 3, 'p'], [5, 15, 11, 3, 'g'], [5, 18, 11, 3, 'c'], [8, 22, 8, 2, 'p'], [11, 25, 5, 2, 'c'], [14, 28, 2, 2, 'g'], // broken colour bands
  [7, 10, 6, 5, 'k'], [8, 11, 4, 3, 'w'], [10, 12, 2, 2, 'e'], // eyes
  [13, 14, 3, 5, 'k'], [14, 15, 2, 3, 'e'], [8, 18, 8, 2, 'k'], [9, 18, 1, 1, 'w'], [11, 19, 1, 1, 'w'], [13, 18, 1, 1, 'w'], // core and mouth
  [0, 6, 3, 3, 'k'], [1, 7, 1, 1, 'c'], [1, 13, 2, 2, 'p'], [0, 20, 3, 3, 'k'], [1, 21, 1, 1, 'g'], [3, 26, 3, 3, 'k'], [4, 27, 1, 1, 'p'], [5, 2, 2, 2, 'c'], // flying pieces
];
export const BOSS_DEFS = {
  boss: { rects: BOSS_RECTS, pal: { k: '#12061a', g: '#4a5672', l: '#7a88a8', d: '#1a1030', e: '#ff4f6a', w: '#ffffff', r: '#e8384f', c: '#b45cff' } },
  bossGuardian: { rects: GUARDIAN, pal: { k: '#140a06', g: '#4a7a24', l: '#8fbf3a', b: '#7a4a22', d: '#4f2d12', e: '#ff8a3d', w: '#fff3a0' } },
  bossMegabot: { rects: MEGABOT, pal: { k: '#0b1020', g: '#8f9cc0', l: '#d7dff5', d: '#2b3550', e: '#ff4f6a', y: '#ffcf33', w: '#fff3c0', r: '#e8642a' } },
  bossOverlord: { rects: OVERLORD, pal: { k: '#0c1a08', g: '#3fae4a', l: '#a6ff8a', e: '#ffe14d', w: '#ffffff', c: '#d65cff' } },
  bossGlitch: { rects: GLITCH, pal: { k: '#0a0418', p: '#ff4f9a', c: '#3de0ff', g: '#7b5cff', w: '#ffffff', e: '#ffe14d' } },
};

function buildBoss({ rects, pal }) {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const g = c.getContext('2d');
  for (const [x, y, w, h, color] of rects) {
    g.fillStyle = pal[color];
    g.fillRect(x, y, w, h);
    g.fillRect(32 - x - w, y, w, h);
  }
  return c;
}

export function createSprites() {
  const out = {};
  for (const [name, def] of Object.entries(SPRITE_DEFS)) out[name] = build(def);
  for (const [name, def] of Object.entries(BOSS_DEFS)) out[name] = buildBoss(def);
  return out;
}

// Built once in the browser (skipped when the file is imported by the Node tests).
export const sprites = typeof document !== 'undefined' ? createSprites() : null;
