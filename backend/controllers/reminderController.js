const Reminder = require('../models/Reminder');
const Notification = require('../models/Notification');

async function list(req, res, next) {
  try {
    const reminders = await Reminder.listForUser(req.user.id);
    res.json({ reminders });
  } catch (err) { next(err); }
}

async function create(req, res, next) {
  try {
    const { title, body, remind_at, repeat } = req.body;
    if (!title || !remind_at) return res.status(400).json({ message: 'title and remind_at required' });
    const r = await Reminder.create({ user_id: req.user.id, title, body: body || null, remind_at, repeat: repeat || 'none' });
    res.json({ reminder: r });
  } catch (err) { next(err); }
}

async function update(req, res, next) {
  try {
    const { id } = req.params;
    const updated = await Reminder.update(id, req.body);
    res.json({ reminder: updated });
  } catch (err) { next(err); }
}

async function remove(req, res, next) {
  try {
    const { id } = req.params;
    await Reminder.update(id, { active: 0 });
    res.json({ message: 'disabled' });
  } catch (err) { next(err); }
}

module.exports = { list, create, update, remove };
