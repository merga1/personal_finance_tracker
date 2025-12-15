const pool = require('./backend/config/db');
require('dotenv').config();

async function updateSchema() {
    try {
        console.log("Updating Budget Schema...");
        
        // threshold_percent
        try {
            await pool.execute("ALTER TABLE budgets ADD COLUMN threshold_percent INT DEFAULT 90");
            console.log("Added 'threshold_percent' column.");
        } catch (e) {
            if (e.code === 'ER_DUP_FIELDNAME') console.log("'threshold_percent' exists.");
            else console.error(e.message);
        }

        // recurring
        try {
            await pool.execute("ALTER TABLE budgets ADD COLUMN recurring TINYINT(1) DEFAULT 1");
            console.log("Added 'recurring' column.");
        } catch (e) {
            if (e.code === 'ER_DUP_FIELDNAME') console.log("'recurring' exists.");
            else console.error(e.message);
        }

         // end_date
        try {
            await pool.execute("ALTER TABLE budgets ADD COLUMN end_date DATE NULL");
            console.log("Added 'end_date' column.");
        } catch (e) {
            if (e.code === 'ER_DUP_FIELDNAME') console.log("'end_date' exists.");
            else console.error(e.message);
        }

        console.log("Schema Update Complete.");
        process.exit(0);

    } catch (err) {
        console.error("Update Failed:", err);
        process.exit(1);
    }
}

updateSchema();
