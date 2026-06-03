import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { dashboard as dashApi } from '../services/api';
import StatCard from '../components/StatCard';
import ProjectCard from '../components/ProjectCard';
import ActivityFeed from '../components/ActivityFeed';

const PIE_COLORS = {
  todo:        '#8b949e',
  in_progress: '#3b82f6',
  done:        '#22c55e',
  overdue:     '#ef4444',
};

const PIE_LABELS = {
  todo:        'To Do',
  in_progress: 'In Progress',
  done:        'Done',
  overdue:     'Overdue',
};

function SkeletonCard() {
  return (
    <div className="glass-card" style={{ padding: 24 }}>
      <div className="skeleton" style={{ height: 14, width: '60%', marginBottom: 16 }} />
      <div className="skeleton" style={{ height: 40, width: '40%', marginBottom: 8 }} />
      <div className="skeleton" style={{ height: 12, width: '80%' }} />
    </div>
  );
}

const CustomTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    return (
      <div className="glass-card" style={{ padding: '10px 14px', fontSize: '0.8125rem' }}>
        <span style={{ color: payload[0].payload.fill, fontWeight: 600 }}>{payload[0].name}: </span>
        <span style={{ color: 'var(--text-primary)' }}>{payload[0].value}</span>
      </div>
    );
  }
  return null;
};

export default function DashboardPage() {
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    dashApi.get()
      .then(res => setData(res.data?.data || res.data))
      .catch(err => setError(err.response?.data?.message || 'Failed to load dashboard data.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div style={{ animation: 'fadeIn 0.3s ease' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 28 }}>
          {[0,1,2,3].map(i => <SkeletonCard key={i} />)}
        </div>
        <div className="spinner-center"><div className="spinner spinner-lg" /></div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px' }}>
        <div style={{ fontSize: '3rem', marginBottom: 12 }}>❌</div>
        <p style={{ color: 'var(--danger)', marginBottom: 16 }}>{error}</p>
        <button className="btn btn-secondary" onClick={() => window.location.reload()}>Retry</button>
      </div>
    );
  }

  const stats = data?.stats || {};
  const atRiskProjects = (data?.at_risk_projects || data?.projects || []).filter(p => (p.health_score ?? 100) < 80);
  const criticalProjects = (data?.at_risk_projects || data?.projects || []).filter(p => (p.health_score ?? 100) < 60);
  const activities = data?.recent_activity || data?.activities || [];

  const taskDist = data?.task_distribution || {};
  const pieData = Object.entries(taskDist)
    .filter(([, v]) => v > 0)
    .map(([key, value]) => ({
      name: PIE_LABELS[key] || key,
      value,
      fill: PIE_COLORS[key] || '#8b949e',
    }));

  return (
    <div style={{ animation: 'fadeIn 0.3s ease' }}>
      {/* Critical banners */}
      {criticalProjects.length > 0 && (
        <div style={{ marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {criticalProjects.map(p => (
            <div
              key={p.id}
              className="alert-critical"
              onClick={() => navigate(`/projects/${p.id}`)}
              style={{ cursor: 'pointer' }}
            >
              <span>🚨</span>
              <span>
                <strong>{p.name}</strong> is in critical condition (Health Score: {p.health_score ?? 0}).
                Click to view details.
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Stat Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: 16,
        marginBottom: 28,
      }}>
        <StatCard
          title="Total Projects"
          value={stats.total_projects ?? 0}
          subtitle="Active projects"
          icon="📁"
          color="#7c3aed"
        />
        <StatCard
          title="Total Tasks"
          value={stats.total_tasks ?? 0}
          subtitle="Across all projects"
          icon="✅"
          color="#3b82f6"
        />
        <StatCard
          title="Overdue Tasks"
          value={stats.overdue_tasks ?? 0}
          subtitle="Need attention"
          icon="⚠️"
          color="#f59e0b"
        />
        <StatCard
          title="Critical Projects"
          value={stats.critical_projects ?? 0}
          subtitle="Health score < 60"
          icon="🔴"
          color="#ef4444"
        />
      </div>

      {/* At Risk Projects */}
      {atRiskProjects.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              ⚠️ Projects Needing Attention
            </h2>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {atRiskProjects.length} project{atRiskProjects.length !== 1 ? 's' : ''}
            </span>
          </div>
          <div style={{
            display: 'flex',
            gap: 16,
            overflowX: 'auto',
            paddingBottom: 8,
          }}>
            {atRiskProjects.map(p => (
              <div key={p.id} style={{ minWidth: 300, maxWidth: 340, flexShrink: 0 }}>
                <ProjectCard project={p} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts + Activity */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
        gap: 20,
      }}>
        {/* Pie Chart */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 20 }}>
            📊 Task Distribution
          </h2>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%" cy="50%"
                  innerRadius={60} outerRadius={90}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {pieData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} stroke="none" />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  formatter={(val) => (
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{val}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state" style={{ height: 260 }}>
              <div className="empty-state-icon">📊</div>
              <h3>No task data yet</h3>
              <p>Create some tasks to see distribution</p>
            </div>
          )}
        </div>

        {/* Activity Feed */}
        <div className="glass-card" style={{ padding: '24px', overflowY: 'auto', maxHeight: 360 }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 20 }}>
            🕐 Recent Activity
          </h2>
          <ActivityFeed activities={activities} maxItems={8} />
        </div>
      </div>

      <style>{`
        @media (max-width: 768px) {
          .dashboard-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
