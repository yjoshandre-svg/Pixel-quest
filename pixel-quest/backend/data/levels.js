// Rules the server uses to check results. tests/logic.test.js makes sure they match the
// frontend (levels.js, config.js and missions/), so change both together.
//   goal    most bonus items (coins, chips, ...) that can be collected
//   time    seconds on the timer
//   xp      experience points for completing the level
//   steps   mission steps: { step: [steps that must be done before it] }. All are needed to win.
//   points  points of all mission steps together
const LEVELS = {
  1: {
    name: 'Byte Forest', goal: 10, time: 420, xp: 100, points: 150,
    steps: {
      accepted: [], clue1: ['accepted'], clue2: ['accepted'], creature1: ['clue1', 'clue2'], creature2: ['clue1', 'clue2'],
      runes: ['creature1', 'creature2'], explorer: ['runes'], boss: ['explorer'],
    },
  },
  2: {
    name: 'Hardware City', goal: 12, time: 480, xp: 200, points: 240,
    steps: {
      accepted: [], cpu: ['accepted'], ram: ['accepted'], storage: ['accepted'], identify: ['cpu', 'ram', 'storage'],
      machine1: ['identify'], machine2: ['identify'], machine3: ['identify'], core: ['machine1', 'machine2', 'machine3'],
      boss: ['core'], restore: ['boss'],
    },
  },
  3: {
    name: 'Network Kingdom', goal: 12, time: 480, xp: 300, points: 260,
    steps: {
      accepted: [], node1: ['accepted'], node2: ['accepted'], node3: ['accepted'],
      switches: ['node1', 'node2', 'node3'], boss: ['switches'],
    },
  },
  4: {
    name: 'Cybersecurity Dungeon', goal: 10, time: 600, xp: 400, points: 400,
    steps: {
      accepted: [], phishing: ['accepted'], firewall1: ['phishing'], firewall2: ['phishing'], firewall3: ['phishing'],
      cipher: ['firewall1', 'firewall2', 'firewall3'], waves: ['cipher'], escape: ['waves'], boss: ['escape'], restore: ['boss'],
    },
  },
  5: {
    name: 'Code Master Realm', goal: 15, time: 1200, xp: 1000, points: 760,
    steps: {
      accepted: [], spirit1: ['accepted'], spirit2: ['accepted'], robot: ['spirit1', 'spirit2'],
      hardware: ['robot'], network: ['robot'],
      security: ['hardware', 'network'], types: ['hardware', 'network'], logic: ['hardware', 'network'],
      guards: ['security', 'types', 'logic'], system1: ['guards'], system2: ['guards'], system3: ['guards'],
      final: ['system1', 'system2', 'system3'], boss: ['final'],
    },
  },
};

module.exports = {
  LEVELS,
  LEVEL_COUNT: 5,
  MAX_LIVES: 3,
  POINTS_PER_COIN: 10,
  TIME_BONUS_MAX: 60, // points when no time was used
  MAX_ENEMY_POINTS: 100, // most points per level for defeated enemies
  QUIZ_SIZE: 3, // questions per quiz
  QUIZ_PASS: 2, // correct answers needed to pass
  QUIZ_BONUS: 10, // bonus points per correct answer
  XP_PER_STAR: 20,
};
