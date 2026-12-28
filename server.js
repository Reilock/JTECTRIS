const express = require('express');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Server } = require('socket.io');
const db = require('./db');
const auth = require('./auth');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const rooms = new Map();
const SCRIPTS = ['extras.js', 'online.js', 'theme.js', 'skins.js', 'account.js', 'lobby.js', 'avatar.js'];

auth.routes(app);

app.get('/', (req, res) => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const tags = ['/socket.io/socket.io.js', ...SCRIPTS.map(f => '/' + f)]
    .map(src => `<script src="${src}"></script>`).join('');
  res.send(html.replace('</body>', tags + '</body>'));
});
SCRIPTS.forEach(f => app.get('/' + f, (req, res) => res.sendFile(path.join(__dirname, f))));
app.get('/leaderboard', async (req, res) => {
  try { res.json(await db.top()); }
  catch (err) { console.error(err.message); res.status(500).json([]); }
});

// Signed-in players are identified by their account, guests by their browser ID
function profile(data, user) {
  const name = String(data?.name || '').replace(/[<>&"']/g, '').trim().slice(0, 16);
  if (user) {
    if (name && name !== user.name) {
      user.name = name;
      db.setName(user.id, name).catch(err => console.error(err.message));
    }
    return { token: user.id, name: user.name };
  }
  const token = String(data?.token || '').slice(0, 40);
  // guests can never pose as an account
  return { token: token.startsWith('g:') ? '' : token, name: name || 'Player' };
}
const save = (winner, losers) => db.record(winner, losers).catch(err => console.error(err.message));

// Tell everyone in a waiting room who is there
function lobby(code) {
  const room = rooms.get(code);
  io.to(code).emit('lobby', {
    code, size: room.size, host: room.players[0],
    names: room.players.map(id => room.profiles[id].name)
  });
}

function startGame(code) {
  const room = rooms.get(code);
  clearTimeout(room.timer);
  room.playing = true;
  room.rematch = new Set();
  room.stats = {};
  room.quitters = [];
  room.players.forEach(id => (room.stats[id] = { kos: 0, sent: 0, lines: 0 }));
  io.to(code).emit('start', room.seconds, room.players.map(id => ({ id, name: room.profiles[id].name })));
  room.timer = setTimeout(() => endGame(code), room.seconds * 1000);
}

// Ranking: KOs, then lines sent, then lines cleared. Quitters are already removed.
function endGame(code) {
  const room = rooms.get(code);
  clearTimeout(room.timer);
  room.playing = false;
  const score = id => room.stats[id];
  const order = [...room.players].sort((a, b) =>
    score(b).kos - score(a).kos || score(b).sent - score(a).sent || score(b).lines - score(a).lines);
  const [first, second] = order;
  const tie = second && ['kos', 'sent', 'lines'].every(k => score(first)[k] === score(second)[k]);
  const winner = tie ? null : room.profiles[first];
  const others = tie ? [] : order.slice(1).map(id => room.profiles[id]);
  save(winner, [...others, ...room.quitters]);
  io.to(code).emit('end', Object.fromEntries(room.players.map(id => [id, score(id)])));
}

io.use(async (socket, next) => {
  try { socket.data.user = await auth.userFrom(socket.request); }
  catch (err) { console.error(err.message); }
  next();
});

io.on('connection', socket => {
  let code = null;
  const current = () => rooms.get(code);

  function leave() {
    const room = current();
    if (!room) return;
    const left = code;
    socket.leave(left);
    code = null;
    room.players = room.players.filter(id => id !== socket.id);
    room.rematch?.delete(socket.id);
    if (!room.players.length) {
      clearTimeout(room.timer);
      return rooms.delete(left);
    }
    io.to(left).emit('gone', socket.id);
    if (room.playing) {
      room.quitters.push(room.profiles[socket.id]); // recorded as a loss when the match ends
      if (room.players.length === 1) endGame(left);
    } else if (!room.stats) lobby(left);
  }

  socket.on('create', data => {
    if (!socket.data.user) return socket.emit('problem', 'Sign in with Google to play.');
    leave();
    do code = Math.random().toString(36).slice(2, 6).toUpperCase();
    while (rooms.has(code));
    rooms.set(code, {
      size: data?.size === 6 ? 6 : 2,
      seconds: Math.min(300, Math.max(60, Number(data?.seconds) || 120)),
      players: [socket.id], profiles: { [socket.id]: profile(data, socket.data.user) }, playing: false
    });
    socket.join(code);
    lobby(code);
  });

  socket.on('join', (wanted, data) => {
    if (!socket.data.user) return socket.emit('problem', 'Sign in with Google to play.');
    const id = String(wanted).trim().toUpperCase();
    if (id === code) return;
    const room = rooms.get(id);
    if (!room || room.stats || room.players.length >= room.size) {
      return socket.emit('problem', 'Room not found, full or already playing.');
    }
    leave();
    code = id;
    room.players.push(socket.id);
    room.profiles[socket.id] = profile(data, socket.data.user);
    socket.join(code);
    if (room.size === 2) startGame(code);
    else lobby(code);
  });

  socket.on('begin', () => {
    const room = current();
    if (room && !room.stats && room.players[0] === socket.id && room.players.length > 1) startGame(code);
  });

  socket.on('state', state => {
    const room = current();
    if (!room?.playing || !state) return;
    const stats = room.stats[socket.id];
    stats.sent = Number(state.sent) || 0;
    stats.lines = Number(state.lines) || 0;
    socket.to(code).emit('state', socket.id, state);
  });

  socket.on('attack', (target, lines) => {
    const n = Math.floor(Number(lines));
    if (current()?.playing && current().players.includes(target) && n > 0 && n <= 20) {
      io.to(target).emit('attack', socket.id, n);
    }
  });

  socket.on('ko', attacker => {
    const room = current();
    if (!room?.playing) return;
    const others = room.players.filter(id => id !== socket.id);
    const credit = others.includes(attacker) ? attacker : others[Math.floor(Math.random() * others.length)];
    if (!credit) return;
    room.stats[credit].kos++;
    io.to(code).emit('score', room.stats);
  });

  socket.on('rematch', () => {
    const room = current();
    if (!room || room.playing) return;
    room.rematch.add(socket.id);
    if (room.players.length > 1 && room.rematch.size === room.players.length) startGame(code);
  });

  socket.on('leave', leave);
  socket.on('disconnect', leave);
});

const PORT = process.env.PORT || 3000;
db.init()
  .catch(err => console.error('Database setup failed:', err.message))
  .finally(() => server.listen(PORT, () => console.log(`Game running at http://localhost:${PORT}`)));
