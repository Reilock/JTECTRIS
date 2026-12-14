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
      <div class="mode-title">Play with friends <span class="mode-tag">Live</span></div>
      <p class="mode-desc">Create a room with the 2P or 6P button, or enter a friend's code.</p>
      <input id="player-name" maxlength="16" placeholder="Your name" aria-label="Your name"
        style="width:100%;margin-top:10px;padding:9px;border-radius:8px;border:1px solid var(--border);background:#0f172a;color:#fff;user-select:text;">
      <input id="room-code" maxlength="4" placeholder="Room code" aria-label="Room code"
        style="width:100%;margin-top:10px;padding:9px;border-radius:8px;border:1px solid var(--border);background:#0f172a;color:#fff;text-transform:uppercase;user-select:text;">
      <p class="mode-desc" id="room-status" style="margin-top:8px;color:var(--accent-gold)"></p>
    </div>
    <div style="display:flex;gap:8px">
      <button class="btn-play" id="btn-begin" style="display:none">Start match</button>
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
  const token = localStorage.getItem('bb_token') ||
    (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));
  localStorage.setItem('bb_token', token);
  const nameInput = document.getElementById('player-name');
  nameInput.value = localStorage.getItem('bb_name') || '';
  const profile = () => {
    localStorage.setItem('bb_name', nameInput.value);
    return { token, name: nameInput.value };
  };

  const status = text => (document.getElementById('room-status').textContent = text);
  const beginButton = document.getElementById('btn-begin');
  beginButton.onclick = () => socket.emit('begin');
  document.getElementById('btn-join').onclick = () =>
    socket.emit('join', document.getElementById('room-code').value, profile());
  document.querySelector('[onclick="startMatch(\'2p\')"]').textContent = 'Create 2P room';
  document.querySelector('[onclick="startMatch(\'6p\')"]').textContent = 'Create 6P room';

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
    beginButton.style.display = 'none';
    status('');
  }

  startMatch = mode => {
    leaveRoom();
    if (mode !== '2p' && mode !== '6p') return localStart(mode);
    socket.emit('create', profile(), mode === '6p' ? 6 : 2);
    card.scrollIntoView({ behavior: 'smooth' });
  };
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
    if (sender.isHuman) socket.emit('attack', lines, this.mode === '6p' ? this.players[this.targetIndex]?.id : null);
  };

  // Online matches end only when the server says so
  Match.endMatch = function () {
    if (!Online.on) return localEnd.call(this);
    if (!myStats) return; // local clock hit zero, wait for the server
    this.players.forEach(p => Object.assign(p, myStats[p.id]));
    this.active = true;
    localEnd.call(this);
  };

  TetrisPlayer.prototype.handleTopOut = function () {
    const by = this.lastAttackerId;
    localTopOut.call(this);
    if (Online.on && this.isHuman) socket.emit('ko', by);
  };

  // Server events
  socket.on('lobby', room => {
    status(`Code ${room.code}. ${room.names.length}/${room.size} players: ${room.names.join(', ')}`);
    beginButton.style.display =
      room.size === 6 && room.host === socket.id && room.names.length > 1 ? '' : 'none';
  });
  socket.on('problem', status);

  const find = id => Match.players.find(p => p.id === id);
  function drawBoards() {
    buildOpponentBoards();
    document.querySelectorAll('.opp-header > span:first-child')
      .forEach((el, i) => (el.textContent = '👤 ' + Match.players[i + 1].name));
  }

  socket.on('start', ({ size, players }) => {
    status('');
    beginButton.style.display = 'none';
    myStats = null;
    Online.on = true;
    localStart(size === 6 ? '6p' : '2p');
    Match.human.id = socket.id;
    const rivals = players.filter(p => p.id !== socket.id);
    Match.players = [Match.human, ...rivals.map((r, i) =>
      Object.assign(Match.players[i + 1], { id: r.id, name: r.name, active: null }))];
    drawBoards();
    document.getElementById('hud-mode-name').textContent = `Online ${size}P Battle`;
  });

  socket.on('state', s => {
    const p = Online.on && find(s.id);
    if (!p || (s.active && !SHAPES[s.active.type])) return;
    Object.assign(p, { grid: s.grid, active: s.active, sent: s.sent, lines: s.lines, koFreezeTimer: s.freeze });
  });

  socket.on('attack', (lines, fromId) => {
    if (!Online.on || !Match.active) return;
    Match.human.pendingGarbage.push({ lines, fromId });
    Match.human.lastAttackerId = fromId;
  });

  socket.on('score', stats => {
    if (Online.on) Match.players.forEach(p => (p.kos = stats[p.id]?.kos ?? p.kos));
  });

  socket.on('end', stats => {
    if (!Online.on) return;
    myStats = stats;
    Match.active = true;
    Match.endMatch();
    setTimeout(loadBoard, 1500);
  });

  socket.on('left', id => {
    if (!Online.on || !find(id)) return;
    Match.players = Match.players.filter(p => p.id !== id);
    Match.targetIndex = 1;
    drawBoards();
  });

  socket.on('disconnect', () => {
    if (!Online.on) return status('Connection lost. Create or join a room again.');
    Online.on = false;
    document.getElementById('result-modal').classList.remove('show');
    localQuit();
    status('Connection lost. Create or join a room again.');
  });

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
