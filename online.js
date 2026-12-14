/* Online 1v1 add-on. Loads after the game script and overrides a few functions. */
(() => {
  const socket = io();
  const Online = { on: false };
  let finalStats = null;

  // Lobby card
  const field = 'style="width:100%;margin-top:10px;padding:9px;border-radius:8px;border:1px solid var(--border);background:#0f172a;color:#fff;user-select:text"';
  const card = document.createElement('div');
  card.className = 'mode-card';
  card.innerHTML = `
    <div>
      <div class="mode-title">Play online <span class="mode-tag">Live</span></div>
      <p class="mode-desc">Create a 1v1 or group room, or join with a friend's code.</p>
      <input id="player-name" maxlength="16" placeholder="Your name" aria-label="Your name" ${field}>
      <input id="room-code" maxlength="4" placeholder="Room code" aria-label="Room code" ${field}>
      <p class="mode-desc" id="room-status" style="margin-top:8px;color:var(--accent-gold)"></p>
    </div>
    <div style="display:grid;gap:8px">
      <button class="btn-play" id="btn-create">Create 1v1</button>
      <button class="btn-play red" id="btn-group">Create group (up to 6)</button>
      <button class="btn-play purple" id="btn-join">Join room</button>
      <button class="btn-play gold" id="btn-begin" style="display:none">Start match</button>
    </div>`;
  document.querySelector('.mode-grid').prepend(card);
  const $ = id => document.getElementById(id);
  $('btn-create').onclick = () => socket.emit('create', { ...profile(), size: 2 });
  $('btn-group').onclick = () => socket.emit('create', { ...profile(), size: 6 });
  $('btn-join').onclick = () => socket.emit('join', $('room-code').value, profile());
  $('btn-begin').onclick = () => socket.emit('begin');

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

  const byNet = id => Match.players.find(p => p.netId === id);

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
    $('btn-begin').style.display = 'none';
    status('');
  }

  startMatch = mode => { leaveRoom(); localStart(mode); };
  quitToLobby = () => { leaveRoom(); localQuit(); loadBoard(); };
  togglePause = () => { if (!Online.on) localPause(); };
  runAIStep = ai => { if (!Online.on) localAI(ai); };

  rematch = () => {
    if (!Online.on) return localRematch();
    socket.emit('rematch');
    $('res-rank-box').textContent = 'Waiting for the others to press Play Again...';
  };

  Match.sendGarbage = function (sender, lines) {
    if (!Online.on) return localSend.call(this, sender, lines);
    if (!sender.isHuman) return;
    let target = this.mode === '6p' ? this.players[this.targetIndex] : this.players[1];
    if (!target || target.finished) target = this.players.find(p => !p.isHuman && !p.finished);
    if (target) socket.emit('attack', target.netId, lines);
  };

  // Online matches end only when the server says so
  Match.endMatch = function () {
    if (!Online.on) return localEnd.call(this);
    if (!finalStats) return; // local clock hit zero, wait for the server
    this.players = this.players.filter(p => finalStats[p.isHuman ? socket.id : p.netId]);
    this.players.forEach(p => Object.assign(p, finalStats[p.isHuman ? socket.id : p.netId]));
    this.active = true;
    localEnd.call(this);
  };

  TetrisPlayer.prototype.handleTopOut = function () {
    const attacker = Online.on && Match.players.find(p => p.id === this.lastAttackerId);
    localTopOut.call(this);
    if (Online.on && this.isHuman) socket.emit('ko', attacker ? attacker.netId : null);
  };

  // Server events
  socket.on('lobby', room => {
    const hosting = room.host === socket.id;
    status(`Code ${room.code}. Players ${room.names.length}/${room.size}: ${room.names.join(', ')}`);
    $('btn-begin').style.display = room.size === 6 && hosting && room.names.length > 1 ? '' : 'none';
  });
  socket.on('problem', status);

  socket.on('start', (seconds, list) => {
    status('');
    $('btn-begin').style.display = 'none';
    finalStats = null;
    Online.on = true;
    const others = list.filter(p => p.id !== socket.id);
    localStart(others.length > 1 ? '6p' : '2p');
    Match.players = Match.players.slice(0, others.length + 1);
    others.forEach((o, i) => Object.assign(Match.players[i + 1], { netId: o.id, name: o.name }));
    Match.timeLeft = seconds;
    buildOpponentBoards();
    oppCanvases.forEach(o => (o.card.querySelector('.opp-header span').textContent = `👤 ${o.player.name}`));
    $('hud-mode-name').textContent = `Online, ${list.length} players`;
  });

  socket.on('state', (from, s) => {
    const p = Online.on && byNet(from);
    if (p) Object.assign(p, { grid: s.grid, active: s.active, sent: s.sent, lines: s.lines, koFreezeTimer: s.freeze });
  });

  socket.on('attack', (from, lines) => {
    const p = Online.on && Match.active && byNet(from);
    if (!p) return;
    Match.human.pendingGarbage.push({ lines, fromId: p.id });
    Match.human.lastAttackerId = p.id;
  });

  socket.on('score', stats => {
    if (!Online.on) return;
    Match.players.forEach(p => {
      const s = stats[p.isHuman ? socket.id : p.netId];
      if (s) p.kos = s.kos;
    });
  });

  socket.on('gone', id => {
    const p = Online.on && byNet(id);
    if (!p) return;
    p.finished = true;
    const card = oppCanvases.find(o => o.player === p)?.card;
    if (card) card.querySelector('.opp-header span').textContent = `${p.name} (left)`;
  });

  socket.on('end', stats => {
    if (!Online.on) return;
    finalStats = stats;
    Match.active = true;
    Match.endMatch();
    setTimeout(loadBoard, 1500);
  });

  socket.on('disconnect', () => {
    $('btn-begin').style.display = 'none';
    if (Online.on) {
      Online.on = false;
      $('result-modal').classList.remove('show');
      localQuit();
    }
    status('Connection lost. Create or join a room again.');
  });

  // Send my board 10 times a second
  setInterval(() => {
    if (!Online.on || !Match.active) return;
    const p = Match.human;
    socket.emit('state', { grid: p.grid, active: p.active, sent: p.sent, lines: p.lines, freeze: p.koFreezeTimer });
  }, 100);
})();
