import React from 'react';

function getInitials(name = '') {
  return (name || '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  return new Date(dateStr) < new Date();
}

function formatDate(dateStr) {
  if (!dateStr) return null;
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const PRIORITY_COLORS = {
  high:   '#ef4444',
  medium: '#f59e0b',
  low:    '#22c55e',
};

const STATUS_MAP = {
  todo:        { cls: 'status-todo',       label: 'To Do' },
  in_progress: { cls: 'status-inprogress', label: 'In Progress' },
  done:        { cls: 'status-done',       label: 'Done' },
  overdue:     { cls: 'status-overdue',    label: 'Overdue' },
};

export default function TaskCard({ task, onClick }) {
  const priority = task.priority?.toLowerCase() || 'medium';
  const borderColor = PRIORITY_COLORS[priority] || PRIORITY_COLORS.medium;
  const overdue = isOverdue(task.due_date) && task.status !== 'done';
  const status = overdue && task.status !== 'done' ? 'overdue' : (task.status || 'todo');
  const statusInfo = STATUS_MAP[status] || STATUS_MAP.todo;
  const dueDate = formatDate(task.due_date);

  return (
    <div
      onClick={onClick}
      className="glass-card"
      style={{
        padding: '14px',
        borderLeft: `3px solid ${borderColor}`,
        cursor: onClick ? 'pointer' : 'default',
        transition: 'var(--transition)',
        borderRadius: 'var(--radius-md)',
        animation: 'fadeIn 0.3s ease',
      }}
      onMouseEnter={e => {
        if (!onClick) return;
        e.currentTarget.style.transform = 'translateX(3px)';
        e.currentTarget.style.background = 'var(--bg-surface-hover)';
      }}
      onMouseLeave={e => {
        e.currentTarget.style.transform = '';
        e.currentTarget.style.background = '';
      }}
    >
      {/* Title */}
      <p style={{
        fontSize: '0.875rem', fontWeight: 600,
        color: 'var(--text-primary)',
        marginBottom: 10,
        lineHeight: 1.4,
        display: '-webkit-box',
        WebkitLineClamp: 2,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
      }}>
        {task.title}
      </p>

      {task.description && (
        <p style={{
          fontSize: '0.75rem', color: 'var(--text-muted)',
          marginBottom: 10, lineHeight: 1.4,
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}>
          {task.description}
        </p>
      )}

      {/* Footer */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span className={statusInfo.cls}>{statusInfo.label}</span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {/* Due date */}
          {dueDate && (
            <span style={{
              fontSize: '0.7rem', fontWeight: 500,
              color: overdue ? 'var(--danger)' : 'var(--text-muted)',
              display: 'flex', alignItems: 'center', gap: 3,
            }}>
              {overdue ? '⚠️' : '📅'} {dueDate}
            </span>
          )}

          {/* Assignee */}
          {task.assignee && (
            <div
              title={task.assignee.username || task.assignee.email || 'Assignee'}
              style={{
                width: 24, height: 24,
                borderRadius: '50%',
                background: 'var(--accent-gradient)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.6rem', fontWeight: 700, color: '#fff',
              }}
            >
              {getInitials(task.assignee.username || task.assignee.email || '')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
