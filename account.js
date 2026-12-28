/* Sign in with Google (runs in the browser). Must load after skins.js. */
(() => {
  const read = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch (e) {} };
  const post = (url, body) => fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
  });

  const badge = document.createElement('div');
  badge.className = 'badge';
  const privacy = document.createElement('a');
  privacy.href = '/privacy';
  privacy.textContent = 'Privacy Policy';
  privacy.style.cssText = 'color:inherit;margin:16px';
  document.body.append(privacy);

  function signedIn(user) {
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
    document.querySelector('.profile-bar').append(badge);
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.onload = () => {
      google.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          const res = await post('/auth/google', { credential, guest: read('bb_token') });
          if (res.ok) location.reload();
          else badge.textContent = 'Sign-in failed. Refresh and try again.';
        }
      });
      google.accounts.id.renderButton(badge, { size: 'medium', shape: 'pill', text: 'signin_with' });
    };
    document.head.append(script);
  }

  fetch('/me').then(r => r.json()).then(({ clientId, user }) => {
    if (user) signedIn(user);
    else if (clientId) signInButton(clientId);
  }).catch(e => console.warn('Sign-in unavailable', e));
})();
