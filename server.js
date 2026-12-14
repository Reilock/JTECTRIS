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

const save = (winner, loser) => {
  if (winner && loser) db.record(winner, loser).catch(err => console.error(err.message));
};

// Same order as the results screen: KOs, then lines sent, then lines cleared
const compare = (x, y) => y.kos - x.kos || y.sent - x.sent || y.lines - x.lines;

function endGame(code) {
  const room = rooms.get(code);
  if (!room?.playing) return;
  clearTimeout(room.timer);
  room.playing = false;
  io.to(code).emit('end', room.stats);
}

// Leaderboard: 1st place gets the win, 2nd place gets the loss
function timeUp(code) {
  const room = rooms.get(code);
  if (!room?.playing) return;
  const [first, second] = [...room.players].sort((a, b) => compare(room.stats[a], room.stats[b]));
  if (second && compare(room.stats[first], room.stats[second])) {
    save(room.profiles[first], room.profiles[second]);
  }
  endGame(code);
}

function sendLobby(code) {
  const room = rooms.get(code);
  io.to(code).emit('lobby', {
    code,
    size: room.size,
    host: room.players[0],
    names: room.players.map(id => room.profiles[id]?.name || 'Player')
  });
}

function startGame(code) {
  const room = rooms.get(code);
  clearTimeout(room.timer);
  room.playing = true;
  room.rematch = new Set();
  room.stats = {};
  room.players.forEach(id => (room.stats[id] = { kos: 0, sent: 0, lines: 0 }));
  const players = room.players.map(id => ({ id, name: room.profiles[id]?.name || 'Player' }));
  io.to(code).emit('start', room.seconds, players);
  room.timer = setTimeout(() => timeUp(code), room.seconds * 1000);
}

function startRematchIfReady(code) {
  const room = rooms.get(code);
  if (!room.playing && room.players.length >= 2 && room.players.every(id => room.rematch.has(id))) {
    startGame(code);
  }
}

io.on('connection', socket => {
  let code = null;

  const current = () => rooms.get(code);

  function leave() {
    const room = current();
    if (room) {
      const leaverProfile = room.profiles[socket.id];
      room.players = room.players.filter(id => id !== socket.id);
      delete room.profiles[socket.id];
      socket.leave(code);

      if (!room.players.length) {
        clearTimeout(room.timer);
        rooms.delete(code);
      } else {
        io.to(code).emit('gone', socket.id);
        if (room.playing) {
          delete room.stats[socket.id];
          // Last one standing wins
          if (room.players.length === 1) {
            save(room.profiles[room.players[0]], leaverProfile);
            endGame(code);
          }
        } else {
          sendLobby(code);
          if (room.rematch?.size) startRematchIfReady(code);
        }
      }
    }
    code = null;
  }

  socket.on('create', data => {
    leave();
    do code = Math.random().toString(36).slice(2, 6).toUpperCase();
    while (rooms.has(code));
    const seconds = Math.min(300, Math.max(60, Number(data?.seconds) || 120));
    const size = data?.size === 6 ? 6 : 2;
    rooms.set(code, {
      seconds, size, players: [socket.id], playing: false,
      profiles: { [socket.id]: profile(data) }
    });
    socket.join(code);
    sendLobby(code);
  });

  socket.on('join', (wanted, data) => {
    const id = String(wanted).trim().toUpperCase();
    if (id === code) return;
    const room = rooms.get(id);
    if (!room || room.playing || room.players.length >= room.size) {
      return socket.emit('problem', 'Room not found, full, or already playing. Check the code.');
    }
    leave();
    code = id;
    room.players.push(socket.id);
    room.profiles[socket.id] = profile(data);
    socket.join(code);
    sendLobby(code);
    if (room.players.length === room.size) startGame(code);
  });

  // The host can start a 6P room before it is full
  socket.on('begin', () => {
    const room = current();
    if (room && !room.playing && room.players[0] === socket.id && room.players.length >= 2) {
      startGame(code);
    }
  });

  socket.on('state', state => {
    const room = current();
    if (!room?.playing || !state) return;
    const stats = room.stats[socket.id];
    stats.sent = Number(state.sent) || 0;
    stats.lines = Number(state.lines) || 0;
    socket.to(code).emit('state', socket.id, state);
  });

  socket.on('attack', (targetId, lines) => {
    const room = current();
    const n = Math.floor(Number(lines));
    if (!room?.playing || !(n > 0 && n <= 20)) return;
    if (targetId !== socket.id && room.players.includes(targetId)) {
      io.to(targetId).emit('attack', socket.id, n);
    }
  });

  socket.on('ko', attackerId => {
    const room = current();
    if (!room?.playing) return;
    const others = room.players.filter(id => id !== socket.id);
    if (!others.length) return;
    // Credit the last attacker, or a random rival after a self top-out
    const scorer = others.includes(attackerId) ? attackerId : others[Math.floor(Math.random() * others.length)];
    room.stats[scorer].kos++;
    io.to(code).emit('score', room.stats);
  });

  socket.on('rematch', () => {
    const room = current();
    if (!room || room.playing) return;
    room.rematch.add(socket.id);
    startRematchIfReady(code);
  });

  socket.on('leave', leave);
  socket.on('disconnect', leave);
});

const PORT = process.env.PORT || 3000;
db.init()
  .catch(err => console.error('Database setup failed:', err.message))
  .finally(() => server.listen(PORT, () => console.log(`Game running at http://localhost:${PORT}`)));
