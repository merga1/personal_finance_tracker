const express = require('express');
const router = express.Router();
const syncController = require('../controllers/syncController');
const auth = require('../middleware/authMiddleware');

router.use(auth);
router.get('/changes', syncController.changes);
router.post('/push', syncController.push);

module.exports = router;
