const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const db = require('../config/db');
const {
  getProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  getMembers,
  addMember,
  removeMember,
} = require('../controllers/projectController');
const { getTasksByProject, createTask } = require('../controllers/taskController');

// Project CRUD
router.get('/', auth, getProjects);
router.post('/', auth, createProject);
router.get('/:id', auth, getProjectById);
router.put('/:id', auth, updateProject);
router.delete('/:id', auth, deleteProject);

// Members
router.get('/:id/members', auth, getMembers);
router.post('/:id/members', auth, addMember);
router.delete('/:id/members/:userId', auth, removeMember);

// Tasks nested under project
router.get('/:projectId/tasks', auth, getTasksByProject);
router.post('/:projectId/tasks', auth, createTask);

// Activity log (inline)
router.get('/:id/activity', auth, async (req, res) => {
  try {
    const { id } = req.params;

    // Check membership
    const memberCheck = await db.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [id, req.user.user_id]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const result = await db.query(
      `SELECT al.*, u.username, u.email
       FROM activity_logs al
       LEFT JOIN users u ON u.user_id = al.user_id
       WHERE al.project_id = $1
       ORDER BY al.created_at DESC
       LIMIT 50`,
      [id]
    );

    return res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('getActivity error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

module.exports = router;
