'use strict';

const crypto = require('node:crypto');
const path = require('node:path');
const sharp = require('sharp');

const MAX_PHOTOS = 3;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 32000000;
const DRAFT_TTL_MINUTES = 30;
const UPLOAD_URL_TTL_MINUTES = 15;
const CATEGORIES = new Set(['Individual', 'Couple', 'Family']);
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SUPPORTED_IMAGE_TYPES = new Map([
  ['image/jpeg', { format: 'jpeg', extensions: new Set(['.jpg', '.jpeg']) }],
  ['image/png', { format: 'png', extensions: new Set(['.png']) }]
]);

class RegistrationError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = 'RegistrationError';
    this.statusCode = statusCode;
  }
}

function validateSubmission(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new RegistrationError(400, 'Please review your registration details and try again.');
  }

  const fields = body.fields;
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
    throw new RegistrationError(400, 'Please review your registration details and try again.');
  }

  const name = fields.name;
  const age = fields.age;
  const phone = fields.phone;
  const category = fields.category;
  const dream = fields.dream;
  const photos = body.photos;

  if (typeof name !== 'string' || name.trim().length < 3 || name.length > 4096 ||
      typeof age !== 'string' || age.length > 4096 || !/^\d+$/.test(age.trim()) ||
      Number(age.trim()) < 1 || Number(age.trim()) > 99 ||
      typeof phone !== 'string' || phone.length > 4096 ||
      !/^0\d{9}$/.test(phone.replace(/\s|-/g, '')) ||
      typeof category !== 'string' || !CATEGORIES.has(category) ||
      typeof dream !== 'string' || dream.trim().length < 10 || dream.length > 200 ||
      fields.termsAccepted !== true || fields.website !== '' ||
      !Array.isArray(photos) || photos.length > MAX_PHOTOS) {
    throw new RegistrationError(400, 'Please review your registration details and try again.');
  }

  const normalizedPhotos = photos.map(function (photo) {
    const type = photo && typeof photo.type === 'string' ? photo.type.toLowerCase() : '';
    const supportedType = SUPPORTED_IMAGE_TYPES.get(type);
    if (!photo || typeof photo !== 'object' || Array.isArray(photo) ||
        typeof photo.name !== 'string' || !photo.name || photo.name.length > 4096 ||
        !supportedType || !supportedType.extensions.has(path.extname(photo.name).toLowerCase()) ||
        !Number.isSafeInteger(photo.size) || photo.size < 0 ||
        photo.size > MAX_PHOTO_BYTES) {
      throw new RegistrationError(400, 'One or more selected photos are invalid.');
    }

    return {
      id: crypto.randomUUID(),
      pathname: '',
      filename: photo.name,
      contentType: type,
      size: photo.size
    };
  });

  return {
    fields: {
      name: name,
      age: age,
      phone: phone,
      category: category,
      dream: dream,
      termsAccepted: true
    },
    photos: normalizedPhotos
  };
}

function validateIdentifiers(body) {
  if (!body || typeof body.idempotencyKey !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.idempotencyKey) ||
      typeof body.draftToken !== 'string' || !/^[A-Za-z0-9_-]{43,128}$/.test(body.draftToken)) {
    throw new RegistrationError(400, 'This submission has expired. Please submit again.');
  }
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

function tokenMatches(storedHash, token) {
  if (typeof storedHash !== 'string' || !/^[0-9a-f]{64}$/.test(storedHash)) return false;
  return crypto.timingSafeEqual(Buffer.from(storedHash, 'hex'), Buffer.from(hashToken(token), 'hex'));
}

function sameSubmission(row, fields, photos) {
  if (row.full_name !== fields.name || row.age !== fields.age || row.phone !== fields.phone ||
      row.category !== fields.category || row.dream !== fields.dream) return false;

  let savedPhotos;
  try {
    savedPhotos = typeof row.attachments === 'string' ? JSON.parse(row.attachments) : row.attachments;
  } catch (error) {
    return false;
  }
  if (!Array.isArray(savedPhotos) || savedPhotos.length !== photos.length) return false;
  return savedPhotos.every(function (saved, index) {
    const submitted = photos[index];
    return saved.filename === submitted.name &&
      saved.contentType === submitted.type.toLowerCase() &&
      saved.size === submitted.size;
  });
}

function asPhotoArray(value) {
  if (typeof value === 'string') {
    try { return JSON.parse(value); } catch (error) { return null; }
  }
  return value;
}

function ticketPayload(row) {
  return {
    id: row.id,
    ticketNumber: row.ticket_number,
    registeredAt: row.submitted_at
  };
}

function invalidUploadedPhoto() {
  return new RegistrationError(409, 'A selected photo could not be verified. Please upload a valid JPG or PNG image again.');
}

function hasValidImageBoundary(bytes, format) {
  if (format === 'jpeg') {
    return bytes.length >= 4 &&
      bytes[0] === 0xff && bytes[1] === 0xd8 &&
      bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9;
  }
  if (format !== 'png' || bytes.length < PNG_SIGNATURE.length ||
      !bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) return false;

  let offset = PNG_SIGNATURE.length;
  while (offset + 12 <= bytes.length) {
    const chunkLength = bytes.readUInt32BE(offset);
    const chunkEnd = offset + 12 + chunkLength;
    if (chunkEnd > bytes.length) return false;
    const chunkType = bytes.toString('ascii', offset + 4, offset + 8);
    if (chunkType === 'IEND') return chunkLength === 0 && chunkEnd === bytes.length;
    offset = chunkEnd;
  }
  return false;
}

async function readBlobBytes(stream) {
  if (!stream || typeof stream.getReader !== 'function') throw invalidUploadedPhoto();

  const reader = stream.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      const chunk = Buffer.from(result.value);
      size += chunk.length;
      if (size > MAX_PHOTO_BYTES) {
        await reader.cancel();
        throw invalidUploadedPhoto();
      }
      chunks.push(chunk);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, size);
}

function createRegistrationService(sql, blob) {
  async function signedUpload(photo) {
    const signedToken = await blob.issueSignedToken({
      pathname: photo.pathname,
      operations: ['put'],
      validUntil: Date.now() + UPLOAD_URL_TTL_MINUTES * 60 * 1000,
      allowedContentTypes: [photo.contentType],
      maximumSizeInBytes: MAX_PHOTO_BYTES
    });
    const signed = await blob.presignUrl(signedToken, {
      operation: 'put',
      pathname: photo.pathname,
      access: 'private',
      allowedContentTypes: [photo.contentType],
      maximumSizeInBytes: MAX_PHOTO_BYTES,
      allowOverwrite: false
    });
    return { id: photo.id, url: signed.presignedUrl };
  }

  async function findDraft(idempotencyKey) {
    const rows = await sql.query(
      'SELECT id, idempotency_key, submission_token_hash, ticket_number, full_name, age, phone, category, dream, attachments, submission_state, draft_expires_at, submitted_at FROM registrations WHERE idempotency_key = $1 LIMIT 1',
      [idempotencyKey]
    );
    return rows[0] || null;
  }

  async function prepare(body) {
    validateIdentifiers(body);
    const submission = validateSubmission(body);
    const idempotencyKey = body.idempotencyKey.toLowerCase();
    const submissionTokenHash = hashToken(body.draftToken);
    let row = null;
    const existing = await findDraft(idempotencyKey);

    if (existing) {
      if (!tokenMatches(existing.submission_token_hash, body.draftToken) ||
          !sameSubmission(existing, submission.fields, body.photos)) {
        throw new RegistrationError(409, 'This submission has already been started. Refresh the form to begin again.');
      }
      row = existing;
    } else {
      submission.photos.forEach(function (photo) {
        photo.pathname = 'registration-drafts/' + idempotencyKey + '/' + photo.id;
      });
      const inserted = await sql.query(
        'INSERT INTO registrations (idempotency_key, submission_token_hash, full_name, age, phone, category, dream, terms_accepted_at, attachments, draft_expires_at) VALUES ($1, $2, $3, $4, $5, $6, $7, clock_timestamp(), $8::jsonb, clock_timestamp() + ($9::text || \' minutes\')::interval) ON CONFLICT (idempotency_key) DO NOTHING RETURNING id, idempotency_key, submission_token_hash, ticket_number, full_name, age, phone, category, dream, attachments, submission_state, draft_expires_at, submitted_at',
        [
          idempotencyKey,
          submissionTokenHash,
          submission.fields.name,
          submission.fields.age,
          submission.fields.phone,
          submission.fields.category,
          submission.fields.dream,
          JSON.stringify(submission.photos),
          String(DRAFT_TTL_MINUTES)
        ]
      );
      row = inserted[0] || await findDraft(idempotencyKey);
      if (!row || !tokenMatches(row.submission_token_hash, body.draftToken) ||
          !sameSubmission(row, submission.fields, body.photos)) {
        throw new RegistrationError(409, 'This submission has already been started. Refresh the form to begin again.');
      }
    }

    if (row.submission_state === 'submitted') {
      return { completed: true, registration: ticketPayload(row), uploads: [] };
    }
    if (new Date(row.draft_expires_at).getTime() <= Date.now()) {
      throw new RegistrationError(410, 'This submission has expired. Please submit again.');
    }

    const photos = asPhotoArray(row.attachments);
    if (!Array.isArray(photos)) throw new Error('Stored registration attachments are invalid.');
    const uploads = [];
    for (let index = 0; index < photos.length; index += 1) {
      const photo = photos[index];
      try {
        const stored = await blob.head(photo.pathname, { access: 'private' });
        if (stored.size !== photo.size || stored.contentType !== photo.contentType) {
          throw new RegistrationError(409, 'A selected photo could not be verified. Please try again.');
        }
      } catch (error) {
        if (error instanceof blob.BlobNotFoundError) {
          uploads.push(Object.assign({ index: index }, await signedUpload(photo)));
          continue;
        }
        throw error;
      }
    }

    return {
      completed: false,
      draftId: row.id,
      uploads: uploads
    };
  }

  async function complete(body) {
    validateIdentifiers(body);
    if (typeof body.draftId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.draftId)) {
      throw new RegistrationError(400, 'This submission has expired. Please submit again.');
    }

    const row = await findDraft(body.idempotencyKey.toLowerCase());
    if (!row || row.id !== body.draftId ||
        !tokenMatches(row.submission_token_hash, body.draftToken)) {
      throw new RegistrationError(404, 'This submission could not be verified. Please submit again.');
    }
    if (row.submission_state === 'submitted') {
      return ticketPayload(row);
    }
    if (new Date(row.draft_expires_at).getTime() <= Date.now()) {
      throw new RegistrationError(410, 'This submission has expired. Please submit again.');
    }

    const photos = asPhotoArray(row.attachments);
    if (!Array.isArray(photos)) throw new Error('Stored registration attachments are invalid.');
    for (const photo of photos) {
      const declared = SUPPORTED_IMAGE_TYPES.get(photo.contentType);
      if (!declared || !declared.extensions.has(path.extname(photo.filename).toLowerCase()) ||
          !Number.isSafeInteger(photo.size) || photo.size < 1 || photo.size > MAX_PHOTO_BYTES) {
        throw invalidUploadedPhoto();
      }

      let stored;
      try {
        stored = await blob.get(photo.pathname, { access: 'private' });
      } catch (error) {
        if (error instanceof blob.BlobNotFoundError) {
          throw new RegistrationError(409, 'Please wait for every selected photo to finish uploading.');
        }
        throw error;
      }
      if (!stored || stored.statusCode !== 200 || !stored.blob || !stored.stream ||
          stored.blob.size !== photo.size || stored.blob.size > MAX_PHOTO_BYTES ||
          stored.blob.contentType !== photo.contentType) {
        throw invalidUploadedPhoto();
      }

      const bytes = await readBlobBytes(stored.stream);
      if (bytes.length !== photo.size || !hasValidImageBoundary(bytes, declared.format)) {
        throw invalidUploadedPhoto();
      }

      try {
        const options = { failOn: 'warning', limitInputPixels: MAX_IMAGE_PIXELS };
        const metadata = await sharp(bytes, options).metadata();
        if (metadata.format !== declared.format || !metadata.width || !metadata.height ||
            (metadata.pages || 1) !== 1) {
          throw invalidUploadedPhoto();
        }
        await sharp(bytes, options).stats();
      } catch (error) {
        if (error instanceof RegistrationError) throw error;
        throw invalidUploadedPhoto();
      }
    }

    const completed = await sql.query(
      "UPDATE registrations SET ticket_number = 'SKL-' || to_char(clock_timestamp(), 'YYYY') || '-' || lpad(nextval('registration_ticket_number_seq')::text, 8, '0'), submission_state = 'submitted', submitted_at = clock_timestamp() WHERE id = $1 AND submission_state = 'pending_upload' AND draft_expires_at > clock_timestamp() RETURNING id, ticket_number, submitted_at",
      [row.id]
    );
    if (completed[0]) return ticketPayload(completed[0]);

    const current = await findDraft(body.idempotencyKey.toLowerCase());
    if (current && current.id === body.draftId &&
        tokenMatches(current.submission_token_hash, body.draftToken) &&
        current.submission_state === 'submitted') {
      return ticketPayload(current);
    }
    throw new RegistrationError(409, 'This submission could not be completed. Please try again.');
  }

  async function list(filters) {
    const params = [];
    const conditions = ["submission_state = 'submitted'"];
    if (filters.query) {
      params.push('%' + filters.query.replace(/[%_\\]/g, '\\$&') + '%');
      const placeholder = '$' + params.length;
      conditions.push("(full_name ILIKE " + placeholder + " ESCAPE '\\' OR phone ILIKE " +
        placeholder + " ESCAPE '\\' OR ticket_number ILIKE " + placeholder + " ESCAPE '\\')");
    }
    if (filters.from) {
      params.push(filters.from);
      conditions.push('submitted_at >= $' + params.length + '::date');
    }
    if (filters.to) {
      params.push(filters.to);
      conditions.push('submitted_at < ($' + params.length + '::date + interval \'1 day\')');
    }
    const where = conditions.join(' AND ');
    const countRows = await sql.query(
      'SELECT count(*)::int AS total FROM registrations WHERE ' + where,
      params
    );
    const total = Number(countRows[0] && countRows[0].total) || 0;
    params.push(filters.pageSize);
    const limitPlaceholder = '$' + params.length;
    params.push((filters.page - 1) * filters.pageSize);
    const offsetPlaceholder = '$' + params.length;
    const rows = await sql.query(
      'SELECT id, ticket_number, full_name, phone, submitted_at, jsonb_array_length(attachments) AS attachment_count FROM registrations WHERE ' +
      where + ' ORDER BY submitted_at DESC, id DESC LIMIT ' + limitPlaceholder + ' OFFSET ' + offsetPlaceholder,
      params
    );
    return { records: rows, total: total };
  }

  async function detail(id) {
    const rows = await sql.query(
      "SELECT id, ticket_number, full_name, age, phone, category, dream, terms_accepted_at, submitted_at, attachments FROM registrations WHERE id = $1 AND submission_state = 'submitted' LIMIT 1",
      [id]
    );
    const row = rows[0];
    if (!row) return null;

    const photos = asPhotoArray(row.attachments);
    if (!Array.isArray(photos)) throw new Error('Stored registration attachments are invalid.');
    const attachments = [];
    for (const photo of photos) {
      let available = false;
      try {
        const stored = await blob.head(photo.pathname, { access: 'private' });
        available = stored.size === photo.size && stored.contentType === photo.contentType;
      } catch (error) {
        if (!(error instanceof blob.BlobNotFoundError)) {
          console.error('Registration attachment availability check failed.');
        }
      }
      attachments.push({
        id: photo.id,
        filename: photo.filename,
        contentType: photo.contentType,
        size: photo.size,
        available: available
      });
    }
    return {
      id: row.id,
      ticketNumber: row.ticket_number,
      name: row.full_name,
      age: row.age,
      phone: row.phone,
      category: row.category,
      dream: row.dream,
      termsAcceptedAt: row.terms_accepted_at,
      registeredAt: row.submitted_at,
      attachments: attachments
    };
  }

  async function attachment(registrationId, attachmentId) {
    const rows = await sql.query(
      "SELECT attachments FROM registrations WHERE id = $1 AND submission_state = 'submitted' LIMIT 1",
      [registrationId]
    );
    if (!rows[0]) return null;
    const photos = asPhotoArray(rows[0].attachments);
    if (!Array.isArray(photos)) throw new Error('Stored registration attachments are invalid.');
    return photos.find(function (photo) { return photo.id === attachmentId; }) || null;
  }

  return {
    prepare: prepare,
    complete: complete,
    list: list,
    detail: detail,
    attachment: attachment
  };
}

module.exports = {
  MAX_PHOTOS,
  MAX_PHOTO_BYTES,
  RegistrationError,
  createRegistrationService,
  validateSubmission,
  validateIdentifiers
};
