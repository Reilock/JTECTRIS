/* Google sign-in routes (runs on the server) */
const express = require('express');
const { OAuth2Client } = require('google-auth-library');
const db = require('./db');

const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
const google = new OAuth2Client();

const loginOf = req => /(?:^|;\s*)bb_session=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
const userFrom = req => db.userFor(loginOf(req));

function routes(app) {
  app.set('trust proxy', 1); // Render handles https in front of the app
  const json = express.json({ limit: '10kb' });
  const safe = handler => (req, res) => handler(req, res).catch(err => {
    console.error(err.message);
    res.status(500).json({ error: 'Something went wrong' });
  });

  app.get('/me', safe(async (req, res) => {
    const user = await userFrom(req);
    res.set('Cache-Control', 'no-store').json({
      clientId: db.enabled ? clientId || null : null,
      user: user && { name: user.name, skin: user.skin, avatar: user.avatar }
    });
  }));

  app.post('/auth/google', json, safe(async (req, res) => {
    if (!clientId || !db.enabled) return res.status(503).json({ error: 'Sign-in is off' });
    let sub;
    try {
      const ticket = await google.verifyIdToken({ idToken: req.body?.credential, audience: clientId });
      sub = ticket.getPayload().sub;
    } catch (err) {
      console.error('Sign-in refused:', err.message);
      return res.status(401).json({ error: 'Google sign-in failed' });
    }
    const login = await db.signIn('g:' + sub, String(req.body.guest || '').slice(0, 40));
    res.cookie('bb_session', login, {
      httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: 30 * 24 * 60 * 60 * 1000
    });
    res.json({ ok: true });
  }));

  app.post('/auth/logout', json, safe(async (req, res) => {
    const login = loginOf(req);
    if (login) await db.signOut(login);
    res.clearCookie('bb_session').json({ ok: true });
  }));

  app.post('/me/skin', json, safe(async (req, res) => {
    const user = await userFrom(req);
    if (!user) return res.status(401).json({ error: 'Not signed in' });
    await db.setSkin(user.id, String(req.body?.skin || '').slice(0, 30));
    res.json({ ok: true });
  }));

  app.post('/me/avatar', json, safe(async (req, res) => {
    const user = await userFrom(req);
    if (!user) return res.status(401).json({ error: 'Not signed in' });
    await db.setAvatar(user.id, String(req.body?.avatar || '').slice(0, 8));
    res.json({ ok: true });
  }));

  app.get('/privacy', (req, res) => {
    const contact = String(process.env.CONTACT_EMAIL || 'the person who shared this game with you')
      .replace(/[<>&]/g, '');
    res.send(`<!DOCTYPE html><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Privacy Policy</title>
<body style="font-family:sans-serif;max-width:640px;margin:40px auto;padding:0 16px;line-height:1.6">
<h1>Privacy Policy</h1>
<p>This game stores only what it needs to run accounts and the leaderboard.</p>
<ul>
<li>If you sign in with Google: your Google account ID, game name, block skin and avatar. Your email address, real name, photo and password are not saved.</li>
<li>Leaderboard: game name, wins and losses. These are shown publicly.</li>
<li>Your browser: a sign-in cookie (30 days), a random guest ID, and your game settings and progress.</li>
</ul>
<p>The data is hosted with Render and Neon. It is not sold or used for ads.</p>
<p>To have your account and records deleted, contact ${contact}.</p>
<p><a href="/">Back to the game</a></p>`);
  });
}

module.exports = { routes, userFrom };
