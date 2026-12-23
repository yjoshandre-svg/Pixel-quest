// LEVEL 2 - HARDWARE CITY (normal): find parts, identify them, repair machines. Moving conveyor belts.
const machine = (n, name, code, options, hint, why) => ({
  kind: 'use', sprite: 'machineBad', spriteDone: 'machineGood', name, action: 'REPAIR', step: `machine${n}`, needs: ['identify'],
  blocked: 'This machine is broken. First give the main computer its parts at the workbench.',
  puzzle: {
    type: 'repair', title: name, task: 'Troubleshooting: find the fault, then repair it.', clue: 'Read what is wrong. Which repair fits the problem?',
    fault: { code, options, hint, why },
    hits: 2,
    learn: `Repaired! ${why}`,
  },
});

const part = (step, sprite, name, text) => ({
  kind: 'use', sprite, name, action: 'TAKE', step, needs: ['accepted'], gone: true, glow: true,
  blocked: 'A computer part! Talk to the Computer Technician first.', after: [text],
});

export default {
  title: 'SAVE THE CITY\'S MAIN COMPUTER',
  victory: 'HARDWARE CITY IS ONLINE!',
  story: 'The main computer has lost its parts, and the robots have gone wild.',
  points: { accepted: 0, cpu: 10, ram: 10, storage: 10, identify: 30, machine1: 20, machine2: 20, machine3: 20, core: 20, boss: 80, restore: 20 },
  objectives: [
    { text: 'Meet the Computer Technician', steps: ['accepted'] },
    { text: 'Find the CPU, RAM and storage', steps: ['cpu', 'ram', 'storage'] },
    { text: 'Put the parts in the right place', steps: ['identify'] },
    { text: 'Repair the broken machines', steps: ['machine1', 'machine2', 'machine3'] },
    { text: 'Activate the central computer', steps: ['core'] },
    { text: 'Defeat the Mega Robot', steps: ['boss'] },
    { text: 'Restore the main system', steps: ['restore'] },
  ],
  stages: [
    {
      name: 'DOWNTOWN',
      map: [
        '#########################',
        '#c..#......C.E......#..r#',
        '#...#...............#...#',
        '#...#..o.........o..#...#',
        '#.....................x.#',
        '#>>>>>>>>>>>>>>>>>>>>>>>#',
        '#.......................#',
        '#..x...1....x....2...x..#',
        '#.......................#',
        '####..####.....####..####',
        '#.......................#',
        '#..o......T...W......o..#',
        '#.......................#',
        '#<<<<<<<<<<<<<<<<<<<<<<<#',
        '#.......................#',
        '#..x...o....S....o...x..#',
        '#s.........x.x.........3#',
        '#########################',
      ],
      legend: {
        T: {
          kind: 'npc', sprite: 'technician', name: 'TESSA THE TECHNICIAN',
          talk: (m) => {
            if (!m.has('accepted')) {
              return {
                accept: 'accepted',
                lines: ['Hi! I am Tessa. The main computer of Hardware City is broken, and all robots went crazy!', 'Three parts are missing: the CPU, the RAM and the storage drive. Can you find them and help me repair the city?'],
              };
            }
            if (!m.hasAll(['cpu', 'ram', 'storage'])) return { lines: ['The parts glow. Look in the corners of the city. Careful: the conveyor belts push you!'] };
            if (!m.has('identify')) return { lines: ['You have all parts! Go to the workbench next to me and put each one in the right place.'] };
            if (!m.hasAll(['machine1', 'machine2', 'machine3'])) return { lines: ['Now repair the three red machines. Good technicians do not guess: they read the problem first. That is called TROUBLESHOOTING.'] };
            if (!m.has('core')) return { lines: ['Everything is ready! Activate the central computer at the top.'] };
            return { lines: ['The gate is open... but I hear heavy footsteps. Something BIG is in there!'] };
          },
        },
        c: part('cpu', 'chip', 'CPU', 'You found the CPU! It is the brain of the computer: it carries out every instruction.'),
        r: part('ram', 'ram', 'RAM', 'You found the RAM! It holds the data the computer uses right now. It forgets everything without power.'),
        s: part('storage', 'ssd', 'STORAGE DRIVE', 'You found the storage drive! It keeps files safe, even when the power is off.'),
        W: {
          kind: 'use', sprite: 'board', spriteDone: 'boardDone', name: 'WORKBENCH', action: 'BUILD', step: 'identify', needs: ['cpu', 'ram', 'storage'],
          blocked: 'A MOTHERBOARD: it connects all computer parts. The CPU, RAM and storage are still missing.',
          puzzle: {
            type: 'match', title: 'BUILD THE COMPUTER', task: 'What does each part do?', clue: 'Remember what you learned when you found the parts.',
            pairs: [
              ['CPU', 'Brain: carries out instructions', 'chip'],
              ['RAM', 'Short-term memory for open apps', 'ram'],
              ['STORAGE', 'Keeps files without power', 'ssd'],
              ['MOTHERBOARD', 'Connects all the parts', 'board'],
            ],
            learn: 'It fits! The motherboard connects the CPU, RAM and storage so they can work together.',
          },
        },
        1: machine(1, 'TRAFFIC COMPUTER', 'PROBLEM: The computer is on,\nbut the screen stays black.', ['Check the monitor cable', 'Buy a new keyboard', 'Turn up the volume'], 'The keyboard and the volume do not make a picture. Which part shows the picture?', 'No picture? Always check the monitor cable first.'),
        2: machine(2, 'FACTORY COMPUTER', 'PROBLEM: It is very hot and\nturns off after five minutes.', ['Clean the cooling fan', 'Delete a photo', 'Change the wallpaper'], 'Heat is the problem. What keeps a computer cool?', 'A dusty fan cannot cool the CPU, so the computer turns itself off.'),
        3: machine(3, 'TRAIN COMPUTER', 'PROBLEM: It gets very slow\nwhen many programs are open.', ['Add more RAM', 'Use a longer power cable', 'Clean the mouse'], 'Open programs need short-term memory. Which part is that?', 'Every open program needs RAM. More RAM means more room to work.'),
        C: {
          kind: 'use', sprite: 'coreOff', spriteDone: 'coreOn', name: 'CENTRAL COMPUTER', action: 'POWER ON', step: 'core', needs: ['machine1', 'machine2', 'machine3'],
          blocked: 'NO POWER. Three machines must be repaired first.',
          after: ['SYSTEM START... CPU: OK. RAM: OK. STORAGE: OK.', 'WARNING! MEGA ROBOT IS BLOCKING THE MAIN SYSTEM!'],
        },
      },
      enemies: ['robot', 'robot', 'drone', 'drone', 'guard', 'guard'],
      items: 12,
      needs: ['accepted', 'cpu', 'ram', 'storage', 'identify', 'machine1', 'machine2', 'machine3', 'core'],
      goal: [
        ['accepted', 'Talk to Tessa the Technician (press E)'], ['cpu', 'Find the CPU (top left corner)'], ['ram', 'Find the RAM (top right corner)'], ['storage', 'Find the storage drive (bottom left)'],
        ['identify', 'Build the computer at the workbench'], ['machine1', 'Repair the red machine on the left'], ['machine2', 'Repair the red machine on the right'], ['machine3', 'Repair the red machine in the bottom right corner'],
        ['core', 'Activate the central computer at the top'],
      ],
    },
    {
      name: 'THE ROBOT FACTORY',
      map: [
        '#########################',
        '#...........M...........#',
        '#.......................#',
        '#.......................#',
        '#..1.................2..#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#vv...................^^#',
        '#vv...................^^#',
        '#vv...................^^#',
        '#.......................#',
        '#.......................#',
        '#...........3...........#',
        '#.......................#',
        '#.......................#',
        '#...........S...........#',
        '#########################',
      ],
      legend: {
        1: { kind: 'terminal', id: 't1', name: 'REPAIR TERMINAL', action: 'USE' },
        2: { kind: 'terminal', id: 't2', name: 'REPAIR TERMINAL', action: 'USE' },
        3: { kind: 'terminal', id: 't3', name: 'REPAIR TERMINAL', action: 'USE' },
        M: {
          kind: 'use', sprite: 'coreOff', spriteDone: 'coreOn', name: 'MAIN SYSTEM', action: 'RESTORE', step: 'restore', needs: ['boss'], win: true,
          blocked: 'ACCESS DENIED while the Mega Robot is here!', fact: 'MAIN SYSTEM RESTORED! All robots are friendly again',
        },
      },
      needs: ['boss', 'restore'],
      terminalFact: 'TROUBLESHOOTING: turn it off and on again!',
      goal: [['boss', 'Defeat the Mega Robot'], ['restore', 'Restore the main system at the top (E)']],
      boss: { id: 'megabot', step: 'boss', needs: [], fact: 'The Mega Robot is fixed! Now restore the main system' },
    },
  ],
};
