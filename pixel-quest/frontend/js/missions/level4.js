// LEVEL 4 - CYBERSECURITY DUNGEON (very hard): investigate, survive waves, escape. Topic: online safety.
const SAFE = 0;
const PHISHING = 1;

const firewall = (n, spawn) => ({
  kind: 'charge', sprite: 'stationOff', spriteDone: 'stationOn', name: `FIREWALL STATION ${n}`, step: `firewall${n}`, needs: ['phishing'], time: 5, spawn,
  fact: ['FIREWALL: checks network traffic', 'FIREWALL: blocks data that is not allowed', 'All firewalls are on! Hackers stay outside'][n - 1],
});

export default {
  title: 'STOP THE MALWARE INVASION',
  victory: 'THE MALWARE IS GONE!',
  story: 'Malware has taken over a protected facility. Restore its defenses.',
  points: { accepted: 0, phishing: 40, firewall1: 20, firewall2: 20, firewall3: 20, cipher: 40, waves: 50, escape: 40, boss: 150, restore: 20 },
  objectives: [
    { text: 'Meet the Cybersecurity Specialist', steps: ['accepted'] },
    { text: 'Find the fake phishing messages', steps: ['phishing'] },
    { text: 'Charge the firewall stations', steps: ['firewall1', 'firewall2', 'firewall3'] },
    { text: 'Unlock the encrypted vault', steps: ['cipher'] },
    { text: 'Survive three malware waves', steps: ['waves'] },
    { text: 'Escape the security lockdown', steps: ['escape'] },
    { text: 'Defeat the Malware Overlord', steps: ['boss'] },
    { text: 'Restore the security system', steps: ['restore'] },
  ],
  stages: [
    {
      name: 'THE INFECTED LAB',
      map: [
        '#########################',
        '#.....#....K.E....#.....#',
        '#..1..#...........#..2..#',
        '#.....#...........#.....#',
        '#.....##.#######.##.....#',
        '#.......................#',
        '#..o.................o..#',
        '###.####..o...o..####.###',
        '#.......................#',
        '#.......................#',
        '#.####....##.##....####.#',
        '#......#.........#......#',
        '#..o...#..P...I..#...o..#',
        '#......#.........#......#',
        '#......#....S....#......#',
        '##.#####.........#####.##',
        '#...........3...........#',
        '#########################',
      ],
      legend: {
        P: {
          kind: 'npc', sprite: 'specialist', name: 'AGENT CIPHER',
          talk: (m) => {
            if (!m.has('accepted')) {
              return {
                accept: 'accepted',
                lines: ['Shh! I am Agent Cipher, security specialist. MALWARE is software made to cause harm, and it is everywhere!', 'It came in through a fake email. Will you investigate and stop the Malware Overlord?'],
              };
            }
            if (!m.has('phishing')) return { lines: ['Check the inbox next to me. PHISHING messages rush you, promise prizes, or ask for passwords.'] };
            if (!m.hasAll(['firewall1', 'firewall2', 'firewall3'])) return { lines: ['Now switch on 3 firewall stations. Stand next to one until it is charged. The malware will attack you, so use Q!'] };
            if (!m.has('cipher')) return { lines: ['Good! The vault at the top needs a strong password and a decrypted code word. ENCRYPTION hides a message by changing its letters.'] };
            return { lines: ['The vault is open. After this there is no way back. Good luck, agent.'] };
          },
        },
        I: {
          kind: 'use', sprite: 'packet', name: 'EMAIL INBOX', action: 'CHECK', step: 'phishing', needs: ['accepted'],
          blocked: 'A computer full of emails. Talk to Agent Cipher first.',
          puzzle: {
            type: 'sort', title: 'PHISHING INVESTIGATION', task: 'Is the message safe or phishing?', clue: 'Warning signs: hurry, prizes, strange addresses, and questions about passwords.',
            bins: ['SAFE', 'PHISHING'],
            cards: [
              ['From: prize@w1nner-4u.xyz  "You won a phone! Click in 5 minutes!"', PHISHING, 'Prizes, a strange address and a rush: classic phishing.'],
              ['From: your teacher  "Our class starts at 9:00 tomorrow."', SAFE, 'You know the sender, and nobody asks for anything secret.'],
              ['From: support@bannk.help  "Send your password or lose your account!"', PHISHING, 'The name is misspelled, and real companies never ask for your password.'],
              ['From: the library  "Your book is due on Friday."', SAFE, 'A normal reminder without links or secret questions.'],
              ['From: a friend  "LOL is this you in the video?? bit.ly/x7f"', PHISHING, 'Even a friend can be hacked. Ask him before you click a strange link!'],
              ['You asked for a code: "Your login code is 4821. Never share it."', SAFE, 'You asked for it yourself. This second check is two-factor authentication.'],
            ],
            learn: 'Case solved! Phishing is a trick to steal your secrets. Think before you click.',
          },
        },
        1: firewall(1, ['malware', 'worm']),
        2: firewall(2, ['malware', 'phantom']),
        3: firewall(3, ['malware', 'malware', 'phantom']),
        K: {
          kind: 'use', sprite: 'coreOff', spriteDone: 'coreOn', name: 'ENCRYPTED VAULT', action: 'UNLOCK', step: 'cipher', needs: ['firewall1', 'firewall2', 'firewall3'],
          blocked: 'LOCKED. Switch on all three firewall stations first.',
          puzzle: {
            type: 'cipher', title: 'ENCRYPTED VAULT', task: 'Step 1: choose a safe password.', clue: 'A strong password is long and mixes words, numbers and symbols. No names or birthdays!',
            rounds: [{ code: 'NEW PASSWORD: ________', options: ['Rocket!Moon_42_Tiger', 'password123', 'leo2014', 'qwertyuiop'], hint: 'Too easy to guess! Look for a long mix of words, numbers and symbols.', why: '' }],
            word: 'FIREWALL', shift: 4,
            learn: 'Vault open! Encryption scrambles data, and only someone with the key can read it.',
          },
        },
      },
      enemies: ['malware', 'malware', 'phantom', 'worm', 'worm'],
      items: 10,
      needs: ['accepted', 'phishing', 'firewall1', 'firewall2', 'firewall3', 'cipher'],
      goal: [
        ['accepted', 'Talk to Agent Cipher (press E)'], ['phishing', 'Check the email inbox for phishing'],
        ['firewall1', 'Stand next to the firewall station, top left'], ['firewall2', 'Stand next to the firewall station, top right'], ['firewall3', 'Stand next to the firewall station at the bottom'],
        ['cipher', 'Unlock the encrypted vault at the top'],
      ],
    },
    {
      name: 'QUARANTINE ZONE',
      map: [
        '#########################',
        '#..........#E#..........#',
        '#.......................#',
        '#...oo.............oo...#',
        '#...o...............o...#',
        '#.......................#',
        '#.........#...#.........#',
        '#.......................#',
        '#.......................#',
        '#...........S...........#',
        '#.......................#',
        '#.......................#',
        '#.........#...#.........#',
        '#.......................#',
        '#...o...............o...#',
        '#...oo.............oo...#',
        '#.......................#',
        '#########################',
      ],
      legend: {},
      waves: {
        step: 'waves', fact: 'QUARANTINE: antivirus locks dangerous files away',
        list: [['malware', 'malware', 'malware'], ['phantom', 'phantom', 'worm', 'malware'], ['worm', 'worm', 'phantom', 'malware', 'malware']],
      },
      needs: ['waves'],
    },
    {
      name: 'SECURITY LOCKDOWN',
      map: [
        '#########################',
        '#.......=......~.......E#',
        '#.......=......~........#',
        '#.......=......~........#',
        '#...#####################',
        '#...........~......=....#',
        '#...........~......=....#',
        '#...........~......=....#',
        '#####################...#',
        '#.......=.....~.........#',
        '#.......=.....~.........#',
        '#.......=.....~.........#',
        '#...#####################',
        '#...........~.....=.....#',
        '#...........~.....=.....#',
        '#...........~.....=...S.#',
        '#...........~.....=.....#',
        '#########################',
      ],
      legend: {},
      escape: { step: 'escape', time: 40, text: 'LOCKDOWN! Run to the exit! Wait for the lasers to switch off!' },
      enemies: ['worm'],
      needs: [],
    },
    {
      name: 'THRONE OF THE OVERLORD',
      map: [
        '#########################',
        '#...........R...........#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#..1.................2..#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#.......................#',
        '#...........3...........#',
        '#.......................#',
        '#...........S...........#',
        '#########################',
      ],
      legend: {
        1: { kind: 'terminal', id: 't1', sprite: 'station', name: 'ANTIVIRUS STATION', action: 'SCAN' },
        2: { kind: 'terminal', id: 't2', sprite: 'station', name: 'ANTIVIRUS STATION', action: 'SCAN' },
        3: { kind: 'terminal', id: 't3', sprite: 'station', name: 'ANTIVIRUS STATION', action: 'SCAN' },
        R: {
          kind: 'use', sprite: 'coreOff', spriteDone: 'coreOn', name: 'SECURITY SYSTEM', action: 'RESTORE', step: 'restore', needs: ['boss'], win: true,
          blocked: 'INFECTED! The Malware Overlord controls the system.', fact: 'SECURITY RESTORED! Keep your software updated',
        },
      },
      needs: ['boss', 'restore'],
      terminalFact: 'ANTIVIRUS: finds and removes harmful programs',
      goal: [['boss', 'Defeat the Malware Overlord'], ['restore', 'Restore the security system at the top (E)']],
      boss: { id: 'overlord', step: 'boss', needs: [], fact: 'The Overlord is deleted! Now restore the system' },
    },
  ],
};
