const mysql = require('mysql2/promise');
require('dotenv').config();

// MySQL 8.0 friendly pool options
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'Merga@516',
  database: process.env.DB_NAME || 'personal_finance',
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 3306,
  waitForConnections: true,
  connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
  queueLimit: 0,
  // ensure proper charset for emojis and wide glyphs
  charset: 'utf8mb4_general_ci',
  // consider SSL if connecting to managed MySQL (optional)
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  // enable timezone handling if needed
  timezone: process.env.DB_TIMEZONE || 'Z',
});

async function testConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
  } finally {
    conn.release();
  }
}

// export pool for existing code that expects the pool directly
module.exports = pool;
// also attach the test helper for startup checks: require('./db').testConnection()
module.exports.testConnection = testConnection;
