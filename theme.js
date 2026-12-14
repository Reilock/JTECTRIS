/* Glossy arcade theme. Loads after the game, changes looks only. */
(() => {
  const font = document.createElement('link');
  font.rel = 'stylesheet';
  font.href = 'https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600;700&display=swap';
  document.head.append(font);

  const style = document.createElement('style');
  style.textContent = `
  :root { --bg-panel:#1c55ad; --bg-card:#2f7fe0; --border:#9fd4ff; --text-muted:#e3f1ff;
          --accent-blue:#8fe3ff; --accent-gold:#ffdd3c; --accent-red:#ff7088; }
  body { font-family:Fredoka,'Trebuchet MS',sans-serif;
         background:linear-gradient(#69cdff,#2a78d8 45%,#123a80) fixed; }
  header, .game-topbar { background:linear-gradient(#3f95ee,#1c55ad); border:3px solid #cbe9ff;
         border-radius:18px; margin-top:10px; box-shadow:0 5px 0 #0d2f66; }
  .brand { background:none; -webkit-text-fill-color:#ffdd3c; font-size:1.7rem; text-shadow:0 3px 0 #8a4b00; }
  .lobby-hero h1 { font-size:2.5rem; text-shadow:0 4px 0 #0d2f66; }
  .mode-card, .info-box, .modal-card, .player-station, .opp-card {
         background:linear-gradient(#2f7fe0,#17468f); border:3px solid #9fd4ff; border-radius:20px;
         box-shadow:inset 0 2px 0 rgba(255,255,255,.45), 0 6px 0 #0d2f66, 0 12px 24px rgba(0,0,0,.3); }
  .mode-card:hover { border-color:#ffdd3c; }
  .info-box h3 { color:#ffdd3c; }
  .badge, .btn-icon { background:linear-gradient(#4aa3f5,#1f62bd); border:2px solid #cbe9ff; }
  #ai-difficulty { color:#fff !important; }
  .btn-play, .btn-play.gold, .btn-play.red, .btn-play.purple {
         --top:#8ee83f; --bottom:#3fa512; --edge:#256b06;
         background:linear-gradient(var(--top),var(--bottom)); border-radius:999px; font-size:1.05rem;
         text-shadow:0 2px 0 var(--edge);
         box-shadow:inset 0 3px 0 rgba(255,255,255,.45), 0 5px 0 var(--edge); }
  .btn-play.gold { --top:#ffd43b; --bottom:#f08c00; --edge:#96540a; }
  .btn-play.red { --top:#ff7b8e; --bottom:#e0203f; --edge:#8c0f27; }
  .btn-play.purple { --top:#c98bff; --bottom:#8a2fd6; --edge:#56178c; }
  .btn-play:active { transform:translateY(4px); box-shadow:0 1px 0 var(--edge); }
  .mini-panel { background:#0c2455; border:2px solid #6fb8ff; border-radius:12px; }
  canvas.main-board { border:3px solid #cbe9ff; }
  button:focus-visible, input:focus-visible { outline:3px solid #fff; outline-offset:2px; }
  `;
  document.head.append(style);

  function box(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
    ctx.fill();
  }

  const candy = {
    I: ['#7ff3ff', '#0aa9d6'], O: ['#fff27a', '#f0a800'], T: ['#dc9bff', '#8b27d9'],
    S: ['#a8f56a', '#2fa61a'], Z: ['#ff8c8c', '#dc1f32'], J: ['#80b4ff', '#1d55d6'],
    L: ['#ffc066', '#ee6a00'], G: ['#c3ccd9', '#6b778c'], M: ['#8d99ae', '#45506a']
  };

  drawCell = function (ctx, x, y, size, type, alpha = 1) {
    const [light, dark] = candy[type] || candy.G;
    ctx.save();
    ctx.globalAlpha = alpha;
    const shade = ctx.createLinearGradient(x, y, x, y + size);
    shade.addColorStop(0, light);
    shade.addColorStop(1, dark);
    ctx.fillStyle = shade;
    box(ctx, x + 0.5, y + 0.5, size - 1, size - 1, size * 0.22);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    box(ctx, x + size * 0.16, y + size * 0.1, size * 0.68, size * 0.24, size * 0.12);
    if (type === 'B') {
      ctx.fillStyle = '#161b2e';
      ctx.beginPath();
      ctx.arc(x + size * 0.46, y + size * 0.57, size * 0.31, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffdd3c';
      box(ctx, x + size * 0.62, y + size * 0.14, size * 0.22, size * 0.22, size * 0.11);
    }
    ctx.restore();
  };

  // Sharp canvases on high-resolution screens
  const dpr = window.devicePixelRatio || 1;
  function sharpen(canvas) {
    const w = canvas.width, h = canvas.height;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.getContext('2d').scale(dpr, dpr);
  }
  [playerCanvas, holdCanvas, nextCanvas].forEach(sharpen);

  const build = buildOpponentBoards;
  buildOpponentBoards = () => {
    build();
    oppCanvases.forEach(o => sharpen(o.canvas));
  };
})();
