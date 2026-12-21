const Budget = require('../models/Budget');
const pool = require('../config/db');
const { validateBudget } = require('../utils/validator');

async function create(req, res, next) {
  try {
    const errors = validateBudget(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ ok: false, message: errors.join('; '), details: errors });
    }

    const { category_id, amount, period, start_date, end_date, recurring, threshold_percent } =
      req.body;
    const budget = await Budget.create({
      user_id: req.user.id,
      category_id,
      amount,
      period,
      start_date,
      end_date: end_date || null,
      recurring: recurring !== undefined ? !!recurring : true,
      threshold_percent: threshold_percent || 90,
    });
    res.status(201).json({ budget });
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const budgets = await Budget.listForUser(req.user.id);
    res.json({ budgets });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const { id } = req.params;
    const existing = await Budget.findById(id);
    if (!existing) return res.status(404).json({ ok: false, message: 'budget not found' });
    if (existing.user_id !== req.user.id) return res.status(403).json({ ok: false, message: 'forbidden' });

    const errors = validateBudget(req.body, { partial: true });
    if (errors.length > 0) {
      return res.status(400).json({ ok: false, message: errors.join('; '), details: errors });
    }

    const updated = await Budget.update(id, req.body);
    res.json({ budget: updated });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const { id } = req.params;
    const existing = await Budget.findById(id);
    if (!existing) return res.status(404).json({ ok: false, message: 'budget not found' });
    if (existing.user_id !== req.user.id) return res.status(403).json({ ok: false, message: 'forbidden' });
    await Budget.remove(id);
    res.json({ message: 'deleted' });
  } catch (err) {
    next(err);
  }
}

async function listAlerts(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT ba.*, c.name AS category_name
       FROM budget_alerts ba
       LEFT JOIN budgets b ON ba.budget_id = b.id
       LEFT JOIN categories c ON b.category_id = c.id
       WHERE ba.user_id = ?
       ORDER BY ba.created_at DESC`,
      [req.user.id]
    );
    res.json({ alerts: rows });
  } catch (err) {
    next(err);
  }
}

module.exports = { create, list, update, remove, listAlerts };
