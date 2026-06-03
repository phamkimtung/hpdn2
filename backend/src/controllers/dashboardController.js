const db = require('../config/db');
const { calculateHealthScore } = require('../utils/healthScore');

// GET /api/dashboard
const getDashboard = async (req, res) => {
  try {
    const userId = req.user.user_id;

    // --- 1. Get all projects user is a member of ---
    const projectsRes = await db.query(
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
         (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.project_id AND t.status = 'Done') AS done_count,
         (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.project_id AND t.status = 'Done') AS completed_tasks,
         (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.project_id AND t.status = 'In Progress') AS in_progress_count,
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
      [userId]
    );

    const projects = projectsRes.rows;

    // --- 2. Recalculate health score for each project and collect risk levels ---
    const userProjects = await Promise.all(
      projects.map(async (proj) => {
        try {
          const health = await calculateHealthScore(proj.project_id, db);
          return {
            ...proj,
            health_score: health.score,
            riskLevel: health.riskLevel,
          };
        } catch (e) {
          return { ...proj, riskLevel: 'Healthy' };
        }
      })
    );

    // --- 3. Summary stats ---
    const totalProjects = userProjects.length;
    const totalTasks = userProjects.reduce((sum, p) => sum + parseInt(p.task_count, 10), 0);
    const overdueTasksCount = userProjects.reduce((sum, p) => sum + parseInt(p.overdue_count, 10), 0);
    const criticalProjects = userProjects.filter((p) => p.riskLevel === 'Critical').length;

    // --- 4. Recent activity (last 10 across all user's projects) ---
    const projectIds = userProjects.map((p) => p.project_id);
    let recentActivity = [];
    if (projectIds.length > 0) {
      const activityRes = await db.query(
        `SELECT al.*, u.username, u.email, p.name AS project_name
         FROM activity_logs al
         LEFT JOIN users u ON u.user_id = al.user_id
         LEFT JOIN projects p ON p.project_id = al.project_id
         WHERE al.project_id = ANY($1::int[])
         ORDER BY al.created_at DESC
         LIMIT 10`,
        [projectIds]
      );
      recentActivity = activityRes.rows;
    }

    // --- 5. At-risk projects (health_score < 60) ---
    const atRiskProjects = userProjects.filter((p) => p.health_score < 60);

    // --- 6. Unread notifications count ---
    const notifRes = await db.query(
      'SELECT COUNT(*) AS count FROM notifications WHERE user_id = $1 AND is_read = false',
      [userId]
    );
    const unreadNotifications = parseInt(notifRes.rows[0].count, 10);

    // --- 7. Task distribution ---
    const task_distribution = { todo: 0, in_progress: 0, done: 0, overdue: 0 };
    if (projectIds.length > 0) {
      const taskDistRes = await db.query(
        `SELECT status, COUNT(*) AS count
         FROM tasks
         WHERE project_id = ANY($1::int[])
         GROUP BY status`,
        [projectIds]
      );
      taskDistRes.rows.forEach(r => {
        const status = r.status;
        const count = parseInt(r.count, 10);
        if (status === 'To Do') task_distribution.todo = count;
        else if (status === 'In Progress') task_distribution.in_progress = count;
        else if (status === 'Done') task_distribution.done = count;
        else if (status === 'Overdue') task_distribution.overdue = count;
      });
    }

    // --- 8. Generate notifications for at-risk projects (if none in last 24h) ---
    for (const proj of atRiskProjects) {
      const recentNotif = await db.query(
        `SELECT notification_id FROM notifications
         WHERE user_id = $1
           AND message LIKE $2
           AND created_at > NOW() - INTERVAL '24 hours'
         LIMIT 1`,
        [userId, `%${proj.name}%`]
      );

      if (recentNotif.rows.length === 0) {
        await db.query(
          `INSERT INTO notifications (user_id, message)
           VALUES ($1, $2)`,
          [
            userId,
            `⚠️ Project "${proj.name}" is ${proj.riskLevel} (Health Score: ${proj.health_score}). Please review it.`,
          ]
        );
      }
    }

    // --- 9. Generate notifications for tasks due within 24h ---
    if (projectIds.length > 0) {
      const dueSoonTasks = await db.query(
        `SELECT t.task_id, t.title, t.due_date, t.project_id, t.assigned_to, p.name AS project_name
         FROM tasks t
         JOIN projects p ON p.project_id = t.project_id
         WHERE t.project_id = ANY($1::int[])
           AND t.status != 'Done'
           AND t.due_date IS NOT NULL
           AND t.due_date BETWEEN NOW() AND NOW() + INTERVAL '24 hours'`,
        [projectIds]
      );

      for (const task of dueSoonTasks.rows) {
        // Notify the assigned user or the requester if not assigned
        const targetUserId = task.assigned_to || userId;

        const recentTaskNotif = await db.query(
          `SELECT notification_id FROM notifications
           WHERE user_id = $1
             AND message LIKE $2
             AND created_at > NOW() - INTERVAL '24 hours'
           LIMIT 1`,
          [targetUserId, `%${task.title}%`]
        );

        if (recentTaskNotif.rows.length === 0) {
          await db.query(
            `INSERT INTO notifications (user_id, message)
             VALUES ($1, $2)`,
            [
              targetUserId,
              `⏰ Task "${task.title}" in project "${task.project_name}" is due within 24 hours!`,
            ]
          );
        }
      }
    }

    return res.json({
      success: true,
      data: {
        projects: userProjects,
        userProjects,
        stats: {
          total_projects: totalProjects,
          total_tasks: totalTasks,
          overdue_tasks: overdueTasksCount,
          critical_projects: criticalProjects,
        },
        summary: {
          totalProjects,
          totalTasks,
          overdueTasksCount,
          criticalProjects,
        },
        recent_activity: recentActivity,
        recentActivity,
        activities: recentActivity,
        at_risk_projects: atRiskProjects,
        atRiskProjects,
        task_distribution,
        unreadNotifications,
      },
    });
  } catch (err) {
    console.error('getDashboard error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

module.exports = { getDashboard };
