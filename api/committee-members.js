'use strict';

const storage = require('../lib/committee-storage');

function send(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.statusCode = status;
  res.end(JSON.stringify(payload));
}

module.exports = async function committeeMembers(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return send(res, 405, { error: 'Method not allowed.' });
  }
  if ((req.url || '').includes('?')) return send(res, 400, { error: 'Invalid request.' });

  try {
    const sql = await storage.getSql();
    const rows = await sql.query(
      'SELECT id, full_name, position, description, photo_url, display_order, is_active FROM executive_committee_members WHERE is_active = TRUE ORDER BY display_order ASC, created_at ASC'
    );
    return send(res, 200, { members: rows.map(function (row) {
      return {
        id: row.id,
        name: row.full_name,
        role: row.position,
        description: row.description || '',
        photoUrl: row.photo_url || '',
        displayOrder: row.display_order,
        active: row.is_active
      };
    }) });
  } catch (error) {
    console.error('Public committee member service unavailable.');
    return send(res, 503, { error: 'Committee members are temporarily unavailable.' });
  }
};
