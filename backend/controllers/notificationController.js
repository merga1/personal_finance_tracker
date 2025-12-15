const Notification = require('../models/Notification');

async function list(req, res, next) {
  try {
    const notifications = await Notification.listForUser(req.user.id, 100);
    res.json({ notifications });
  } catch (err) { next(err); }
}

module.exports = { list };
