const db = require('../config/db');

// Helper to parse timestamp input consistently
function toSqlTs(t) {
  if (!t) return null;
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

// GET /api/sync/changes?since=timestamp
// returns changed rows for several entities since the given timestamp
async function changes(req, res, next) {
  try {
    const since = toSqlTs(req.query.since);
    const user_id = req.user.id;
    const results = {};

    const whereSince = since ? `AND updated_at > ?` : '';
    const params = since ? [user_id, since] : [user_id];

    // Transactions
    const [txRows] = await db.execute(
      `SELECT * FROM transactions WHERE user_id = ? ${whereSince} ORDER BY updated_at ASC`,
      params
    );
    results.transactions = txRows;

    // Categories (global + user)
    const catParams = since ? [user_id, since] : [user_id];
    const [catRows] = await db.execute(
      `SELECT * FROM categories WHERE (user_id IS NULL OR user_id = ?) ${whereSince} ORDER BY updatedAt ASC`,
      catParams
    ).catch(async () => {
      // fallback: some DBs don't accept alias used earlier; use simple query
      return db.execute(`SELECT * FROM categories WHERE (user_id IS NULL OR user_id = ?) ${whereSince} ORDER BY updated_at ASC`, catParams);
    });
    results.categories = catRows[0] || catRows;

    // Budgets
    const [bRows] = await db.execute(`SELECT * FROM budgets WHERE user_id = ? ${whereSince} ORDER BY updated_at ASC`, params);
    results.budgets = bRows;

    // Reminders
    const [rRows] = await db.execute(`SELECT * FROM reminders WHERE user_id = ? ${whereSince} ORDER BY updated_at ASC`, params);
    results.reminders = rRows;

    res.json({ since: since || null, changes: results });
  } catch (err) {
    next(err);
  }
}

// POST /api/sync/push
// accepts arrays of objects to upsert; simple conflict resolution: last-write-wins by client_updated_at
async function push(req, res, next) {
  try {
    const user_id = req.user.id;
    const payload = req.body || {};
    const response = { created: {}, updated: {}, conflicts: {} };

    // Helper for transactions
    if (Array.isArray(payload.transactions)) {
      response.created.transactions = [];
      response.updated.transactions = [];
      response.conflicts.transactions = [];
      for (const t of payload.transactions) {
        // client may send id, or not
        if (t.id) {
          // check server version
          const [rows] = await db.execute('SELECT * FROM transactions WHERE id = ? LIMIT 1', [t.id]);
          const server = rows[0];
          const clientTs = toSqlTs(t.updated_at) || toSqlTs(t.client_updated_at) || new Date().toISOString().slice(0,19).replace('T',' ');
          if (!server) {
            // server missing: insert as new with given id not possible; insert and return mapping
            const [ins] = await db.execute('INSERT INTO transactions (user_id, type, amount, date, category_id, description) VALUES (?, ?, ?, ?, ?, ?)', [user_id, t.type, t.amount, t.date, t.category_id || null, t.description || null]);
            response.created.transactions.push({ temp_id: t.temp_id || null, id: ins.insertId });
          } else {
            const serverTs = server.updated_at ? server.updated_at : server.created_at;
            if (new Date(clientTs) > new Date(serverTs)) {
              await db.execute('UPDATE transactions SET type=?, amount=?, date=?, category_id=?, description=? WHERE id=?', [t.type, t.amount, t.date, t.category_id || null, t.description || null, t.id]);
              response.updated.transactions.push(t.id);
            } else {
              response.conflicts.transactions.push({ id: t.id, server });
            }
          }
        } else {
          // create
          const [ins] = await db.execute('INSERT INTO transactions (user_id, type, amount, date, category_id, description) VALUES (?, ?, ?, ?, ?, ?)', [user_id, t.type, t.amount, t.date, t.category_id || null, t.description || null]);
          response.created.transactions.push({ temp_id: t.temp_id || null, id: ins.insertId });
        }
      }
    }

    // Categories
    if (Array.isArray(payload.categories)) {
      response.created.categories = [];
      response.updated.categories = [];
      response.conflicts.categories = [];
      for (const c of payload.categories) {
        if (c.id) {
          const [rows] = await db.execute('SELECT * FROM categories WHERE id = ? LIMIT 1', [c.id]);
          const server = rows[0];
          const clientTs = toSqlTs(c.updated_at) || toSqlTs(c.client_updated_at) || new Date().toISOString().slice(0,19).replace('T',' ');
          if (!server) {
            const [ins] = await db.execute('INSERT INTO categories (name, keywords, user_id) VALUES (?, ?, ?)', [c.name, c.keywords || null, user_id]);
            response.created.categories.push({ temp_id: c.temp_id || null, id: ins.insertId });
          } else {
            const serverTs = server.updated_at ? server.updated_at : server.created_at;
            if (new Date(clientTs) > new Date(serverTs)) {
              await db.execute('UPDATE categories SET name=?, keywords=? WHERE id=?', [c.name, c.keywords || null, c.id]);
              response.updated.categories.push(c.id);
            } else {
              response.conflicts.categories.push({ id: c.id, server });
            }
          }
        } else {
          const [ins] = await db.execute('INSERT INTO categories (name, keywords, user_id) VALUES (?, ?, ?)', [c.name, c.keywords || null, user_id]);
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
          const [rows] = await db.execute('SELECT * FROM budgets WHERE id = ? LIMIT 1', [b.id]);
          const server = rows[0];
          const clientTs = toSqlTs(b.updated_at) || toSqlTs(b.client_updated_at) || new Date().toISOString().slice(0,19).replace('T',' ');
          if (!server) {
            const [ins] = await db.execute('INSERT INTO budgets (user_id, category_id, amount, period, start_date, end_date, recurring, threshold_percent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [user_id, b.category_id, b.amount, b.period, b.start_date, b.end_date || null, b.recurring ? 1 : 0, b.threshold_percent || 90]);
            response.created.budgets.push({ temp_id: b.temp_id || null, id: ins.insertId });
          } else {
            const serverTs = server.updated_at ? server.updated_at : server.created_at;
            if (new Date(clientTs) > new Date(serverTs)) {
              await db.execute('UPDATE budgets SET category_id=?, amount=?, period=?, start_date=?, end_date=?, recurring=?, threshold_percent=? WHERE id=?', [b.category_id, b.amount, b.period, b.start_date, b.end_date || null, b.recurring ? 1 : 0, b.threshold_percent || 90, b.id]);
              response.updated.budgets.push(b.id);
            } else {
              response.conflicts.budgets.push({ id: b.id, server });
            }
          }
        } else {
          const [ins] = await db.execute('INSERT INTO budgets (user_id, category_id, amount, period, start_date, end_date, recurring, threshold_percent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [user_id, b.category_id, b.amount, b.period, b.start_date, b.end_date || null, b.recurring ? 1 : 0, b.threshold_percent || 90]);
          response.created.budgets.push({ temp_id: b.temp_id || null, id: ins.insertId });
        }
      }
    }

    // Reminders
    if (Array.isArray(payload.reminders)) {
      response.created.reminders = [];
      response.updated.reminders = [];
      response.conflicts.reminders = [];
      for (const r of payload.reminders) {
        if (r.id) {
          const [rows] = await db.execute('SELECT * FROM reminders WHERE id = ? LIMIT 1', [r.id]);
          const server = rows[0];
          const clientTs = toSqlTs(r.updated_at) || toSqlTs(r.client_updated_at) || new Date().toISOString().slice(0,19).replace('T',' ');
          if (!server) {
            const [ins] = await db.execute('INSERT INTO reminders (user_id, title, body, remind_at, repeat, active) VALUES (?, ?, ?, ?, ?, ?)', [user_id, r.title, r.body || null, r.remind_at, r.repeat || 'none', r.active !== undefined ? (r.active ? 1 : 0) : 1]);
            response.created.reminders.push({ temp_id: r.temp_id || null, id: ins.insertId });
          } else {
            const serverTs = server.updated_at ? server.updated_at : server.created_at;
            if (new Date(clientTs) > new Date(serverTs)) {
              await db.execute('UPDATE reminders SET title=?, body=?, remind_at=?, repeat=?, active=? WHERE id=?', [r.title, r.body || null, r.remind_at, r.repeat || 'none', r.active !== undefined ? (r.active ? 1 : 0) : 1, r.id]);
              response.updated.reminders.push(r.id);
            } else {
              response.conflicts.reminders.push({ id: r.id, server });
            }
          }
        } else {
          const [ins] = await db.execute('INSERT INTO reminders (user_id, title, body, remind_at, repeat, active) VALUES (?, ?, ?, ?, ?, ?)', [user_id, r.title, r.body || null, r.remind_at, r.repeat || 'none', r.active !== undefined ? (r.active ? 1 : 0) : 1]);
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
