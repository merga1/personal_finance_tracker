const db = require('../config/db');
const Budget = require('../models/Budget');
const Notification = require('../models/Notification');
const emailUtil = require('../utils/sendEmail');
const { getPeriodBounds } = require('../utils/helpers');

async function checkBudgetsForUser(user_id) {
  const budgets = await Budget.getActiveBudgets(user_id, new Date());
  const alerts = [];

  for (const b of budgets) {
    const { startSql, endSql, startDate, endDate } = getPeriodBounds(b.period);

    const [rows] = await db.execute(
      `SELECT COALESCE(SUM(amount), 0) AS spent
       FROM transactions
       WHERE user_id = ? AND category_id = ? AND date >= ? AND date <= ? AND type = 'expense'`,
      [b.user_id, b.category_id, startSql, endSql]
    );

    const spent = parseFloat(rows[0].spent || 0);
    const limit = parseFloat(b.amount || 0);
    if (limit <= 0) continue;

    const percent = (spent / limit) * 100;
    const approachingThreshold = Math.min(parseInt(b.threshold_percent, 10) || 80, 99);

    if (percent >= approachingThreshold && percent < 100) {
      const [existing] = await db.execute(
        'SELECT id FROM budget_alerts WHERE budget_id = ? AND period_start = ? AND period_end = ? AND alert_type = ? LIMIT 1',
        [b.id, startDate, endDate, 'approaching']
      );
      if (!existing[0]) {
        await sendBudgetAlert(
          b,
          startDate,
          endDate,
          spent,
          limit,
          'approaching',
          'Approaching Budget Limit',
          `Heads up! You've used ${Math.round(percent)}% of your budget for this period.`
        );
        alerts.push({ budget_id: b.id, type: 'approaching', percent });
      }
    }

    if (percent >= 100) {
      const [existing] = await db.execute(
        'SELECT id FROM budget_alerts WHERE budget_id = ? AND period_start = ? AND period_end = ? AND alert_type = ? LIMIT 1',
        [b.id, startDate, endDate, 'exceeded']
      );
      if (!existing[0]) {
        await sendBudgetAlert(
          b,
          startDate,
          endDate,
          spent,
          limit,
          'exceeded',
          'Budget Exceeded',
          `Alert! You've reached ${Math.round(percent)}% of your budget limit.`
        );
        alerts.push({ budget_id: b.id, type: 'exceeded', percent });
      }
    }
  }

  return alerts;
}

async function sendBudgetAlert(budget, startDate, endDate, spent, amount, type, title, body) {
  await db.execute(
    'INSERT INTO budget_alerts (budget_id, user_id, period_start, period_end, spent, amount, alert_type) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [budget.id, budget.user_id, startDate, endDate, spent, amount, type]
  );

  try {
    const notif = await Notification.create({
      user_id: budget.user_id,
      type: 'budget_alert',
      title,
      body,
    });
    if (process.env.SMTP_HOST) {
      try {
        const [urows] = await db.execute('SELECT email FROM users WHERE id = ? LIMIT 1', [
          budget.user_id,
        ]);
        if (urows[0]?.email) {
          await emailUtil.sendEmail({ to: urows[0].email, subject: title, text: body });
          await Notification.markSent(notif.id);
        }
      } catch (e) {
        console.error('Budget alert email failed:', e.message);
      }
    }
  } catch (e) {
    console.error('Budget alert notification failed:', e.message);
  }
}

async function checkAllUsers() {
  const [rows] = await db.execute('SELECT DISTINCT user_id FROM budgets');
  for (const r of rows) {
    await checkBudgetsForUser(r.user_id);
  }
}

if (require.main === module) {
  checkAllUsers()
    .then(async () => {
      console.log('Budget check complete');
      await db.closePool();
      process.exit(0);
    })
    .catch((err) => {
      console.error('Budget check failed:', err);
      process.exit(1);
    });
}

module.exports = { checkBudgetsForUser, checkAllUsers };
