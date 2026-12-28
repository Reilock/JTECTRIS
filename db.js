const crypto = require('crypto');
const { Pool } = require('pg');

const url = process.env.DATABASE_URL;
const pool = url ? new Pool({ connectionString: url }) : null;
pool?.on('error', err => console.error('Database:', err.message));

// Only a hash of each login is stored
const hash = value => crypto.createHash('sha256').update(value).digest('hex');

async function init() {
  if (!pool) return console.log('No DATABASE_URL set, leaderboard and accounts are off.');
  await pool.query(`CREATE TABLE IF NOT EXISTS players (
    token  TEXT PRIMARY KEY,
    name   TEXT NOT NULL,
    wins   INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS accounts (
    id   TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    skin TEXT
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS sessions (
    hash    TEXT PRIMARY KEY,
    account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    expires TIMESTAMPTZ NOT NULL
  )`);
  await pool.query('ALTER TABLE accounts ADD COLUMN IF NOT EXISTS avatar TEXT');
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

// Creates the account on first sign-in and returns a new login token
async function signIn(id, guest) {
  const name = 'Player' + crypto.randomInt(1000, 10000);
  const made = await pool.query(
    'INSERT INTO accounts (id, name) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [id, name]);
  // A new account takes over this browser's guest record
  if (made.rowCount && guest && !guest.startsWith('g:')) {
    const moved = await pool.query(
      'UPDATE players SET token = $1 WHERE token = $2 RETURNING name', [id, guest]);
    if (moved.rows[0]) {
      await pool.query('UPDATE accounts SET name = $2 WHERE id = $1', [id, moved.rows[0].name]);
    }
  }
  const login = crypto.randomBytes(32).toString('hex');
  await pool.query('DELETE FROM sessions WHERE expires < now()');
  await pool.query(
    `INSERT INTO sessions (hash, account, expires) VALUES ($1, $2, now() + interval '30 days')`,
    [hash(login), id]);
  return login;
}

async function userFor(login) {
  if (!pool || !login) return null;
  const { rows } = await pool.query(
    `SELECT a.id, a.name, a.skin, a.avatar FROM sessions s JOIN accounts a ON a.id = s.account
     WHERE s.hash = $1 AND s.expires > now()`, [hash(login)]);
  return rows[0] || null;
}

const signOut = login => pool?.query('DELETE FROM sessions WHERE hash = $1', [hash(login)]);
const setName = (id, name) => pool.query('UPDATE accounts SET name = $2 WHERE id = $1', [id, name]);
const setSkin = (id, skin) => pool.query('UPDATE accounts SET skin = $2 WHERE id = $1', [id, skin]);
const setAvatar = (id, avatar) => pool.query('UPDATE accounts SET avatar = $2 WHERE id = $1', [id, avatar]);

module.exports = { setAvatar, init, record, top, signIn, userFor, signOut, setName, setSkin, enabled: !!pool };
