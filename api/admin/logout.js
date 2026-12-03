'use strict';

const auth = require('../../lib/admin-auth');

module.exports = async function logout(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return auth.sendJson(res, 405, { error: 'Method not allowed.' });
  }

  if (auth.requestHasQuery(req)) {
    return auth.sendJson(res, 400, { error: 'Invalid request.' });
  }

  if (!auth.isSameOrigin(req)) {
    return auth.sendJson(res, 403, { error: 'Request rejected.' });
  }

  const config = auth.getConfig();
  if (!config) {
    res.setHeader('Set-Cookie', auth.serializeClearedCookie(req));
    return auth.sendJson(res, 503, { error: 'Sign-out is temporarily unavailable.' });
  }

  try {
    await auth.revokeSession(config, req);
    res.setHeader('Set-Cookie', auth.serializeClearedCookie(req));
    return auth.sendJson(res, 200, { signedOut: true });
  } catch (error) {
    console.error('Admin logout service unavailable.');
    res.setHeader('Set-Cookie', auth.serializeClearedCookie(req));
    return auth.sendJson(res, 503, { error: 'Sign-out is temporarily unavailable.' });
  }
};
