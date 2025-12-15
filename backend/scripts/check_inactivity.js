const db = require('../config/db');
const Notification = require('../models/Notification');

async function checkInactivity() {
    console.log("Checking for inactive users...");
    // Find users with no transactions in last 3 days
    // Logic: Get max date per user. If max date < NOW - 3 days.
    
    // We also need to avoid spamming. Let's check if we sent a 'inactivity_alert' in the last 7 days.
    // So we fetch users who: 
    // 1. Have transactions generally (don't pester clean accounts)
    // 2. Max transaction date < 3 days ago
    // 3. Haven't received an 'inactivity_mode' notification in last 7 days
    
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
    const sqlDate = threeDaysAgo.toISOString().slice(0, 19).replace('T', ' ');

    try {
        const [users] = await db.execute(`
            SELECT u.id, u.username, MAX(t.date) as last_txn 
            FROM users u
            JOIN transactions t ON u.id = t.user_id
            GROUP BY u.id
            HAVING last_txn < ?
        `, [sqlDate]);

        for (const u of users) {
            // Check if we pinged them recently
            const [recentNotif] = await db.execute(`
                SELECT id FROM notifications 
                WHERE user_id = ? AND type = 'inactivity_alert' AND created_at > DATE_SUB(NOW(), INTERVAL 7 DAY)
                LIMIT 1
            `, [u.id]);

            if (recentNotif.length === 0) {
                console.log(`Sending gentle nudge to user ${u.id}...`);
                await Notification.create({
                    user_id: u.id,
                    type: 'inactivity_alert',
                    title: 'Everything okay?',
                    body: "We noticed you haven't tracked closer for a few days. Tracking daily leads to better habits!"
                });
            }
        }
    } catch (err) {
        console.error("Inactivity check error:", err);
    }
}

// Allow standalone run
if (require.main === module) {
    checkInactivity().then(() => process.exit(0));
}

module.exports = { checkInactivity };
