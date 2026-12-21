const Transaction = require('../models/Transaction');
const { validateTransaction } = require('../utils/validator');

async function create(req, res, next) {
  try {
    const errors = validateTransaction(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ ok: false, message: errors.join('; '), details: errors });
    }

    const { type, amount, date, category_id, description } = req.body;
    const trx = await Transaction.create({
      user_id: req.user.id,
      type,
      amount,
      date,
      category_id: category_id || null,
      description: description || null,
    });
    res.status(201).json({ transaction: trx });
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const { startDate, endDate, categoryId, type } = req.query;
    const transactions = await Transaction.listByUser(req.user.id, {
      startDate,
      endDate,
      categoryId,
      type,
    });
    res.json({ transactions });
  } catch (err) {
    next(err);
  }
}

async function get(req, res, next) {
  try {
    const trx = await Transaction.findById(req.params.id);
    if (!trx) return res.status(404).json({ ok: false, message: 'transaction not found' });
    if (trx.user_id !== req.user.id) return res.status(403).json({ ok: false, message: 'forbidden' });
    res.json({ transaction: trx });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const { id } = req.params;
    const existing = await Transaction.findById(id);
    if (!existing) return res.status(404).json({ ok: false, message: 'transaction not found' });
    if (existing.user_id !== req.user.id) return res.status(403).json({ ok: false, message: 'forbidden' });

    const errors = validateTransaction(req.body, { partial: true });
    if (errors.length > 0) {
      return res.status(400).json({ ok: false, message: errors.join('; '), details: errors });
    }

    const updated = await Transaction.update(id, {
      type: req.body.type !== undefined ? req.body.type : existing.type,
      amount: req.body.amount !== undefined ? req.body.amount : existing.amount,
      date: req.body.date !== undefined ? req.body.date : existing.date,
      category_id:
        req.body.category_id !== undefined ? req.body.category_id || null : existing.category_id,
      description:
        req.body.description !== undefined ? req.body.description || null : existing.description,
    });
    res.json({ transaction: updated });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const { id } = req.params;
    const existing = await Transaction.findById(id);
    if (!existing) return res.status(404).json({ ok: false, message: 'transaction not found' });
    if (existing.user_id !== req.user.id) return res.status(403).json({ ok: false, message: 'forbidden' });
    await Transaction.remove(id);
    res.json({ message: 'deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = { create, list, get, update, remove };
