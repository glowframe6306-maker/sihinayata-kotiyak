'use strict';

const crypto = require('node:crypto');

const SESSION_COOKIE = 'sik_admin_session';
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const RATE_WINDOW_SECONDS = 15 * 60;
const RATE_LIMIT_PER_IP = 5;
const RATE_LIMIT_PER_OWNER = 20;
const DIAGNOSTIC_CATEGORIES = new Set([
  'transport_timeout',
  'transport_error',
  'http_error',
  'redis_command_error',
  'invalid_response',
  'invalid_count',
  'unexpected_error'
]);
const RATE_LIMIT_SCRIPT = [
  "local count = redis.call('INCR', KEYS[1])",
  "if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end",
  'return count'
].join('\n');

function getConfig() {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  const passwordHash = process.env.ADMIN_PASSWORD_HASH;
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!username || (!password && !passwordHash) || !redisUrl || !redisToken) return null;

  let parsedUrl;
  try {
    parsedUrl = new URL(redisUrl);
  } catch (error) {
    return null;
  }

  if (parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password) return null;

  return { username, password: password || '', passwordHash: passwordHash || '', redisUrl, redisToken };
}

function setSecurityHeaders(res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Vary', 'Cookie');
}

function sendJson(res, statusCode, payload) {
  setSecurityHeaders(res);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function requestHasQuery(req) {
  if (typeof req.url !== 'string') return false;
  return new URL(req.url, 'http://localhost').search.length > 0;
}

function getHeader(req, name) {
  const value = req.headers && req.headers[name.toLowerCase()];
  if (Array.isArray(value)) return value.join(',');
  return typeof value === 'string' ? value : '';
}

function isSameOrigin(req) {
  const origin = getHeader(req, 'origin');
  const host = getHeader(req, 'x-forwarded-host') || getHeader(req, 'host');
  const forwardedProtocol = getHeader(req, 'x-forwarded-proto').split(',')[0].trim();
  const protocol = forwardedProtocol || (process.env.VERCEL === '1' ? 'https' : 'http');

  if (!origin || !host || (protocol !== 'http' && protocol !== 'https')) return false;

  try {
    const parsedOrigin = new URL(origin);
    const expectedOrigin = new URL(protocol + '://' + host);
    return parsedOrigin.origin === expectedOrigin.origin;
  } catch (error) {
    return false;
  }
}

function isValidJsonRequest(req) {
  const contentType = getHeader(req, 'content-type');
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) return false;

  const contentLength = getHeader(req, 'content-length');
  if (contentLength && (!/^\d+$/.test(contentLength) || Number(contentLength) > 4096)) return false;

  try {
    return Buffer.byteLength(JSON.stringify(req.body)) <= 4096;
  } catch (error) {
    return false;
  }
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

function constantTimeEqual(left, right) {
  return crypto.timingSafeEqual(sha256(left), sha256(right));
}

function credentialsMatch(config, username, password) {
  const usernameMatches = constantTimeEqual(username, config.username);
  let passwordMatches = false;
  if (config.passwordHash) {
    const parts = config.passwordHash.split('$');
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
          passwordMatches = crypto.timingSafeEqual(actual, expected);
        } catch (error) { passwordMatches = false; }
      }
    }
  } else if (config.password) {
    passwordMatches = constantTimeEqual(password, config.password);
  }
  return usernameMatches && passwordMatches;
}

function getClientAddress(req) {
  const forwardedFor = getHeader(req, 'x-forwarded-for');
  if (forwardedFor) {
    const addresses = forwardedFor.split(',');
    const clientAddress = addresses[addresses.length - 1].trim();
    if (clientAddress) return clientAddress.slice(0, 128);
  }

  return getHeader(req, 'x-real-ip') || (req.socket && req.socket.remoteAddress) || 'unknown';
}

async function redisCommand(config, command) {
  const controller = new AbortController();
  const timeout = setTimeout(function () { controller.abort(); }, 5000);
  let response;

  try {
    response = await fetch(config.redisUrl, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + config.redisToken,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(command),
      signal: controller.signal
    });
  } catch (error) {
    throw createStorageError(controller.signal.aborted ? 'transport_timeout' : 'transport_error');
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) throw createStorageError('http_error', undefined, response.status);

  let payload;
  try {
    payload = await response.json();
  } catch (error) {
    throw createStorageError('invalid_response');
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload) ||
      Object.prototype.hasOwnProperty.call(payload, 'error') ||
      !Object.prototype.hasOwnProperty.call(payload, 'result')) {
    const category = payload && typeof payload === 'object' &&
      Object.prototype.hasOwnProperty.call(payload, 'error')
      ? 'redis_command_error'
      : 'invalid_response';
    throw createStorageError(category);
  }

  return payload.result;
}

function createStorageError(category, stage, httpStatus) {
  const error = new Error('Admin storage is unavailable.');
  error.diagnosticCategory = DIAGNOSTIC_CATEGORIES.has(category) ? category : 'unexpected_error';
  if (stage) error.diagnosticStage = stage;
  if (Number.isInteger(httpStatus) && httpStatus >= 100 && httpStatus <= 599) {
    error.diagnosticHttpStatus = httpStatus;
  }
  return error;
}

async function incrementRateLimit(config, key, stage) {
  let count;
  try {
    count = await redisCommand(config, [
      'EVAL',
      RATE_LIMIT_SCRIPT,
      '1',
      key,
      String(RATE_WINDOW_SECONDS)
    ]);
  } catch (error) {
    const category = error && typeof error === 'object' &&
      DIAGNOSTIC_CATEGORIES.has(error.diagnosticCategory)
      ? error.diagnosticCategory
      : 'unexpected_error';
    const httpStatus = error && typeof error === 'object'
      ? error.diagnosticHttpStatus
      : undefined;
    throw createStorageError(category, stage, httpStatus);
  }

  let numericCount;
  try {
    numericCount = Number(count);
  } catch (error) {
    throw createStorageError('invalid_count', stage);
  }
  if (!Number.isSafeInteger(numericCount) || numericCount < 1) {
    throw createStorageError('invalid_count', stage);
  }
  return numericCount;
}

async function isLoginRateAllowed(config, req) {
  const addressHash = sha256(getClientAddress(req)).toString('hex');
  const ownerHash = sha256(config.username).toString('hex');
  const ipCount = await incrementRateLimit(config, 'sik:admin:login:ip:' + addressHash, 'rate_limit_ip');
  const ownerCount = await incrementRateLimit(config, 'sik:admin:login:owner:' + ownerHash, 'rate_limit_owner');
  return ipCount <= RATE_LIMIT_PER_IP && ownerCount <= RATE_LIMIT_PER_OWNER;
}

function sessionKey(token) {
  return 'sik:admin:session:' + sha256(token).toString('hex');
}

function readSessionToken(req) {
  const cookieHeader = getHeader(req, 'cookie');
  const cookie = cookieHeader.split(';').map(function (part) { return part.trim(); }).find(function (part) {
    return part.indexOf(SESSION_COOKIE + '=') === 0;
  });
  if (!cookie) return null;

  const token = cookie.slice(SESSION_COOKIE.length + 1);
  return /^[a-f0-9]{64}$/.test(token) ? token : null;
}

function secureCookie(req) {
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production' ||
    getHeader(req, 'x-forwarded-proto').split(',')[0].trim() === 'https';
}

function serializeSessionCookie(req, token) {
  return SESSION_COOKIE + '=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
    SESSION_TTL_SECONDS + (secureCookie(req) ? '; Secure' : '');
}

function serializeClearedCookie(req) {
  return SESSION_COOKIE + '=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT' +
    (secureCookie(req) ? '; Secure' : '');
}

async function createOwnerSession(config) {
  const token = crypto.randomBytes(32).toString('hex');
  const session = JSON.stringify({ role: 'OWNER', permissions: ['*'] });
  const result = await redisCommand(config, [
    'SET',
    sessionKey(token),
    session,
    'EX',
    String(SESSION_TTL_SECONDS)
  ]);
  if (result !== 'OK') throw new Error('Admin storage is unavailable.');
  return token;
}

async function getSession(config, req) {
  const token = readSessionToken(req);
  if (!token) return null;

  const storedSession = await redisCommand(config, ['GET', sessionKey(token)]);
  if (typeof storedSession !== 'string') return null;

  let session;
  try {
    session = JSON.parse(storedSession);
  } catch (error) {
    return null;
  }

  if (!session || typeof session !== 'object' || typeof session.role !== 'string') return null;
  if (session.role !== 'OWNER' && session.role !== 'ADMIN') return null;
  if (!Array.isArray(session.permissions) || !session.permissions.every(function (permission) {
    return typeof permission === 'string';
  })) return null;

  return { role: session.role, permissions: session.permissions };
}

function hasPermission(session, permission) {
  if (!session) return false;
  if (session.role === 'OWNER') return true;
  return session.role === 'ADMIN' &&
    (session.permissions.includes('*') || session.permissions.includes(permission));
}

async function revokeSession(config, req) {
  const token = readSessionToken(req);
  if (!token) return;
  await redisCommand(config, ['DEL', sessionKey(token)]);
}

module.exports = {
  SESSION_TTL_SECONDS,
  getConfig,
  setSecurityHeaders,
  sendJson,
  requestHasQuery,
  getHeader,
  isSameOrigin,
  isValidJsonRequest,
  parseLoginBody,
  credentialsMatch,
  isLoginRateAllowed,
  serializeSessionCookie,
  serializeClearedCookie,
  createOwnerSession,
  getSession,
  hasPermission,
  revokeSession
};
