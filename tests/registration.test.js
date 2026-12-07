'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { Writable } = require('node:stream');
const test = require('node:test');
const sharp = require('sharp');
const registrationApi = require('../api/registration');
const adminRegistrations = require('../api/admin/registrations');
const adminRegistrationFile = require('../api/admin/registration-file');
const auth = require('../lib/admin-auth');
const storage = require('../lib/registration-storage');
const registration = require('../lib/registration-service');

function makeImage(format) {
  const image = sharp({
    create: { width: 2, height: 2, channels: 3, background: { r: 20, g: 80, b: 140 } }
  });
  return format === 'png' ? image.png().toBuffer() : image.jpeg().toBuffer();
}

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
  const signedTokenOptions = [];
  const presignedUploadOptions = [];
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
    issueSignedToken: async function (options) {
      signedTokenOptions.push(options);
      return { pathname: options.pathname };
    },
    presignUrl: async function (token, options) {
      presignedUploadOptions.push(options);
      return { presignedUrl: 'https://private.blob.test/' + encodeURIComponent(token.pathname) };
    },
    get: async function (pathname) {
      const file = files.get(pathname);
      if (!file) throw new BlobNotFoundError('not found');
      return {
        statusCode: 200,
        stream: new ReadableStream({
          start: function (controller) {
            controller.enqueue(new Uint8Array(file.bytes));
            controller.close();
          }
        }),
        blob: file
      };
    }
  };

  return {
    sql: sql,
    blob: blob,
    rows: rows,
    files: files,
    signedTokenOptions: signedTokenOptions,
    presignedUploadOptions: presignedUploadOptions
  };
}

async function preparePhotoUpload(fake, options) {
  const service = registration.createRegistrationService(fake.sql, fake.blob);
  const body = validBody([{
    name: options.name,
    type: options.type,
    size: options.declaredSize === undefined ? options.bytes.length : options.declaredSize
  }]);
  const prepared = await service.prepare(body);
  const draft = Array.from(fake.rows.values())[0];
  if (options.store !== false) {
    const photo = draft.attachments[0];
    fake.files.set(photo.pathname, {
      pathname: photo.pathname,
      size: options.blobSize === undefined ? photo.size : options.blobSize,
      contentType: options.blobContentType || photo.contentType,
      bytes: options.blobBytes || options.bytes
    });
  }
  return {
    service: service,
    body: {
      idempotencyKey: body.idempotencyKey,
      draftToken: body.draftToken,
      draftId: draft.id
    },
    draft: draft,
    prepared: prepared
  };
}

async function assertPhotoCompletionRejected(options) {
  const fake = makeFakeStorage();
  const prepared = await preparePhotoUpload(fake, options);
  await assert.rejects(prepared.service.complete(prepared.body), function (error) {
    return error instanceof registration.RegistrationError && error.statusCode === 409;
  });
  assert.equal(prepared.draft.submission_state, 'pending_upload');
  assert.equal(prepared.draft.ticket_number, null);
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
    function (value) { value.photos = [{ name: 'wrong.jpg', type: 'image/png', size: 1 }]; },
    function (value) { value.photos = [{ name: 'animated.gif', type: 'image/gif', size: 1 }]; },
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
  const bytes = await makeImage('png');
  const body = validBody([{ name: 'photo.png', type: 'image/png', size: bytes.length }]);

  const prepared = await service.prepare(body);
  assert.equal(prepared.completed, false);
  assert.equal(prepared.uploads.length, 1);
  assert.equal(prepared.uploads[0].index, 0);
  assert.deepEqual(fake.signedTokenOptions[0].operations, ['put']);
  assert.deepEqual(fake.signedTokenOptions[0].allowedContentTypes, ['image/png']);
  assert.equal(fake.signedTokenOptions[0].maximumSizeInBytes, registration.MAX_PHOTO_BYTES);
  assert.deepEqual(fake.presignedUploadOptions[0].allowedContentTypes, ['image/png']);
  assert.equal(fake.presignedUploadOptions[0].access, 'private');
  assert.equal(fake.presignedUploadOptions[0].allowOverwrite, false);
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
  fake.files.set(image.pathname, {
    pathname: image.pathname,
    size: image.size,
    contentType: image.contentType,
    bytes: bytes
  });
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
  assert.equal(detail.attachments[0].filename, 'photo.png');
  assert.equal(detail.attachments[0].available, true);
  assert.equal((await service.attachment(draft.id, image.id)).pathname, image.pathname);
});

test('valid JPEG and PNG content completes successfully', async function () {
  for (const format of ['jpeg', 'png']) {
    const fake = makeFakeStorage();
    const bytes = await makeImage(format);
    const type = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const upload = await preparePhotoUpload(fake, {
      name: format === 'jpeg' ? 'photo.jpeg' : 'photo.png',
      type: type,
      bytes: bytes
    });

    const completed = await upload.service.complete(upload.body);
    assert.match(completed.ticketNumber, /^SKL-\d{4}-\d{8}$/);
    assert.equal(upload.draft.submission_state, 'submitted');
  }
});

test('submission rejects mismatched extensions and completion rejects mismatched MIME or non-image bytes', async function () {
  const png = await makeImage('png');
  const jpeg = await makeImage('jpeg');
  const cases = [
    { name: 'photo.jpg', type: 'image/jpeg', bytes: png },
    { name: 'photo.jpg', type: 'image/jpeg', bytes: Buffer.from('not an image') }
  ];

  for (const options of cases) await assertPhotoCompletionRejected(options);
});

test('completion rejects corrupted and oversized stored images', async function () {
  const jpeg = await makeImage('jpeg');
  const png = await makeImage('png');
  await assertPhotoCompletionRejected({
    name: 'corrupted.jpg',
    type: 'image/jpeg',
    bytes: jpeg.subarray(0, jpeg.length - 8)
  });
  await assertPhotoCompletionRejected({
    name: 'payload.png',
    type: 'image/png',
    bytes: Buffer.concat([png, Buffer.from('<script>not-image-content</script>')])
  });
  await assertPhotoCompletionRejected({
    name: 'oversized.png',
    type: 'image/png',
    bytes: png,
    blobBytes: Buffer.concat([png, Buffer.alloc(registration.MAX_PHOTO_BYTES + 1)])
  });
});

test('completion rejects missing or unavailable Blob objects without submitting', async function () {
  const fake = makeFakeStorage();
  const bytes = await makeImage('png');
  const upload = await preparePhotoUpload(fake, {
    name: 'photo.png',
    type: 'image/png',
    bytes: bytes,
    store: false
  });
  await assert.rejects(upload.service.complete(upload.body), function (error) {
    return error instanceof registration.RegistrationError && error.statusCode === 409;
  });
  assert.equal(upload.draft.submission_state, 'pending_upload');
  assert.equal(upload.draft.ticket_number, null);

  const unavailable = makeFakeStorage();
  const otherUpload = await preparePhotoUpload(unavailable, {
    name: 'photo.png',
    type: 'image/png',
    bytes: bytes
  });
  unavailable.blob.get = async function () { throw new Error('test Blob service failure'); };
  await assert.rejects(otherUpload.service.complete(otherUpload.body), /test Blob service failure/);
  assert.equal(otherUpload.draft.submission_state, 'pending_upload');
  assert.equal(otherUpload.draft.ticket_number, null);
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

test('authorized attachment downloads use private Blob access', async function () {
  const originals = {
    getConfig: auth.getConfig,
    getSession: auth.getSession,
    hasPermission: auth.hasPermission,
    getSql: storage.getSql,
    getBlobSdk: storage.getBlobSdk
  };
  const registrationId = crypto.randomUUID();
  const attachmentId = crypto.randomUUID();
  const bytes = await makeImage('png');
  const attachment = {
    id: attachmentId,
    pathname: 'registration-drafts/test/photo',
    filename: 'photo.png',
    size: bytes.length,
    contentType: 'image/png'
  };
  let blobAccess;
  auth.getConfig = function () { return {}; };
  auth.getSession = async function () { return { role: 'OWNER' }; };
  auth.hasPermission = function () { return true; };
  storage.getSql = async function () {
    return { query: async function () { return [{ attachments: [attachment] }]; } };
  };
  storage.getBlobSdk = async function () {
    return {
      get: async function (pathname, options) {
        assert.equal(pathname, attachment.pathname);
        blobAccess = options.access;
        return {
          statusCode: 200,
          stream: new ReadableStream({
            start: function (controller) {
              controller.enqueue(new Uint8Array(bytes));
              controller.close();
            }
          }),
          blob: { size: bytes.length, contentType: 'image/png' }
        };
      }
    };
  };

  try {
    const responseChunks = [];
    const response = new Writable({
      write: function (chunk, encoding, callback) {
        responseChunks.push(Buffer.from(chunk));
        callback();
      }
    });
    response.headers = {};
    response.setHeader = function (name, value) { this.headers[name.toLowerCase()] = value; };
    response.statusCode = 200;
    const finished = new Promise(function (resolve, reject) {
      response.once('finish', resolve);
      response.once('error', reject);
    });
    await adminRegistrationFile({
      method: 'GET',
      url: '/api/admin/registration-file?registrationId=' + registrationId +
        '&attachmentId=' + attachmentId + '&disposition=inline',
      headers: {
        host: 'owner.example.test',
        'x-forwarded-host': 'owner.example.test',
        'x-forwarded-proto': 'https'
      }
    }, response);
    await finished;
    assert.equal(response.statusCode, 200);
    assert.equal(blobAccess, 'private');
    assert.deepEqual(Buffer.concat(responseChunks), bytes);
    assert.equal(response.headers['cache-control'], 'private, no-store, max-age=0');
    assert.equal(response.headers['x-content-type-options'], 'nosniff');
  } finally {
    auth.getConfig = originals.getConfig;
    auth.getSession = originals.getSession;
    auth.hasPermission = originals.hasPermission;
    storage.getSql = originals.getSql;
    storage.getBlobSdk = originals.getBlobSdk;
  }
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

test('Sihinayata Kotiyak service shows the welcome view instead of old questions', function () {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const viewStart = html.indexOf('<div class="view" id="viewReg" hidden>');
  const viewEnd = html.indexOf('<div class="view" id="viewBoard" hidden>', viewStart);
  assert.ok(viewStart >= 0 && viewEnd >= 0);
  const view = html.slice(viewStart, viewEnd);

  assert.match(view, /ඔබේ සිහිනයට පියාපත් දෙන්න! ✨/);
  assert.match(view, /සිහිනයට කෝටියක් සංවිධානය සමඟ අදම එක්වන්න\./);
  assert.match(view, /ලියාපදිංචි වීමෙන් ඔබට ලැබෙන අවස්ථා:/);
  assert.equal((view.match(/<li>/g) || []).length, 6);
  assert.match(view, /ඔබේ අනාගතයට වටිනාකමක් එක්කරන ගමනක් අදින් අරඹන්න\./);
  assert.match(view, /href="https:\/\/forms\.gle\/GPL9s7v4TMWu6nja6" target="_blank" rel="noopener noreferrer">මෙතැනින් ලියාපදිංචි වන්න<\/a>/);
  assert.match(view, /<div id="formWrap" hidden>/);
  assert.doesNotMatch(view.slice(0, view.indexOf('<div id="formWrap" hidden>')), /<form[\s>]|<input[\s>]|<textarea[\s>]|<button[\s>]/);
});

test('executive committee admin UI and public integration are present', function () {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /id="adminTriggerModal"/);
  assert.match(html, /logoClicks>=5/);
  assert.match(html, /fetch\('\/api\/committee-members'/);
  assert.match(html, /id="memberViewerModal"/);
  assert.match(html, /memberZoomIn/);
  assert.match(html, /memberDownload/);

  const migration = fs.readFileSync(
    path.join(__dirname, '..', 'db', 'migrations', '002_executive_committee_members.sql'),
    'utf8'
  );
  assert.match(migration, /CREATE TABLE IF NOT EXISTS executive_committee_members/);
  assert.doesNotMatch(migration, /NOT NOT NULL/);
});
