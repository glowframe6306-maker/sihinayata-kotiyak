'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const test = require('node:test');
const auth = require('../lib/admin-auth');
const login = require('../api/admin/login');
const session = require('../api/admin/session');
const logout = require('../api/admin/logout');
const dashboard = require('../api/admin/dashboard');

const environmentNames = [
  'ADMIN_USERNAME',
  'ADMIN_PASSWORD',
  'UPSTASH_REDIS_REST_URL',
  'UPSTASH_REDIS_REST_TOKEN',
  'VERCEL'
];
const originalEnvironment = Object.fromEntries(environmentNames.map(function (name) {
  return [name, process.env[name]];
}));
const originalFetch = global.fetch;
const testUsername = 'test-owner-' + crypto.randomBytes(8).toString('hex');
const testPassword = crypto.randomBytes(32).toString('hex');
const testRedisToken = crypto.randomBytes(32).toString('hex');
let redis;
let fetchCalls;

function configureTestEnvironment() {
  process.env.ADMIN_USERNAME = testUsername;
  process.env.ADMIN_PASSWORD = testPassword;
  process.env.UPSTASH_REDIS_REST_URL = 'https://redis.example.test';
  process.env.UPSTASH_REDIS_REST_TOKEN = testRedisToken;
  process.env.VERCEL = '1';
  redis = new Map();
  fetchCalls = 0;
  global.fetch = async function (url, options) {
    fetchCalls += 1;
    assert.equal(url, process.env.UPSTASH_REDIS_REST_URL);
    assert.equal(options.headers.Authorization, 'Bearer ' + process.env.UPSTASH_REDIS_REST_TOKEN);

    const command = JSON.parse(options.body);
    let result;
    if (command[0] === 'EVAL') {
      const key = command[3];
      result = Number(redis.get(key) || 0) + 1;
      redis.set(key, result);
    } else if (command[0] === 'SET') {
      redis.set(command[1], command[2]);
      result = 'OK';
    } else if (command[0] === 'GET') {
      result = redis.has(command[1]) ? redis.get(command[1]) : null;
    } else if (command[0] === 'DEL') {
      result = redis.delete(command[1]) ? 1 : 0;
    } else {
      throw new Error('Unexpected mocked Redis command.');
    }

    return { ok: true, json: async function () { return { result: result }; } };
  };
}

function restoreTestEnvironment() {
  environmentNames.forEach(function (name) {
    if (originalEnvironment[name] === undefined) delete process.env[name];
    else process.env[name] = originalEnvironment[name];
  });
  global.fetch = originalFetch;
}

function makeRequest(method, url, body, headers) {
  const serializedBody = body === undefined ? '' : JSON.stringify(body);
  return {
    method: method,
    url: url,
    body: body,
    headers: Object.assign({
      host: 'admin.example.test',
      origin: 'https://admin.example.test',
      'x-forwarded-host': 'admin.example.test',
      'x-forwarded-proto': 'https',
      'x-forwarded-for': '203.0.113.8',
      'content-type': 'application/json',
      'content-length': String(Buffer.byteLength(serializedBody))
    }, headers || {})
  };
}

function makeResponse() {
  return {
    headers: {},
    statusCode: 200,
    setHeader: function (name, value) { this.headers[name.toLowerCase()] = value; },
    end: function (body) { this.body = body || ''; }
  };
}

function responseBody(res) {
  return res.body ? JSON.parse(res.body) : null;
}

function cookieFrom(res) {
  return res.headers['set-cookie'].split(';')[0];
}

test.beforeEach(configureTestEnvironment);
test.afterEach(restoreTestEnvironment);

test('Owner login creates a protected, revocable session', async function () {
  const loginResponse = makeResponse();
  await login(makeRequest('POST', '/api/admin/login', {
    username: testUsername,
    password: testPassword
  }), loginResponse);

  assert.equal(loginResponse.statusCode, 200);
  assert.deepEqual(responseBody(loginResponse), { authenticated: true, role: 'OWNER' });
  assert.equal(loginResponse.body.includes(testPassword), false);
  assert.equal(loginResponse.body.includes(testUsername), false);
  assert.match(loginResponse.headers['set-cookie'], /HttpOnly/);
  assert.match(loginResponse.headers['set-cookie'], /Secure/);
  assert.match(loginResponse.headers['set-cookie'], /SameSite=Strict/);
  assert.match(loginResponse.headers['set-cookie'], /Max-Age=28800/);
  const cookie = cookieFrom(loginResponse);

  const sessionResponse = makeResponse();
  await session(makeRequest('GET', '/api/admin/session', undefined, { cookie: cookie }), sessionResponse);
  assert.equal(sessionResponse.statusCode, 200);
  assert.deepEqual(responseBody(sessionResponse), { authenticated: true, role: 'OWNER' });

  const dashboardResponse = makeResponse();
  await dashboard(makeRequest('GET', '/api/admin/dashboard', undefined, { cookie: cookie }), dashboardResponse);
  assert.equal(dashboardResponse.statusCode, 200);
  const expectedPages = [
    ['dashboard', 'DASHBOARD'],
    ['executive-committee', 'EXECUTIVE COMMITTEE'],
    ['registration', 'REGISTRATION'],
    ['approvals', 'APPROVALS'],
    ['notifications', 'NOTIFICATIONS'],
    ['reports-and-analytics', 'REPORTS AND ANALYTICS'],
    ['system-health', 'SYSTEM HEALTH'],
    ['system-settings', 'SYSTEM SETTINGS'],
    ['application-new-registration', 'APPLICATION FOR NEW REGISTRATION'],
    ['application-contact-executive-board', 'APPLICATION FOR CONTACT EXECUTIVE BOARD'],
    ['ticket-numbers', 'TICKET NUMBERS'],
    ['social-media', 'SOCIAL MEDIA'],
    ['about', 'ABOUT'],
    ['gallery', 'GALLERY'],
    ['new-admin-co-owner', 'NEW ADMIN / CO-OWNER']
  ];
  const navMatch = dashboardResponse.body.match(
    /<nav class="section-nav" id="section-nav"[\s\S]*?<\/nav>/
  );
  assert.ok(navMatch);
  const navOptions = Array.from(navMatch[0].matchAll(
    /<a class="nav-link" data-section-link href="#([^"]+)">([\s\S]*?)<\/a>/g
  )).map(function (match) {
    return [match[1], match[2].replace(/<[^>]*>/g, '').trim()];
  });
  assert.deepEqual(navOptions, expectedPages);

  const mainMatch = dashboardResponse.body.match(/<main class="main" id="main">([\s\S]*?)<\/main>/);
  assert.ok(mainMatch);
  assert.equal((mainMatch[1].match(/<h1\b/g) || []).length, 17);
  expectedPages.forEach(function (page, index) {
    const openingTag = index === 0
      ? '<section class="dashboard-page dashboard-overview" data-dashboard-page id="dashboard"'
      : '<section class="dashboard-page" data-dashboard-page id="' + page[0] + '"';
    assert.ok(mainMatch[1].includes(openingTag), 'Page should exist: ' + page[1]);
    if (page[0] === 'executive-committee') {
      assert.ok(mainMatch[1].includes('<h1 id="page-executive-committee" lang="si">සිහිනයට කෝටියක් විධායක මණ්ඩලය</h1>'));
    } else {
      assert.ok(mainMatch[1].includes('<h1 id="page-' + page[0] + '">' + page[1] + '</h1>'));
    }
    if (index > 0) {
      if (page[0] === 'registration') {
        assert.match(mainMatch[1], /<section class="dashboard-page" data-dashboard-page id="registration" aria-labelledby="page-registration" hidden>\s*<h1 id="page-registration">REGISTRATION<\/h1>\s*<div class="registration-manager" id="registration-manager">/);
      } else if (page[0] === 'executive-committee') {
        assert.match(mainMatch[1], /<section class="dashboard-page" data-dashboard-page id="executive-committee" aria-labelledby="page-executive-committee" hidden>\s*<h1 id="page-executive-committee" lang="si">සිහිනයට කෝටියක් විධායක මණ්ඩලය<\/h1>/);
      } else {
        assert.match(mainMatch[1], new RegExp(
          '<section class="dashboard-page" data-dashboard-page id="' + page[0] +
          '" aria-labelledby="page-' + page[0] + '" hidden>\\s*<h1 id="page-' +
          page[0] + '">' + page[1] + '<\\/h1>\\s*<\\/section>'
        ));
      }
    }
  });
  const dashboardStart = mainMatch[1].indexOf(
    '<section class="dashboard-page dashboard-overview" data-dashboard-page id="dashboard"'
  );
  const nextPageStart = mainMatch[1].indexOf(
    '<section class="dashboard-page" data-dashboard-page id="users-management"',
    dashboardStart
  );
  assert.notEqual(dashboardStart, -1);
  assert.notEqual(nextPageStart, -1);
  const dashboardHtml = mainMatch[1].slice(dashboardStart, nextPageStart);
  [
    'TOTAL ADMIN',
    'TOTAL CO-OWNERS',
    'TOTAL QUIZZES',
    'TOTAL REGISTRATIONS',
    'TOTAL REQUESTS',
    'TOTAL APPROVALS',
    'Registration Analytics',
    'Daily Registrations',
    'Weekly Registrations',
    'Monthly Registrations',
    'Quiz Analytics',
    'Upcoming Quizzes',
    'Ongoing Quizzes',
    'Completed Quizzes',
    'Recent Activities',
    'Latest Registrations',
    'Recent Quiz Activities',
    'Notifications &amp; Alerts',
    'Important Notifications',
    'Pending Items'
  ].forEach(function (label) {
    assert.ok(dashboardHtml.includes(label), 'Dashboard should include ' + label);
  });
  assert.equal((dashboardHtml.match(/<article class="dash-card dash-stat">/g) || []).length, 6);
  assert.equal((dashboardHtml.match(/class="dash-stat-value">Unavailable/g) || []).length, 6);
  assert.doesNotMatch(dashboardHtml, />(?:0|[1-9]\d*)<\/strong>|data-\w+="(?:\d+|[A-Z0-9-]+)"/);
  const otherPagesHtml = mainMatch[1].slice(nextPageStart);
  assert.doesNotMatch(otherPagesHtml, /<article|<table|<canvas|dash-stat|Registration Analytics|Quiz Analytics/);
  assert.doesNotMatch(dashboardResponse.body, /Administrative tools can be added here/);
  assert.doesNotMatch(dashboardResponse.body, /ADMIN_PASSWORD|UPSTASH_REDIS_REST_TOKEN/);
  assert.match(dashboardResponse.body, /id="logout"/);
  assert.match(dashboardResponse.body, /href="\/" aria-label="Sihinayata Kotiyak public website"/);
  assert.match(dashboardResponse.headers['content-security-policy'], /frame-ancestors 'none'/);

  const logoutResponse = makeResponse();
  await logout(makeRequest('POST', '/api/admin/logout', {}, { cookie: cookie }), logoutResponse);
  assert.equal(logoutResponse.statusCode, 200);
  assert.deepEqual(responseBody(logoutResponse), { signedOut: true });
  assert.match(logoutResponse.headers['set-cookie'], /Max-Age=0/);

  const rejectedSession = makeResponse();
  await session(makeRequest('GET', '/api/admin/session', undefined, { cookie: cookie }), rejectedSession);
  assert.equal(rejectedSession.statusCode, 200);
  assert.deepEqual(responseBody(rejectedSession), { authenticated: false });
});

test('invalid credentials are generic and login rejects unsafe requests', async function () {
  const wrongUsername = makeResponse();
  await login(makeRequest('POST', '/api/admin/login', {
    username: testUsername + '-wrong',
    password: testPassword
  }), wrongUsername);

  const wrongPassword = makeResponse();
  await login(makeRequest('POST', '/api/admin/login', {
    username: testUsername,
    password: 'wrong-password'
  }), wrongPassword);

  assert.equal(wrongUsername.statusCode, 401);
  assert.equal(wrongPassword.statusCode, 401);
  assert.deepEqual(responseBody(wrongUsername), responseBody(wrongPassword));

  const wrongMethod = makeResponse();
  await login(makeRequest('GET', '/api/admin/login'), wrongMethod);
  assert.equal(wrongMethod.statusCode, 405);
  assert.equal(wrongMethod.headers.allow, 'POST');

  const queryCredentials = makeResponse();
  await login(makeRequest('POST', '/api/admin/login?username=' + encodeURIComponent(testUsername), {
    username: testUsername,
    password: testPassword
  }), queryCredentials);
  assert.equal(queryCredentials.statusCode, 400);

  const foreignOrigin = makeResponse();
  await login(makeRequest('POST', '/api/admin/login', {
    username: testUsername,
    password: testPassword
  }, { origin: 'https://attacker.example' }), foreignOrigin);
  assert.equal(foreignOrigin.statusCode, 403);
});

test('shared rate limiting rejects repeated failures', async function () {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const res = makeResponse();
    await login(makeRequest('POST', '/api/admin/login', {
      username: testUsername,
      password: 'wrong-password'
    }), res);
    assert.equal(res.statusCode, 401);
  }

  const limited = makeResponse();
  await login(makeRequest('POST', '/api/admin/login', {
    username: testUsername,
    password: 'wrong-password'
  }), limited);
  assert.equal(limited.statusCode, 429);
  assert.equal(limited.headers['retry-after'], '900');
});

test('login failures log only the stage without exposing sensitive data', async function () {
  const originalIsLoginRateAllowed = auth.isLoginRateAllowed;
  const originalCredentialsMatch = auth.credentialsMatch;
  const originalRevokeSession = auth.revokeSession;
  const originalCreateOwnerSession = auth.createOwnerSession;
  const originalConsoleError = console.error;
  const logs = [];

  console.error = function () {
    logs.push(Array.from(arguments));
  };

  try {
    const scenarios = [
      {
        stage: 'rate_limit',
        fail: async function () {
          auth.isLoginRateAllowed = async function () { throw new Error(testPassword); };
        }
      },
      {
        stage: 'credential_check',
        fail: async function () {
          auth.isLoginRateAllowed = async function () { return true; };
          auth.credentialsMatch = function () { throw new Error(testPassword); };
        }
      },
      {
        stage: 'revoke_existing_session',
        fail: async function () {
          auth.isLoginRateAllowed = async function () { return true; };
          auth.revokeSession = async function () { throw new Error(testRedisToken); };
        }
      },
      {
        stage: 'create_session',
        fail: async function () {
          auth.isLoginRateAllowed = async function () { return true; };
          auth.revokeSession = async function () {};
          auth.createOwnerSession = async function () { throw new Error(testUsername); };
        }
      }
    ];

    for (const scenario of scenarios) {
      auth.isLoginRateAllowed = originalIsLoginRateAllowed;
      auth.credentialsMatch = originalCredentialsMatch;
      auth.revokeSession = originalRevokeSession;
      auth.createOwnerSession = originalCreateOwnerSession;
      await scenario.fail();

      const res = makeResponse();
      await login(makeRequest('POST', '/api/admin/login', {
        username: testUsername,
        password: testPassword
      }, { cookie: 'sik_admin_session=' + testRedisToken }), res);

      assert.equal(res.statusCode, 503);
      assert.deepEqual(responseBody(res), { error: 'Sign-in is temporarily unavailable.' });
      const stageLog = logs.splice(0);
      assert.deepEqual(stageLog, [['Admin login failure stage: ' + scenario.stage + '; category: unexpected_error']]);
      const loggedData = JSON.stringify(stageLog);
      assert.equal(loggedData.includes(testUsername), false);
      assert.equal(loggedData.includes(testPassword), false);
      assert.equal(loggedData.includes(testRedisToken), false);
    }
  } finally {
    auth.isLoginRateAllowed = originalIsLoginRateAllowed;
    auth.credentialsMatch = originalCredentialsMatch;
    auth.revokeSession = originalRevokeSession;
    auth.createOwnerSession = originalCreateOwnerSession;
    console.error = originalConsoleError;
  }
});

test('rate-limit EVAL failures log their operation and safe category', async function () {
  const originalFetch = global.fetch;
  const originalAbortController = global.AbortController;
  const originalConsoleError = console.error;
  const logs = [];
  let rejectedHttpBodyRead = false;
  const scenarios = [
    {
      failAt: 1,
      stage: 'rate_limit_ip',
      category: 'redis_command_error',
      response: { ok: true, json: async function () { return { error: testPassword }; } }
    },
    {
      failAt: 2,
      stage: 'rate_limit_owner',
      category: 'redis_command_error',
      response: { ok: true, json: async function () { return { error: testPassword }; } }
    },
    {
      failAt: 1,
      stage: 'rate_limit_ip',
      category: 'transport_error',
      throwError: true
    },
    {
      failAt: 1,
      stage: 'rate_limit_ip',
      category: 'http_error',
      httpStatus: 429,
      response: {
        ok: false,
        status: 429,
        headers: { Authorization: 'Bearer ' + testRedisToken },
        json: async function () {
          rejectedHttpBodyRead = true;
          return { error: testPassword };
        }
      }
    },
    {
      failAt: 1,
      stage: 'rate_limit_ip',
      category: 'invalid_response',
      response: { ok: true, json: async function () { throw new Error(testPassword); } }
    },
    {
      failAt: 1,
      stage: 'rate_limit_ip',
      category: 'invalid_count',
      response: { ok: true, json: async function () { return { result: 'invalid' }; } }
    },
    {
      failAt: 1,
      stage: 'rate_limit_ip',
      category: 'transport_timeout',
      throwError: true,
      aborted: true
    }
  ];

  console.error = function () {
    logs.push(Array.from(arguments));
  };

  try {
    for (const scenario of scenarios) {
      let evalCalls = 0;
      global.AbortController = scenario.aborted
        ? class { constructor() { this.signal = { aborted: true }; } abort() {} }
        : originalAbortController;
      global.fetch = async function (url, options) {
        const command = JSON.parse(options.body);
        if (command[0] !== 'EVAL') return originalFetch(url, options);
        evalCalls += 1;
        if (evalCalls < scenario.failAt) return originalFetch(url, options);
        if (scenario.throwError) throw new Error(testRedisToken);
        return scenario.response;
      };

      const res = makeResponse();
      await login(makeRequest('POST', '/api/admin/login', {
        username: testUsername,
        password: testPassword
      }), res);

      assert.equal(res.statusCode, 503);
      assert.equal(evalCalls, scenario.failAt);
      if (scenario.category === 'http_error') assert.equal(rejectedHttpBodyRead, false);
      const stageLog = logs.splice(0);
      assert.deepEqual(stageLog, [[
        'Admin login failure stage: ' + scenario.stage + '; category: ' + scenario.category +
          (scenario.httpStatus ? '; http_status: ' + scenario.httpStatus : '')
      ]]);
      const loggedData = JSON.stringify(stageLog);
      assert.equal(loggedData.includes(testUsername), false);
      assert.equal(loggedData.includes(testPassword), false);
      assert.equal(loggedData.includes(testRedisToken), false);
    }
  } finally {
    global.fetch = originalFetch;
    global.AbortController = originalAbortController;
    console.error = originalConsoleError;
  }
});

test('missing server configuration fails closed without contacting storage', async function () {
  delete process.env.ADMIN_PASSWORD;
  const res = makeResponse();
  await login(makeRequest('POST', '/api/admin/login', {
    username: testUsername,
    password: testPassword
  }), res);

  assert.equal(res.statusCode, 503);
  assert.deepEqual(responseBody(res), { error: 'Sign-in is temporarily unavailable.' });
  assert.equal(fetchCalls, 0);
});

test('missing Upstash configuration fails closed', async function () {
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  const res = makeResponse();
  await login(makeRequest('POST', '/api/admin/login', {
    username: testUsername,
    password: testPassword
  }), res);

  assert.equal(res.statusCode, 503);
  assert.deepEqual(responseBody(res), { error: 'Sign-in is temporarily unavailable.' });
  assert.equal(fetchCalls, 0);
});

test('dashboard redirects when no valid Owner session is present', async function () {
  const res = makeResponse();
  await dashboard(makeRequest('GET', '/api/admin/dashboard'), res);
  assert.equal(res.statusCode, 302);
  assert.equal(res.headers.location, '/adminportal');
  assert.match(res.headers['set-cookie'], /Max-Age=0/);
});

test('dashboard rejects non-Owner sessions with dashboard permission', async function () {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token, 'utf8').digest('hex');
  redis.set('sik:admin:session:' + tokenHash, JSON.stringify({
    role: 'ADMIN',
    permissions: ['admin:dashboard']
  }));
  const res = makeResponse();

  await dashboard(makeRequest('GET', '/api/admin/dashboard', undefined, {
    cookie: 'sik_admin_session=' + token
  }), res);

  assert.equal(res.statusCode, 302);
  assert.equal(res.headers.location, '/adminportal');
  assert.match(res.headers['set-cookie'], /Max-Age=0/);
  assert.doesNotMatch(res.body, /Owner Dashboard/);
});
