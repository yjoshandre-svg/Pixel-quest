// Express server: serves the game files and the REST API.
const express = require('express');
const path = require('path');
const { db, DB_PATH } = require('./database');
const scoresRouter = require('./routes/scores');
const progressRouter = require('./routes/progress');
const missionsRouter = require('./routes/missions');
const quizRouter = require('./routes/quiz');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10kb' }));

// GET /api/health
app.get('/api/health', (req, res) => {
  try {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok', database: 'connected', time: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ status: 'error', database: 'unavailable' });
  }
});

app.use('/api', scoresRouter);
app.use('/api', progressRouter);
app.use('/api', missionsRouter);
app.use('/api', quizRouter);
app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found.' }));

// Frontend (static files)
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Error handler (bad JSON, unexpected errors)
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`Pixel Quest is running:  http://localhost:${PORT}`);
  console.log(`Database file:           ${DB_PATH}`);
});
