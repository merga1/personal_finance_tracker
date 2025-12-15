const Reminder = require('../models/Reminder');
const Notification = require('../models/Notification');
const emailUtil = require('../utils/sendEmail');
const db = require('../config/db');

async function runOnce() {
  const due = await Reminder.findDue(new Date());
  for (const r of due) {
    try {
      const title = r.title;
      const body = r.body || '';
      const notif = await Notification.create({ user_id: r.user_id, type: 'reminder', title, body });
      // try send email
      if (process.env.SMTP_HOST) {
        try {
          const [urows] = await db.execute('SELECT email FROM users WHERE id = ? LIMIT 1', [r.user_id]);
          const userEmail = urows && urows[0] && urows[0].email;
          if (userEmail) {
            await emailUtil.sendEmail({ to: userEmail, subject: title, text: body });
            await Notification.markSent(notif.id);
          }
        } catch (e) {
          console.error('Failed to send reminder email', e.message || e);
        }
      }

      // update reminder: set last_sent and reschedule if repeat
      if (r.repeat === 'none') {
        await Reminder.update(r.id, { active: 0, last_sent: new Date().toISOString().slice(0,19).replace('T',' ') });
      } else {
        let next = new Date(r.remind_at);
        if (r.repeat === 'daily') next.setDate(next.getDate() + 1);
        else if (r.repeat === 'weekly') next.setDate(next.getDate() + 7);
        else if (r.repeat === 'monthly') next.setMonth(next.getMonth() + 1);
        await Reminder.update(r.id, { remind_at: next.toISOString().slice(0,19).replace('T',' '), last_sent: new Date().toISOString().slice(0,19).replace('T',' ') });
      }
    } catch (e) {
      console.error('Failed processing reminder', r.id, e.message || e);
    }
  }
}

if (require.main === module) {
  runOnce().then(() => { console.log('Reminders processed'); process.exit(0); }).catch(err => { console.error(err); process.exit(1); });
}

module.exports = { runOnce };
