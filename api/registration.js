'use strict';

const auth = require('../lib/admin-auth');
const storage = require('../lib/registration-storage');
const registration = require('../lib/registration-service');

function validJsonRequest(req) {
  const contentType = auth.getHeader(req, 'content-type');
  const contentLength = auth.getHeader(req, 'content-length');
  if (!/^application\/json(?:\s*;|$)/i.test(contentType) ||
      (contentLength && (!/^\d+$/.test(contentLength) || Number(contentLength) > 16384))) return false;
  try {
    return Buffer.byteLength(JSON.stringify(req.body)) <= 16384;
  } catch (error) {
    return false;
  }
}

module.exports = async function registrationApi(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return auth.sendJson(res, 405, { error: 'Method not allowed.' });
  }
  if (auth.requestHasQuery(req) || !auth.isSameOrigin(req) || !validJsonRequest(req)) {
    return auth.sendJson(res, 400, { error: 'Invalid registration request.' });
  }
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) ||
      (req.body.action !== 'prepare' && req.body.action !== 'complete')) {
    return auth.sendJson(res, 400, { error: 'Invalid registration request.' });
  }

  try {
    if (!await storage.allowRegistrationRequest(req, req.body.action)) {
      res.setHeader('Retry-After', '3600');
      return auth.sendJson(res, 429, { error: 'Too many registration attempts. Please try again later.' });
    }

    const sql = await storage.getSql();
    const blob = await storage.getBlobSdk();
    const service = registration.createRegistrationService(sql, blob);

    if (req.body.action === 'prepare') {
      const prepared = await service.prepare(req.body);
      return auth.sendJson(res, 200, prepared);
    }

    const completed = await service.complete(req.body);
    return auth.sendJson(res, 200, { registration: completed });
  } catch (error) {
    if (error instanceof registration.RegistrationError) {
      return auth.sendJson(res, error.statusCode, { error: error.message });
    }
    console.error('Public registration service unavailable.');
    return auth.sendJson(res, 503, {
      error: 'Registration could not be saved right now. Please try again later.'
    });
  }
};
