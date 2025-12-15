const Budget = require('../models/Budget');
const pool = require('../config/db');

async function create(req, res, next) {
  try {
    const { category_id, amount, period, start_date, end_date, recurring, threshold_percent } = req.body;
    if (!category_id || !amount || !period || !start_date) return res.status(400).json({ message: 'category_id, amount, period, start_date required' });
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
    res.json({ budget });
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const budgets = await Budget.listForUser(req.user.id);
    res.json({ budgets });
  } catch (err) { next(err); }
}

async function update(req, res, next) {
  try {
    const { id } = req.params;
    const existing = await Budget.findById(id);
    if (!existing) return res.status(404).json({ message: 'not found' });
    if (existing.user_id !== req.user.id) return res.status(403).json({ message: 'forbidden' });
    const updated = await Budget.update(id, req.body);
    res.json({ budget: updated });
  } catch (err) { next(err); }
}

async function remove(req, res, next) {
  try {
    const { id } = req.params;
    const existing = await Budget.findById(id);
    if (!existing) return res.status(404).json({ message: 'not found' });
    if (existing.user_id !== req.user.id) return res.status(403).json({ message: 'forbidden' });
    await Budget.remove(id);
    res.json({ message: 'deleted' });
  } catch (err) { next(err); }
}

async function listAlerts(req, res, next) {
  try {
    const [rows] = await pool.execute('SELECT * FROM budget_alerts WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
    res.json({ alerts: rows });
  } catch (err) { next(err); }
}

module.exports = { create, list, update, remove, listAlerts };
