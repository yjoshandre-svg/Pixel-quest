// LEVEL 1 - BYTE FOREST (easy): explore, rescue and escort. Topic: hardware, software, input, output.
const HARDWARE = 0;
const SOFTWARE = 1;
const INPUT = 0;
const OUTPUT = 1;

const owl = {
  kind: 'npc', sprite: 'owl', name: 'OAKLEY THE FOREST GUARDIAN',
  talk: (m) => {
    if (!m.has('accepted')) {
      return {
        accept: 'accepted',
        lines: [
          'Hoo-hoo! Welcome to Byte Forest. My brother guards the deep woods, but a strange corruption has changed him!',
          'Our explorer Leo is missing, and two little creatures are trapped. Will you help me rescue them?',
        ],
      };
    }
    if (!m.hasAll(['clue1', 'clue2'])) return { lines: ['Leo left two things behind: his backpack and a note. Look on the left and right side of the forest.'] };
    if (!m.hasAll(['creature1', 'creature2'])) return { lines: ['The cages have computer locks. HARDWARE is what you can touch. SOFTWARE is the programs. INPUT goes in, OUTPUT comes out!'] };
    if (!m.has('runes')) return { lines: ['Three magic stones open the gate. Every computer works in the same order: first INPUT, then PROCESS, then OUTPUT. Walk over them in that order!'] };
    return { lines: ['The gate to the deep woods is open. Be brave, little hero!'] };
  },
};

const rune = (id) => ({
  kind: 'rune', id, solid: false, step: 'runes', needs: ['creature1', 'creature2'],
  blocked: 'The stones are asleep. Rescue the two creatures first',
  hint: 'Wrong stone! Think: what does a computer do first?',
  fact: 'HOW A COMPUTER WORKS: input, then process, then output',
});

export default {
  title: 'RESCUE THE LOST EXPLORER',
  victory: 'THE FOREST IS SAFE!',
  story: 'A corrupted guardian rules the deep woods, and explorer Leo is missing.',
  points: { accepted: 0, clue1: 10, clue2: 10, creature1: 20, creature2: 20, runes: 20, explorer: 10, boss: 60 },
  objectives: [
    { text: 'Meet the Forest Guardian', steps: ['accepted'] },
    { text: 'Find clues about Leo', steps: ['clue1', 'clue2'] },
    { text: 'Rescue the trapped creatures', steps: ['creature1', 'creature2'] },
    { text: 'Walk over the magic stones in order', steps: ['runes'] },
    { text: 'Find Leo the explorer', steps: ['explorer'] },
    { text: 'Defeat the Corrupted Guardian', steps: ['boss'] },
    { text: 'Bring Leo to the forest exit' },
  ],
  stages: [
    {
      name: 'THE WHISPERING WOODS',
      map: [
        '#########################',
        '#a..x....#..E..#....x..c#',
        '#....#...#.....#...#....#',
        '#.o..#...##...##...#..o.#',
        '###.##.............##.###',
        '#......x....2....x......#',
        '#..o......1...3......o..#',
        '#.......................#',
        '#...x....o.....o....x...#',
        '#.......................#',
        '#.####..............###.#',
        '#....#...x......x...#...#',
        '#.b..#..............#.n.#',
        '#....#.....O........#...#',
        '#.x....o..........o.....#',
        '#...........S.......x...#',
        '#..o....x.......x.......#',
        '#########################',
      ],
      legend: {
        O: owl,
        b: {
          kind: 'use', sprite: 'backpack', name: 'LEO\'S BACKPACK', action: 'SEARCH', step: 'clue1', needs: ['accepted'],
          blocked: 'A backpack... Whose is it? Ask the Forest Guardian first.',
          after: ['You found Leo\'s laptop! The keyboard, screen and battery are HARDWARE: parts you can touch.', 'There is mud on it. Leo walked north, into the deep woods!'],
        },
        n: {
          kind: 'use', sprite: 'note', name: 'A TORN NOTE', action: 'READ', step: 'clue2', needs: ['accepted'],
          blocked: 'A torn note... Ask the Forest Guardian about it first.',
          after: ['"My map app shows a gate behind the magic stones. - Leo"', 'An app is SOFTWARE: a program that tells the hardware what to do.'],
        },
        a: {
          kind: 'use', sprite: 'bunny', cage: true, name: 'TRAPPED BUNNY', action: 'FREE', step: 'creature1', needs: ['clue1', 'clue2'], gone: true,
          blocked: 'The cage has a computer lock. Find Leo\'s two clues first. They will help you!',
          puzzle: {
            type: 'sort', title: 'CAGE LOCK 1', task: 'Hardware or software?', clue: 'Hardware is what you can touch. Software is programs and apps.',
            bins: ['HARDWARE', 'SOFTWARE'],
            cards: [
              ['KEYBOARD', HARDWARE, 'You can touch a keyboard, so it is hardware.'],
              ['WEB BROWSER', SOFTWARE, 'A web browser is a program, so it is software.'],
              ['MONITOR', HARDWARE, 'A monitor is a part you can touch: hardware.'],
              ['VIDEO GAME APP', SOFTWARE, 'An app is a program: software.'],
            ],
            learn: 'The lock opens! Hardware is the body of a computer, and software tells it what to do.',
          },
          fact: 'RESCUED! Hardware = parts, software = programs',
        },
        c: {
          kind: 'use', sprite: 'bunny', cage: true, name: 'TRAPPED BUNNY', action: 'FREE', step: 'creature2', needs: ['clue1', 'clue2'], gone: true,
          blocked: 'The cage has a computer lock. Find Leo\'s two clues first. They will help you!',
          puzzle: {
            type: 'sort', title: 'CAGE LOCK 2', task: 'Input or output?', clue: 'Input devices send data INTO the computer. Output devices bring results OUT.',
            bins: ['INPUT', 'OUTPUT'],
            cards: [
              ['MOUSE', INPUT, 'A mouse sends your clicks into the computer: input.'],
              ['SPEAKER', OUTPUT, 'Sound comes out of a speaker: output.'],
              ['MICROPHONE', INPUT, 'A microphone sends your voice into the computer: input.'],
              ['PRINTER', OUTPUT, 'Paper comes out of a printer: output.'],
            ],
            learn: 'Click! Input devices send data in, and output devices bring results out.',
          },
          fact: 'RESCUED! Input goes in, output comes out',
        },
        1: rune('OUTPUT'),
        2: rune('INPUT'),
        3: rune('PROCESS'),
      },
      runes: ['INPUT', 'PROCESS', 'OUTPUT'],
      enemies: ['slime', 'slime', 'slime', 'redSlime', 'redSlime', 'beetle'],
      items: 6,
      needs: ['accepted', 'clue1', 'clue2', 'creature1', 'creature2', 'runes'],
      goal: [
        ['accepted', 'Talk to the Forest Guardian (press E)'], ['clue1', 'Search the backpack on the left side'], ['clue2', 'Read the note on the right side'],
        ['creature1', 'Free the bunny in the top left corner'], ['creature2', 'Free the bunny in the top right corner'],
        ['runes', 'Walk over the stones: INPUT, PROCESS, OUTPUT'],
      ],
    },
    {
      name: 'THE GUARDIAN\'S GROVE',
      map: [
        '#########################',
        '##ooo......#E#......ooo##',
        '#oo...................oo#',
        '#o.....................o#',
        '#...........X...........#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#o.....................o#',
        '#oo.........S.........oo#',
        '##ooo...............ooo##',
        '#########################',
      ],
      legend: {
        X: {
          kind: 'use', sprite: 'explorer', cage: true, name: 'LEO THE EXPLORER', action: 'FREE', step: 'explorer', needs: [], gone: true,
          after: ['Thank you! I am Leo. My computer battery died, and then a huge monster locked me up...', 'Oh no! He is coming back! LOOK OUT!'],
        },
      },
      needs: ['explorer', 'boss'],
      goal: [['explorer', 'Free Leo from the cage (press E)']],
      boss: {
        id: 'guardian', step: 'boss', needs: ['explorer'], fact: 'He is himself again! The corruption is gone',
        after: { name: 'LEO THE EXPLORER', sprite: 'explorer', lines: ['You saved him, and you saved me! I am still a little scared. Can you walk me home? Please do not leave me behind.'] },
      },
    },
    {
      name: 'THE WAY HOME',
      map: [
        '#########################',
        '#...........#.........E.#',
        '#..x........#...........#',
        '#.......x...#....x......#',
        '#...........#......######',
        '#####...#####...........#',
        '#...........#....o......#',
        '#...o.......#...........#',
        '#.......#...#######.....#',
        '#.......#...............#',
        '#..x....#....x.....o....#',
        '#.......#...............#',
        '#.......#########.......#',
        '#...............#..x....#',
        '#....o......x...#.......#',
        '#..S............#...o...#',
        '#.......................#',
        '#########################',
      ],
      legend: {},
      friend: { name: 'Leo', sprite: 'explorer', spriteB: 'explorerB' },
      enemies: ['slime', 'slime', 'redSlime', 'beetle', 'beetle'],
      safe: 230,
      items: 4,
      needs: [],
      exitText: 'Bring Leo to the shining gate in the top right corner!',
    },
  ],
};
