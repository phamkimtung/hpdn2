import React from 'react';

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now - date) / 1000);
  if (diff < 60)    return `${diff}s ago`;
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const ACTION_CONFIG = {
  task_created:    { icon: '✅', color: '#22c55e', bg: 'rgba(34,197,94,0.1)' },
  task_updated:    { icon: '✏️', color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
  task_completed:  { icon: '🎉', color: '#7c3aed', bg: 'rgba(124,58,237,0.1)' },
  task_deleted:    { icon: '🗑️', color: '#ef4444', bg: 'rgba(239,68,68,0.1)' },
  member_added:    { icon: '👤', color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
  member_removed:  { icon: '🚫', color: '#ef4444', bg: 'rgba(239,68,68,0.1)' },
  project_created: { icon: '🚀', color: '#22c55e', bg: 'rgba(34,197,94,0.1)' },
  project_updated: { icon: '📝', color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
  comment:         { icon: '💬', color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)' },
  default:         { icon: '📌', color: '#8b949e', bg: 'rgba(139,148,158,0.1)' },
};

export default function ActivityFeed({ activities = [], maxItems }) {
  const items = maxItems ? activities.slice(0, maxItems) : activities;

  if (items.length === 0) {
    return (
      <div className="empty-state" style={{ padding: '40px 20px' }}>
        <div className="empty-state-icon">📋</div>
        <h3>No activity yet</h3>
        <p>Project activity will appear here as your team makes progress.</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      {items.map((item, idx) => {
        const cfg = ACTION_CONFIG[item.action_type] || ACTION_CONFIG.default;
        const isLast = idx === items.length - 1;

        return (
          <div
            key={item.id || idx}
            style={{
              display: 'flex', gap: 14,
              animation: `fadeIn 0.3s ease ${idx * 0.05}s both`,
              paddingBottom: isLast ? 0 : 20,
              position: 'relative',
            }}
          >
            {/* Timeline line */}
            {!isLast && (
              <div style={{
                position: 'absolute',
                left: 17, top: 34,
                width: 2, bottom: 0,
                background: 'linear-gradient(180deg, var(--border) 0%, transparent 100%)',
              }} />
            )}

            {/* Icon */}
            <div style={{
              width: 34, height: 34,
              borderRadius: '50%',
              background: cfg.bg,
              border: `1px solid ${cfg.color}44`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.875rem', flexShrink: 0, zIndex: 1,
            }}>
              {cfg.icon}
            </div>

            {/* Content */}
            <div style={{ flex: 1, paddingTop: 6 }}>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-primary)', lineHeight: 1.5 }}>
                {item.description || item.message || 'Activity recorded'}
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                {(item.user || item.username || item.email) && (
                  <span style={{ fontSize: '0.7rem', color: cfg.color, fontWeight: 500 }}>
                    {item.user?.username || item.user?.email || item.username || item.email}
                  </span>
                )}
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  {timeAgo(item.created_at || item.timestamp)}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
