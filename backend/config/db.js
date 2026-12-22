const mysql = require('mysql2/promise');
const config = require('./appConfig');

const pool = mysql.createPool({
  host: config.db.host,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  port: config.db.port,
  waitForConnections: true,
  connectionLimit: config.db.connectionLimit,
  queueLimit: config.db.queueLimit,
  charset: 'utf8mb4_general_ci',
  ssl: config.db.ssl,
  allowPublicKeyRetrieval: config.db.allowPublicKeyRetrieval,
  timezone: config.db.timezone,
});

async function testConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
    return true;
  } finally {
    conn.release();
  }
}

async function closePool() {
  await pool.end();
}

module.exports = pool;
module.exports.testConnection = testConnection;
module.exports.closePool = closePool;
