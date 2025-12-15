// Simple migration runner: executes SQL statements from sql/create_tables.sql
const fs = require('fs');
const path = require('path');
const db = require('../config/db');

async function run() {
  const sqlPath = path.resolve(__dirname, '..', '..', 'sql', 'create_tables.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  // split statements naively on semicolon — this is fine for simple schema files
  const statements = sql
    .split(/;\s*$/m)
    .map(s => s.trim())
    .filter(Boolean);

  const conn = await db.getConnection();
  try {
    for (const stmt of statements) {
      console.log('Executing:', stmt.substr(0, 80).replace(/\n/g, ' '));
      await conn.query(stmt);
    }
    console.log('Migrations completed');
  } finally {
    conn.release();
  }
}

run().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
