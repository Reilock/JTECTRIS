/* Player avatars. Must load after skins.js. */
(() => {
  const list = ['😀','😎','🤠','🥷','🧙','👾','🤖','👻','🐱','🐶','🦊','🐼','🐸','🐵','🦁','🐯','🐧','🦄','🐲','🔥','⚡','🌙','🍕','👑'];
  let mine = list[0];
  try { const s = localStorage.getItem('bb_avatar'); if (list.includes(s)) mine = s; } catch (e) {}

  const open = document.createElement('button');
  open.className = 'btn-icon';
  const modal = document.createElement('div');
  modal.className = 'modal-backdrop';
  modal.innerHTML = `
    <div class="modal-card">
      <h2>Choose your avatar</h2>
      <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:16px 0"></div>
      <button class="btn-play" style="width:auto;padding:10px 22px">Done</button>
    </div>`;
  const choices = list.map(a => {
    const b = document.createElement('button');
    b.textContent = a;
    b.style.cssText = 'font-size:1.7rem;padding:6px 0;background:#0c2455;border:3px solid transparent';
    b.onclick = () => {
      show(a);
      fetch('/me/avatar', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar: a }) }).catch(e => console.warn('Avatar not saved', e));
    };
    modal.querySelector('h2 + div').append(b);
    return b;
  });

  // Your avatar beside your board
  const own = document.createElement('div');
  own.style.cssText = 'font-size:2.6rem;text-align:center';
  document.querySelector('.player-station .side-col').prepend(own);

  function show(a) {
    mine = a;
    try { localStorage.setItem('bb_avatar', a); } catch (e) {}
    open.textContent = `${a} Avatar`;
    own.textContent = a;
    choices.forEach(b => (b.style.borderColor = b.textContent === a ? '#ffdd3c' : 'transparent'));
  }

  open.onclick = () => { open.blur(); modal.classList.add('show'); };
  modal.querySelector('.btn-play').onclick = e => { e.currentTarget.blur(); modal.classList.remove('show'); };
  document.querySelector('.profile-bar').prepend(open);
  document.body.append(modal);
  show(mine);

  // The account's avatar wins over this browser's
  fetch('/me').then(r => r.json()).then(({ user }) => {
    if (list.includes(user?.avatar)) show(user.avatar);
  }).catch(() => {});

  const render = renderBoard;
  renderBoard = function (ctx, player, cellSize) {
    render(ctx, player, cellSize);
    if (player.isHuman) {
      // "active" is already sent to online rivals, so the avatar travels with it
      if (player.active) player.active.avatar = mine;
      return;
    }
    if (list.includes(player.active?.avatar)) player.avatar = player.active.avatar;
    const canvas = ctx.canvas;
    let tag = canvas.parentElement.querySelector('.avatar');
    if (!tag) {
      tag = document.createElement('div');
      tag.className = 'avatar';
      tag.style.fontSize = cellSize > 15 ? '2.2rem' : '1.3rem';
      canvas.before(tag);
    }
    const face = player.avatar || '🤖';
    if (tag.textContent !== face) tag.textContent = face;
  };
})();
