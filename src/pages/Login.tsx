import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { loginUser } from '../services/authService';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LanguageContext';

/**
 * Sign in (1 Jan 2027 redesign): centred gradient hero panel, white
 * card, segmented Sign in / Create account switch, 52px fields.
 * Auth logic, error mapping and redirect handling unchanged.
 */
function EyeIcon({ open }: { open: boolean }) {
  if (open) return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export default function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { refreshProfile } = useAuth();
  const { t } = useLang();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const redirect = searchParams.get('redirect') || '/';
  const registerTo = `/register${redirect !== '/' ? `?redirect=${encodeURIComponent(redirect)}` : ''}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginUser(email, password);
      await refreshProfile();
      navigate(redirect, { replace: true });
    } catch (err: any) {
      const code = err.code || '';
      if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
        setError('Invalid email or password. Please try again.');
      } else if (code.includes('too-many-requests')) {
        setError('Too many attempts. Please try again later.');
      } else {
        setError(err.message || 'Login failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tv-auth">
      <section className="tv-auth__panel" aria-labelledby="login-heading">
        <h1 id="login-heading">Welcome back to TerraViser</h1>
        <p className="tv-auth__sub">
          Sign in to manage your home, rent payments, repairs and messages in one place.
        </p>

        <div className="tv-segmented" role="group" aria-label="Account">
          <Link to="/login" className="is-active" aria-current="page">{t('signIn')}</Link>
          <Link to={registerTo}>Create account</Link>
        </div>

        <div className="tv-auth__card">
          <h2>{t('signIn')}</h2>
          <p className="tv-auth__card-sub">Use the email and password for your TerraViser account.</p>

          {error && (
            <div className="tv-auth__error" role="alert">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }} noValidate={false}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">Email address</label>
              <input
                id="login-email" name="email" inputMode="email"
                className="form-input" type="email" value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com" required autoComplete="email"
                aria-invalid={!!error}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="login-password">Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-password" name="password"
                  className="form-input"
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••" required
                  style={{ paddingRight: 52 }}
                  autoComplete="current-password"
                  aria-invalid={!!error}
                />
                <button
                  type="button" className="tv-auth__eye"
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  aria-pressed={showPwd}
                  onClick={() => setShowPwd(v => !v)}
                >
                  <EyeIcon open={showPwd} />
                </button>
              </div>
              <div style={{ textAlign: 'right', marginTop: 4 }}>
                <Link to="/forgot-password" style={{ fontWeight: 600, fontSize: '.9rem', display: 'inline-flex', alignItems: 'center', minHeight: 44 }}>
                  {t('forgotPassword')}
                </Link>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn btn-primary tv-auth__submit">
              {loading
                ? <><span className="spinner" style={{ width: 16, height: 16, borderWidth: 2, borderTopColor: '#fff' }} aria-hidden="true" /> Signing in…</>
                : t('signIn')}
            </button>
          </form>
        </div>

        <p className="tv-auth__helper">
          New to TerraViser? <Link to={registerTo}>{t('getStarted')} — it&rsquo;s free</Link>
        </p>
      </section>
    </div>
  );
}
