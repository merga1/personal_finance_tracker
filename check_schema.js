const pool = require('./backend/config/db');
require('dotenv').config();

async function checkSchema() {
  try {
    const [rows] = await pool.execute('DESCRIBE categories');
    console.log(JSON.stringify(rows));
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

checkSchema();
