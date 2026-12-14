/* Online 1v1 add-on. Loads after the game script and overrides a few functions. */
(() => {
  const socket = io();
  const Online = { on: false };
  let myStats = null;

  // Lobby card
  const card = document.createElement('div');
  card.className = 'mode-card';
  card.innerHTML = `
    <div>
      <div class="mode-title">Online 1v1 <span class="mode-tag">Live</span></div>
      <p class="mode-desc">Create a room and send the code to a friend, or enter theirs.</p>
      <input id="player-name" maxlength="16" placeholder="Your name" aria-label="Your name"
        style="width:100%;margin-top:10px;padding:9px;border-radius:8px;border:1px solid var(--border);background:#0f172a;color:#fff;user-select:text;">
      <input id="room-code" maxlength="4" placeholder="Room code" aria-label="Room code"
        style="width:100%;margin-top:10px;padding:9px;border-radius:8px;border:1px solid var(--border);background:#0f172a;color:#fff;text-transform:uppercase;user-select:text;">
      <p class="mode-desc" id="room-status" style="margin-top:8px;color:var(--accent-gold)"></p>
    </div>
    <div style="display:flex;gap:8px">
      <button class="btn-play" id="btn-create">Create room</button>
      <button class="btn-play purple" id="btn-join">Join room</button>
    </div>`;
  document.querySelector('.mode-grid').prepend(card);
  // Leaderboard
  const board = document.createElement('div');
  board.className = 'info-box';
  board.innerHTML = '<h3>🏆 Online leaderboard</h3><ol style="margin:0;padding-left:20px"></ol>';
  document.querySelector('.lobby-footer').append(board);

  async function loadBoard() {
    try {
      const rows = await (await fetch('/leaderboard')).json();
      board.querySelector('ol').replaceChildren(...rows.map(r => {
        const li = document.createElement('li');
        li.textContent = `${r.name}: ${r.wins} wins, ${r.losses} losses`;
        return li;
      }));
    } catch (e) { console.warn('Leaderboard unavailable', e); }
  }
  loadBoard();

  // Each browser gets a private ID so its record follows it
  const token = localStorage.getItem('bb_token') || crypto.randomUUID();
  localStorage.setItem('bb_token', token);
  const nameInput = document.getElementById('player-name');
  nameInput.value = localStorage.getItem('bb_name') || '';
  const profile = () => {
    localStorage.setItem('bb_name', nameInput.value);
    return { token, name: nameInput.value, seconds: Number(document.getElementById('round-time')?.value) || 120 };
  };

  const status = text => (document.getElementById('room-status').textContent = text);
  document.getElementById('btn-create').onclick = () => socket.emit('create', profile());
  document.getElementById('btn-join').onclick = () =>
    socket.emit('join', document.getElementById('room-code').value, profile());

  const rival = () => Match.players[1];

  // Keep the originals
  const localStart = startMatch;
  const localQuit = quitToLobby;
  const localRematch = rematch;
  const localPause = togglePause;
  const localAI = runAIStep;
  const localSend = Match.sendGarbage;
  const localEnd = Match.endMatch;
  const localTopOut = TetrisPlayer.prototype.handleTopOut;

  function leaveRoom() {
    Online.on = false;
    socket.emit('leave');
    status('');
  }

  startMatch = mode => { leaveRoom(); localStart(mode); };
  quitToLobby = () => { if (Online.on) leaveRoom(); localQuit(); loadBoard(); };
  togglePause = () => { if (!Online.on) localPause(); };
  runAIStep = ai => { if (!Online.on) localAI(ai); };

  rematch = () => {
    if (!Online.on) return localRematch();
    socket.emit('rematch');
    document.getElementById('res-rank-box').textContent = 'Waiting for your rival to press Play Again...';
  };

  Match.sendGarbage = function (sender, lines) {
    if (!Online.on) return localSend.call(this, sender, lines);
    if (sender.isHuman) socket.emit('attack', lines);
  };

  // Online matches end only when the server says so
  Match.endMatch = function () {
    if (!Online.on) return localEnd.call(this);
    if (!myStats) return; // local clock hit zero, wait for the server
    Match.players.forEach((p, i) => Object.assign(p, i === 0 ? myStats.me : myStats.them));
    Match.active = true;
    localEnd.call(this);
  };

  TetrisPlayer.prototype.handleTopOut = function () {
    localTopOut.call(this);
    if (Online.on && this.isHuman) socket.emit('ko');
  };

  // Server events
  socket.on('created', code => status(`Your code is ${code}. Waiting for a rival...`));
  socket.on('problem', status);

  socket.on('start', (seconds, names) => {
    status('');
    myStats = null;
    Online.on = true;
    localStart('2p');
    Match.timeLeft = seconds; // the room creator's choice
    const rivalName = Object.entries(names || {}).find(([id]) => id !== socket.id)?.[1] || 'Rival';
    rival().name = rivalName;
    buildOpponentBoards();
    document.querySelector('.opp-header span').textContent = `👤 ${rivalName}`;
    document.getElementById('hud-mode-name').textContent = 'Online 1v1';
  });

  socket.on('state', s => {
    if (!Online.on) return;
    Object.assign(rival(), {
      grid: s.grid, active: s.active, sent: s.sent,
      lines: s.lines, koFreezeTimer: s.freeze
    });
  });

  socket.on('attack', lines => {
    if (!Online.on || !Match.active) return;
    Match.human.pendingGarbage.push({ lines, fromId: rival().id });
    Match.human.lastAttackerId = rival().id;
  });

  function split(stats) {
    const other = Object.keys(stats).find(id => id !== socket.id);
    return { me: stats[socket.id], them: stats[other] };
  }

  socket.on('score', stats => {
    if (!Online.on) return;
    const { me, them } = split(stats);
    Match.human.kos = me.kos;
    rival().kos = them.kos;
  });

  socket.on('end', stats => {
    if (!Online.on) return;
    myStats = split(stats);
    Match.active = true;
    Match.endMatch();
    setTimeout(loadBoard, 1500);
  });

  function abort(message) {
    if (!Online.on) return status(message);
    Online.on = false;
    document.getElementById('result-modal').classList.remove('show');
    localQuit();
    status(message);
  }
  socket.on('left', () => abort('Your rival left the room.'));
  socket.on('disconnect', () => abort('Connection lost. Create or join a room again.'));

  // Send my board 10 times a second
  setInterval(() => {
    if (!Online.on || !Match.active) return;
    const p = Match.human;
    socket.emit('state', {
      grid: p.grid, active: p.active, sent: p.sent,
      lines: p.lines, freeze: p.koFreezeTimer
    });
  }, 100);
})();
