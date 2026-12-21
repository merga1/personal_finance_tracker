const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/categoryController');
const auth = require('../middleware/authMiddleware');
const { cacheResponse, invalidateUserCache } = require('../middleware/cacheMiddleware');

router.use(auth);
router.get('/', cacheResponse({ ttlMs: 60000 }), categoryController.list);
router.post('/', invalidateUserCache(), categoryController.create);
router.put('/:id', invalidateUserCache(), categoryController.update);
router.delete('/:id', invalidateUserCache(), categoryController.remove);

module.exports = router;
