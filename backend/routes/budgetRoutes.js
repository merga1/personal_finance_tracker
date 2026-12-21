const express = require('express');
const router = express.Router();
const budgetController = require('../controllers/budgetController');
const auth = require('../middleware/authMiddleware');
const { cacheResponse, invalidateUserCache } = require('../middleware/cacheMiddleware');

router.use(auth);
router.post('/', invalidateUserCache(), budgetController.create);
router.get('/', cacheResponse({ ttlMs: 30000 }), budgetController.list);
router.get('/alerts', budgetController.listAlerts);
router.put('/:id', invalidateUserCache(), budgetController.update);
router.delete('/:id', invalidateUserCache(), budgetController.remove);

module.exports = router;
