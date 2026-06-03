import React from 'react';
import { useNavigate } from 'react-router-dom';
import HealthScoreGauge from './HealthScoreGauge';

function getInitials(name = '') {
  return (name || '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function getRiskBadgeClass(score) {
  if (score >= 80) return 'badge badge-healthy';
  if (score >= 60) return 'badge badge-at-risk';
  return 'badge badge-critical';
}

function getRiskLabel(score) {
  if (score >= 80) return '✅ Healthy';
  if (score >= 60) return '⚠️ At Risk';
  return '🔴 Critical';
}

function formatDeadline(dateStr) {
  if (!dateStr) return null;
  const date = new Date(dateStr);
  const now = new Date();
  const diffDays = Math.ceil((date - now) / (1000 * 60 * 60 * 24));
  const formatted = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return { formatted, diffDays, isPast: diffDays < 0, isNear: diffDays >= 0 && diffDays <= 7 };
}

const MEMBER_COLORS = ['#7c3aed', '#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function ProjectCard({ project }) {
  const navigate = useNavigate();
  const score = project.health_score ?? 0;
  const totalTasks = project.total_tasks ?? 0;
  const completedTasks = project.completed_tasks ?? 0;
  const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const members = project.members || [];
  const deadline = formatDeadline(project.deadline);
  const isCritical = score < 60;

  return (
    <div
      className="glass-card"
      onClick={() => navigate(`/projects/${project.id}`)}
      style={{
        padding: '20px',
        cursor: 'pointer',
        transition: 'var(--transition)',
        position: 'relative',
        overflow: 'hidden',
        border: isCritical
          ? '1px solid rgba(239, 68, 68, 0.3)'
          : '1px solid var(--glass-border)',
        animation: 'slideUp 0.4s ease both',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.transform = 'translateY(-6px)';
        e.currentTarget.style.boxShadow = isCritical
          ? '0 20px 50px rgba(0,0,0,0.4), 0 0 30px rgba(239,68,68,0.2)'
          : '0 20px 50px rgba(0,0,0,0.4), 0 0 30px rgba(124,58,237,0.15)';
      }}
      onMouseLeave={e => {
        e.currentTarget.style.transform = '';
        e.currentTarget.style.boxShadow = '';
      }}
    >
      {/* Critical pulse border */}
      {isCritical && (
        <div style={{
          position: 'absolute', inset: 0,
          borderRadius: 'var(--radius-lg)',
          border: '2px solid rgba(239,68,68,0.4)',
          animation: 'glow 2s ease-in-out infinite',
          pointerEvents: 'none',
        }} />
      )}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 style={{
            fontSize: '1rem', fontWeight: 700,
            color: isCritical ? '#ef4444' : 'var(--text-primary)',
            marginBottom: 4,
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            ...(isCritical ? {
              background: 'linear-gradient(135deg, #ef4444, #f59e0b)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            } : {}),
          }}>
            {project.name}
          </h3>
          <span className={getRiskBadgeClass(score)}>{getRiskLabel(score)}</span>
        </div>
        <HealthScoreGauge score={score} size={72} strokeWidth={7} />
      </div>

      {/* Description */}
      {project.description && (
        <p style={{
          fontSize: '0.8rem', color: 'var(--text-muted)',
          marginBottom: 14, lineHeight: 1.5,
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}>
          {project.description}
        </p>
      )}

      {/* Progress */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
          <span>Progress</span>
          <span>{completedTasks}/{totalTasks} tasks</span>
        </div>
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <div style={{ textAlign: 'right', marginTop: 4, fontSize: '0.75rem', color: 'var(--text-muted)' }}>{progress}%</div>
      </div>

      {/* Footer */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {/* Members */}
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {members.slice(0, 5).map((m, i) => (
            <div
              key={m.id || i}
              title={m.username || m.email || 'Member'}
              style={{
                width: 28, height: 28,
                borderRadius: '50%',
                background: MEMBER_COLORS[i % MEMBER_COLORS.length],
                border: '2px solid var(--bg-surface)',
                marginLeft: i > 0 ? -8 : 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.65rem', fontWeight: 700, color: '#fff',
                zIndex: members.length - i,
                position: 'relative',
              }}
            >
              {getInitials(m.username || m.email || '')}
            </div>
          ))}
          {members.length > 5 && (
            <div style={{
              width: 28, height: 28, borderRadius: '50%',
              background: 'var(--bg-elevated)',
              border: '2px solid var(--bg-surface)',
              marginLeft: -8,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-secondary)',
              position: 'relative',
            }}>
              +{members.length - 5}
            </div>
          )}
          {members.length === 0 && (
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>No members</span>
          )}
        </div>

        {/* Deadline */}
        {deadline && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ fontSize: '0.7rem' }}>
              {deadline.isPast ? '🔴' : deadline.isNear ? '⚠️' : '📅'}
            </span>
            <span style={{
              fontSize: '0.75rem',
              color: deadline.isPast ? 'var(--danger)' : deadline.isNear ? 'var(--warning)' : 'var(--text-muted)',
              fontWeight: deadline.isPast || deadline.isNear ? 600 : 400,
            }}>
              {deadline.formatted}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
