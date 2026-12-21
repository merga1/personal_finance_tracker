const express = require('express');
const router = express.Router();
const syncController = require('../controllers/syncController');
const auth = require('../middleware/authMiddleware');
const { invalidateUserCache } = require('../middleware/cacheMiddleware');

router.use(auth);
router.get('/changes', syncController.changes);
router.post('/push', invalidateUserCache(), syncController.push);

module.exports = router;
