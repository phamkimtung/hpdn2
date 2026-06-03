import React, { useState } from 'react';
import { ai as aiApi } from '../services/api';

/* ─── tiny helpers ──────────────────────────────────────────────────── */
function timeAgo(isoStr) {
  if (!isoStr) return '';
  const diff = Date.now() - new Date(isoStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'vừa xong';
  if (m < 60) return `${m} phút trước`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} giờ trước`;
  return `${Math.floor(h / 24)} ngày trước`;
}

/* ─── Section card ──────────────────────────────────────────────────── */
function Section({ icon, title, color, bg, border, items, isSummary, children }) {
  return (
    <div style={{
      background: bg,
      border: `1.5px solid ${border}`,
      borderRadius: 14,
      padding: '20px 22px',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* decorative blur blob */}
      <div style={{
        position: 'absolute', top: -30, right: -30,
        width: 100, height: 100, borderRadius: '50%',
        background: color, opacity: 0.08, filter: 'blur(20px)',
        pointerEvents: 'none',
      }} />

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <span style={{
          fontSize: '1.25rem',
          width: 38, height: 38, borderRadius: 10,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: `${color}22`, border: `1px solid ${color}44`,
        }}>{icon}</span>
        <span style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--text-primary)' }}>{title}</span>
      </div>

      {isSummary ? (
        <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.75, margin: 0 }}>
          {children}
        </p>
      ) : (
        <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {(items || []).map((item, i) => (
            <li key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <span style={{
                flexShrink: 0, marginTop: 2,
                width: 22, height: 22, borderRadius: 6,
                background: `${color}1a`, border: `1px solid ${color}44`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.65rem', fontWeight: 800, color,
              }}>{i + 1}</span>
              <span style={{ fontSize: '0.8375rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ─── Quick stats bar ───────────────────────────────────────────────── */
function StatBar({ taskStats, healthScore, riskLevel }) {
  const riskColor = riskLevel === 'Healthy' ? '#22c55e' : riskLevel === 'At Risk' ? '#f59e0b' : '#ef4444';
  const stats = [
    { label: 'Tổng tasks', value: taskStats.total, color: '#8b949e' },
    { label: 'Đang làm', value: taskStats.inProgress, color: '#3b82f6' },
    { label: 'Hoàn thành', value: taskStats.done, color: '#22c55e' },
    { label: 'Quá hạn', value: taskStats.overdue, color: '#ef4444' },
  ];
  return (
    <div style={{
      display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 20,
    }}>
      {stats.map(s => (
        <div key={s.label} style={{
          background: 'var(--bg-elevated)', borderRadius: 10, padding: '12px 14px',
          border: `1px solid var(--border)`, textAlign: 'center',
        }}>
          <div style={{ fontSize: '1.375rem', fontWeight: 800, color: s.color }}>{s.value}</div>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>{s.label}</div>
        </div>
      ))}
    </div>
  );
}

/* ─── Loading skeleton ───────────────────────────────────────────────── */
function LoadingState() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, padding: '48px 0' }}>
      {/* AI brain animation */}
      <div style={{ position: 'relative', width: 80, height: 80 }}>
        <div style={{
          width: 80, height: 80, borderRadius: '50%',
          background: 'linear-gradient(135deg, #7c3aed22, #3b82f622)',
          border: '2px solid #7c3aed44',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '2rem', animation: 'pulse 2s ease-in-out infinite',
        }}>🤖</div>
        <div style={{
          position: 'absolute', inset: -4,
          borderRadius: '50%',
          border: '2px solid transparent',
          borderTopColor: '#7c3aed',
          animation: 'spin 1s linear infinite',
        }} />
      </div>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
          AI đang phân tích dự án...
        </div>
        <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
          Đang xử lý dữ liệu và tạo báo cáo thông minh
        </div>
      </div>
      {/* progress dots */}
      <div style={{ display: 'flex', gap: 6 }}>
        {[0, 1, 2].map(i => (
          <div key={i} style={{
            width: 8, height: 8, borderRadius: '50%', background: '#7c3aed',
            animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
          }} />
        ))}
      </div>
    </div>
  );
}

/* ─── Empty / idle state ─────────────────────────────────────────────── */
function EmptyState({ onAnalyze, loading }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      gap: 20, padding: '56px 24px', textAlign: 'center',
    }}>
      <div style={{
        width: 88, height: 88, borderRadius: '50%',
        background: 'linear-gradient(135deg, #7c3aed1a, #3b82f61a)',
        border: '1.5px solid #7c3aed33',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '2.5rem',
      }}>🤖</div>
      <div>
        <div style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8 }}>
          AI Phân tích Project
        </div>
        <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)', maxWidth: 380, lineHeight: 1.7 }}>
          Nhấn nút bên dưới để AI đọc toàn bộ dữ liệu project và tạo báo cáo
          tóm tắt, cảnh báo rủi ro và đề xuất hành động cho nhóm.
        </div>
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
        {['📋 Tóm tắt tình trạng', '⚠️ Cảnh báo rủi ro', '💡 Đề xuất hành động'].map(tag => (
          <span key={tag} style={{
            padding: '5px 12px', borderRadius: 20,
            background: 'var(--bg-elevated)', border: '1px solid var(--border)',
          }}>{tag}</span>
        ))}
      </div>
      <button
        id="btn-ai-analyze"
        onClick={onAnalyze}
        disabled={loading}
        style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '13px 28px', borderRadius: 12,
          background: 'linear-gradient(135deg, #7c3aed, #6d28d9)',
          border: 'none', color: '#fff', fontWeight: 700,
          fontSize: '0.9375rem', cursor: 'pointer',
          boxShadow: '0 4px 20px #7c3aed44',
          transition: 'all 0.2s ease',
          transform: 'translateY(0)',
        }}
        onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 28px #7c3aed55'; }}
        onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 20px #7c3aed44'; }}
      >
        <span style={{ fontSize: '1.2rem' }}>🤖</span>
        Bắt đầu Phân tích AI
      </button>
    </div>
  );
}

/* ─── Main component ─────────────────────────────────────────────────── */
export default function AIAnalysisPanel({ projectId }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleAnalyze = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await aiApi.analyzeProject(projectId);
      setResult(res.data?.data || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Đã xảy ra lỗi khi phân tích. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = () => {
    setResult(null);
    handleAnalyze();
  };

  return (
    <div style={{ animation: 'fadeIn 0.35s ease' }}>
      {/* ── Keyframes injected once ── */}
      <style>{`
        @keyframes spin   { to { transform: rotate(360deg); } }
        @keyframes pulse  { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.7;transform:scale(1.05)} }
        @keyframes bounce { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-10px)} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:none} }
        @keyframes slideUp{ from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:none} }
      `}</style>

      {/* ── Header bar ── */}
      <div className="glass-card" style={{ padding: '18px 24px', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 42, height: 42, borderRadius: 11,
              background: 'linear-gradient(135deg, #7c3aed, #6d28d9)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.25rem', flexShrink: 0,
              boxShadow: '0 4px 12px #7c3aed44',
            }}>🤖</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
                AI Project Analyzer
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Powered by Groq · Llama 3.3 70B · Phân tích thông minh
              </div>
            </div>
          </div>

          {result && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {result.fromCache && (
                <span style={{
                  fontSize: '0.7rem', padding: '4px 10px', borderRadius: 20,
                  background: 'var(--bg-elevated)', border: '1px solid var(--border)',
                  color: 'var(--text-muted)',
                }}>
                  💾 Cache · {timeAgo(result.generatedAt)}
                </span>
              )}
              <button
                id="btn-ai-refresh"
                onClick={handleRefresh}
                disabled={loading}
                style={{
                  padding: '8px 16px', borderRadius: 8,
                  background: 'var(--bg-elevated)', border: '1px solid var(--border)',
                  color: 'var(--text-secondary)', cursor: 'pointer',
                  fontSize: '0.8125rem', fontWeight: 500, transition: 'all 0.15s ease',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = '#7c3aed'; e.currentTarget.style.color = '#7c3aed'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
              >
                🔄 Làm mới
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Error ── */}
      {error && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12,
          padding: '14px 18px', borderRadius: 12, marginBottom: 20,
          background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)',
          color: '#ef4444', fontSize: '0.875rem', animation: 'fadeIn 0.3s ease',
        }}>
          <span style={{ fontSize: '1.25rem' }}>⚠️</span>
          <span>{error}</span>
          <button onClick={handleAnalyze} style={{
            marginLeft: 'auto', padding: '6px 14px', borderRadius: 8,
            background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)',
            color: '#ef4444', cursor: 'pointer', fontSize: '0.8125rem', fontWeight: 600,
          }}>Thử lại</button>
        </div>
      )}

      {/* ── States ── */}
      {loading ? (
        <div className="glass-card" style={{ padding: 0 }}>
          <LoadingState />
        </div>
      ) : !result ? (
        <div className="glass-card" style={{ padding: 0 }}>
          <EmptyState onAnalyze={handleAnalyze} loading={loading} />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, animation: 'slideUp 0.4s ease' }}>
          {/* Stats bar */}
          <StatBar
            taskStats={result.taskStats}
            healthScore={result.healthScore}
            riskLevel={result.riskLevel}
          />

          {/* Summary */}
          <Section
            icon="📋"
            title="Tóm tắt dự án"
            color="#3b82f6"
            bg="rgba(59,130,246,0.05)"
            border="rgba(59,130,246,0.2)"
            isSummary
          >
            {result.summary}
          </Section>

          {/* Risks */}
          <Section
            icon="⚠️"
            title="Cảnh báo rủi ro"
            color={result.risks.length === 0 ? '#22c55e' : '#f59e0b'}
            bg={result.risks.length === 0 ? 'rgba(34,197,94,0.05)' : 'rgba(245,158,11,0.05)'}
            border={result.risks.length === 0 ? 'rgba(34,197,94,0.2)' : 'rgba(245,158,11,0.2)'}
            items={result.risks.length > 0 ? result.risks : ['✅ Không phát hiện rủi ro nào đáng kể!']}
          />

          {/* Suggestions */}
          <Section
            icon="💡"
            title="Đề xuất hành động"
            color="#22c55e"
            bg="rgba(34,197,94,0.05)"
            border="rgba(34,197,94,0.2)"
            items={result.suggestions}
          />

          {/* Footer */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '12px 16px', borderRadius: 10,
            background: 'var(--bg-elevated)', border: '1px solid var(--border)',
            fontSize: '0.75rem', color: 'var(--text-muted)',
          }}>
            <span>⚡ Powered by Groq · Llama 3.3 70B</span>
            <span>
              {result.fromCache ? `💾 Cache · ` : `⚡ Phân tích mới · `}
              {new Date(result.generatedAt).toLocaleString('vi-VN')}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
