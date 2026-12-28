/* Block skins and line-clear effects. Must load after theme.js. */
(() => {
  const candy = drawCell; // the look from theme.js

  // To add a skin, add one entry here: (ctx, x, y, size, color) => { draw one block }
  const skins = {
    Candy: null,
    Bubble: (ctx, x, y, s, color) => {
      const pill = (px, py, w, h, r) => {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(px, py, w, h, r);
        else ctx.rect(px, py, w, h);
        ctx.fill();
      };
      ctx.fillStyle = color; // puffy square body
      pill(x + 0.5, y + 0.5, s - 1, s - 1, s * 0.3);
      // soft light in the middle, darker toward the edges
      const puff = ctx.createRadialGradient(x + s * 0.4, y + s * 0.35, 0, x + s / 2, y + s / 2, s * 0.7);
      puff.addColorStop(0, 'rgba(255,255,255,0.55)');
      puff.addColorStop(0.5, 'rgba(255,255,255,0)');
      puff.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.fillStyle = puff;
      pill(x + 0.5, y + 0.5, s - 1, s - 1, s * 0.3);
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; // shine
      pill(x + s * 0.18, y + s * 0.13, s * 0.38, s * 0.2, s * 0.1);
      pill(x + s * 0.64, y + s * 0.14, s * 0.13, s * 0.13, s * 0.065);
    },
    Gem: (ctx, x, y, s, color) => {
      const poly = (pts, fill) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        pts.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](x + a * s, y + b * s));
        ctx.fill();
      };
      poly([[0, 0], [1, 0], [1, 1], [0, 1]], color);
      poly([[0, 0], [1, 0], [0.75, 0.25], [0.25, 0.25]], 'rgba(255,255,255,0.6)');
      poly([[0, 0], [0.25, 0.25], [0.25, 0.75], [0, 1]], 'rgba(255,255,255,0.3)');
      poly([[1, 0], [1, 1], [0.75, 0.75], [0.75, 0.25]], 'rgba(0,0,0,0.25)');
      poly([[0, 1], [0.25, 0.75], [0.75, 0.75], [1, 1]], 'rgba(0,0,0,0.45)');
    },
    Wood: (ctx, x, y, s, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + 0.5, y + 0.5, s - 1, s - 1);
      ctx.fillStyle = 'rgba(120,70,20,0.4)'; // warm wood tint
      ctx.fillRect(x + 0.5, y + 0.5, s - 1, s - 1);
      ctx.strokeStyle = 'rgba(60,30,5,0.6)'; // grain
      ctx.lineWidth = 1;
      [0.25, 0.55, 0.8].forEach(t => {
        ctx.beginPath();
        ctx.moveTo(x + 1, y + s * t);
        ctx.quadraticCurveTo(x + s / 2, y + s * (t - 0.15), x + s - 1, y + s * t);
        ctx.stroke();
      });
    },
    Galaxy: (ctx, x, y, s, color) => {
      ctx.fillStyle = '#140f33';
      ctx.fillRect(x + 0.5, y + 0.5, s - 1, s - 1);
      ctx.strokeStyle = color; // border keeps pieces easy to tell apart
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3);
      ctx.fillStyle = '#fff';
      [[0.3, 0.35, 0.09], [0.68, 0.55, 0.06], [0.42, 0.72, 0.045]].forEach(([a, b, r]) => {
        ctx.beginPath();
        ctx.arc(x + a * s, y + b * s, r * s, 0, Math.PI * 2);
        ctx.fill();
      });
    },
    Flat: (ctx, x, y, s, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
    },
    Neon: (ctx, x, y, s, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      ctx.strokeRect(x + 3, y + 3, s - 6, s - 6);
    },
    Pixel: (ctx, x, y, s, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(x, y, s, s * 0.15);
      ctx.fillRect(x, y, s * 0.15, s);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(x, y + s * 0.85, s, s * 0.15);
      ctx.fillRect(x + s * 0.85, y, s * 0.15, s);
    }
  };

  let current = 'Candy';
  try {
    const saved = localStorage.getItem('bb_skin');
    if (Object.hasOwn(skins, saved)) current = saved;
  } catch (e) {}

  drawCell = function (ctx, x, y, size, type, alpha = 1) {
    // Bombs keep their original look so they stay recognisable
    if (!skins[current] || type === 'B') return candy(ctx, x, y, size, type, alpha);
    ctx.save();
    ctx.globalAlpha = alpha;
    skins[current](ctx, x, y, size, COLORS[type] || COLORS.G);
    ctx.restore();
  };

  // Skin selector
  const badge = document.createElement('div');
  badge.className = 'badge';
  badge.innerHTML = '<span>Skin:</span><select aria-label="Block skin" style="background:#0f172a;color:#fff;border:none;font-weight:700;cursor:pointer"></select>';
  const select = badge.querySelector('select');
  Object.keys(skins).forEach(name => select.add(new Option(name, name)));
  select.value = current;
  select.onchange = () => {
    current = select.value;
    try { localStorage.setItem('bb_skin', current); } catch (e) {}
    select.blur(); // so the arrow keys go back to the game
  };
  document.querySelector('.profile-bar').prepend(badge);

  // Effects layer on top of your board
  const fx = document.createElement('canvas');
  const fxCtx = fx.getContext('2d');
  fx.width = 220;
  fx.height = 440;
  fx.style.cssText = 'position:absolute;width:220px;height:440px;pointer-events:none;z-index:4';
  playerCanvas.parentElement.append(fx);
  let particles = [];

  function burst(rows) {
    fx.style.left = playerCanvas.offsetLeft + playerCanvas.clientLeft + 'px';
    fx.style.top = playerCanvas.offsetTop + playerCanvas.clientTop + 'px';
    const idle = particles.length === 0;
    rows.forEach(row => {
      for (let i = 0; i < 30; i++) {
        particles.push({
          x: Math.random() * 220,
          y: (row - VISIBLE_START) * 22 + 11,
          vx: (Math.random() - 0.5) * 5,
          vy: -Math.random() * 4,
          life: 1,
          color: ['#ffdd3c', '#8fe3ff', '#ffffff'][i % 3]
        });
      }
    });
    if (idle) requestAnimationFrame(animate);
  }

  function animate() {
    fxCtx.clearRect(0, 0, 220, 440);
    particles = particles.filter(p => p.life > 0);
    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.2; // gravity
      p.life -= 0.025;
      fxCtx.globalAlpha = Math.max(0, p.life);
      fxCtx.fillStyle = p.color;
      fxCtx.fillRect(p.x, p.y, 4, 4);
    });
    if (particles.length) requestAnimationFrame(animate);
  }

  // Find which rows the falling piece is about to complete
  const lock = TetrisPlayer.prototype.lockPiece;
  TetrisPlayer.prototype.lockPiece = function () {
    if (this.isHuman) {
      const { type, rot, x, y } = this.active;
      const shape = SHAPES[type][rot];
      const rows = [];
      for (let r = VISIBLE_START; r < ROWS; r++) {
        if (this.grid[r].every((cell, c) => cell !== null || shape[r - y]?.[c - x])) rows.push(r);
      }
      if (rows.length) burst(rows);
    }
    lock.call(this);
  };
})();

/* KO rule: remove the junk, then let the remaining blocks drop. */
TetrisPlayer.prototype.clearUpperStack = function () {
  // Wipe everything above the bottom 6 rows
  for (let r = 0; r < ROWS - 6; r++) this.grid[r].fill(null);
  // Remove junk from the bottom 6 rows
  for (let r = ROWS - 6; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (this.grid[r][c] === 'G' || this.grid[r][c] === 'B') this.grid[r][c] = null;
    }
  }
  // Drop what is left: discard empty rows and add new ones at the top
  const kept = this.grid.filter(row => row.some(c => c !== null));
  while (kept.length < ROWS) kept.unshift(Array(COLS).fill(null));
  this.grid = kept;
};
