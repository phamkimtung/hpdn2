const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { getNotifications, markAsRead, markAllAsRead } = require('../controllers/notificationController');

// IMPORTANT: /read-all must come before /:id/read to avoid route conflict
router.put('/read-all', auth, markAllAsRead);

router.get('/', auth, getNotifications);
router.put('/:id/read', auth, markAsRead);

module.exports = router;
