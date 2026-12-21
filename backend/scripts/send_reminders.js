const Reminder = require('../models/Reminder');
const Notification = require('../models/Notification');
const emailUtil = require('../utils/sendEmail');
const db = require('../config/db');
const { toSqlDateTime } = require('../utils/helpers');

async function runOnce() {
  const due = await Reminder.findDue(new Date());
  for (const r of due) {
    try {
      const title = r.title;
      const body = r.body || '';
      const notif = await Notification.create({
        user_id: r.user_id,
        type: 'reminder',
        title,
        body,
      });

      if (process.env.SMTP_HOST) {
        try {
          const [urows] = await db.execute('SELECT email FROM users WHERE id = ? LIMIT 1', [
            r.user_id,
          ]);
          const userEmail = urows[0]?.email;
          if (userEmail) {
            await emailUtil.sendEmail({ to: userEmail, subject: title, text: body });
            await Notification.markSent(notif.id);
          }
        } catch (e) {
          console.error('Failed to send reminder email:', e.message || e);
        }
      }

      const interval = r.repeat_interval || 'none';
      const nowSql = toSqlDateTime(new Date());
      if (interval === 'none') {
        await Reminder.update(r.id, { active: 0, last_sent: nowSql });
      } else {
        const next = new Date(r.remind_at);
        if (interval === 'daily') next.setDate(next.getDate() + 1);
        else if (interval === 'weekly') next.setDate(next.getDate() + 7);
        else if (interval === 'monthly') next.setMonth(next.getMonth() + 1);
        await Reminder.update(r.id, {
          remind_at: toSqlDateTime(next),
          last_sent: nowSql,
        });
      }
    } catch (e) {
      console.error('Failed processing reminder:', r.id, e.message || e);
    }
  }
}

if (require.main === module) {
  runOnce()
    .then(async () => {
      console.log('Reminders processed');
      await db.closePool();
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { runOnce };
