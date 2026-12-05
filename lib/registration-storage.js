'use strict';

const crypto = require('node:crypto');

let sqlClient;

async function getSql() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Registration database is not configured.');

  if (!sqlClient) {
    const { neon } = await import('@neondatabase/serverless');
    sqlClient = neon(connectionString);
  }
  return sqlClient;
}

async function getBlobSdk() {
  return import('@vercel/blob');
}

async function allowRegistrationRequest(req, action) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('Registration rate limiting is not configured.');
  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch (error) {
    throw new Error('Registration rate limiting is not configured.');
  }
  if (parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password) {
    throw new Error('Registration rate limiting is not configured.');
  }

  let address = '';
  const forwardedFor = header(req, 'x-forwarded-for');
  if (forwardedFor) address = forwardedFor.split(',').pop().trim();
  if (!address) address = header(req, 'x-real-ip') || (req.socket && req.socket.remoteAddress) || 'unknown';

  const key = 'sik:registration:rate:' + action + ':' +
    crypto.createHash('sha256').update(address).digest('hex');
  const controller = new AbortController();
  const timeout = setTimeout(function () { controller.abort(); }, 5000);
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify([
        'EVAL',
        "local count = redis.call('INCR', KEYS[1]); if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end; return count",
        '1',
        key,
        '3600'
      ]),
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) throw new Error('Registration rate limiting is unavailable.');
  const payload = await response.json();
  const count = Number(payload && payload.result);
  if (!Number.isSafeInteger(count) || count < 1) {
    throw new Error('Registration rate limiting returned an invalid response.');
  }
  return count <= 20;
}

function header(req, name) {
  const value = req.headers && req.headers[name];
  if (Array.isArray(value)) return value.join(',');
  return typeof value === 'string' ? value : '';
}

module.exports = { getSql, getBlobSdk, allowRegistrationRequest };
