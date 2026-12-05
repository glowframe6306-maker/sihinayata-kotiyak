'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const test = require('node:test');
const registrationApi = require('../api/registration');
const adminRegistrations = require('../api/admin/registrations');
const adminRegistrationFile = require('../api/admin/registration-file');
const storage = require('../lib/registration-storage');
const registration = require('../lib/registration-service');

function validBody(photos) {
  return {
    action: 'prepare',
    idempotencyKey: crypto.randomUUID(),
    draftToken: crypto.randomBytes(32).toString('base64url'),
    fields: {
      name: '  Amani Example  ',
      age: '028',
      phone: '077 123-4567',
      category: 'Individual',
      dream: 'A complete dream description.',
      termsAccepted: true,
      website: ''
    },
    photos: photos || []
  };
}

function makeFakeStorage() {
  const rows = new Map();
  let ticketSequence = 0;
  const files = new Map();
  const sql = {
    query: async function (query, params) {
      if (query.startsWith('SELECT id, idempotency_key')) {
        return Array.from(rows.values()).filter(function (row) {
          return row.idempotency_key === params[0];
        });
      }
      if (query.startsWith('INSERT INTO registrations')) {
        if (rows.has(params[0])) return [];
        const row = {
          id: crypto.randomUUID(),
          idempotency_key: params[0],
          submission_token_hash: params[1],
          ticket_number: null,
          full_name: params[2],
          age: params[3],
          phone: params[4],
          category: params[5],
          dream: params[6],
          attachments: JSON.parse(params[7]),
          submission_state: 'pending_upload',
          draft_expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
          terms_accepted_at: new Date().toISOString(),
          submitted_at: null
        };
        rows.set(row.idempotency_key, row);
        return [row];
      }
      if (query.startsWith('UPDATE registrations SET ticket_number')) {
        const row = Array.from(rows.values()).find(function (item) { return item.id === params[0]; });
        if (!row || row.submission_state !== 'pending_upload') return [];
        ticketSequence += 1;
        row.ticket_number = 'SKL-2026-' + String(ticketSequence).padStart(8, '0');
        row.submission_state = 'submitted';
        row.submitted_at = new Date().toISOString();
        return [{ id: row.id, ticket_number: row.ticket_number, submitted_at: row.submitted_at }];
      }
      if (query.startsWith('SELECT count(*)')) return [{ total: rows.size }];
      if (query.startsWith('SELECT id, ticket_number, full_name, phone')) {
        return Array.from(rows.values())
          .filter(function (row) { return row.submission_state === 'submitted'; })
          .map(function (row) {
            return {
              id: row.id,
              ticket_number: row.ticket_number,
              full_name: row.full_name,
              phone: row.phone,
              submitted_at: row.submitted_at,
              attachment_count: row.attachments.length
            };
          });
      }
      if (query.startsWith('SELECT id, ticket_number, full_name, age')) {
        const row = Array.from(rows.values()).find(function (item) {
          return item.id === params[0] && item.submission_state === 'submitted';
        });
        return row ? [row] : [];
      }
      if (query.startsWith('SELECT attachments FROM registrations')) {
        const row = Array.from(rows.values()).find(function (item) {
          return item.id === params[0] && item.submission_state === 'submitted';
        });
        return row ? [{ attachments: row.attachments }] : [];
      }
      throw new Error('Unexpected SQL query in test: ' + query);
    }
  };
  class BlobNotFoundError extends Error {}
  const blob = {
    BlobNotFoundError: BlobNotFoundError,
    head: async function (pathname) {
      const file = files.get(pathname);
      if (!file) throw new BlobNotFoundError('not found');
      return file;
    },
    issueSignedToken: async function (options) { return { pathname: options.pathname }; },
    presignUrl: async function (token, options) {
      return { presignedUrl: 'https://private.blob.test/' + encodeURIComponent(token.pathname) };
    },
    get: async function (pathname) {
      const file = files.get(pathname);
      if (!file) throw new BlobNotFoundError('not found');
      return { statusCode: 200, stream: new ReadableStream(), blob: file };
    }
  };

  return { sql: sql, blob: blob, rows: rows, files: files };
}

test('submission validation preserves form values and enforces existing rules', function () {
  const body = validBody([
    { name: 'family photo.jpg', type: 'image/jpeg', size: 1024 },
    { name: 'portrait.png', type: 'image/png', size: 2048 }
  ]);
  const validated = registration.validateSubmission(body);

  assert.equal(validated.fields.name, '  Amani Example  ');
  assert.equal(validated.fields.age, '028');
  assert.equal(validated.fields.phone, '077 123-4567');
  assert.equal(validated.fields.dream, 'A complete dream description.');
  assert.equal(validated.photos.length, 2);

  const invalidCases = [
    function (value) { value.fields.age = '0'; },
    function (value) { value.fields.phone = '123'; },
    function (value) { value.fields.category = 'Other'; },
    function (value) { value.fields.termsAccepted = false; },
    function (value) { value.photos = [{ name: 'wrong.txt', type: 'text/plain', size: 1 }]; },
    function (value) { value.photos = [{ name: 'large.jpg', type: 'image/jpeg', size: 5 * 1024 * 1024 + 1 }]; },
    function (value) { value.photos = Array.from({ length: 4 }, function () {
      return { name: 'photo.jpg', type: 'image/jpeg', size: 1 };
    }); }
  ];
  invalidCases.forEach(function (mutate) {
    const invalid = validBody();
    mutate(invalid);
    assert.throws(function () { registration.validateSubmission(invalid); }, registration.RegistrationError);
  });
});

test('ticket is returned only after every original image is stored and verified', async function () {
  const fake = makeFakeStorage();
  const service = registration.createRegistrationService(fake.sql, fake.blob);
  const body = validBody([{ name: 'photo.jpg', type: 'image/jpeg', size: 1024 }]);

  const prepared = await service.prepare(body);
  assert.equal(prepared.completed, false);
  assert.equal(prepared.uploads.length, 1);
  assert.equal(prepared.uploads[0].index, 0);
  const draft = Array.from(fake.rows.values())[0];
  assert.equal(draft.ticket_number, null);
  const completeBody = {
    idempotencyKey: body.idempotencyKey,
    draftToken: body.draftToken,
    draftId: draft.id
  };
  await assert.rejects(service.complete(completeBody), function (error) {
    return error instanceof registration.RegistrationError && error.statusCode === 409;
  });
  assert.equal(draft.ticket_number, null);

  const image = draft.attachments[0];
  fake.files.set(image.pathname, { pathname: image.pathname, size: image.size, contentType: image.contentType });
  const completed = await service.complete(completeBody);
  assert.match(completed.ticketNumber, /^SKL-\d{4}-\d{8}$/);
  assert.ok(completed.registeredAt);
  assert.deepEqual(await service.complete(completeBody), completed);

  const detail = await service.detail(draft.id);
  assert.equal(detail.name, body.fields.name);
  assert.equal(detail.age, body.fields.age);
  assert.equal(detail.phone, body.fields.phone);
  assert.equal(detail.category, body.fields.category);
  assert.equal(detail.dream, body.fields.dream);
  assert.equal(detail.ticketNumber, completed.ticketNumber);
  assert.equal(detail.registeredAt, completed.registeredAt);
  assert.ok(detail.termsAcceptedAt);
  assert.equal(detail.attachments[0].filename, 'photo.jpg');
  assert.equal(detail.attachments[0].available, true);
  assert.equal((await service.attachment(draft.id, image.id)).pathname, image.pathname);
});

test('a registration without photos completes and retains an empty attachment list', async function () {
  const fake = makeFakeStorage();
  const service = registration.createRegistrationService(fake.sql, fake.blob);
  const body = validBody([]);
  const prepared = await service.prepare(body);
  const draft = Array.from(fake.rows.values())[0];

  assert.deepEqual(prepared.uploads, []);
  const completed = await service.complete({
    idempotencyKey: body.idempotencyKey,
    draftToken: body.draftToken,
    draftId: draft.id
  });
  assert.ok(completed.ticketNumber);
  assert.deepEqual((await service.detail(draft.id)).attachments, []);
});

test('owner registration endpoints reject unauthenticated access before reading records', async function () {
  const environmentNames = ['ADMIN_USERNAME', 'ADMIN_PASSWORD', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'];
  const originalEnvironment = Object.fromEntries(environmentNames.map(function (name) {
    return [name, process.env[name]];
  }));
  environmentNames.forEach(function (name) {
    if (name === 'UPSTASH_REDIS_REST_URL') process.env[name] = 'https://redis.example.test';
    else if (name === 'UPSTASH_REDIS_REST_TOKEN') process.env[name] = 'test-token';
    else process.env[name] = 'test-only';
  });

  function makeResponse() {
    return {
      headers: {},
      statusCode: 200,
      setHeader: function (name, value) { this.headers[name.toLowerCase()] = value; },
      end: function (body) { this.body = body || ''; }
    };
  }
  const request = {
    method: 'GET',
    url: '/api/admin/registrations',
    headers: { host: 'admin.example.test', 'x-forwarded-host': 'admin.example.test', 'x-forwarded-proto': 'https' }
  };
  try {
    const listResponse = makeResponse();
    await adminRegistrations(request, listResponse);
    assert.equal(listResponse.statusCode, 401);
    assert.doesNotMatch(listResponse.body, /full_name|phone|dream/);

    const fileResponse = makeResponse();
    await adminRegistrationFile(Object.assign({}, request, {
      url: '/api/admin/registration-file?registrationId=' + crypto.randomUUID() +
        '&attachmentId=' + crypto.randomUUID()
    }), fileResponse);
    assert.equal(fileResponse.statusCode, 401);
    assert.doesNotMatch(fileResponse.body, /pathname|filename|private\\.blob/);
  } finally {
    environmentNames.forEach(function (name) {
      if (originalEnvironment[name] === undefined) delete process.env[name];
      else process.env[name] = originalEnvironment[name];
    });
  }
});

test('public registration endpoint requires same-origin JSON', async function () {
  const response = {
    headers: {},
    statusCode: 200,
    setHeader: function (name, value) { this.headers[name.toLowerCase()] = value; },
    end: function (body) { this.body = body || ''; }
  };
  await registrationApi({
    method: 'POST',
    url: '/api/registration',
    body: validBody(),
    headers: {
      host: 'site.example.test',
      origin: 'https://attacker.example.test',
      'x-forwarded-host': 'site.example.test',
      'x-forwarded-proto': 'https',
      'content-type': 'application/json',
      'content-length': '200'
    }
  }, response);
  assert.equal(response.statusCode, 400);
});

test('public registration completion requests are rate limited', async function () {
  const previous = storage.allowRegistrationRequest;
  storage.allowRegistrationRequest = async function (req, action) {
    assert.equal(action, 'complete');
    return false;
  };
  const response = {
    headers: {},
    statusCode: 200,
    setHeader: function (name, value) { this.headers[name.toLowerCase()] = value; },
    end: function (body) { this.body = body || ''; }
  };
  const body = validBody();
  try {
    await registrationApi({
      method: 'POST',
      url: '/api/registration',
      body: {
        action: 'complete',
        idempotencyKey: body.idempotencyKey,
        draftToken: body.draftToken,
        draftId: crypto.randomUUID()
      },
      headers: {
        host: 'site.example.test',
        origin: 'https://site.example.test',
        'x-forwarded-host': 'site.example.test',
        'x-forwarded-proto': 'https',
        'content-type': 'application/json',
        'content-length': '200'
      }
    }, response);
  } finally {
    storage.allowRegistrationRequest = previous;
  }

  assert.equal(response.statusCode, 429);
  assert.equal(response.headers['retry-after'], '3600');
});
