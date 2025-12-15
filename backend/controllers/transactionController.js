const Transaction = require('../models/Transaction');

async function create(req, res, next) {
  try {
    const { type, amount, date, category_id, description } = req.body;
    if (!type || !amount || !date) return res.status(400).json({ message: 'type, amount, date required' });
    const trx = await Transaction.create({
      user_id: req.user.id,
      type,
      amount,
      date,
      category_id: category_id || null,
      description: description || null,
    });
    res.json({ transaction: trx });
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const { startDate, endDate, categoryId, type } = req.query;
    const list = await Transaction.listByUser(req.user.id, { startDate, endDate, categoryId, type });
    res.json({ transactions: list });
  } catch (err) {
    next(err);
  }
}

async function get(req, res, next) {
  try {
    const { id } = req.params;
    const trx = await Transaction.findById(id);
    if (!trx) return res.status(404).json({ message: 'not found' });
    if (trx.user_id !== req.user.id) return res.status(403).json({ message: 'forbidden' });
    res.json({ transaction: trx });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const { id } = req.params;
    const { type, amount, date, category_id, description } = req.body;
    const existing = await Transaction.findById(id);
    if (!existing) return res.status(404).json({ message: 'not found' });
    if (existing.user_id !== req.user.id) return res.status(403).json({ message: 'forbidden' });
    const updated = await Transaction.update(id, { type, amount, date, category_id, description });
    res.json({ transaction: updated });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const { id } = req.params;
    const existing = await Transaction.findById(id);
    if (!existing) return res.status(404).json({ message: 'not found' });
    if (existing.user_id !== req.user.id) return res.status(403).json({ message: 'forbidden' });
    await Transaction.remove(id);
    res.json({ message: 'deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = { create, list, get, update, remove };
