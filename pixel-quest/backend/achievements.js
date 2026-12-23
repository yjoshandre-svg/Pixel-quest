// Achievements (badges). They are checked against real saved data, so they can never be faked
// by the browser, and players from older versions get the badges they already earned.
const { db } = require('./database');

const world = (level) => (p) => p.levels[level - 1].completed;

const ACHIEVEMENTS = [
  { id: 'forest_hero', name: 'FOREST HERO', text: 'Complete Byte Forest', level: 1, test: world(1) },
  { id: 'city_fixer', name: 'CITY FIXER', text: 'Complete Hardware City', level: 2, test: world(2) },
  { id: 'network_hero', name: 'NETWORK HERO', text: 'Complete Network Kingdom', level: 3, test: world(3) },
  { id: 'cyber_guardian', name: 'CYBER GUARDIAN', text: 'Complete Cybersecurity Dungeon', level: 4, test: world(4) },
  { id: 'code_master', name: 'CODE MASTER', text: 'Complete Code Master Realm', level: 5, test: world(5) },
  { id: 'pixel_legend', name: 'PIXEL LEGEND', text: 'Complete all five worlds', test: (p) => p.completed_levels === 5 },
  { id: 'first_treasure', name: 'FIRST TREASURE', text: 'Collect your first item', test: (p) => p.total_coins >= 1 },
  { id: 'collector', name: 'COLLECTOR', text: 'Collect 50 items', test: (p) => p.total_coins >= 50 },
  { id: 'perfect_student', name: 'PERFECT STUDENT', text: 'Get 3/3 in a quiz', test: (p) => p.levels.some((l) => l.best_quiz === 3) },
  { id: 'untouchable', name: 'UNTOUCHABLE', text: 'Get 3 stars in a world', test: (p) => p.levels.some((l) => l.stars === 3) },
  { id: 'superstar', name: 'SUPERSTAR', text: 'Get all 15 stars', test: (p) => p.total_stars === 15 },
];

const insert = db.prepare('INSERT OR IGNORE INTO achievements (player_id, achievement) VALUES (?, ?)');
const select = db.prepare('SELECT achievement, earned_at FROM achievements WHERE player_id = ?');

// Unlocks everything the player has earned. Returns the full list for the badge screen.
function syncAchievements(playerId, progress) {
  for (const a of ACHIEVEMENTS) if (a.test(progress)) insert.run(playerId, a.id);
  const earned = new Map(select.all(playerId).map((r) => [r.achievement, r.earned_at]));
  return ACHIEVEMENTS.map(({ id, name, text, level }) => ({
    id, name, text, level: level || null, unlocked: earned.has(id), earned_at: earned.get(id) || null,
  }));
}

module.exports = { syncAchievements };
