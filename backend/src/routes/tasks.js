const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { updateTask, deleteTask } = require('../controllers/taskController');

// PUT /api/tasks/:taskId
router.put('/:taskId', auth, updateTask);

// DELETE /api/tasks/:taskId
router.delete('/:taskId', auth, deleteTask);

module.exports = router;
