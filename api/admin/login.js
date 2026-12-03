'use strict';

const auth = require('../../lib/admin-auth');

module.exports = async function login(req, res) {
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

  if (!auth.isValidJsonRequest(req)) {
    return auth.sendJson(res, 400, { error: 'Invalid request.' });
  }

  const credentials = auth.parseLoginBody(req.body);
  if (!credentials) {
    return auth.sendJson(res, 400, { error: 'Invalid request.' });
  }

  const config = auth.getConfig();
  if (!config) {
    return auth.sendJson(res, 503, { error: 'Sign-in is temporarily unavailable.' });
  }

  try {
    if (!await auth.isLoginRateAllowed(config, req)) {
      res.setHeader('Retry-After', '900');
      return auth.sendJson(res, 429, { error: 'Too many sign-in attempts. Try again later.' });
    }

    if (!auth.credentialsMatch(config, credentials.username, credentials.password)) {
      return auth.sendJson(res, 401, { error: 'The username or password is incorrect.' });
    }

    await auth.revokeSession(config, req);
    const token = await auth.createOwnerSession(config);
    res.setHeader('Set-Cookie', auth.serializeSessionCookie(req, token));
    return auth.sendJson(res, 200, { authenticated: true, role: 'OWNER' });
  } catch (error) {
    console.error('Admin login service unavailable.');
    return auth.sendJson(res, 503, { error: 'Sign-in is temporarily unavailable.' });
  }
};
