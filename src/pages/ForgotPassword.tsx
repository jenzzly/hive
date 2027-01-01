import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { resetPassword } from '../services/authService';
import { useLang } from '../contexts/LanguageContext';

/**
 * Password reset (1 Jan 2027 redesign): same gradient panel + white
 * card as sign in / create account. Reset logic unchanged; the old
 * one-off hexagon logo is replaced by the shared TerraViser identity
 * in the public header above this page.
 */
export default function ForgotPassword() {
  const { t } = useLang();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      await resetPassword(email);
      setMessage(t('resetEmailSent'));
    } catch (err: any) {
      setError(err.message || 'Failed to send reset email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tv-auth">
      <section className="tv-auth__panel" aria-labelledby="forgot-heading">
        <h1 id="forgot-heading">{t('resetPassword')}</h1>
        <p className="tv-auth__sub">
          Enter the email for your TerraViser account and we will send you a reset link.
        </p>

        <div className="tv-auth__card">
          <h2>{t('forgotPassword')}</h2>
          <p className="tv-auth__card-sub">We will email you a link to set a new password.</p>

          {error && <div className="tv-auth__error" role="alert"><span>{error}</span></div>}
          {message && <div className="tv-auth__success" role="status"><span>{message}</span></div>}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="forgot-email">{t('email')}</label>
              <input
                id="forgot-email" name="email" inputMode="email"
                className="form-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                autoComplete="email"
                aria-invalid={!!error}
              />
            </div>
            <button type="submit" className="btn btn-primary tv-auth__submit" disabled={loading}>
              {loading
                ? <><span className="spinner" style={{ width: 16, height: 16, borderWidth: 2, borderTopColor: '#fff' }} aria-hidden="true" /> Sending…</>
                : t('sendResetLink')}
            </button>
          </form>
        </div>

        <p className="tv-auth__helper">
          <Link to="/login">{t('backToLogin')}</Link>
        </p>
      </section>
    </div>
  );
}
