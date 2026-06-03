import React, { useEffect, useRef } from 'react';

function getScoreColor(score) {
  if (score >= 80) return '#22c55e';
  if (score >= 60) return '#f59e0b';
  return '#ef4444';
}

function getRiskLabel(score) {
  if (score >= 80) return 'Healthy';
  if (score >= 60) return 'At Risk';
  return 'Critical';
}

export default function HealthScoreGauge({ score = 0, size = 140, strokeWidth = 10 }) {
  const circleRef = useRef(null);
  const clampedScore = Math.max(0, Math.min(100, score));
  const color = getScoreColor(clampedScore);
  const label = getRiskLabel(clampedScore);

  const radius = (size - strokeWidth) / 2;
  const circumference = radius * Math.PI * 2;
  // Show 75% of circle (from 135deg to 405deg = 270deg sweep)
  const arcLength = circumference * 0.75;
  const fillLength = (clampedScore / 100) * arcLength;
  const dashOffset = arcLength - fillLength;

  useEffect(() => {
    if (!circleRef.current) return;
    circleRef.current.style.transition = 'none';
    circleRef.current.style.strokeDashoffset = String(arcLength);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (circleRef.current) {
          circleRef.current.style.transition = 'stroke-dashoffset 1.2s cubic-bezier(0.4, 0, 0.2, 1)';
          circleRef.current.style.strokeDashoffset = String(dashOffset);
        }
      });
    });
  }, [score, arcLength, dashOffset]);

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
    }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: 'rotate(135deg)' }}>
          {/* Track */}
          <circle
            cx={size / 2} cy={size / 2} r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.05)"
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeLinecap="round"
          />
          {/* Fill */}
          <circle
            ref={circleRef}
            cx={size / 2} cy={size / 2} r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={arcLength}
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 6px ${color}88)` }}
          />
        </svg>

        {/* Center label */}
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
        }}>
          <span style={{
            fontSize: size < 100 ? '1.25rem' : '1.75rem',
            fontWeight: 800, color, lineHeight: 1,
          }}>
            {clampedScore}
          </span>
          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: 2 }}>
            /100
          </span>
        </div>
      </div>

      <span style={{
        fontSize: '0.8125rem', fontWeight: 600, color,
        background: `${color}18`,
        border: `1px solid ${color}44`,
        borderRadius: 20,
        padding: '3px 12px',
      }}>
        {label}
      </span>
    </div>
  );
}
