const db = require('../config/db');

// GET /api/projects/:projectId/tasks
const getTasksByProject = async (req, res) => {
  try {
    const { projectId } = req.params;

    // Check membership
    const memberCheck = await db.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [projectId, req.user.user_id]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const result = await db.query(
      `SELECT
         t.*,
         u.username AS assigned_username,
         u.email AS assigned_email,
         cb.username AS created_by_username
       FROM tasks t
       LEFT JOIN users u ON u.user_id = t.assigned_to
       LEFT JOIN users cb ON cb.user_id = t.created_by
       WHERE t.project_id = $1
       ORDER BY t.created_at DESC`,
      [projectId]
    );

    return res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('getTasksByProject error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// POST /api/projects/:projectId/tasks
const createTask = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { title, description, status, assigned_to, due_date } = req.body;

    if (!title) {
      return res.status(400).json({ success: false, message: 'Task title is required' });
    }

    // Check membership
    const memberCheck = await db.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [projectId, req.user.user_id]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const validStatuses = ['To Do', 'In Progress', 'Done', 'Overdue'];
    const taskStatus = validStatuses.includes(status) ? status : 'To Do';

    const result = await db.query(
      `INSERT INTO tasks (project_id, title, description, status, assigned_to, due_date, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [projectId, title, description || null, taskStatus, assigned_to || null, due_date || null, req.user.user_id]
    );

    return res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('createTask error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// PUT /api/tasks/:taskId
const updateTask = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { title, description, status, assigned_to, due_date } = req.body;

    // Get task
    const taskRes = await db.query('SELECT * FROM tasks WHERE task_id = $1', [taskId]);
    if (taskRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const task = taskRes.rows[0];

    // Check membership
    const memberCheck = await db.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [task.project_id, req.user.user_id]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const validStatuses = ['To Do', 'In Progress', 'Done', 'Overdue'];
    const newStatus = status && validStatuses.includes(status) ? status : task.status;

    const result = await db.query(
      `UPDATE tasks
       SET title       = COALESCE($1, title),
           description = COALESCE($2, description),
           status      = $3,
           assigned_to = COALESCE($4, assigned_to),
           due_date    = COALESCE($5, due_date),
           updated_at  = NOW()
       WHERE task_id = $6
       RETURNING *`,
      [
        title || null,
        description !== undefined ? description : null,
        newStatus,
        assigned_to || null,
        due_date || null,
        taskId,
      ]
    );

    return res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('updateTask error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// DELETE /api/tasks/:taskId
const deleteTask = async (req, res) => {
  try {
    const { taskId } = req.params;

    // Get task
    const taskRes = await db.query('SELECT * FROM tasks WHERE task_id = $1', [taskId]);
    if (taskRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const task = taskRes.rows[0];

    // Check membership & role
    const memberCheck = await db.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [task.project_id, req.user.user_id]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const isLeader = memberCheck.rows[0].role === 'Leader';
    const isCreator = task.created_by === req.user.user_id;

    if (!isLeader && !isCreator) {
      return res.status(403).json({ success: false, message: 'Only the project Leader or task creator can delete this task' });
    }

    await db.query('DELETE FROM tasks WHERE task_id = $1', [taskId]);

    return res.json({ success: true, message: 'Task deleted successfully' });
  } catch (err) {
    console.error('deleteTask error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = { getTasksByProject, createTask, updateTask, deleteTask };
