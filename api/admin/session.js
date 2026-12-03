'use strict';

const auth = require('../../lib/admin-auth');

module.exports = async function session(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return auth.sendJson(res, 405, { error: 'Method not allowed.' });
  }

  const config = auth.getConfig();
  if (!config) {
    return auth.sendJson(res, 503, { error: 'Sign-in is temporarily unavailable.' });
  }

  try {
    const currentSession = await auth.getSession(config, req);
    if (!auth.hasPermission(currentSession, 'admin:dashboard')) {
      res.setHeader('Set-Cookie', auth.serializeClearedCookie(req));
      return auth.sendJson(res, 200, { authenticated: false });
    }

    return auth.sendJson(res, 200, { authenticated: true, role: currentSession.role });
  } catch (error) {
    console.error('Admin session service unavailable.');
    return auth.sendJson(res, 503, { error: 'Sign-in is temporarily unavailable.' });
  }
};
