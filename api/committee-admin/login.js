'use strict';

const auth = require('../../lib/committee-admin-auth');

module.exports = async function login(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return auth.sendJson(res, 405, { error: 'Method not allowed.' });
  }
  if (!auth.isSameOrigin(req)) return auth.sendJson(res, 403, { error: 'Request rejected.' });
  const credentials = auth.parseLoginBody(req.body);
  if (!credentials) return auth.sendJson(res, 400, { error: 'Invalid request.' });
  const config = auth.getConfig();
  if (!config) {
    if (typeof process.env.COMMITTEE_PASSWORD !== 'string' || process.env.COMMITTEE_PASSWORD.length === 0) {
      console.error('Committee Admin configuration missing: COMMITTEE_PASSWORD is not configured.');
    } else {
      console.error('Committee Admin storage configuration is incomplete.');
    }
    return auth.sendJson(res, 503, { error: 'Committee Admin sign-in is temporarily unavailable.' });
  }
  try {
    if (!await auth.loginRateAllowed(config, req)) {
      res.setHeader('Retry-After', '900');
      return auth.sendJson(res, 429, { error: 'Too many sign-in attempts. Try again later.' });
    }
    if (!auth.credentialsMatch(config, credentials.password)) {
      return auth.sendJson(res, 401, { error: 'The password is incorrect.' });
    }
    const token = await auth.createSession(config);
    res.setHeader('Set-Cookie', auth.serializeCookie(req, token));
    return auth.sendJson(res, 200, { authenticated: true, role: 'COMMITTEE_ADMIN' });
  } catch (error) {
    console.error('Separate committee admin login unavailable.');
    return auth.sendJson(res, 503, { error: 'Committee Admin sign-in is temporarily unavailable.' });
  }
};
