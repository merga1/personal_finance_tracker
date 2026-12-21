const db = require('../config/db');
const { toSqlDateTime } = require('../utils/helpers');

// GET /api/sync/changes?since=timestamp
async function changes(req, res, next) {
  try {
    const since = toSqlDateTime(req.query.since);
    const user_id = req.user.id;
    const whereSince = since ? 'AND updated_at > ?' : '';
    const params = since ? [user_id, since] : [user_id];

    const [txRows] = await db.execute(
      `SELECT * FROM transactions WHERE user_id = ? ${whereSince} ORDER BY updated_at ASC`,
      params
    );
    const [catRows] = await db.execute(
      `SELECT * FROM categories WHERE (user_id IS NULL OR user_id = ?) ${whereSince} ORDER BY updated_at ASC`,
      params
    );
    const [bRows] = await db.execute(
      `SELECT * FROM budgets WHERE user_id = ? ${whereSince} ORDER BY updated_at ASC`,
      params
    );
    const [rRows] = await db.execute(
      `SELECT * FROM reminders WHERE user_id = ? ${whereSince} ORDER BY updated_at ASC`,
      params
    );

    res.json({
      since: since || null,
      changes: {
        transactions: txRows,
        categories: catRows,
        budgets: bRows,
        reminders: rRows,
      },
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/sync/push — strict user_id ownership checks on every entity
async function push(req, res, next) {
  try {
    const user_id = req.user.id;
    const payload = req.body || {};
    const response = { created: {}, updated: {}, conflicts: {} };

    // Transactions
    if (Array.isArray(payload.transactions)) {
      response.created.transactions = [];
      response.updated.transactions = [];
      response.conflicts.transactions = [];
      for (const t of payload.transactions) {
        if (t.id) {
          const [rows] = await db.execute(
            'SELECT * FROM transactions WHERE id = ? AND user_id = ? LIMIT 1',
            [t.id, user_id]
          );
          const server = rows[0];
          const clientTs = toSqlDateTime(t.updated_at || t.client_updated_at) || toSqlDateTime(new Date());
          if (!server) {
            const [ins] = await db.execute(
              'INSERT INTO transactions (user_id, type, amount, date, category_id, description) VALUES (?, ?, ?, ?, ?, ?)',
              [user_id, t.type, t.amount, t.date, t.category_id || null, t.description || null]
            );
            response.created.transactions.push({ temp_id: t.temp_id || null, id: ins.insertId });
          } else {
            const serverTs = server.updated_at || server.created_at;
            if (new Date(clientTs) > new Date(serverTs)) {
              await db.execute(
                'UPDATE transactions SET type=?, amount=?, date=?, category_id=?, description=? WHERE id=? AND user_id=?',
                [t.type, t.amount, t.date, t.category_id || null, t.description || null, t.id, user_id]
              );
              response.updated.transactions.push(t.id);
            } else {
              response.conflicts.transactions.push({ id: t.id, server });
            }
          }
        } else {
          const [ins] = await db.execute(
            'INSERT INTO transactions (user_id, type, amount, date, category_id, description) VALUES (?, ?, ?, ?, ?, ?)',
            [user_id, t.type, t.amount, t.date, t.category_id || null, t.description || null]
          );
          response.created.transactions.push({ temp_id: t.temp_id || null, id: ins.insertId });
        }
      }
    }

    // Categories (never overwrite another user's or global built-in categories)
    if (Array.isArray(payload.categories)) {
      response.created.categories = [];
      response.updated.categories = [];
      response.conflicts.categories = [];
      for (const c of payload.categories) {
        if (c.id) {
          const [rows] = await db.execute(
            'SELECT * FROM categories WHERE id = ? AND user_id = ? LIMIT 1',
            [c.id, user_id]
          );
          const server = rows[0];
          const clientTs = toSqlDateTime(c.updated_at || c.client_updated_at) || toSqlDateTime(new Date());
          if (!server) {
            const [ins] = await db.execute(
              'INSERT INTO categories (name, keywords, user_id) VALUES (?, ?, ?)',
              [c.name, c.keywords || null, user_id]
            );
            response.created.categories.push({ temp_id: c.temp_id || null, id: ins.insertId });
          } else {
            const serverTs = server.updated_at || server.created_at;
            if (new Date(clientTs) > new Date(serverTs)) {
              await db.execute(
                'UPDATE categories SET name=?, keywords=? WHERE id=? AND user_id=?',
                [c.name, c.keywords || null, c.id, user_id]
              );
              response.updated.categories.push(c.id);
            } else {
              response.conflicts.categories.push({ id: c.id, server });
            }
          }
        } else {
          const [ins] = await db.execute(
            'INSERT INTO categories (name, keywords, user_id) VALUES (?, ?, ?)',
            [c.name, c.keywords || null, user_id]
          );
          response.created.categories.push({ temp_id: c.temp_id || null, id: ins.insertId });
        }
      }
    }

    // Budgets
    if (Array.isArray(payload.budgets)) {
      response.created.budgets = [];
      response.updated.budgets = [];
      response.conflicts.budgets = [];
      for (const b of payload.budgets) {
        if (b.id) {
          const [rows] = await db.execute(
            'SELECT * FROM budgets WHERE id = ? AND user_id = ? LIMIT 1',
            [b.id, user_id]
          );
          const server = rows[0];
          const clientTs = toSqlDateTime(b.updated_at || b.client_updated_at) || toSqlDateTime(new Date());
          if (!server) {
            const [ins] = await db.execute(
              'INSERT INTO budgets (user_id, category_id, amount, period, start_date, end_date, recurring, threshold_percent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
              [user_id, b.category_id, b.amount, b.period, b.start_date, b.end_date || null, b.recurring ? 1 : 0, b.threshold_percent || 90]
            );
            response.created.budgets.push({ temp_id: b.temp_id || null, id: ins.insertId });
          } else {
            const serverTs = server.updated_at || server.created_at;
            if (new Date(clientTs) > new Date(serverTs)) {
              await db.execute(
                'UPDATE budgets SET category_id=?, amount=?, period=?, start_date=?, end_date=?, recurring=?, threshold_percent=? WHERE id=? AND user_id=?',
                [b.category_id, b.amount, b.period, b.start_date, b.end_date || null, b.recurring ? 1 : 0, b.threshold_percent || 90, b.id, user_id]
              );
              response.updated.budgets.push(b.id);
            } else {
              response.conflicts.budgets.push({ id: b.id, server });
            }
          }
        } else {
          const [ins] = await db.execute(
            'INSERT INTO budgets (user_id, category_id, amount, period, start_date, end_date, recurring, threshold_percent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [user_id, b.category_id, b.amount, b.period, b.start_date, b.end_date || null, b.recurring ? 1 : 0, b.threshold_percent || 90]
          );
          response.created.budgets.push({ temp_id: b.temp_id || null, id: ins.insertId });
        }
      }
    }

    // Reminders (uses canonical `repeat_interval` column)
    if (Array.isArray(payload.reminders)) {
      response.created.reminders = [];
      response.updated.reminders = [];
      response.conflicts.reminders = [];
      for (const r of payload.reminders) {
        const repeatVal = r.repeat_interval || r.repeat || 'none';
        const activeVal = r.active !== undefined ? (r.active ? 1 : 0) : 1;
        if (r.id) {
          const [rows] = await db.execute(
            'SELECT * FROM reminders WHERE id = ? AND user_id = ? LIMIT 1',
            [r.id, user_id]
          );
          const server = rows[0];
          const clientTs = toSqlDateTime(r.updated_at || r.client_updated_at) || toSqlDateTime(new Date());
          if (!server) {
            const [ins] = await db.execute(
              'INSERT INTO reminders (user_id, title, body, remind_at, repeat_interval, active) VALUES (?, ?, ?, ?, ?, ?)',
              [user_id, r.title, r.body || null, toSqlDateTime(r.remind_at) || r.remind_at, repeatVal, activeVal]
            );
            response.created.reminders.push({ temp_id: r.temp_id || null, id: ins.insertId });
          } else {
            const serverTs = server.updated_at || server.created_at;
            if (new Date(clientTs) > new Date(serverTs)) {
              await db.execute(
                'UPDATE reminders SET title=?, body=?, remind_at=?, repeat_interval=?, active=? WHERE id=? AND user_id=?',
                [r.title, r.body || null, toSqlDateTime(r.remind_at) || r.remind_at, repeatVal, activeVal, r.id, user_id]
              );
              response.updated.reminders.push(r.id);
            } else {
              response.conflicts.reminders.push({ id: r.id, server });
            }
          }
        } else {
          const [ins] = await db.execute(
            'INSERT INTO reminders (user_id, title, body, remind_at, repeat_interval, active) VALUES (?, ?, ?, ?, ?, ?)',
            [user_id, r.title, r.body || null, toSqlDateTime(r.remind_at) || r.remind_at, repeatVal, activeVal]
          );
          response.created.reminders.push({ temp_id: r.temp_id || null, id: ins.insertId });
        }
      }
    }

    res.json(response);
  } catch (err) {
    next(err);
  }
}

module.exports = { changes, push };
