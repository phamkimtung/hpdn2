import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function getPasswordStrength(pwd) {
  if (!pwd) return { score: 0, label: '', color: 'transparent' };
  let score = 0;
  if (pwd.length >= 8)  score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  const map = [
    { label: 'Too short',  color: 'var(--danger)'  },
    { label: 'Weak',       color: 'var(--danger)'  },
    { label: 'Fair',       color: 'var(--warning)' },
    { label: 'Good',       color: 'var(--warning)' },
    { label: 'Strong',     color: 'var(--success)' },
  ];
  return { score, ...map[score] };
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const strength = getPasswordStrength(form.password);

  const validate = () => {
    const errs = {};
    if (!form.username || form.username.trim().length < 2) errs.username = 'Username must be at least 2 characters';
    if (!form.email || !/\S+@\S+\.\S+/.test(form.email)) errs.email = 'Enter a valid email';
    if (!form.password || form.password.length < 6) errs.password = 'Password must be at least 6 characters';
    if (form.password !== form.confirm) errs.confirm = 'Passwords do not match';
    return errs;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
    setApiError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setLoading(true);
    try {
      await register(form.username.trim(), form.email, form.password);
      setSuccess(true);
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      setApiError(err.response?.data?.message || err.response?.data?.error || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-primary)',
      position: 'relative', overflow: 'hidden', padding: '20px',
    }}>
      {/* Background blobs */}
      {[
        { top: '-10%', right: '-5%',  w: 450, h: 450, color: 'rgba(59,130,246,0.1)' },
        { bottom: '-10%', left: '-5%', w: 400, h: 400, color: 'rgba(124,58,237,0.1)' },
      ].map((blob, i) => (
        <div key={i} style={{
          position: 'absolute',
          width: blob.w, height: blob.h, borderRadius: '50%',
          background: blob.color, filter: 'blur(60px)',
          top: blob.top, left: blob.left, right: blob.right, bottom: blob.bottom,
          animation: `blobFloat ${6 + i * 2}s ease-in-out infinite`,
          animationDelay: `${i * 2}s`, pointerEvents: 'none',
        }} />
      ))}

      {success ? (
        <div className="glass-card" style={{
          width: '100%', maxWidth: 420, padding: '40px 36px',
          textAlign: 'center', animation: 'slideUp 0.4s ease',
        }}>
          <div style={{ fontSize: '3rem', marginBottom: 16 }}>🎉</div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--success)', marginBottom: 8 }}>
            Account Created!
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
            Redirecting you to login...
          </p>
        </div>
      ) : (
        <div className="glass-card" style={{
          width: '100%', maxWidth: 440, padding: '40px 36px',
          animation: 'slideUp 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)', zIndex: 1,
        }}>
          {/* Brand */}
          <div style={{ textAlign: 'center', marginBottom: 28 }}>
            <div style={{
              width: 52, height: 52, background: 'var(--accent-gradient)',
              borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.4rem', fontWeight: 800, color: '#fff',
              margin: '0 auto 14px', boxShadow: '0 8px 24px rgba(124,58,237,0.4)',
            }}>H</div>
            <h1 style={{
              fontSize: '1.625rem', fontWeight: 800,
              background: 'var(--accent-gradient)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
              marginBottom: 4,
            }}>Create account</h1>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
              Join HPDN to manage your projects
            </p>
          </div>

          {/* API Error */}
          {apiError && (
            <div style={{
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: 'var(--radius-md)', padding: '12px 16px', marginBottom: 16,
              fontSize: '0.875rem', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <span>⚠️</span> {apiError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Username */}
              <div className="form-group">
                <label className="form-label">Username</label>
                <input
                  className={`input ${errors.username ? 'error' : ''}`}
                  name="username" value={form.username} onChange={handleChange}
                  placeholder="johndoe" autoComplete="username"
                />
                {errors.username && <span className="form-error">⚠ {errors.username}</span>}
              </div>

              {/* Email */}
              <div className="form-group">
                <label className="form-label">Email address</label>
                <input
                  className={`input ${errors.email ? 'error' : ''}`}
                  type="email" name="email" value={form.email} onChange={handleChange}
                  placeholder="you@example.com" autoComplete="email"
                />
                {errors.email && <span className="form-error">⚠ {errors.email}</span>}
              </div>

              {/* Password */}
              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  className={`input ${errors.password ? 'error' : ''}`}
                  type="password" name="password" value={form.password} onChange={handleChange}
                  placeholder="••••••••" autoComplete="new-password"
                />
                {/* Strength indicator */}
                {form.password && (
                  <div style={{ marginTop: 6 }}>
                    <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
                      {[0, 1, 2, 3].map(i => (
                        <div key={i} style={{
                          flex: 1, height: 3, borderRadius: 2,
                          background: i < strength.score ? strength.color : 'var(--bg-elevated)',
                          transition: 'background 0.3s ease',
                        }} />
                      ))}
                    </div>
                    <span style={{ fontSize: '0.72rem', color: strength.color, fontWeight: 500 }}>
                      {strength.label}
                    </span>
                  </div>
                )}
                {errors.password && <span className="form-error">⚠ {errors.password}</span>}
              </div>

              {/* Confirm Password */}
              <div className="form-group">
                <label className="form-label">Confirm Password</label>
                <input
                  className={`input ${errors.confirm ? 'error' : ''}`}
                  type="password" name="confirm" value={form.confirm} onChange={handleChange}
                  placeholder="••••••••" autoComplete="new-password"
                />
                {errors.confirm && <span className="form-error">⚠ {errors.confirm}</span>}
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={loading}
                style={{ width: '100%', justifyContent: 'center', marginTop: 4, padding: '12px', fontSize: '0.9375rem' }}
              >
                {loading ? <><span className="spinner" /> Creating account...</> : 'Create Account'}
              </button>
            </div>
          </form>

          <p style={{ textAlign: 'center', marginTop: 20, fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--accent-purple)', fontWeight: 600 }}>
              Sign in
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
