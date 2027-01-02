import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { registerUser } from '../services/authService';
import { useLang } from '../contexts/LanguageContext';
import { Logo } from '../components/Logo';
import type { UserRole } from '../types';

/**
 * Create account (1 Jan 2027 redesign): centred gradient hero panel,
 * white card, segmented Sign in / Create account switch, 52px fields,
 * renter/owner picker. Registration logic and roles unchanged
 * (renter is stored as the canonical 'renter' role; legacy
 * 'tenant' docs normalize on read until migrate-roles runs).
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

export default function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { t } = useLang();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [role, setRole] = useState<UserRole>('renter');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const rawRedirect = searchParams.get('redirect') || '/';
  // Same-site paths only: '//evil.com' or 'https://…' must not turn
  // sign-in into an open redirect.
  const redirect = rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/';
  const loginTo = `/login${redirect !== '/' ? `?redirect=${encodeURIComponent(redirect)}` : ''}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!name.trim()) { setError(t('enterFullName')); return; }
    if (password.length < 6) { setError(t('passwordMin6')); return; }
    setError('');
    setLoading(true);
    try {
      await registerUser(email, password, name, role);
      navigate(redirect, { replace: true });
    } catch (err: any) {
      const code = err.code || '';
      if (code.includes('email-already-in-use')) {
        setError(t('emailExists'));
      } else {
        setError(t('registrationFailed'));
      }
    } finally {
      setLoading(false);
    }
  };

  const roles = [
    {
      role: 'renter' as UserRole,
      label: t('renter'),
      desc: t('lookingToRent'),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z" />
          <path d="M9 21V13h6v8" />
        </svg>
      ),
    },
    {
      role: 'owner' as UserRole,
      label: t('propertyOwner'),
      desc: t('listingHomesForRent'),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2" />
          <line x1="12" y1="12" x2="12" y2="16" /><line x1="10" y1="14" x2="14" y2="14" />
        </svg>
      ),
    },
  ];

  return (
    <div className="tv-auth">
      <section className="tv-auth__panel" aria-labelledby="register-heading">
        <Link to="/" className="tv-auth__logo" aria-label={t('terraviserHome')}>
          <Logo size={34} variant="white" />
        </Link>
        <h1 id="register-heading">{t('registerTitle')}</h1>
        <p className="tv-auth__sub">{t('registerSub')}</p>

        <div className="tv-segmented" role="group" aria-label={t('account')}>
          <Link to={loginTo}>{t('signIn')}</Link>
          <Link to="/register" className="is-active" aria-current="page">{t('createAccount')}</Link>
        </div>

        <div className="tv-auth__card">
          <h2>{t('createAccount')}</h2>
          <p className="tv-auth__card-sub">{t('registerCardSub')}</p>

          {error && (
            <div className="tv-auth__error" role="alert">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-name">{t('fullNameRequired')}</label>
              <input id="reg-name" name="name" autoComplete="name" className="form-input" value={name} onChange={e => setName(e.target.value)} placeholder="Jane Smith" required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-email">{t('emailRequired')}</label>
              <input id="reg-email" name="email" inputMode="email" className="form-input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-password">{t('passwordRequired')}</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="reg-password" name="password" className="form-input"
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder={t('min6Placeholder')} required
                  style={{ paddingRight: 52 }}
                  autoComplete="new-password"
                  aria-describedby="reg-password-help"
                />
                <button type="button" className="tv-auth__eye" aria-label={showPwd ? t('hidePassword') : t('showPassword')} aria-pressed={showPwd} onClick={() => setShowPwd(v => !v)}>
                  <EyeIcon open={showPwd} />
                </button>
              </div>
              <p className="tv-field-help" id="reg-password-help">{t('atLeast6')}</p>
            </div>

            <fieldset className="form-group" style={{ border: 'none', padding: 0, margin: 0 }}>
              <legend className="form-label" style={{ marginBottom: 8 }}>{t('iAmA')}</legend>
              <div className="tv-role-picker">
                {roles.map(opt => (
                  <button
                    key={opt.role} type="button"
                    aria-pressed={role === opt.role}
                    onClick={() => setRole(opt.role)}
                  >
                    <span aria-hidden="true" style={{ flexShrink: 0, display: 'flex' }}>{opt.icon}</span>
                    <span>
                      <span style={{ display: 'block', fontWeight: 700, fontSize: '0.875rem' }}>{opt.label}</span>
                      <span style={{ display: 'block', fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: 2 }}>{opt.desc}</span>
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>

            <button type="submit" disabled={loading} className="btn btn-primary tv-auth__submit">
              {loading
                ? <><span className="spinner" style={{ width: 16, height: 16, borderWidth: 2, borderTopColor: '#fff' }} aria-hidden="true" /> {t('creatingAccount')}</>
                : t('createAccount')}
            </button>
          </form>
        </div>

        <p className="tv-auth__helper">
          {t('alreadyHaveAccount')} <Link to={loginTo}>{t('signIn')}</Link>
        </p>
      </section>
    </div>
  );
}
