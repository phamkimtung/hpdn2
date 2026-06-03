import React, { useState, useEffect, useCallback } from 'react';
import { notifications as notifApi } from '../services/api';

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

function NotificationIcon({ message }) {
  if (message?.toLowerCase().includes('overdue') || message?.toLowerCase().includes('critical')) return '🚨';
  if (message?.toLowerCase().includes('due') || message?.toLowerCase().includes('deadline')) return '⏰';
  if (message?.toLowerCase().includes('risk')) return '⚠️';
  return '🔔';
}

export default function NotificationsPage() {
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState('');

  const fetchNotifs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await notifApi.getAll();
      const data = res.data?.data || res.data?.notifications || res.data || [];
      setNotifs(Array.isArray(data) ? data : []);
    } catch {
      setError('Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchNotifs(); }, [fetchNotifs]);

  const handleMarkOne = async (id) => {
    try {
      await notifApi.markAsRead(id);
      setNotifs(prev => prev.map(n => n.notification_id === id ? { ...n, is_read: true } : n));
    } catch { /* silent */ }
  };

  const handleMarkAll = async () => {
    setMarking(true);
    try {
      await notifApi.markAllAsRead();
      setNotifs(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch { /* silent */ } finally {
      setMarking(false);
    }
  };

  const unreadCount = notifs.filter(n => !n.is_read).length;

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
      <div className="spinner spinner-lg" />
    </div>
  );

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', animation: 'fadeIn 0.4s ease' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
            Notifications
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
            {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}` : 'All caught up! 🎉'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            className="btn btn-secondary"
            onClick={handleMarkAll}
            disabled={marking}
            style={{ fontSize: '0.8125rem' }}
          >
            {marking ? <span className="spinner" style={{ width: 14, height: 14 }} /> : '✓ Mark all read'}
          </button>
        )}
      </div>

      {error && (
        <div className="glass-card" style={{ borderColor: 'var(--danger)', color: 'var(--danger)', padding: '14px 18px', marginBottom: 20, borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      )}

      {/* Notification List */}
      {notifs.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: '3.5rem', marginBottom: 16 }}>🔔</div>
          <h3 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>No notifications yet</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
            You'll receive alerts when projects are at risk or tasks are due.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {notifs.map((notif, i) => (
            <div
              key={notif.notification_id}
              className="glass-card"
              onClick={() => !notif.is_read && handleMarkOne(notif.notification_id)}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 14,
                padding: '16px 20px',
                borderRadius: 'var(--radius-md)',
                borderLeft: notif.is_read ? '3px solid var(--border)' : '3px solid var(--accent)',
                opacity: notif.is_read ? 0.65 : 1,
                cursor: notif.is_read ? 'default' : 'pointer',
                transition: 'var(--transition)',
                animation: `slideUp 0.3s ease ${i * 0.04}s both`,
                background: notif.is_read
                  ? 'var(--bg-surface)'
                  : 'linear-gradient(135deg, rgba(124,58,237,0.07), rgba(59,130,246,0.05))',
              }}
            >
              {/* Icon */}
              <div style={{
                width: 40, height: 40, borderRadius: '50%',
                background: notif.is_read ? 'var(--bg-elevated)' : 'rgba(124,58,237,0.15)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.25rem', flexShrink: 0,
              }}>
                <NotificationIcon message={notif.message} />
              </div>

              {/* Content */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{
                  color: notif.is_read ? 'var(--text-secondary)' : 'var(--text-primary)',
                  fontSize: '0.875rem',
                  lineHeight: 1.5,
                  marginBottom: 6,
                  fontWeight: notif.is_read ? 400 : 500,
                }}>
                  {notif.message}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {timeAgo(notif.created_at)}
                  </span>
                  {!notif.is_read && (
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      fontSize: '0.7rem', color: 'var(--accent)',
                      fontWeight: 600,
                    }}>
                      <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)', display: 'inline-block' }} />
                      UNREAD
                    </span>
                  )}
                </div>
              </div>

              {/* Unread dot */}
              {!notif.is_read && (
                <div style={{
                  width: 8, height: 8, borderRadius: '50%',
                  background: 'var(--accent)', flexShrink: 0, marginTop: 6,
                }} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
