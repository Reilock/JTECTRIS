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
    '<script src="/socket.io/socket.io.js"></script><script src="/online.js"></script><script src="/theme.js"></script></body>'));
});
app.get('/online.js', (req, res) => res.sendFile(path.join(__dirname, 'online.js')));

app.get('/theme.js', (req, res) => res.sendFile(path.join(__dirname, 'theme.js')));
app.get('/leaderboard', async (req, res) => {
  try { res.json(await db.top()); }
  catch (err) { console.error(err.message); res.status(500).json([]); }
});

function profile(data) {
  const token = String(data?.token || '').slice(0, 40);
  // Names are shown as HTML by the game, so strip markup characters
  const name = String(data?.name || '').replace(/[<>&"']/g, '').trim().slice(0, 16) || 'Player';
  return { token, name };
}

const save = (winner, losers) => db.record(winner, losers).catch(err => console.error(err.message));
const MATCH_MS = Number(process.env.MATCH_MS) || 120000;

const MAX_PLAYERS = 20; // every player receives every board, so very large rooms lag

function lobby(code) {
  const room = rooms.get(code);
  io.to(code).emit('lobby', { code, host: room.players[0],
    players: room.players.map(id => ({ id, name: room.profiles[id].name, ready: room.ready.has(id) })) });
}

// Same order as the results screen: KOs, then lines sent, then lines cleared
function finish(code) {
  const room = rooms.get(code);
  clearTimeout(room.timer);
  room.playing = false;
  const cmp = (a, b) => {
    const x = room.stats[a], y = room.stats[b];
    return y.kos - x.kos || y.sent - x.sent || y.lines - x.lines;
  };
  const [first, ...rest] = [...room.players].sort(cmp);
  if (room.players.length === 1 || cmp(first, rest[0])) {
    save(room.profiles[first], rest.map(id => room.profiles[id]));
  }
  io.to(code).emit('end', room.stats);
  room.ready.clear();
  lobby(code);
}

function startGame(code) {
  const room = rooms.get(code);
  room.playing = true;
  room.ready.clear();
  room.stats = {};
  room.players.forEach(id => (room.stats[id] = { kos: 0, sent: 0, lines: 0 }));
  io.to(code).emit('start', {
    players: room.players.map(id => ({ id, name: room.profiles[id].name })) });
  room.timer = setTimeout(() => finish(code), MATCH_MS);
}

io.on('connection', socket => {
  let code = null;
  const current = () => rooms.get(code);
  const others = () => current().players.filter(id => id !== socket.id);
  const pick = id => (others().includes(id) ? id : others()[Math.floor(Math.random() * others().length)]);

  function leave() {
    const room = current();
    if (room) {
      room.players = others();
      room.ready.delete(socket.id);
      socket.to(code).emit('left', socket.id);
      // Quitting mid-match counts as a loss
      if (room.playing) save(null, [room.profiles[socket.id]]);
      if (!room.players.length) {
        clearTimeout(room.timer);
        rooms.delete(code);
      } else if (room.playing && room.players.length === 1) finish(code);
      else if (!room.playing) lobby(code);
    }
    if (code) socket.leave(code);
    code = null;
  }

  socket.on('create', data => {
    leave();
    do code = Math.random().toString(36).slice(2, 6).toUpperCase();
    while (rooms.has(code));
    rooms.set(code, { players: [socket.id], playing: false, ready: new Set(),
      profiles: { [socket.id]: profile(data) } });
    socket.join(code);
    lobby(code);
  });

  socket.on('join', (wanted, data) => {
    const id = String(wanted).trim().toUpperCase();
    if (id === code) return;
    const room = rooms.get(id);
    if (!room || room.playing || room.players.length >= MAX_PLAYERS) {
      return socket.emit('problem', 'Room not found, full or already playing.');
    }
    leave();
    code = id;
    room.players.push(socket.id);
    room.profiles[socket.id] = profile(data);
    socket.join(code);
    lobby(code);
  });

  socket.on('ready', () => {
    const room = current();
    if (!room || room.playing) return;
    if (!room.ready.delete(socket.id)) room.ready.add(socket.id);
    lobby(code);
  });

  // Only the host can start, once everyone else is ready
  socket.on('begin', () => {
    const room = current();
    if (!room || room.playing || room.players[0] !== socket.id || room.players.length < 2) return;
    if (room.players.slice(1).every(id => room.ready.has(id))) startGame(code);
  });

  socket.on('state', state => {
    const room = current();
    if (!room?.playing || !state) return;
    const stats = room.stats[socket.id];
    stats.sent = Number(state.sent) || 0;
    stats.lines = Number(state.lines) || 0;
    socket.to(code).emit('state', { ...state, id: socket.id });
  });

  socket.on('attack', (lines, target) => {
    const n = Math.floor(Number(lines));
    if (current()?.playing && n > 0 && n <= 20) io.to(pick(target)).emit('attack', n, socket.id);
  });

  socket.on('ko', by => {
    const room = current();
    if (!room?.playing) return;
    room.stats[pick(by)].kos++;
    io.to(code).emit('score', room.stats);
  });

  socket.on('leave', leave);
  socket.on('disconnect', leave);
});

const PORT = process.env.PORT || 3000;
db.init()
  .catch(err => console.error('Database setup failed:', err.message))
  .finally(() => server.listen(PORT, () => console.log(`Game running at http://localhost:${PORT}`)));
