const express = require('express');
const router = express.Router();
const transactionController = require('../controllers/transactionController');
const auth = require('../middleware/authMiddleware');
const { cacheResponse, invalidateUserCache } = require('../middleware/cacheMiddleware');

router.use(auth);
router.post('/', invalidateUserCache(), transactionController.create);
router.get('/', cacheResponse({ ttlMs: 15000 }), transactionController.list);
router.get('/:id', transactionController.get);
router.put('/:id', invalidateUserCache(), transactionController.update);
router.delete('/:id', invalidateUserCache(), transactionController.remove);

module.exports = router;
