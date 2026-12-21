// Diagnostic script: inspects database tables and recent transactions
const db = require('../config/db');

async function inspect() {
  try {
    const [tables] = await db.execute('SHOW TABLES');
    console.log('Tables:', tables.map((row) => Object.values(row)[0]));

    const [catCols] = await db.execute('DESCRIBE categories');
    console.log('categories columns:', catCols.map((c) => `${c.Field} (${c.Type})`));

    const [txRows] = await db.execute(
      `SELECT t.id, t.description, t.category_id, t.amount, c.name AS category_name
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       ORDER BY t.id DESC LIMIT 5`
    );
    console.log('Latest transactions:', txRows);
  } finally {
    await db.closePool();
  }
}

inspect().catch((err) => {
  console.error('Inspection failed:', err.message);
  process.exit(1);
});
