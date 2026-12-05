'use strict';

const { Readable } = require('node:stream');
const auth = require('../../lib/admin-auth');
const storage = require('../../lib/registration-storage');
const registration = require('../../lib/registration-service');

function encodeFilename(value) {
  return encodeURIComponent(value).replace(/['()*]/g, function (character) {
    return '%' + character.charCodeAt(0).toString(16).toUpperCase();
  });
}

module.exports = async function adminRegistrationFile(req, res) {
  auth.setSecurityHeaders(res);
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return auth.sendJson(res, 405, { error: 'Method not allowed.' });
  }

  const config = auth.getConfig();
  if (!config) return auth.sendJson(res, 503, { error: 'Owner session verification is unavailable.' });

  try {
    const currentSession = await auth.getSession(config, req);
    if (!auth.hasPermission(currentSession, 'admin:dashboard')) {
      return auth.sendJson(res, 401, { error: 'An authorized Owner Dashboard session is required.' });
    }

    const url = new URL(req.url, 'https://owner.invalid');
    const registrationId = url.searchParams.get('registrationId') || '';
    const attachmentId = url.searchParams.get('attachmentId') || '';
    const disposition = url.searchParams.get('disposition') || 'download';
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(registrationId) || !uuidPattern.test(attachmentId) ||
        !['inline', 'download'].includes(disposition) ||
        Array.from(url.searchParams.keys()).some(function (key) {
          return !['registrationId', 'attachmentId', 'disposition'].includes(key);
        })) {
      return auth.sendJson(res, 400, { error: 'Invalid attachment request.' });
    }

    const sql = await storage.getSql();
    const blob = await storage.getBlobSdk();
    const service = registration.createRegistrationService(sql, blob);
    const attachment = await service.attachment(registrationId, attachmentId);
    if (!attachment) return auth.sendJson(res, 404, { error: 'Attachment not found.' });

    const stored = await blob.get(attachment.pathname, { access: 'private' });
    if (!stored || stored.statusCode !== 200 || !stored.stream ||
        stored.blob.size !== attachment.size || stored.blob.contentType !== attachment.contentType) {
      return auth.sendJson(res, 404, { error: 'This uploaded image is currently unavailable.' });
    }

    const safeFilename = attachment.filename.replace(/[^A-Za-z0-9._ -]/g, '_') || 'image';
    res.statusCode = 200;
    res.setHeader('Content-Type', attachment.contentType);
    res.setHeader('Content-Disposition', disposition + '; filename="' + safeFilename +
      '"; filename*=UTF-8\'\'' + encodeFilename(attachment.filename));
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Length', String(attachment.size));
    Readable.fromWeb(stored.stream).pipe(res);
  } catch (error) {
    console.error('Owner registration attachment unavailable.');
    return auth.sendJson(res, 503, { error: 'This uploaded image is currently unavailable.' });
  }
};
