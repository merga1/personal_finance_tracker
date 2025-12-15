const db = require('../config/db');
const Budget = require('../models/Budget');
const Notification = require('../models/Notification');
const emailUtil = require('../utils/sendEmail');

// Compute spending for a budget's current period and insert alerts when threshold reached/exceeded
async function checkBudgetsForUser(user_id) {
  const budgets = await Budget.getActiveBudgets(user_id, new Date());
  const alerts = [];
  for (const b of budgets) {
    // compute period start/end depending on b.period
    const now = new Date();
    let start, end;
    if (b.period === 'monthly') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    } else { // yearly
      start = new Date(now.getFullYear(), 0, 1);
      end = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
    }

    const [rows] = await db.execute(
      'SELECT COALESCE(SUM(amount),0) as spent FROM transactions WHERE user_id = ? AND category_id = ? AND date >= ? AND date <= ? AND type = ?',
      [b.user_id, b.category_id, start.toISOString().slice(0,19).replace('T',' '), end.toISOString().slice(0,19).replace('T',' '), 'expense']
    );
    const spent = parseFloat(rows[0].spent || 0);
    const percent = (spent / parseFloat(b.amount)) * 100;
    const threshold = parseInt(b.threshold_percent, 10) || 90;

    // check spending tiers
    const thresholdApproaching = 80;
    const thresholdExceeded = 100;
    
    // Check Approaching (80%)
    if (percent >= thresholdApproaching) {
       const [existingApproaching] = await db.execute(
        'SELECT id FROM budget_alerts WHERE budget_id = ? AND period_start = ? AND period_end = ? AND alert_type = ? LIMIT 1',
        [b.id, start.toISOString().slice(0,10), end.toISOString().slice(0,10), 'approaching']
       );
       
       if (!existingApproaching[0] && percent < thresholdExceeded) {
          // Send 80% Alert
          await sendBudgetAlert(b, start, end, spent, b.amount, 'approaching', 'Approaching Limit', `Heads up! You've used ${Math.round(percent)}% of your budget for this period.`);
       }
    }

    // Check Exceeded (100%)
    if (percent >= thresholdExceeded) {
       const [existingExceeded] = await db.execute(
        'SELECT id FROM budget_alerts WHERE budget_id = ? AND period_start = ? AND period_end = ? AND alert_type = ? LIMIT 1',
        [b.id, start.toISOString().slice(0,10), end.toISOString().slice(0,10), 'exceeded']
       );
       
       if (!existingExceeded[0]) {
          // Send 100% Alert
          await sendBudgetAlert(b, start, end, spent, b.amount, 'exceeded', 'Budget Exceeded', `Alert! You've reached ${Math.round(percent)}% of your budget limit.`);
       }
    }
  }
  return alerts;
}

async function sendBudgetAlert(budget, start, end, spent, amount, type, title, body) {
   await db.execute(
    'INSERT INTO budget_alerts (budget_id, user_id, period_start, period_end, spent, amount, alert_type) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [budget.id, budget.user_id, start.toISOString().slice(0,10), end.toISOString().slice(0,10), spent, amount, type]
  );
  
  // Notification with "Gentle" tone
  try {
    const notif = await Notification.create({ user_id: budget.user_id, type: 'budget_alert', title, body });
    if (process.env.SMTP_HOST) {
      try {
        const [urows] = await db.execute('SELECT email FROM users WHERE id = ? LIMIT 1', [budget.user_id]);
        if (urows[0]?.email) {
            await emailUtil.sendEmail({ to: urows[0].email, subject: title, text: body });
            await Notification.markSent(notif.id);
        }
      } catch(e) { console.error("Email fail", e); }
    }
  } catch(e) { console.error("Notif fail", e); }
}


async function checkAllUsers() {
  // get distinct user_ids from budgets
  const [rows] = await db.execute('SELECT DISTINCT user_id FROM budgets');
  for (const r of rows) {
    await checkBudgetsForUser(r.user_id);
  }
}

if (require.main === module) {
  // run once
  checkAllUsers().then(() => {
    console.log('Budget check complete');
    process.exit(0);
  }).catch(err => {
    console.error('Budget check failed', err);
    process.exit(1);
  });
}

module.exports = { checkBudgetsForUser, checkAllUsers };
