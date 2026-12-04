'use strict';

const auth = require('../../lib/admin-auth');

const DIAGNOSTIC_STAGES = new Set([
  'rate_limit',
  'rate_limit_ip',
  'rate_limit_owner',
  'credential_check',
  'revoke_existing_session',
  'create_session'
]);
const DIAGNOSTIC_CATEGORIES = new Set([
  'transport_timeout',
  'transport_error',
  'http_error',
  'redis_command_error',
  'invalid_response',
  'invalid_count',
  'unexpected_error'
]);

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

  let failureStage = 'rate_limit';
  try {
    if (!await auth.isLoginRateAllowed(config, req)) {
      res.setHeader('Retry-After', '900');
      return auth.sendJson(res, 429, { error: 'Too many sign-in attempts. Try again later.' });
    }

    failureStage = 'credential_check';
    if (!auth.credentialsMatch(config, credentials.username, credentials.password)) {
      return auth.sendJson(res, 401, { error: 'The username or password is incorrect.' });
    }

    failureStage = 'revoke_existing_session';
    await auth.revokeSession(config, req);

    failureStage = 'create_session';
    const token = await auth.createOwnerSession(config);
    res.setHeader('Set-Cookie', auth.serializeSessionCookie(req, token));
    return auth.sendJson(res, 200, { authenticated: true, role: 'OWNER' });
  } catch (error) {
    const diagnosticStage = error && typeof error === 'object' &&
      DIAGNOSTIC_STAGES.has(error.diagnosticStage)
      ? error.diagnosticStage
      : failureStage;
    const diagnosticCategory = error && typeof error === 'object' &&
      DIAGNOSTIC_CATEGORIES.has(error.diagnosticCategory)
      ? error.diagnosticCategory
      : 'unexpected_error';
    const diagnosticHttpStatus = error && typeof error === 'object' &&
      Number.isInteger(error.diagnosticHttpStatus) &&
      error.diagnosticHttpStatus >= 100 &&
      error.diagnosticHttpStatus <= 599
      ? '; http_status: ' + error.diagnosticHttpStatus
      : '';
    console.error('Admin login failure stage: ' + diagnosticStage + '; category: ' +
      diagnosticCategory + diagnosticHttpStatus);
    return auth.sendJson(res, 503, { error: 'Sign-in is temporarily unavailable.' });
  }
};
