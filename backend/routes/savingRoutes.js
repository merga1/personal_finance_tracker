const express = require('express');
const router = express.Router();
const savingController = require('../controllers/savingController');
const auth = require('../middleware/authMiddleware');
const { cacheResponse, invalidateUserCache } = require('../middleware/cacheMiddleware');

router.use(auth);
router.get('/', cacheResponse({ ttlMs: 30000 }), savingController.list);
router.post('/', invalidateUserCache(), savingController.create);
router.put('/:id', invalidateUserCache(), savingController.update);
router.post('/:id/contribute', invalidateUserCache(), savingController.contribute);
router.delete('/:id', invalidateUserCache(), savingController.remove);

module.exports = router;
