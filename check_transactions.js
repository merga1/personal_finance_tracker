const pool = require('./backend/config/db');
require('dotenv').config();

async function check() {
  try {
    const [rows] = await pool.execute(`
      SELECT t.id, t.description, t.category_id, t.amount, c.name as category_name
      FROM transactions t
      LEFT JOIN categories c ON t.category_id = c.id
      ORDER BY t.id DESC LIMIT 5
    `);
    console.log(JSON.stringify(rows, null, 2));
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

check();
