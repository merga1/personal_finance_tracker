const express = require('express');
const router = express.Router();
const reminderController = require('../controllers/reminderController');
const auth = require('../middleware/authMiddleware');

router.use(auth);
router.get('/', reminderController.list);
router.post('/', reminderController.create);
router.put('/:id', reminderController.update);
router.delete('/:id', reminderController.remove);

module.exports = router;
