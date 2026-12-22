const fs = require('fs');
const path = require('path');
const os = require('os');
const dotenv = require('dotenv');

const backendEnv = path.resolve(__dirname, '..', '.env');
const rootEnv = path.resolve(__dirname, '..', '..', '.env');
if (fs.existsSync(backendEnv)) dotenv.config({ path: backendEnv, quiet: true });
if (fs.existsSync(rootEnv)) dotenv.config({ path: rootEnv, quiet: true });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

const jwtSecret = process.env.JWT_SECRET || '';
if (!jwtSecret && isProd) {
  throw new Error('JWT_SECRET must be set in production environment');
}

const dbHost = process.env.DB_HOST || 'localhost';
const isLocalDbHost = dbHost === 'localhost' || dbHost === '127.0.0.1';
const allowPublicKeyRetrieval =
  process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true'
    ? true
    : process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'false'
      ? false
      : !isProd && isLocalDbHost;

const config = {
  env: nodeEnv,
  isProd,
  port: parseInt(process.env.PORT || '3000', 10),
  instanceId: process.env.INSTANCE_ID || `${os.hostname()}-${process.pid}`,
  trustProxy:
    process.env.TRUST_PROXY === 'true'
      ? 1
      : process.env.TRUST_PROXY === 'false'
        ? false
        : process.env.TRUST_PROXY || (isProd ? 1 : false),

  corsOrigins: process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean)
    : '*',

  db: {
    host: dbHost,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'personal_finance',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
    queueLimit: parseInt(process.env.DB_QUEUE_LIMIT || '0', 10),
    ssl:
      process.env.DB_SSL === 'true'
        ? {
            minVersion: 'TLSv1.2',
            rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
          }
        : undefined,
    allowPublicKeyRetrieval,
    timezone: process.env.DB_TIMEZONE || 'Z',
  },

  auth: {
    jwtSecret: jwtSecret || 'dev_only_change_this_secret',
    accessTokenExpiry: process.env.ACCESS_TOKEN_EXPIRY || '15m',
    refreshTokenDays: parseInt(process.env.REFRESH_TOKEN_DAYS || '7', 10),
    bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '10', 10),
    sessionInactivityMinutes: parseInt(process.env.SESSION_INACTIVITY_MINUTES || '0', 10),
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || String(15 * 60 * 1000), 10),
    max: parseInt(process.env.RATE_LIMIT_MAX || '200', 10),
    authWindowMs: parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS || String(15 * 60 * 1000), 10),
    authMax: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '20', 10),
  },

  cache: {
    enabled: process.env.CACHE_ENABLED !== 'false',
    defaultTtlMs: parseInt(process.env.CACHE_TTL_MS || String(30 * 1000), 10),
    maxEntries: parseInt(process.env.CACHE_MAX_ENTRIES || '500', 10),
  },

  cluster: {
    workers: parseInt(process.env.CLUSTER_WORKERS || '0', 10),
  },

  jobs: {
    enabled: process.env.ENABLE_BACKGROUND_JOBS !== 'false',
    budgetIntervalMs: parseInt(process.env.BUDGET_CHECK_INTERVAL_MS || String(60 * 60 * 1000), 10),
    reminderIntervalMs: parseInt(process.env.REMINDER_CHECK_INTERVAL_MS || String(60 * 1000), 10),
    dailyIntervalMs: parseInt(process.env.DAILY_CHECK_INTERVAL_MS || String(24 * 60 * 60 * 1000), 10),
  },
};

module.exports = config;
