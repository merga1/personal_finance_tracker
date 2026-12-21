const express = require('express');
const router = express.Router();
const reminderController = require('../controllers/reminderController');
const auth = require('../middleware/authMiddleware');
const { invalidateUserCache } = require('../middleware/cacheMiddleware');

router.use(auth);
router.get('/', reminderController.list);
router.post('/', invalidateUserCache(), reminderController.create);
router.put('/:id', invalidateUserCache(), reminderController.update);
router.delete('/:id', invalidateUserCache(), reminderController.remove);

module.exports = router;
