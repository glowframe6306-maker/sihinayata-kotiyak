'use strict';

const auth = require('../../lib/committee-admin-auth');

module.exports = async function session(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return auth.sendJson(res, 405, { error: 'Method not allowed.' });
  }
  const config = auth.getConfig();
  if (!config) return auth.sendJson(res, 503, { error: 'Committee Admin sign-in is temporarily unavailable.' });
  try {
    const current = await auth.getSession(config, req);
    if (!current) {
      res.setHeader('Set-Cookie', auth.serializeClearedCookie(req));
      return auth.sendJson(res, 200, { authenticated: false });
    }
    return auth.sendJson(res, 200, { authenticated: true, role: current.role });
  } catch (error) {
    return auth.sendJson(res, 503, { error: 'Committee Admin sign-in is temporarily unavailable.' });
  }
};
