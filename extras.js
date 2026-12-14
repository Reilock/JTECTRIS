/* Faster controls and adjustable round time. Loaded after the game script. */
(() => {
  const DELAY = 100; // wait before a held key starts sliding (ms)
  const SPEED = 30;  // time between moves while held (ms)
  const timers = {};
  const actions = {
    ArrowLeft: () => Match.human.move(-1, 0),
    ArrowRight: () => Match.human.move(1, 0),
    ArrowDown: () => { if (Match.human.move(0, 1)) Match.gravityTimer = 0; }
  };
  const stop = code => clearTimeout(timers[code]);

  function repeat(code, wait) {
    timers[code] = setTimeout(() => {
      if (!Match.active) return;
      if (!Match.paused) actions[code]();
      repeat(code, SPEED);
    }, wait);
  }

  window.addEventListener('keydown', e => {
    if (!actions[e.code] || !Match.active) return;
    e.preventDefault();
    e.stopImmediatePropagation(); // replaces the game's own arrow handling
    if (e.repeat || Match.paused) return;
    if (e.code === 'ArrowLeft') stop('ArrowRight');
    if (e.code === 'ArrowRight') stop('ArrowLeft');
    stop(e.code);
    actions[e.code]();
    repeat(e.code, e.code === 'ArrowDown' ? SPEED : DELAY);
  }, true);

  window.addEventListener('keyup', e => stop(e.code));
  window.addEventListener('blur', () => Object.keys(actions).forEach(stop));

  // Round time selector
  const badge = document.createElement('div');
  badge.className = 'badge';
  badge.innerHTML = `<span>Time:</span>
    <select id="round-time" style="background:#0f172a;color:#fff;border:none;font-weight:700;cursor:pointer">
      <option value="60">1 min</option>
      <option value="120" selected>2 min</option>
      <option value="180">3 min</option>
      <option value="300">5 min</option>
    </select>`;
  document.querySelector('.profile-bar').prepend(badge);

  const originalStart = startMatch;
  startMatch = mode => {
    originalStart(mode);
    Match.timeLeft = Number(document.getElementById('round-time').value);
  };
})();
