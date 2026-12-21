// Idempotent database migration runner: executes backend/sql/create_tables.sql
// and applies safe additive column updates for older existing schemas.
const fs = require('fs');
const path = require('path');
const db = require('../config/db');

const ADDITIVE_ALTERS = [
  "ALTER TABLE users ADD COLUMN last_active DATETIME NULL",
  "ALTER TABLE categories ADD COLUMN type ENUM('income','expense') NOT NULL DEFAULT 'expense'",
  "ALTER TABLE categories ADD COLUMN keywords TEXT",
  "ALTER TABLE budgets ADD COLUMN threshold_percent INT DEFAULT 90",
  "ALTER TABLE budgets ADD COLUMN recurring TINYINT(1) DEFAULT 1",
  "ALTER TABLE budgets ADD COLUMN end_date DATE NULL",
  "ALTER TABLE budgets MODIFY COLUMN period ENUM('weekly','monthly','yearly') NOT NULL DEFAULT 'monthly'",
];

async function run() {
  const sqlPath = path.resolve(__dirname, '..', 'sql', 'create_tables.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  const statements = sql
    .split(/;\s*$/m)
    .map((s) => s.trim())
    .filter(Boolean);

  const conn = await db.getConnection();
  try {
    for (const stmt of statements) {
      await conn.query(stmt);
    }
    for (const alterSql of ADDITIVE_ALTERS) {
      try {
        await conn.query(alterSql);
      } catch (e) {
        if (e.code !== 'ER_DUP_FIELDNAME') {
          console.warn('Migration notice:', e.message);
        }
      }
    }
    console.log('Migrations completed successfully.');
  } finally {
    conn.release();
    await db.closePool();
  }
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
