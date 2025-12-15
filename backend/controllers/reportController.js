const db = require('../config/db');

// Overview: total income, total expenses, balance over optional date range
async function overview(req, res, next) {
  try {
    const { startDate, endDate } = req.query;
    const params = [req.user.id];
    let where = 'user_id = ?';
    if (startDate) {
      where += ' AND date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      where += ' AND date <= ?';
      params.push(endDate);
    }

    const [rows] = await db.execute(
      `SELECT
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS total_income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS total_expense
      FROM transactions WHERE ${where}`,
      params
    );

    const total_income = parseFloat(rows[0].total_income || 0);
    const total_expense = parseFloat(rows[0].total_expense || 0);
    res.json({ total_income, total_expense, balance: total_income - total_expense });
  } catch (err) {
    next(err);
  }
}

// Category breakdown: sum per category for expenses or incomes
async function categoryBreakdown(req, res, next) {
  try {
    const { type = 'expense', startDate, endDate } = req.query;
    const params = [req.user.id];
    let where = 't.user_id = ? AND t.type = ?';
    params.push(type);
    if (startDate) {
      where += ' AND t.date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      where += ' AND t.date <= ?';
      params.push(endDate);
    }

    const [rows] = await db.execute(
      `SELECT COALESCE(c.name, 'Uncategorized') AS category, SUM(t.amount) AS total
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE ${where}
       GROUP BY category
       ORDER BY total DESC`,
      params
    );
    res.json({ breakdown: rows });
  } catch (err) { next(err); }
}

// Time series data: group by daily/weekly/monthly/yearly
async function timeseries(req, res, next) {
  try {
    const { period = 'monthly', type = 'expense', startDate, endDate } = req.query;
    const params = [req.user.id, type];
    let dateExpr;
    if (period === 'daily') dateExpr = "DATE(t.date)";
    else if (period === 'weekly') dateExpr = "CONCAT(YEAR(t.date),'-W',WEEK(t.date,1))";
    else if (period === 'yearly') dateExpr = "YEAR(t.date)";
    else dateExpr = "DATE_FORMAT(t.date, '%Y-%m')"; // monthly

    let where = 't.user_id = ? AND t.type = ?';
    if (startDate) { where += ' AND t.date >= ?'; params.push(startDate); }
    if (endDate) { where += ' AND t.date <= ?'; params.push(endDate); }

    const [rows] = await db.execute(
      `SELECT ${dateExpr} AS period, SUM(t.amount) AS total
       FROM transactions t
       WHERE ${where}
       GROUP BY period
       ORDER BY period ASC`,
      params
    );
    res.json({ period, data: rows });
  } catch (err) { next(err); }
}

// Budget vs actual: for each active budget, compute spent in budget period and compare
async function budgetComparison(req, res, next) {
  try {
    const user_id = req.user.id;
    // get budgets for user
    const [budgets] = await db.execute('SELECT * FROM budgets WHERE user_id = ?', [user_id]);
    const results = [];
    for (const b of budgets) {
      // determine period start/end for current period based on budget.period
      const now = new Date();
      let start, end;
      if (b.period === 'monthly') {
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      } else {
        start = new Date(now.getFullYear(), 0, 1);
        end = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
      }
      const [rows] = await db.execute(
        'SELECT COALESCE(SUM(amount),0) as spent FROM transactions WHERE user_id = ? AND category_id = ? AND date >= ? AND date <= ? AND type = ?',
        [user_id, b.category_id, start.toISOString().slice(0,19).replace('T',' '), end.toISOString().slice(0,19).replace('T',' '), 'expense']
      );
      const spent = parseFloat(rows[0].spent || 0);
      const adherence = (spent / parseFloat(b.amount)) * 100;
      results.push({ budget: b, spent, adherence });
    }
    res.json({ results });
  } catch (err) { next(err); }
}

// Financial insights: totals and averages
async function insights(req, res, next) {
  try {
    const user_id = req.user.id;
    // total income and expenses
    const [totals] = await db.execute(
      `SELECT
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS total_income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS total_expense
      FROM transactions WHERE user_id = ?`,
      [user_id]
    );

    const total_income = parseFloat(totals[0].total_income || 0);
    const total_expense = parseFloat(totals[0].total_expense || 0);

    // average spending per category (expenses)
    const [avgRows] = await db.execute(
      `SELECT COALESCE(c.name,'Uncategorized') AS category, AVG(cat_tot) AS avg_spent
       FROM (
         SELECT category_id, SUM(amount) AS cat_tot, DATE_FORMAT(date, '%Y-%m') as ym
         FROM transactions WHERE user_id = ? AND type = 'expense'
         GROUP BY category_id, ym
       ) tsub
       LEFT JOIN categories c ON tsub.category_id = c.id
       GROUP BY category`,
      [user_id]
    );

    // Budget adherence % (overall): average adherence across budgets
    const [brows] = await db.execute('SELECT id, amount, category_id, period FROM budgets WHERE user_id = ?', [user_id]);
    let adherenceOverall = null;
    if (brows.length > 0) {
      let sumPercent = 0;
      for (const b of brows) {
        // compute spent for current period similar to budgetComparison
        const now = new Date();
        let start, end;
        if (b.period === 'monthly') {
          start = new Date(now.getFullYear(), now.getMonth(), 1);
          end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
        } else {
          start = new Date(now.getFullYear(), 0, 1);
          end = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
        }
        const [rs] = await db.execute('SELECT COALESCE(SUM(amount),0) as spent FROM transactions WHERE user_id = ? AND category_id = ? AND date >= ? AND date <= ? AND type = ?', [user_id, b.category_id, start.toISOString().slice(0,19).replace('T',' '), end.toISOString().slice(0,19).replace('T',' '), 'expense']);
        const spent = parseFloat(rs[0].spent || 0);
        sumPercent += (spent / parseFloat(b.amount)) * 100;
      }
      adherenceOverall = sumPercent / brows.length;
    }

    res.json({ total_income, total_expense, avg_spending_per_category: avgRows, budget_adherence_percent: adherenceOverall });
  } catch (err) { next(err); }
}

module.exports = { overview, categoryBreakdown, timeseries, budgetComparison, insights };
