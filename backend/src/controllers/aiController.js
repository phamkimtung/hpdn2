const axios = require('axios');
const db = require('../config/db');
const { calculateHealthScore } = require('../utils/healthScore');

// In-memory cache: { [projectId]: { data, expiresAt } }
const analysisCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

// ── Groq API call (OpenAI-compatible) ─────────────────────────────────────────
async function callGroq(prompt) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error('GROQ_API_KEY chưa được cấu hình trong file .env');

  const response = await axios.post(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content:
            'Bạn là AI phân tích dự án cho hệ thống quản lý nhóm HPDN. ' +
            'Luôn trả lời bằng JSON hợp lệ, không có markdown, không có giải thích thêm.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.4,
      max_tokens: 1024,
      response_format: { type: 'json_object' },
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    }
  );

  return response.data.choices[0].message.content;
}

// POST /api/ai/projects/:id/analyze
const analyzeProject = async (req, res) => {
  const { id } = req.params;
  const projectId = parseInt(id, 10);

  try {
    // ── 1. Check membership ───────────────────────────────────────────────────
    const memberCheck = await db.query(
      'SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2',
      [projectId, req.user.user_id]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    // ── 2. Check cache ────────────────────────────────────────────────────────
    const cached = analysisCache.get(projectId);
    if (cached && cached.expiresAt > Date.now()) {
      return res.json({ success: true, data: { ...cached.data, fromCache: true } });
    }

    // ── 3. Gather project data from DB ────────────────────────────────────────
    const [projectRes, tasksRes, membersRes, activityRes] = await Promise.all([
      db.query('SELECT * FROM projects WHERE project_id = $1', [projectId]),
      db.query(
        `SELECT title, status, due_date, assigned_to,
                (SELECT username FROM users WHERE user_id = t.assigned_to) AS assigned_username
         FROM tasks t WHERE project_id = $1 ORDER BY due_date ASC`,
        [projectId]
      ),
      db.query(
        `SELECT u.username, u.email, pm.role, pm.joined_at
         FROM project_members pm
         INNER JOIN users u ON u.user_id = pm.user_id
         WHERE pm.project_id = $1`,
        [projectId]
      ),
      db.query(
        `SELECT al.action_type, al.description, al.created_at, u.username
         FROM activity_logs al
         LEFT JOIN users u ON u.user_id = al.user_id
         WHERE al.project_id = $1
         ORDER BY al.created_at DESC LIMIT 10`,
        [projectId]
      ),
    ]);

    if (projectRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const project = projectRes.rows[0];
    const tasks   = tasksRes.rows;
    const members = membersRes.rows;
    const activity = activityRes.rows;

    // Calculate fresh health score
    const health = await calculateHealthScore(projectId, db);

    // ── 4. Build task statistics ──────────────────────────────────────────────
    const taskStats = {
      total:      tasks.length,
      todo:       tasks.filter(t => t.status === 'To Do').length,
      inProgress: tasks.filter(t => t.status === 'In Progress').length,
      done:       tasks.filter(t => t.status === 'Done').length,
      overdue:    tasks.filter(t => t.status === 'Overdue').length,
    };

    const now = new Date();
    const deadlineDate = project.deadline ? new Date(project.deadline) : null;
    const daysToDeadline = deadlineDate
      ? Math.ceil((deadlineDate - now) / (1000 * 60 * 60 * 24))
      : null;

    const lastActivity = activity[0]?.created_at ? new Date(activity[0].created_at) : null;
    const daysSinceActivity = lastActivity
      ? Math.ceil((now - lastActivity) / (1000 * 60 * 60 * 24))
      : null;

    const overdueTasks = tasks
      .filter(t => t.status === 'Overdue')
      .slice(0, 5)
      .map(t => `"${t.title}"${t.assigned_username ? ` (phụ trách: ${t.assigned_username})` : ' (chưa phân công)'}`);

    const recentActivity = activity
      .slice(0, 5)
      .map(a => `- ${a.username || 'Hệ thống'}: ${a.action_type || 'activity'}${a.description ? ` — ${a.description}` : ''}`);

    // ── 5. Build prompt ───────────────────────────────────────────────────────
    const prompt = `Phân tích dự án sau và trả về JSON với 3 trường:
- "summary": chuỗi 2-4 câu tóm tắt tình trạng tổng quan dự án (tiếng Việt)
- "risks": mảng 1-6 chuỗi cảnh báo rủi ro cụ thể (tiếng Việt)
- "suggestions": mảng 1-6 chuỗi đề xuất hành động ưu tiên (tiếng Việt)

===== DỮ LIỆU DỰ ÁN =====
Tên: ${project.name}
Mô tả: ${project.description || 'Không có mô tả'}
Ngày tạo: ${new Date(project.created_at).toLocaleDateString('vi-VN')}
Deadline: ${deadlineDate ? `${deadlineDate.toLocaleDateString('vi-VN')} (còn ${daysToDeadline} ngày)` : 'Chưa đặt deadline'}
Health Score: ${health.score}/100 (${health.riskLevel})

Thành viên: ${members.length} người — ${members.map(m => `${m.username} (${m.role})`).join(', ')}

Tasks: Tổng=${taskStats.total} | To Do=${taskStats.todo} | In Progress=${taskStats.inProgress} | Done=${taskStats.done} | Overdue=${taskStats.overdue}
${overdueTasks.length > 0 ? `Task quá hạn: ${overdueTasks.join('; ')}` : ''}

Hoạt động gần nhất: ${daysSinceActivity !== null ? `${daysSinceActivity} ngày trước` : 'Chưa có'}
${recentActivity.length > 0 ? `Lịch sử: ${recentActivity.join(' | ')}` : ''}

Điểm trừ Health Score: task quá hạn=${health.breakdown.overdueDeduction}, deadline gần=${health.breakdown.deadlineDeduction}, không hoạt động=${health.breakdown.inactivityDeduction}, tiến độ thấp=${health.breakdown.lowProgressDeduction}
==========================`;

    // ── 6. Call Groq ──────────────────────────────────────────────────────────
    const rawText = await callGroq(prompt);

    let parsed;
    try {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawText);
    } catch {
      console.error('Groq JSON parse error. Raw text:', rawText);
      return res.status(500).json({
        success: false,
        message: 'AI trả về định dạng không hợp lệ, vui lòng thử lại.',
      });
    }

    const responseData = {
      summary:     parsed.summary     || '',
      risks:       Array.isArray(parsed.risks)       ? parsed.risks       : [],
      suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
      healthScore: health.score,
      riskLevel:   health.riskLevel,
      taskStats,
      generatedAt: new Date().toISOString(),
      fromCache:   false,
    };

    // ── 7. Store in cache ─────────────────────────────────────────────────────
    analysisCache.set(projectId, {
      data: responseData,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return res.json({ success: true, data: responseData });
  } catch (err) {
    console.error('analyzeProject error:', err);
    const msg = err.response?.data?.error?.message || err.message || 'Internal server error';
    return res.status(500).json({
      success: false,
      message: 'Không thể phân tích dự án: ' + msg,
    });
  }
};

module.exports = { analyzeProject };
