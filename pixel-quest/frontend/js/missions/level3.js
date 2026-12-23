// LEVEL 3 - NETWORK KINGDOM (hard): repair the network, solve the logic switches. Topic: networking.
const node = (n, name, puzzle) => ({
  kind: 'use', sprite: 'nodeBroken', spriteOff: 'nodeOff', spriteDone: 'nodeFixed', cable: true, name, action: 'REPAIR', step: `node${n}`, needs: ['accepted'],
  blocked: 'ERROR! No connection. Talk to the Network Engineer first. He can help you.',
  puzzle: { type: 'connect', title: name, ...puzzle },
});
const lever = (id) => ({ kind: 'switch', id, sprite: 'switchOff', name: `SWITCH ${id}`, action: 'PRESS' });

export default {
  title: 'RESTORE THE LOST NETWORK',
  victory: 'THE NETWORK IS ONLINE!',
  story: 'The nodes of the kingdom are disconnected, and the central server is hostile.',
  points: { accepted: 0, node1: 20, node2: 20, node3: 20, switches: 40, boss: 160 },
  objectives: [
    { text: 'Meet the Network Engineer', steps: ['accepted'] },
    { text: 'Repair the network nodes', steps: ['node1', 'node2', 'node3'] },
    { text: 'Press the switches in the right order', steps: ['switches'] },
    { text: 'Defeat the Corrupted Server', steps: ['boss'] },
    { text: 'Reach the network gateway' },
  ],
  stages: [
    {
      name: 'THE BROKEN NETWORK',
      map: [
        '#########################',
        '#..........#E#..........#',
        '#..o..................o.#',
        '#......A.....B....C.....#',
        '#.......................#',
        '#..x....o.......o....x..#',
        '#.......................#',
        '#.1...####.....####...2.#',
        '#.........x...x.........#',
        '#.......................#',
        '#..o......G...P......o..#',
        '#.......................#',
        '#.....x.....S.....x.....#',
        '#.......................#',
        '#..####...........####..#',
        '#.........o...o.........#',
        '#..x..........3......x..#',
        '#########################',
      ],
      legend: {
        G: {
          kind: 'npc', sprite: 'engineer', name: 'NETWORK ENGINEER',
          talk: (m) => {
            const fixed = ['node1', 'node2', 'node3'].filter((s) => m.has(s)).length;
            if (!m.has('accepted')) {
              return {
                accept: 'accepted',
                lines: ['Hello, explorer! A network is a group of devices that share data. Ours is broken!', 'Three network nodes have lost their connection. Can you repair them so the server works again?'],
              };
            }
            if (fixed < 3) return { lines: [`${fixed} of 3 nodes repaired. Look for the red blinking racks, stand next to one and press E.`] };
            if (!m.has('switches')) return { lines: ['Great repair work! Now the switches have power. Press them in the right order to open the server room. Ping the Robot knows the rules.'] };
            return { lines: ['The server room is open! Be careful: the server is corrupted, and it can summon data monsters.'] };
          },
        },
        P: {
          kind: 'npc', sprite: 'robotFriend', name: 'PING THE ROBOT', id: 'robot',
          talk: (m) => {
            if (m.has('switches')) return { lines: ['Beep! You followed the algorithm perfectly. An algorithm is a list of steps in the right order.'] };
            if (!m.hasAll(['node1', 'node2', 'node3'])) return { lines: ['Beep! I am Ping. I test if devices can reach each other.', 'The switches A, B and C have no power yet. Repair the 3 nodes first, then I will tell you the rules.'] };
            const [x, y, z] = m.order;
            return { lines: ['Beep! Two rules open the door. Think like a programmer!', `RULE 1: IF switch ${x} is ON, THEN you may press switch ${y}. RULE 2: Press switch ${z} only AFTER switch ${y}.`] };
          },
        },
        1: node(1, 'ROUTER NODE', {
          task: 'Connect the home computer to the internet.',
          clue: 'The computer uses a switch. The switch sends data to the router. The router reaches the internet.',
          path: [['COMPUTER', 'monitor'], ['SWITCH', 'router'], ['ROUTER', 'server'], ['INTERNET', 'cloud']], extra: [],
          learn: 'Great job! A router connects different networks and forwards data between them.',
        }),
        2: node(2, 'SWITCH NODE', {
          task: 'Print a photo in the school lab.',
          clue: 'The laptop joins the Wi-Fi first. Wi-Fi is wired to the switch, and the switch to the printer. One device is not needed!',
          path: [['LAPTOP', 'monitor'], ['WI-FI', 'router'], ['SWITCH', 'server'], ['PRINTER', 'printer']], extra: [['INTERNET', 'cloud']],
          learn: 'Well done! A switch connects devices in the same local network (LAN). Printing here needs no internet.',
        }),
        3: node(3, 'SERVER NODE', {
          task: 'Open a website on the WAN.',
          clue: 'Your computer asks DNS for the IP address. Then the router sends the request to the web server. Do not connect the virus!',
          path: [['COMPUTER', 'monitor'], ['DNS', 'tower'], ['ROUTER', 'router'], ['WEB SERVER', 'server']], extra: [['VIRUS', 'malware'], ['PRINTER', 'printer']],
          learn: 'Excellent! DNS turns a website name into an IP address, and a server sends the page back to you.',
        }),
        A: lever('A'),
        B: lever('B'),
        C: lever('C'),
      },
      switches: ['A', 'B', 'C'],
      switchStep: 'switches',
      switchNeeds: ['node1', 'node2', 'node3'],
      switchBlocked: 'This switch has no power. Repair all 3 network nodes first.',
      switchFact: 'ALGORITHM: a list of steps in the right order',
      enemies: ['dataBug', 'dataBug', 'dataBug', 'dataRed', 'dataRed', 'wraith', 'wraith'],
      items: 12,
      needs: ['accepted', 'node1', 'node2', 'node3', 'switches'],
      goal: [
        ['accepted', 'Talk to the Network Engineer (press E)'], ['node1', 'Repair the red node on the left side'], ['node2', 'Repair the red node on the right side'], ['node3', 'Repair the red node at the bottom'],
        ['switches', 'Ask Ping for the rules, then press A, B and C in order'],
      ],
    },
    {
      name: 'THE SERVER ROOM',
      map: [
        '#########################',
        '#o.........#E#.........o#',
        '#.......................#',
        '#.......................#',
        '#..1.................2..#',
        '#.......................#',
        '#.......................#',
        '#o.....................o#',
        '#.......................#',
        '#.......................#',
        '#o.....................o#',
        '#.......................#',
        '#.......................#',
        '#..3.................4..#',
        '#.......................#',
        '#.......................#',
        '#o..........S..........o#',
        '#########################',
      ],
      legend: {
        1: { kind: 'terminal', id: 't1', name: 'NETWORK TERMINAL', action: 'RESTART' },
        2: { kind: 'terminal', id: 't2', name: 'NETWORK TERMINAL', action: 'RESTART' },
        3: { kind: 'terminal', id: 't3', name: 'NETWORK TERMINAL', action: 'RESTART' },
        4: { kind: 'terminal', id: 't4', name: 'NETWORK TERMINAL', action: 'RESTART' },
      },
      needs: ['boss'],
      terminalFact: 'TROUBLESHOOTING: a restart can fix many problems',
      exitText: 'The gateway is open! Go to the top!',
      boss: { id: 'server', step: 'boss', needs: [], fact: 'SERVER FIXED: servers give data to many devices' },
    },
  ],
};
