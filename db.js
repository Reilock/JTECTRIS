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

async function record(winner, loser) {
  if (!pool || !winner || !loser || winner.token === loser.token) return;
  await pool.query(
    `INSERT INTO players (token, name, wins, losses)
     VALUES ($1, $2, 1, 0), ($3, $4, 0, 1)
     ON CONFLICT (token) DO UPDATE SET
       name = EXCLUDED.name,
       wins = players.wins + EXCLUDED.wins,
       losses = players.losses + EXCLUDED.losses`,
    [winner.token, winner.name, loser.token, loser.name]
  );
}

async function top() {
  if (!pool) return [];
  const { rows } = await pool.query(
    'SELECT name, wins, losses FROM players ORDER BY wins DESC, losses ASC LIMIT 10'
  );
  return rows;
}

module.exports = { init, record, top };
