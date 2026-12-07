'use strict';

const crypto = require('node:crypto');

const COOKIE = 'sik_committee_admin_session';
const TTL_SECONDS = 8 * 60 * 60;
const RATE_WINDOW_SECONDS = 15 * 60;

function header(req, name) {
  const value = req.headers && req.headers[name.toLowerCase()];
  if (Array.isArray(value)) return value.join(',');
  return typeof value === 'string' ? value : '';
}

function getConfig() {
  const username = process.env.COMMITTEE_ADMIN_USERNAME;
  const passwordHash = process.env.COMMITTEE_ADMIN_PASSWORD_HASH;
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!username || !passwordHash || !redisUrl || !redisToken) return null;
  try {
    const parsed = new URL(redisUrl);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
  } catch (error) { return null; }
  return { username, passwordHash, redisUrl, redisToken };
}

function sendJson(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.statusCode = status;
  res.end(JSON.stringify(payload));
}

function isSameOrigin(req) {
  const origin = header(req, 'origin');
  const host = header(req, 'x-forwarded-host') || header(req, 'host');
  const protocol = (header(req, 'x-forwarded-proto').split(',')[0].trim()) ||
    (process.env.VERCEL === '1' ? 'https' : 'http');
  if (!origin || !host) return false;
  try { return new URL(origin).origin === new URL(protocol + '://' + host).origin; }
  catch (error) { return false; }
}

function parseLoginBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  if (Object.keys(body).some(function (key) { return key !== 'username' && key !== 'password'; })) return null;
  if (typeof body.username !== 'string' || typeof body.password !== 'string') return null;
  if (body.username.length > 128 || body.password.length > 1024) return null;
  return { username: body.username, password: body.password };
}

function sha256(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function credentialsMatch(config, username, password) {
  const userOk = crypto.timingSafeEqual(sha256(username), sha256(config.username));
  const parts = config.passwordHash.split('$');
  let passwordOk = false;
  if (parts.length === 6 && parts[0] === 'scrypt') {
    const cost = Number(parts[1]), blockSize = Number(parts[2]), parallel = Number(parts[3]);
    const salt = Buffer.from(parts[4], 'base64');
    const expected = Buffer.from(parts[5], 'base64');
    if (Number.isSafeInteger(cost) && cost >= 16384 && cost <= 1048576 &&
        Number.isSafeInteger(blockSize) && blockSize >= 8 && blockSize <= 64 &&
        Number.isSafeInteger(parallel) && parallel >= 1 && parallel <= 16 &&
        salt.length >= 16 && salt.length <= 64 && expected.length === 64) {
      try {
        const actual = crypto.scryptSync(password, salt, 64, {
          N: cost, r: blockSize, p: parallel, maxmem: 64 * 1024 * 1024
        });
        passwordOk = crypto.timingSafeEqual(actual, expected);
      } catch (error) { passwordOk = false; }
    }
  }
  return userOk && passwordOk;
}

async function redisCommand(config, command) {
  const controller = new AbortController();
  const timeout = setTimeout(function () { controller.abort(); }, 5000);
  let response;
  try {
    response = await fetch(config.redisUrl, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + config.redisToken, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
      signal: controller.signal
    });
  } finally { clearTimeout(timeout); }
  if (!response.ok) throw new Error('Committee admin storage unavailable.');
  const payload = await response.json();
  if (!payload || Object.prototype.hasOwnProperty.call(payload, 'error') ||
      !Object.prototype.hasOwnProperty.call(payload, 'result')) {
    throw new Error('Committee admin storage unavailable.');
  }
  return payload.result;
}

function clientAddress(req) {
  const forwarded = header(req, 'x-forwarded-for');
  if (forwarded) return forwarded.split(',').pop().trim().slice(0, 128);
  return header(req, 'x-real-ip') || (req.socket && req.socket.remoteAddress) || 'unknown';
}

async function loginRateAllowed(config, req) {
  const addressHash = sha256(clientAddress(req)).toString('hex');
  const usernameHash = sha256(config.username).toString('hex');
  const script = "local count=redis.call('INCR',KEYS[1]);if count==1 then redis.call('EXPIRE',KEYS[1],ARGV[1])end;return count";
  const ipCount = Number(await redisCommand(config, ['EVAL', script, '1',
    'sik:committee-admin:login:ip:' + addressHash, String(RATE_WINDOW_SECONDS)]));
  const ownerCount = Number(await redisCommand(config, ['EVAL', script, '1',
    'sik:committee-admin:login:admin:' + usernameHash, String(RATE_WINDOW_SECONDS)]));
  return Number.isSafeInteger(ipCount) && Number.isSafeInteger(ownerCount) &&
    ipCount <= 5 && ownerCount <= 20;
}

function sessionKey(token) {
  return 'sik:committee-admin:session:' + sha256(token).toString('hex');
}

function readToken(req) {
  const part = header(req, 'cookie').split(';').map(function (item) { return item.trim(); }).find(function (item) {
    return item.indexOf(COOKIE + '=') === 0;
  });
  if (!part) return null;
  const token = part.slice(COOKIE.length + 1);
  return /^[a-f0-9]{64}$/.test(token) ? token : null;
}

function secureCookie(req) {
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production' ||
    header(req, 'x-forwarded-proto').split(',')[0].trim() === 'https';
}

function serializeCookie(req, token) {
  return COOKIE + '=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + TTL_SECONDS +
    (secureCookie(req) ? '; Secure' : '');
}

function serializeClearedCookie(req) {
  return COOKIE + '=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT' +
    (secureCookie(req) ? '; Secure' : '');
}

async function createSession(config) {
  const token = crypto.randomBytes(32).toString('hex');
  const result = await redisCommand(config, [
    'SET', sessionKey(token), JSON.stringify({ role: 'COMMITTEE_ADMIN', permissions: ['committee-members:*'] }),
    'EX', String(TTL_SECONDS)
  ]);
  if (result !== 'OK') throw new Error('Committee admin session unavailable.');
  return token;
}

async function getSession(config, req) {
  const token = readToken(req);
  if (!token) return null;
  const stored = await redisCommand(config, ['GET', sessionKey(token)]);
  if (typeof stored !== 'string') return null;
  try {
    const session = JSON.parse(stored);
    return session && session.role === 'COMMITTEE_ADMIN' ? session : null;
  } catch (error) { return null; }
}

async function revokeSession(config, req) {
  const token = readToken(req);
  if (token) await redisCommand(config, ['DEL', sessionKey(token)]);
}

module.exports = {
  getConfig, sendJson, isSameOrigin, parseLoginBody, credentialsMatch,
  loginRateAllowed, createSession, getSession, revokeSession,
  serializeCookie, serializeClearedCookie
};
