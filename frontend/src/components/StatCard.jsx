import React, { useState, useEffect } from 'react';

export default function StatCard({ title, value, subtitle, icon, color = '#7c3aed', trend }) {
  const [displayed, setDisplayed] = useState(0);

  // Animate count up
  useEffect(() => {
    const target = parseInt(value) || 0;
    if (isNaN(target)) return;
    let start = 0;
    const duration = 800;
    const step = (target / duration) * 16;
    const timer = setInterval(() => {
      start += step;
      if (start >= target) {
        setDisplayed(target);
        clearInterval(timer);
      } else {
        setDisplayed(Math.floor(start));
      }
    }, 16);
    return () => clearInterval(timer);
  }, [value]);

  const trendPositive = trend > 0;
  const isNumeric = !isNaN(parseInt(value));

  return (
    <div
      className="glass-card"
      style={{
        padding: '24px',
        cursor: 'default',
        transition: 'var(--transition)',
        position: 'relative',
        overflow: 'hidden',
        animation: 'slideUp 0.4s ease both',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.transform = 'translateY(-4px)';
        e.currentTarget.style.boxShadow = `0 20px 50px rgba(0,0,0,0.4), 0 0 30px ${color}22`;
      }}
      onMouseLeave={e => {
        e.currentTarget.style.transform = '';
        e.currentTarget.style.boxShadow = '';
      }}
    >
      {/* Shimmer overlay */}
      <div style={{
        position: 'absolute', inset: 0,
        background: 'linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.03) 50%, transparent 60%)',
        backgroundSize: '200% auto',
        pointerEvents: 'none',
      }} />

      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
        <p style={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--text-secondary)', letterSpacing: '0.02em' }}>
          {title}
        </p>
        <div style={{
          width: 42, height: 42,
          borderRadius: '12px',
          background: `${color}22`,
          border: `1px solid ${color}44`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '1.3rem',
          boxShadow: `0 4px 12px ${color}33`,
        }}>
          {icon}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
        <span style={{
          fontSize: '2.5rem', fontWeight: 800, lineHeight: 1,
          color: 'var(--text-primary)',
          fontVariantNumeric: 'tabular-nums',
        }}>
          {isNumeric ? displayed : value}
        </span>
        {trend !== undefined && (
          <span style={{
            fontSize: '0.8rem', fontWeight: 600,
            color: trendPositive ? 'var(--success)' : 'var(--danger)',
          }}>
            {trendPositive ? '↑' : '↓'} {Math.abs(trend)}%
          </span>
        )}
      </div>

      {subtitle && (
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{subtitle}</p>
      )}

      {/* Bottom accent line */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0,
        height: 3, width: '40%',
        background: `linear-gradient(90deg, ${color}, transparent)`,
        borderRadius: '0 3px 0 0',
      }} />
    </div>
  );
}
