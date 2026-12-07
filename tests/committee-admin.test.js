'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const auth = require('../lib/committee-admin-auth');
const login = require('../api/committee-admin/login');
const members = require('../api/committee-admin/members');
const dashboard = require('../api/committee-admin/dashboard');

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

test('committee admin uses separate routes, cookie, and API namespace', function () {
  const vercel = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8'));
  assert.ok(vercel.rewrites.some(function (rule) { return rule.source === '/committee-admin/dashboard' && rule.destination === '/api/committee-admin/dashboard'; }));
  assert.ok(vercel.rewrites.some(function (rule) { return rule.source === '/committee-admin/login'; }));

  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /logoClicks|clicks>=5/);
  assert.match(html, /\/api\/committee-admin\/login/);
  assert.doesNotMatch(html, /\/api\/admin\/login/);
});

test('committee admin authentication is separate and fails closed without its config', async function () {
  const names = ['COMMITTEE_ADMIN_USERNAME', 'COMMITTEE_ADMIN_PASSWORD_HASH', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'VERCEL'];
  const previous = Object.fromEntries(names.map(function (name) { return [name, process.env[name]]; }));
  names.forEach(function (name) { delete process.env[name]; });
  try {
    const res = response();
    await login(request('POST', { username: 'any', password: 'any' }), res);
    assert.equal(res.statusCode, 503);
  } finally {
    names.forEach(function (name) { if (previous[name] === undefined) delete process.env[name]; else process.env[name] = previous[name]; });
  }
});

test('existing owner session cookie cannot authorize committee member access', async function () {
  const names = ['COMMITTEE_ADMIN_USERNAME', 'COMMITTEE_ADMIN_PASSWORD_HASH', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'VERCEL'];
  const previous = Object.fromEntries(names.map(function (name) { return [name, process.env[name]]; }));
  process.env.COMMITTEE_ADMIN_USERNAME = 'test-committee-admin';
  process.env.COMMITTEE_ADMIN_PASSWORD_HASH = 'test-hash';
  process.env.UPSTASH_REDIS_REST_URL = 'https://redis.example.test';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token';
  process.env.VERCEL = '1';
  const res = response();
  try {
    await members(request('GET', undefined, {
      cookie: 'sik_admin_session=' + 'a'.repeat(64)
    }), res);
    assert.equal(res.statusCode, 401);
    assert.deepEqual(JSON.parse(res.body), { error: 'Committee Admin authentication required.' });
  } finally {
    names.forEach(function (name) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  }
});
