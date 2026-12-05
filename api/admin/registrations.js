'use strict';

const auth = require('../../lib/admin-auth');
const storage = require('../../lib/registration-storage');
const registration = require('../../lib/registration-service');

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value + 'T00:00:00Z')) &&
    new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;
}

function parseFilters(req) {
  const url = new URL(req.url, 'https://owner.invalid');
  const query = url.searchParams.get('q') || '';
  const from = url.searchParams.get('from') || '';
  const to = url.searchParams.get('to') || '';
  const page = Number(url.searchParams.get('page') || '1');
  const pageSize = Number(url.searchParams.get('pageSize') || '20');
  const id = url.searchParams.get('id');
  if (Array.from(url.searchParams.keys()).some(function (key) {
    return !['q', 'from', 'to', 'page', 'pageSize', 'id'].includes(key);
  }) || (id && url.searchParams.size !== 1) || query.length > 100 ||
      !Number.isSafeInteger(page) || page < 1 || page > 1000000 ||
      !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50 ||
      (from && !validDate(from)) || (to && !validDate(to)) ||
      (from && to && from > to)) return null;
  return { id: id, query: query.trim(), from: from, to: to, page: page, pageSize: pageSize };
}

module.exports = async function adminRegistrations(req, res) {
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

    const filters = parseFilters(req);
    if (!filters) return auth.sendJson(res, 400, { error: 'Invalid registration filters.' });
    const sql = await storage.getSql();
    const blob = await storage.getBlobSdk();
    const service = registration.createRegistrationService(sql, blob);

    if (filters.id) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(filters.id)) {
        return auth.sendJson(res, 400, { error: 'Invalid registration identifier.' });
      }
      const detail = await service.detail(filters.id);
      if (!detail) return auth.sendJson(res, 404, { error: 'Registration not found.' });
      return auth.sendJson(res, 200, { registration: detail });
    }

    const result = await service.list(filters);
    return auth.sendJson(res, 200, {
      records: result.records,
      total: result.total,
      page: filters.page,
      pageSize: filters.pageSize
    });
  } catch (error) {
    console.error('Owner registration service unavailable.');
    return auth.sendJson(res, 503, { error: 'Registration records are temporarily unavailable.' });
  }
};
