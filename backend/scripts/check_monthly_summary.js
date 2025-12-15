const db = require('../config/db');
const Notification = require('../models/Notification');

async function checkMonthlySummary() {
    const today = new Date();
    // Only run on first 3 days of the month to be safe
    if (today.getDate() > 3) return;

    // Previous month string YYYY-MM
    const prevDate = new Date();
    prevDate.setMonth(prevDate.getMonth() - 1);
    const prevMonthStr = prevDate.toISOString().slice(0, 7); // e.g. "2025-11"

    console.log(`Checking monthly summaries for ${prevMonthStr}...`);

    try {
        // Get all users
        const [users] = await db.execute("SELECT id FROM users");

        for (const u of users) {
             // Check if we sent this month's summary already
             // We can use a unique title or body check, or just check timeframe
             const [existing] = await db.execute(`
                SELECT id FROM notifications 
                WHERE user_id = ? AND type = 'monthly_summary' AND title LIKE ? LIMIT 1
             `, [u.id, `%${prevMonthStr}%`]);

             if (existing.length === 0) {
                 await Notification.create({
                     user_id: u.id,
                     type: 'monthly_summary',
                     title: `Monthly Summary: ${prevMonthStr}`,
                     body: "Your financial summary for last month is ready. Check your Reports page to see how you did!"
                 });
             }
        }
    } catch (err) {
        console.error("Monthly summary check error:", err);
    }
}

if (require.main === module) {
    checkMonthlySummary().then(() => process.exit(0));
}

module.exports = { checkMonthlySummary };
