// Talks to the Express backend (REST API). All errors become readable messages.

const NAME_RE = /^[A-Za-z0-9 _-]{1,12}$/;

// Returns an error message, or '' when the username is valid.
export function validateUsername(name) {
  if (!name || !name.trim()) return 'Please enter a username.';
  if (!NAME_RE.test(name.trim())) return 'Use 1-12 letters, numbers, spaces, - or _ only.';
  return '';
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(path, {
      ...options,
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
    });
    let data = null;
    try {
      data = await res.json();
    } catch (e) {
      /* response had no JSON body */
    }
    if (!res.ok) throw new Error((data && data.error) || `Server error (${res.status}).`);
    return data;
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('The server took too long to respond.');
    if (err instanceof TypeError) throw new Error('Cannot reach the server. Is it running? (npm start)');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const checkHealth = () => request('/api/health');

export async function fetchLeaderboard() {
  const data = await request('/api/leaderboard');
  return data.leaderboard || [];
}

export function submitScore({ username, score, coins, level = 1, won = false, lives = 0 }) {
  const nameError = validateUsername(username);
  if (nameError) return Promise.reject(new Error(nameError));
  if (!Number.isInteger(score) || score < 0 || !Number.isInteger(coins) || coins < 0) {
    return Promise.reject(new Error('Invalid score.'));
  }
  return request('/api/scores', {
    method: 'POST',
    body: JSON.stringify({ username: username.trim(), score, coins_collected: coins, level, won, lives }),
  });
}

const post = (path, body) => request(path, { method: 'POST', body: JSON.stringify(body) });

// Player progress (creates the player the first time)
export const loadPlayer = (username) => post('/api/players', { username });

// Mission checkpoint: every step that is done so far
export const saveMission = (username, level, steps) => post('/api/missions', { username, level, steps });

// Quizzes
export const fetchQuiz = (level) => request(`/api/quiz/${level}`);
export const checkAnswer = (id, choice) => post('/api/quiz/check', { id, choice });
export const submitQuiz = (username, level, answers) => post('/api/quiz/submit', { username, level, answers });
