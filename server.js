const express = require('express');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Server } = require('socket.io');
const db = require('./db');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const rooms = new Map();

// Serve your game unchanged, adding the online scripts on the way out
app.get('/', (req, res) => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  res.send(html.replace('</body>',
    '<script src="/socket.io/socket.io.js"></script><script src="/extras.js"></script><script src="/online.js"></script><script src="/theme.js"></script></body>'));
});
app.get('/online.js', (req, res) => res.sendFile(path.join(__dirname, 'online.js')));

app.get('/theme.js', (req, res) => res.sendFile(path.join(__dirname, 'theme.js')));
app.get('/extras.js', (req, res) => res.sendFile(path.join(__dirname, 'extras.js')));
app.get('/leaderboard', async (req, res) => {
  try { res.json(await db.top()); }
  catch (err) { console.error(err.message); res.status(500).json([]); }
});

function profile(data) {
  const token = String(data?.token || '').slice(0, 40);
  const name = String(data?.name || '').replace(/[<>&"']/g, '').trim().slice(0, 16) || 'Player';
  return token ? { token, name } : null;
}

const save = (winner, loser) => db.record(winner, loser).catch(err => console.error(err.message));

// Same order as the results screen: KOs, then lines sent, then lines cleared
function finish(room) {
  const [a, b] = room.players;
  const x = room.stats[a], y = room.stats[b];
  const diff = x.kos - y.kos || x.sent - y.sent || x.lines - y.lines;
  if (diff) save(room.profiles[diff > 0 ? a : b], room.profiles[diff > 0 ? b : a]);
}

function startGame(code) {
  const room = rooms.get(code);
  clearTimeout(room.timer);
  room.playing = true;
  room.rematch = new Set();
  room.stats = {};
  room.players.forEach(id => (room.stats[id] = { kos: 0, sent: 0, lines: 0 }));
  const names = Object.fromEntries(room.players.map(id => [id, room.profiles[id]?.name || 'Player']));
  io.to(code).emit('start', room.seconds, names);
  room.timer = setTimeout(() => {
    room.playing = false;
    finish(room);
    io.to(code).emit('end', room.stats);
  }, room.seconds * 1000);
}

io.on('connection', socket => {
  let code = null;

  const current = () => rooms.get(code);
  const rival = () => current()?.players.find(id => id !== socket.id);

  function leave() {
    const room = current();
    if (room) {
      // Quitting mid-match counts as a loss
      if (room.playing) save(room.profiles[rival()], room.profiles[socket.id]);
      clearTimeout(room.timer);
      socket.to(code).emit('left');
      rooms.delete(code);
    }
    if (code) socket.leave(code);
    code = null;
  }

  socket.on('create', data => {
    leave();
    do code = Math.random().toString(36).slice(2, 6).toUpperCase();
    while (rooms.has(code));
    const seconds = Math.min(300, Math.max(60, Number(data?.seconds) || 120));
    rooms.set(code, { seconds, players: [socket.id], playing: false, profiles: { [socket.id]: profile(data) } });
    socket.join(code);
    socket.emit('created', code);
  });

  socket.on('join', (wanted, data) => {
    const id = String(wanted).trim().toUpperCase();
    if (id === code) return;
    const room = rooms.get(id);
    if (!room || room.players.length !== 1) {
      return socket.emit('problem', 'Room not found or already full. Check the code.');
    }
    leave();
    code = id;
    room.players.push(socket.id);
    room.profiles[socket.id] = profile(data);
    socket.join(code);
    startGame(code);
  });

  socket.on('state', state => {
    const room = current();
    if (!room?.playing || !state) return;
    const stats = room.stats[socket.id];
    stats.sent = Number(state.sent) || 0;
    stats.lines = Number(state.lines) || 0;
    socket.to(code).emit('state', state);
  });

  socket.on('attack', lines => {
    const n = Math.floor(Number(lines));
    if (current()?.playing && n > 0 && n <= 20) socket.to(code).emit('attack', n);
  });

  socket.on('ko', () => {
    const room = current();
    const other = rival();
    if (!room?.playing || !other) return;
    room.stats[other].kos++;
    io.to(code).emit('score', room.stats);
  });

  socket.on('rematch', () => {
    const room = current();
    if (!room || room.playing || room.players.length !== 2) return;
    room.rematch.add(socket.id);
    if (room.rematch.size === 2) startGame(code);
  });

  socket.on('leave', leave);
  socket.on('disconnect', leave);
});

const PORT = process.env.PORT || 3000;
db.init()
  .catch(err => console.error('Database setup failed:', err.message))
  .finally(() => server.listen(PORT, () => console.log(`Game running at http://localhost:${PORT}`)));
