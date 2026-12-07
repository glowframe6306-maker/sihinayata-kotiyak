'use strict';

let sqlClient;

async function getSql() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Committee database is not configured.');
  if (!sqlClient) {
    const { neon } = await import('@neondatabase/serverless');
    sqlClient = neon(connectionString);
  }
  return sqlClient;
}

async function getBlobSdk() {
  return import('@vercel/blob');
}

module.exports = { getSql, getBlobSdk };
