const db = require('../config/db');

/**
 * Calculate the health score for a project.
 * @param {number} projectId
 * @param {object} dbClient - pg Pool or Client
 * @returns {Promise<{ score: number, riskLevel: string, breakdown: object }>}
 */
async function calculateHealthScore(projectId, dbClient) {
  const client = dbClient || db;

  // Get project info (deadline)
  const projectRes = await client.query(
    'SELECT deadline FROM projects WHERE project_id = $1',
    [projectId]
  );
  const project = projectRes.rows[0];

  // Count tasks by status
  const taskRes = await client.query(
    `SELECT
       COUNT(*) AS total,
       COUNT(*) FILTER (WHERE status = 'Overdue') AS overdue,
       COUNT(*) FILTER (WHERE status = 'In Progress') AS in_progress,
       COUNT(*) FILTER (WHERE status = 'Done') AS done
     FROM tasks
     WHERE project_id = $1`,
    [projectId]
  );
  const { total, overdue, in_progress, done } = taskRes.rows[0];
  const totalTasks = parseInt(total, 10);
  const overdueTasks = parseInt(overdue, 10);
  const inProgressTasks = parseInt(in_progress, 10);
  const doneTasks = parseInt(done, 10);

  // Get last activity date
  const activityRes = await client.query(
    `SELECT MAX(created_at) AS last_activity FROM activity_logs WHERE project_id = $1`,
    [projectId]
  );
  const lastActivity = activityRes.rows[0].last_activity;

  let score = 100;
  const breakdown = {
    base: 100,
    overdueDeduction: 0,
    deadlineDeduction: 0,
    inactivityDeduction: 0,
    lowProgressDeduction: 0,
  };

  // Deduct for overdue tasks (max -40)
  const overdueDeduction = Math.min(overdueTasks * 10, 40);
  score -= overdueDeduction;
  breakdown.overdueDeduction = -overdueDeduction;

  // Deduct if deadline is within 3 days and tasks not all done
  if (project && project.deadline) {
    const now = new Date();
    const deadline = new Date(project.deadline);
    const diffDays = (deadline - now) / (1000 * 60 * 60 * 24);
    const allDone = totalTasks > 0 && doneTasks === totalTasks;
    if (diffDays >= 0 && diffDays <= 3 && !allDone) {
      score -= 15;
      breakdown.deadlineDeduction = -15;
    }
  }

  // Deduct if no activity in last 7 days
  if (!lastActivity) {
    score -= 20;
    breakdown.inactivityDeduction = -20;
  } else {
    const now = new Date();
    const last = new Date(lastActivity);
    const diffDays = (now - last) / (1000 * 60 * 60 * 24);
    if (diffDays > 7) {
      score -= 20;
      breakdown.inactivityDeduction = -20;
    }
  }

  // Deduct if in-progress ratio < 30% (and there are tasks not yet done)
  if (totalTasks > 0) {
    const remaining = totalTasks - doneTasks;
    if (remaining > 0) {
      const inProgressRatio = inProgressTasks / totalTasks;
      if (inProgressRatio < 0.3) {
        score -= 10;
        breakdown.lowProgressDeduction = -10;
      }
    }
  }

  score = Math.max(0, score);

  let riskLevel;
  if (score >= 70) {
    riskLevel = 'Healthy';
  } else if (score >= 40) {
    riskLevel = 'At Risk';
  } else {
    riskLevel = 'Critical';
  }

  // Update health_score in projects table
  await client.query(
    'UPDATE projects SET health_score = $1 WHERE project_id = $2',
    [score, projectId]
  );

  return {
    score,
    riskLevel,
    breakdown: {
      ...breakdown,
      totalTasks,
      overdueTasks,
      inProgressTasks,
      doneTasks,
      lastActivity,
    },
  };
}

module.exports = { calculateHealthScore };
