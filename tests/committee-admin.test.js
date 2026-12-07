'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const auth = require('../lib/committee-admin-auth');
const login = require('../api/committee-admin/login');
const logout = require('../api/committee-admin/logout');
const members = require('../api/committee-admin/members');
const dashboard = require('../api/committee-admin/dashboard');
const committeeStorage = require('../lib/committee-storage');

const ENV_NAMES = [
  'COMMITTEE_PASSWORD',
  'COMMITTEE_ADMIN_USERNAME',
  'COMMITTEE_ADMIN_PASSWORD_HASH',
  'UPSTASH_REDIS_REST_URL',
  'UPSTASH_REDIS_REST_TOKEN',
  'VERCEL'
];

function request(method, body, headers) {
  return {
    method,
    url: '/api/committee-admin/' + method.toLowerCase(),
    body,
    headers: Object.assign({
      host: 'site.example.test',
      origin: 'https://site.example.test',
      'x-forwarded-host': 'site.example.test',
      'x-forwarded-proto': 'https',
      'x-forwarded-for': '203.0.113.8',
      'content-type': 'application/json'
    }, headers || {})
  };
}

function response() {
  return { statusCode: 200, headers: {}, body: '', setHeader: function (name, value) { this.headers[name.toLowerCase()] = value; }, end: function (body) { this.body = body || ''; } };
}

function configureCommitteeAdmin(password) {
  const previous = Object.fromEntries(ENV_NAMES.map(function (name) { return [name, process.env[name]]; }));
  ENV_NAMES.forEach(function (name) { delete process.env[name]; });
  process.env.COMMITTEE_PASSWORD = password;
  process.env.UPSTASH_REDIS_REST_URL = 'https://redis.example.test';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token';
  process.env.VERCEL = '1';
  return function restore() {
    ENV_NAMES.forEach(function (name) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  };
}

test('committee admin uses separate routes, cookie, and API namespace', function () {
  const vercel = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8'));
  assert.ok(vercel.rewrites.some(function (rule) { return rule.source === '/committee-admin/dashboard' && rule.destination === '/api/committee-admin/dashboard'; }));
  assert.ok(vercel.rewrites.some(function (rule) { return rule.source === '/committee-admin/login'; }));

  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /logoClicks|clicks>=5/);
  assert.match(html, /\/api\/committee-admin\/login/);
  assert.doesNotMatch(html, /committeeAdminUsername/);
  assert.doesNotMatch(html, /\/api\/admin\/login/);
  const popupStart = html.indexOf('<div class="committee-admin-modal"');
  const popupEnd = html.indexOf('</div>\n  </main>', popupStart);
  assert.notEqual(popupStart, -1);
  assert.notEqual(popupEnd, -1);
  const popup = html.slice(popupStart, popupEnd);
  assert.doesNotMatch(popup, /username|email|admin id/i);
  assert.equal((popup.match(/type="password"/g) || []).length, 1);
  assert.equal((popup.match(/id="committeeAdminShow"/g) || []).length, 1);
  assert.equal((popup.match(/id="committeeAdminSubmit"/g) || []).length, 1);
  assert.match(html, /JSON\.stringify\(\{password:\$\('committeeAdminPassword'\)\.value\}\)/);

  const loginHtml = fs.readFileSync(path.join(__dirname, '..', 'committee-admin-login.html'), 'utf8');
  const loginScript = fs.readFileSync(path.join(__dirname, '..', 'Assets', 'committee-admin-login.js'), 'utf8');
  assert.doesNotMatch(loginHtml, /username|email|admin id/i);
  assert.equal((loginHtml.match(/type="password"/g) || []).length, 1);
  assert.equal((loginHtml.match(/id="show"/g) || []).length, 1);
  assert.equal((loginHtml.match(/id="submit"/g) || []).length, 1);
  assert.doesNotMatch(loginScript, /username/i);
  assert.match(loginScript, /JSON\.stringify\(\{ password: password\.value \}\)/);
});

test('missing COMMITTEE_PASSWORD fails closed and records a safe diagnostic', async function () {
  const previous = Object.fromEntries(ENV_NAMES.map(function (name) { return [name, process.env[name]]; }));
  ENV_NAMES.forEach(function (name) { delete process.env[name]; });
  process.env.COMMITTEE_ADMIN_USERNAME = 'legacy-user';
  process.env.COMMITTEE_ADMIN_PASSWORD_HASH = 'legacy-hash';
  const originalError = console.error;
  const diagnostics = [];
  console.error = function (message) { diagnostics.push(message); };
  try {
    const res = response();
    await login(request('POST', { password: 'test-password' }), res);
    assert.equal(res.statusCode, 503);
    assert.deepEqual(JSON.parse(res.body), { error: 'Committee Admin sign-in is temporarily unavailable.' });

    process.env.COMMITTEE_PASSWORD = '';
    const emptyPasswordConfig = response();
    await login(request('POST', { password: 'test-password' }), emptyPasswordConfig);
    assert.equal(emptyPasswordConfig.statusCode, 503);
    assert.deepEqual(diagnostics, [
      'Committee Admin configuration missing: COMMITTEE_PASSWORD is not configured.',
      'Committee Admin configuration missing: COMMITTEE_PASSWORD is not configured.'
    ]);
  } finally {
    console.error = originalError;
    ENV_NAMES.forEach(function (name) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  }
});

test('password-only login rejects incorrect passwords and creates an isolated session', async function () {
  const password = 'committee-test-password';
  const restoreEnvironment = configureCommitteeAdmin(password);
  const originalFetch = global.fetch;
  const commands = [];
  let storedSession;
  global.fetch = async function (url, options) {
    const command = JSON.parse(options.body);
    commands.push(command);
    if (command[0] === 'EVAL') return { ok: true, json: async function () { return { result: 1 }; } };
    if (command[0] === 'SET') {
      storedSession = command[2];
      return { ok: true, json: async function () { return { result: 'OK' }; } };
    }
    if (command[0] === 'GET') return { ok: true, json: async function () { return { result: storedSession || null }; } };
    if (command[0] === 'DEL') {
      storedSession = null;
      return { ok: true, json: async function () { return { result: 1 }; } };
    }
    throw new Error('Unexpected Redis command in test.');
  };
  try {
    const config = auth.getConfig();
    assert.ok(config);
    assert.equal(auth.credentialsMatch(config, password), true);
    assert.equal(auth.credentialsMatch(config, 'wrong-password'), false);
    assert.equal(auth.credentialsMatch(config, ''), false);
    assert.deepEqual(auth.parseLoginBody({ password: password }), { password: password });
    assert.equal(auth.parseLoginBody({ password: '' }), null);
    assert.equal(auth.parseLoginBody({}), null);
    assert.equal(auth.parseLoginBody({ username: 'legacy-user', password: password }), null);

    const rejected = response();
    await login(request('POST', { password: 'wrong-password' }), rejected);
    assert.equal(rejected.statusCode, 401);
    assert.deepEqual(JSON.parse(rejected.body), { error: 'The password is incorrect.' });
    assert.equal(commands.some(function (command) { return command[0] === 'SET'; }), false);

    const accepted = response();
    await login(request('POST', { password: password }), accepted);
    assert.equal(accepted.statusCode, 200);
    assert.deepEqual(JSON.parse(accepted.body), { authenticated: true, role: 'COMMITTEE_ADMIN' });
    const cookie = accepted.headers['set-cookie'];
    assert.match(cookie, /^sik_committee_admin_session=[a-f0-9]{64};/);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    assert.match(cookie, /Secure/);
    assert.equal(commands.some(function (command) {
      return command[0] === 'SET' && command[3] === 'EX' && command[4] === '28800';
    }), true);
    assert.doesNotMatch(JSON.stringify(commands), new RegExp(password));

    const dashboardResponse = response();
    await dashboard(request('GET', undefined, { cookie: cookie.split(';')[0] }), dashboardResponse);
    assert.equal(dashboardResponse.statusCode, 200);
    assert.match(dashboardResponse.body, /සිහිනයට කෝටියක් විධායක මණ්ඩලය/);

    const signedOut = response();
    await logout(request('POST', {}, { cookie: cookie.split(';')[0] }), signedOut);
    assert.equal(signedOut.statusCode, 200);
    assert.deepEqual(JSON.parse(signedOut.body), { signedOut: true });
    assert.match(signedOut.headers['set-cookie'], /Max-Age=0/);
    assert.match(signedOut.headers['set-cookie'], /HttpOnly/);
    assert.match(signedOut.headers['set-cookie'], /SameSite=Strict/);
    assert.match(signedOut.headers['set-cookie'], /Secure/);
  } finally {
    global.fetch = originalFetch;
    restoreEnvironment();
  }
});

test('password-only login remains rate limited by IP and shared credential', async function () {
  const restoreEnvironment = configureCommitteeAdmin('committee-test-password');
  const originalFetch = global.fetch;
  const counts = [6, 1, 1, 21];
  const commands = [];
  global.fetch = async function (url, options) {
    const command = JSON.parse(options.body);
    commands.push(command);
    return { ok: true, json: async function () { return { result: counts.shift() }; } };
  };
  try {
    const config = auth.getConfig();
    assert.equal(await auth.loginRateAllowed(config, request('POST', { password: 'x' })), false);
    assert.equal(await auth.loginRateAllowed(config, request('POST', { password: 'x' })), false);
    assert.match(commands[0][3], /^sik:committee-admin:login:ip:/);
    assert.equal(commands[1][3], 'sik:committee-admin:login:password');
    assert.equal(commands[3][3], 'sik:committee-admin:login:password');
  } finally {
    global.fetch = originalFetch;
    restoreEnvironment();
  }
});

test('expired committee session is rejected by the protected dashboard', async function () {
  const restoreEnvironment = configureCommitteeAdmin('committee-test-password');
  const originalFetch = global.fetch;
  global.fetch = async function () {
    return { ok: true, json: async function () { return { result: null }; } };
  };
  try {
    const res = response();
    await dashboard(request('GET', undefined, {
      cookie: 'sik_committee_admin_session=' + 'a'.repeat(64)
    }), res);
    assert.equal(res.statusCode, 302);
    assert.equal(res.headers.location, '/committee-admin/login');
    assert.match(res.headers['set-cookie'], /Max-Age=0/);
  } finally {
    global.fetch = originalFetch;
    restoreEnvironment();
  }
});

test('authenticated member GET works without Origin while mutations still require it', async function () {
  const restoreEnvironment = configureCommitteeAdmin('committee-test-password');
  const originalFetch = global.fetch;
  const originalGetSql = committeeStorage.getSql;
  global.fetch = async function () {
    return {
      ok: true,
      json: async function () {
        return { result: JSON.stringify({ role: 'COMMITTEE_ADMIN', permissions: ['committee-members:*'] }) };
      }
    };
  };
  committeeStorage.getSql = async function () {
    return { query: async function () { return []; } };
  };
  try {
    const readRequest = request('GET', undefined, {
      origin: undefined,
      cookie: 'sik_committee_admin_session=' + 'b'.repeat(64)
    });
    assert.equal(auth.isSameOrigin(readRequest), false);
    const readResponse = response();
    await members(readRequest, readResponse);
    assert.equal(readResponse.statusCode, 200);
    assert.deepEqual(JSON.parse(readResponse.body), { members: [] });

    const mutationResponse = response();
    await members(request('POST', { fullName: 'Member', position: 'Position' }, {
      origin: undefined,
      cookie: 'sik_committee_admin_session=' + 'b'.repeat(64)
    }), mutationResponse);
    assert.equal(mutationResponse.statusCode, 403);
    assert.deepEqual(JSON.parse(mutationResponse.body), { error: 'Request rejected.' });
  } finally {
    global.fetch = originalFetch;
    committeeStorage.getSql = originalGetSql;
    restoreEnvironment();
  }
});

test('existing owner session cookie cannot authorize committee member access', async function () {
  const restoreEnvironment = configureCommitteeAdmin('committee-test-password');
  const originalFetch = global.fetch;
  global.fetch = async function () {
    throw new Error('An existing owner cookie must not trigger committee session storage access.');
  };
  try {
    const res = response();
    await members(request('GET', undefined, {
      cookie: 'sik_admin_session=' + 'a'.repeat(64)
    }), res);
    assert.equal(res.statusCode, 401);
    assert.deepEqual(JSON.parse(res.body), { error: 'Committee Admin authentication required.' });
  } finally {
    global.fetch = originalFetch;
    restoreEnvironment();
  }
});
