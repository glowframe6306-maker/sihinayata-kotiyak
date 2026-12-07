'use strict';

const crypto = require('node:crypto');
const sharp = require('sharp');
const auth = require('../../lib/committee-admin-auth');
const storage = require('../../lib/committee-storage');

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function send(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.statusCode = status;
  res.end(JSON.stringify(payload));
}

async function requireAdmin(req, res) {
  const config = auth.getConfig();
  if (!config) { send(res, 503, { error: 'Committee Admin is temporarily unavailable.' }); return null; }
  const session = await auth.getSession(config, req);
  if (!session || session.role !== 'COMMITTEE_ADMIN') {
    send(res, 401, { error: 'Committee Admin authentication required.' });
    return null;
  }
  return true;
}

function validateText(value, label, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw Object.assign(new Error(label + ' is required.'), { statusCode: 400 });
  }
  return value.trim();
}

async function uploadPhoto(photo) {
  if (!photo) return null;
  if (typeof photo.dataUrl !== 'string') throw Object.assign(new Error('The selected image is invalid.'), { statusCode: 400 });
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/is.exec(photo.dataUrl);
  if (!match) throw Object.assign(new Error('Only JPG, PNG, and WebP images are allowed.'), { statusCode: 400 });
  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw Object.assign(new Error('Each image must be 5 MB or smaller.'), { statusCode: 400 });
  let normalized;
  try { normalized = await sharp(bytes).rotate().resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true }).webp({ quality: 86 }).toBuffer(); }
  catch (error) { throw Object.assign(new Error('The selected image could not be processed.'), { statusCode: 400 }); }
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw Object.assign(new Error('Image storage is not configured.'), { statusCode: 503 });
  const sdk = await storage.getBlobSdk();
  const pathname = 'committee-members/' + crypto.randomUUID() + '.webp';
  const result = await sdk.put(pathname, normalized, { access: 'public', contentType: 'image/webp', addRandomSuffix: false });
  return { url: result.url, pathname: result.pathname };
}

async function deletePhoto(pathname) {
  if (!pathname || !process.env.BLOB_READ_WRITE_TOKEN) return;
  const sdk = await storage.getBlobSdk();
  await sdk.del(pathname);
}

module.exports = async function members(req, res) {
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
    return send(res, 405, { error: 'Method not allowed.' });
  }
  if (req.method !== 'GET' && !auth.isSameOrigin(req)) return send(res, 403, { error: 'Request rejected.' });
  try {
    if (!await requireAdmin(req, res)) return;
    const sql = await storage.getSql();
    if (req.method === 'GET') {
      const rows = await sql.query('SELECT id, full_name, position, description, photo_url, photo_pathname, display_order, is_active, created_at, updated_at FROM executive_committee_members ORDER BY display_order ASC, created_at ASC');
      return send(res, 200, { members: rows });
    }
    const body = req.body || {};
    if (req.method === 'POST') {
      const fullName = validateText(body.fullName, 'Full name', 200);
      const position = validateText(body.position, 'Position', 200);
      const description = typeof body.description === 'string' ? body.description.trim().slice(0, 1000) : '';
      const displayOrder = Number.isSafeInteger(body.displayOrder) ? body.displayOrder : 0;
      if (displayOrder < 0 || displayOrder > 100000) throw Object.assign(new Error('Display order is invalid.'), { statusCode: 400 });
      const photo = await uploadPhoto(body.photo);
      const rows = await sql.query(
        'INSERT INTO executive_committee_members (full_name, position, description, photo_url, photo_pathname, display_order, is_active) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, full_name, position, description, photo_url, photo_pathname, display_order, is_active',
        [fullName, position, description, photo ? photo.url : '', photo ? photo.pathname : '', displayOrder, body.active !== false]
      );
      return send(res, 201, { member: rows[0] });
    }
    if (req.method === 'PATCH') {
      if (body.action === 'reorder') {
        if (!Array.isArray(body.ids) || body.ids.length > 10000 || body.ids.some(function (id) { return typeof id !== 'string'; })) throw Object.assign(new Error('Member order is invalid.'), { statusCode: 400 });
        for (let index = 0; index < body.ids.length; index++) await sql.query('UPDATE executive_committee_members SET display_order=$1,updated_at=clock_timestamp() WHERE id=$2', [index, body.ids[index]]);
        return send(res, 200, { reordered: true });
      }
      if (typeof body.id !== 'string') throw Object.assign(new Error('Member id is required.'), { statusCode: 400 });
      const currentRows = await sql.query('SELECT * FROM executive_committee_members WHERE id=$1', [body.id]);
      if (!currentRows.length) throw Object.assign(new Error('Member not found.'), { statusCode: 404 });
      const current = currentRows[0];
      const fullName = body.fullName === undefined ? current.full_name : validateText(body.fullName, 'Full name', 200);
      const position = body.position === undefined ? current.position : validateText(body.position, 'Position', 200);
      const description = body.description === undefined ? current.description : String(body.description).trim().slice(0, 1000);
      const displayOrder = body.displayOrder === undefined ? current.display_order : body.displayOrder;
      if (!Number.isSafeInteger(displayOrder) || displayOrder < 0 || displayOrder > 100000) throw Object.assign(new Error('Display order is invalid.'), { statusCode: 400 });
      const active = body.active === undefined ? current.is_active : body.active === true;
      let photoUrl = current.photo_url, photoPathname = current.photo_pathname;
      if (body.removePhoto === true) { await deletePhoto(photoPathname); photoUrl = ''; photoPathname = ''; }
      else if (body.photo) { const photo = await uploadPhoto(body.photo); await deletePhoto(photoPathname); photoUrl = photo.url; photoPathname = photo.pathname; }
      const rows = await sql.query(
        'UPDATE executive_committee_members SET full_name=$1,position=$2,description=$3,photo_url=$4,photo_pathname=$5,display_order=$6,is_active=$7,updated_at=clock_timestamp() WHERE id=$8 RETURNING id,full_name,position,description,photo_url,photo_pathname,display_order,is_active',
        [fullName, position, description, photoUrl, photoPathname, displayOrder, active, body.id]
      );
      return send(res, 200, { member: rows[0] });
    }
    if (typeof body.id !== 'string') throw Object.assign(new Error('Member id is required.'), { statusCode: 400 });
    const rows = await sql.query('SELECT photo_pathname FROM executive_committee_members WHERE id=$1', [body.id]);
    if (!rows.length) throw Object.assign(new Error('Member not found.'), { statusCode: 404 });
    await deletePhoto(rows[0].photo_pathname);
    await sql.query('DELETE FROM executive_committee_members WHERE id=$1', [body.id]);
    return send(res, 200, { deleted: true });
  } catch (error) {
    const status = error && error.statusCode ? error.statusCode : 500;
    if (status === 500) console.error('Separate committee admin member service unavailable.');
    return send(res, status, { error: status === 500 ? 'The committee member change could not be saved.' : error.message });
  }
};
