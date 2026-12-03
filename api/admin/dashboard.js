'use strict';

const crypto = require('node:crypto');
const auth = require('../../lib/admin-auth');

const dashboardHtml = [
  '<!doctype html>',
  '<html lang="en"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
  '<meta name="theme-color" content="#070b16"><title>Owner Dashboard | Sihinayata Kotiyak</title>',
  '<style>',
  ':root{color-scheme:dark;font-family:"Segoe UI",system-ui,sans-serif;color:#eef1f7;background:#070b16;--muted:#a4aec0;--gold:#e7c56e}',
  '*{box-sizing:border-box}body{display:grid;min-width:320px;min-height:100vh;min-height:100svh;margin:0;padding:24px;place-items:center;background:radial-gradient(ellipse at 50% 4%,#182440 0,transparent 46%),linear-gradient(145deg,#090e1b,#060910 75%)}',
  'main{width:min(100%,760px);padding:clamp(24px,6vw,48px);border:1px solid #ffffff19;border-radius:18px;background:linear-gradient(155deg,#121b2b,#0e1422 66%);box-shadow:0 28px 80px #0008}',
  'header{display:flex;align-items:center;gap:15px;margin-bottom:32px}img{width:58px;height:58px;flex:none;border-radius:50%;object-fit:contain;box-shadow:0 0 24px #d8b65324}',
  '.brand{color:#f3dfa1;font-size:13px;font-weight:700;letter-spacing:.14em}.sinhala{display:block;margin-top:3px;color:var(--muted);font-size:12px}',
  '.eyebrow{margin:0 0 8px;color:var(--gold);font-size:10px;font-weight:700;letter-spacing:.2em;text-transform:uppercase}h1{margin:0;font-size:clamp(26px,7vw,34px)}',
  'p{color:#c1c9d6;line-height:1.7}.status{display:inline-flex;align-items:center;gap:8px;margin:12px 0 28px;padding:8px 11px;border:1px solid #e7c56e55;border-radius:999px;color:#f3dfa1;font-size:12px}',
  '.actions{display:flex;flex-wrap:wrap;gap:12px}a,button{display:inline-flex;min-height:44px;align-items:center;justify-content:center;padding:0 16px;border:1px solid #ffffff24;border-radius:8px;color:#eef1f7;background:#090e19;font:600 13px "Segoe UI",system-ui,sans-serif;text-decoration:none;cursor:pointer}',
  'button{border-color:#e7c56e55;color:#302810;background:linear-gradient(180deg,#e7d18f,#c8a951)}a:focus-visible,button:focus-visible{outline:2px solid var(--gold);outline-offset:3px}',
  '#logout-status{min-height:1.5em;margin:10px 0 0;color:#f3dfa1;font-size:12px}',
  '@media(max-width:420px){body{padding:16px}main{padding:24px 20px}header{gap:12px;margin-bottom:26px}img{width:52px;height:52px}}',
  '</style></head><body><main><header>',
  '<img src="/Assets/sihinayata-kotiyak-logo.png" alt="Sihinayata Kotiyak logo" width="58" height="58">',
  '<div><span class="brand">SIHINAYATA KOTIYAK</span><span class="sinhala" lang="si">සිහිනයට කෝටියක්</span></div>',
  '</header><p class="eyebrow">Restricted access</p><h1>Owner Dashboard</h1>',
  '<p>You are signed in with the Owner role. Administrative tools can be added here with server-side permission checks.</p>',
  '<span class="status">Authenticated Owner</span><div class="actions">',
  '<button id="logout" type="button">Sign out</button><a href="/">Public website</a></div>',
  '<p id="logout-status" role="status" aria-live="polite"></p></main>',
  '<script src="/Assets/admin-dashboard.js" defer></script></body></html>'
].join('');

module.exports = async function dashboard(req, res) {
  auth.setSecurityHeaders(res);

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.statusCode = 405;
    res.end('Method not allowed.');
    return;
  }

  const config = auth.getConfig();
  if (!config) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('The secure admin service is temporarily unavailable.');
    return;
  }

  try {
    const currentSession = await auth.getSession(config, req);
    if (!auth.hasPermission(currentSession, 'admin:dashboard')) {
      res.statusCode = 302;
      res.setHeader('Location', '/adminportal');
      res.setHeader('Set-Cookie', auth.serializeClearedCookie(req));
      res.end();
      return;
    }

    const nonce = crypto.randomBytes(18).toString('base64');
    const html = dashboardHtml.replace('<script src="/Assets/admin-dashboard.js" defer></script>',
      '<script nonce="' + nonce + '" src="/Assets/admin-dashboard.js" defer></script>');
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Security-Policy',
      "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'self' 'nonce-" +
      nonce + "'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    res.end(html);
  } catch (error) {
    console.error('Admin dashboard service unavailable.');
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('The secure admin service is temporarily unavailable.');
  }
};
