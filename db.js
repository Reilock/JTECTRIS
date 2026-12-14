const { Pool } = require('pg');

const url = process.env.DATABASE_URL;
const pool = url ? new Pool({ connectionString: url }) : null;
pool?.on('error', err => console.error('Database:', err.message));

async function init() {
  if (!pool) return console.log('No DATABASE_URL set, leaderboard is off.');
  await pool.query(`CREATE TABLE IF NOT EXISTS players (
    token  TEXT PRIMARY KEY,
    name   TEXT NOT NULL,
    wins   INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0
  )`);
  console.log('Database ready.');
}

async function record(winner, losers) {
  if (!pool) return;
  const rows = losers.filter(p => p.token && p.token !== winner?.token).map(p => [p, 0, 1]);
  if (winner?.token && rows.length) rows.push([winner, 1, 0]);
  for (const [p, wins, lost] of rows) {
    await pool.query(
      `INSERT INTO players (token, name, wins, losses) VALUES ($1, $2, $3, $4)
       ON CONFLICT (token) DO UPDATE SET name = EXCLUDED.name,
         wins = players.wins + EXCLUDED.wins,
         losses = players.losses + EXCLUDED.losses`,
      [p.token, p.name, wins, lost]
    );
  }
}

async function top() {
  if (!pool) return [];
  const { rows } = await pool.query(
    'SELECT name, wins, losses FROM players ORDER BY wins DESC, losses ASC LIMIT 10'
  );
  return rows;
}

module.exports = { init, record, top };
