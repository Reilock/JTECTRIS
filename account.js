/* Google sign-in is required to play. Must load after skins.js. */
(() => {
  const read = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch (e) {} };
  const post = (url, body) => fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
  });

  // Sign-in screen that covers the game
  const gate = document.createElement('div');
  gate.className = 'modal-backdrop show';
  gate.style.zIndex = 100;
  gate.innerHTML = `
    <div class="modal-card">
      <h2>Tetris Battle</h2>
      <p>Battle friends or computer rivals. Sign in with Google to play.</p>
      <div id="gate-button" style="display:flex;justify-content:center;min-height:44px;margin:16px 0"></div>
      <p id="gate-message" role="status">Loading...</p>
      <a href="/privacy" style="color:inherit">Privacy Policy</a>
    </div>`;
  document.body.append(gate);
  const message = text => (gate.querySelector('#gate-message').textContent = text);
  const page = [...document.querySelectorAll('header, main, body > section')];
  page.forEach(el => (el.inert = true)); // no keyboard access behind the gate

  let allowed = false;
  const start = startMatch;
  startMatch = mode => { if (allowed) start(mode); };

  const badge = document.createElement('div');
  badge.className = 'badge';
  const privacy = document.createElement('a');
  privacy.href = '/privacy';
  privacy.textContent = 'Privacy Policy';
  privacy.style.cssText = 'color:inherit;margin:16px';
  document.body.append(privacy);

  function signedIn(user) {
    allowed = true;
    page.forEach(el => (el.inert = false));
    gate.remove();
    const input = document.getElementById('player-name');
    if (input) input.value = user.name;
    write('bb_name', user.name);

    // Skin chosen on another device
    if (user.skin && user.skin !== read('bb_skin')) {
      write('bb_skin', user.skin);
      if (read('bb_skin') === user.skin) return location.reload();
    }

    const label = document.createElement('span');
    label.textContent = `👤 ${user.name}`;
    const out = document.createElement('button');
    out.className = 'btn-icon';
    out.textContent = 'Sign out';
    out.onclick = async () => {
      await post('/auth/logout');
      write('bb_name', '');
      location.reload();
    };
    badge.append(label, out);
    document.querySelector('.profile-bar').append(badge);

    // Save the skin to the account when it changes
    let saved = user.skin;
    const saveSkin = () => {
      const skin = read('bb_skin');
      if (!skin || skin === saved) return;
      saved = skin;
      post('/me/skin', { skin }).catch(() => { saved = null; });
    };
    saveSkin();
    document.addEventListener('click', () => setTimeout(saveSkin));
  }

  function signInButton(clientId) {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.onerror = () => message('Google could not load. Check your connection and refresh.');
    script.onload = () => {
      google.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          message('Signing in...');
          const res = await post('/auth/google', { credential, guest: read('bb_token') });
          if (res.ok) location.reload();
          else message('Sign-in failed. Refresh and try again.');
        }
      });
      google.accounts.id.renderButton(gate.querySelector('#gate-button'),
        { size: 'large', shape: 'pill', text: 'signin_with' });
      message('');
    };
    document.head.append(script);
  }

  fetch('/me').then(r => r.json()).then(({ clientId, user }) => {
    if (user) signedIn(user);
    else if (clientId) signInButton(clientId);
    else message('Sign-in is not available right now.');
  }).catch(() => message('Could not reach the server. Please refresh.'));
})();
