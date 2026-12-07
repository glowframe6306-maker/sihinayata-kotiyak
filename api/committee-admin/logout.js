'use strict';

const auth = require('../../lib/committee-admin-auth');

module.exports = async function logout(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return auth.sendJson(res, 405, { error: 'Method not allowed.' });
  }
  if (!auth.isSameOrigin(req)) return auth.sendJson(res, 403, { error: 'Request rejected.' });
  const config = auth.getConfig();
  if (!config) {
    res.setHeader('Set-Cookie', auth.serializeClearedCookie(req));
    return auth.sendJson(res, 503, { error: 'Committee Admin sign-out is temporarily unavailable.' });
  }
  await auth.revokeSession(config, req).catch(function () {});
  res.setHeader('Set-Cookie', auth.serializeClearedCookie(req));
  return auth.sendJson(res, 200, { signedOut: true });
};
