const pool = require('./backend/config/db');
require('dotenv').config();

async function updateKeywords() {
    try {
        // Fetch current Food category
        const [rows] = await pool.execute("SELECT id, keywords FROM categories WHERE name LIKE '%Food%'");
        if (rows.length > 0) {
            let keys = rows[0].keywords || "";
            if (!keys.includes('injera')) {
                keys += ',injera';
                await pool.execute("UPDATE categories SET keywords = ? WHERE id = ?", [keys, rows[0].id]);
                console.log("Added 'injera' to Food keywords.");
            } else {
                console.log("'injera' already in keywords.");
            }
        } else {
            console.log("Food category not found.");
        }
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

updateKeywords();
