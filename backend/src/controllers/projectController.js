const db = require('../config/db');
const { calculateHealthScore } = require('../utils/healthScore');

// GET /api/projects
const getProjects = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT
         p.project_id,
         p.project_id AS id,
         p.name,
         p.description,
         p.deadline,
         p.health_score,
         p.created_by,
         p.created_at,
         pm.role AS user_role,
         (SELECT COUNT(*) FROM project_members pm2 WHERE pm2.project_id = p.project_id) AS member_count,
         (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.project_id) AS total_tasks,
         (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.project_id) AS task_count,
         (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.project_id AND t.status = 'Overdue') AS overdue_count,
         (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.project_id AND t.status = 'Done') AS completed_tasks,
         (
           SELECT COALESCE(json_agg(json_build_object('id', u.user_id, 'user_id', u.user_id, 'username', u.username, 'email', u.email)), '[]'::json)
           FROM project_members pm3
           INNER JOIN users u ON u.user_id = pm3.user_id
           WHERE pm3.project_id = p.project_id
         ) AS members
       FROM projects p
       INNER JOIN project_members pm ON pm.project_id = p.project_id
       WHERE pm.user_id = $1
       ORDER BY p.created_at DESC`,
      [req.user.user_id]
    );

    return res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('getProjects error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// POST /api/projects
const createProject = async (req, res) => {
  const client = await db.connect();
  try {
    const { name, description, deadline } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'Project name is required' });
    }

    await client.query('BEGIN');

    const projectRes = await client.query(
      `INSERT INTO projects (name, description, deadline, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [name, description || null, deadline || null, req.user.user_id]
    );

    const project = projectRes.rows[0];

    // Add creator as Leader
    await client.query(
      `INSERT INTO project_members (project_id, user_id, role)
       VALUES ($1, $2, 'Leader')`,
      [project.project_id, req.user.user_id]
    );

    await client.query('COMMIT');

    return res.status(201).json({ success: true, data: project });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('createProject error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  } finally {
    client.release();
  }
};

// GET /api/projects/:id
const getProjectById = async (req, res) => {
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

    const projectRes = await db.query(
      'SELECT * FROM projects WHERE project_id = $1',
      [id]
    );
    if (projectRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const project = projectRes.rows[0];

    // Get members
    const membersRes = await db.query(
      `SELECT u.user_id, u.username, u.email, pm.role, pm.joined_at
       FROM project_members pm
       INNER JOIN users u ON u.user_id = pm.user_id
       WHERE pm.project_id = $1`,
      [id]
    );

    // Calculate health score
    const health = await calculateHealthScore(parseInt(id, 10), db);

    return res.json({
      success: true,
      data: {
        ...project,
        health_score: health.score,
        riskLevel: health.riskLevel,
        breakdown: health.breakdown,
        members: membersRes.rows,
        user_role: memberCheck.rows[0].role,
      },
    });
  } catch (err) {
    console.error('getProjectById error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// PUT /api/projects/:id
const updateProject = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, deadline } = req.body;

    // Check if user is Leader
    const memberCheck = await db.query(
      `SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2`,
      [id, req.user.user_id]
    );
    if (memberCheck.rows.length === 0 || memberCheck.rows[0].role !== 'Leader') {
      return res.status(403).json({ success: false, message: 'Only the project Leader can update this project' });
    }

    const result = await db.query(
      `UPDATE projects
       SET name = COALESCE($1, name),
           description = COALESCE($2, description),
           deadline = COALESCE($3, deadline)
       WHERE project_id = $4
       RETURNING *`,
      [name || null, description !== undefined ? description : null, deadline || null, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    return res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('updateProject error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// DELETE /api/projects/:id
const deleteProject = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if user is Leader
    const memberCheck = await db.query(
      `SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2`,
      [id, req.user.user_id]
    );
    if (memberCheck.rows.length === 0 || memberCheck.rows[0].role !== 'Leader') {
      return res.status(403).json({ success: false, message: 'Only the project Leader can delete this project' });
    }

    const result = await db.query(
      'DELETE FROM projects WHERE project_id = $1 RETURNING project_id',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    return res.json({ success: true, message: 'Project deleted successfully' });
  } catch (err) {
    console.error('deleteProject error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// GET /api/projects/:id/members
const getMembers = async (req, res) => {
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
      `SELECT u.user_id, u.username, u.email, pm.role, pm.joined_at
       FROM project_members pm
       INNER JOIN users u ON u.user_id = pm.user_id
       WHERE pm.project_id = $1
       ORDER BY pm.joined_at ASC`,
      [id]
    );

    return res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('getMembers error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// POST /api/projects/:id/members
const addMember = async (req, res) => {
  try {
    const { id } = req.params;
    const { email, role } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    // Check if requester is Leader
    const leaderCheck = await db.query(
      `SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2`,
      [id, req.user.user_id]
    );
    if (leaderCheck.rows.length === 0 || leaderCheck.rows[0].role !== 'Leader') {
      return res.status(403).json({ success: false, message: 'Only the project Leader can add members' });
    }

    // Find user by email
    const userRes = await db.query('SELECT user_id, username, email FROM users WHERE email = $1', [email]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User with that email not found' });
    }

    const targetUser = userRes.rows[0];

    // Check if already a member
    const existingMember = await db.query(
      'SELECT user_id FROM project_members WHERE project_id = $1 AND user_id = $2',
      [id, targetUser.user_id]
    );
    if (existingMember.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'User is already a member of this project' });
    }

    const memberRole = role === 'Leader' ? 'Leader' : 'Member';

    await db.query(
      `INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3)`,
      [id, targetUser.user_id, memberRole]
    );

    return res.status(201).json({
      success: true,
      data: { user_id: targetUser.user_id, username: targetUser.username, email: targetUser.email, role: memberRole },
    });
  } catch (err) {
    console.error('addMember error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

// DELETE /api/projects/:id/members/:userId
const removeMember = async (req, res) => {
  try {
    const { id, userId } = req.params;

    // Check if requester is Leader
    const leaderCheck = await db.query(
      `SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2`,
      [id, req.user.user_id]
    );
    if (leaderCheck.rows.length === 0 || leaderCheck.rows[0].role !== 'Leader') {
      return res.status(403).json({ success: false, message: 'Only the project Leader can remove members' });
    }

    // Cannot remove yourself if you're the only leader
    if (parseInt(userId, 10) === req.user.user_id) {
      return res.status(400).json({ success: false, message: 'Cannot remove yourself from the project' });
    }

    const result = await db.query(
      'DELETE FROM project_members WHERE project_id = $1 AND user_id = $2 RETURNING user_id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Member not found in this project' });
    }

    return res.json({ success: true, message: 'Member removed successfully' });
  } catch (err) {
    console.error('removeMember error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = {
  getProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  getMembers,
  addMember,
  removeMember,
};
