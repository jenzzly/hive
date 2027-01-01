import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LanguageContext';
import { updateUserProfile } from '../services/userService';
import { logoutUser } from '../services/authService';
import { updatePassword, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { auth } from '../services/firebase';
import { useToast } from '../hooks/useToast';
import { uploadContent } from '../utils/contentsUpload';
import { LANGUAGES } from '../components/LanguageSelect';
import {
  AlertTriangleIcon, BellIcon, ShieldCheckIcon, UserIcon, WalletIcon,
} from '../components/Icons';
import { ROLE_LABELS, normalizeUserRole, type Currency, type Language } from '../types';

/**
 * Settings for every role (1 Jan 2027 redesign).
 *
 * Grouped sections — Profile · Notifications · Language & currency ·
 * Security · Payments/Platform (role-scoped) · Danger zone — as a
 * list → detail layout: sidebar list + detail on desktop, full-width
 * list then detail with a back button on phones (<=820px). Rows and
 * switches are >=44px. Every form shows its save state (unsaved /
 * saving / saved / error) next to the action.
 *
 * Data: profile, language, currency, photo and password use the same
 * services as before. Notification choices persist on the user doc
 * as `notificationPrefs`; owner public-page fields persist as the
 * existing `ownerSettings`. Nothing here invents a backend: the
 * danger zone signs out, and account deletion is an email request
 * (no self-delete service exists).
 */

type SectionId = 'profile' | 'notifications' | 'language' | 'security' | 'payments' | 'danger';
type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

interface NotificationPrefs {
  messages: boolean;
  payments: boolean;
  maintenance: boolean;
  requests: boolean;
}

export default function SettingsPage() {
  const { userProfile, refreshProfile } = useAuth();
  const { language, setLanguage, t } = useLang();
  const { show, ToastContainer } = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  // Canonical roles only (renter / owner / systemAdmin); legacy
  // tenant / admin / superAdmin docs normalize here and at the
  // user-read boundary until scripts/migrate-roles.mjs renames them.
  const role = normalizeUserRole(userProfile?.role);
  const isOwner = role === 'owner';
  const isRenter = role === 'renter';
  const isSystemAdmin = role === 'systemAdmin';

  const sections: { id: SectionId; label: string; hint: string; icon: React.ReactNode; danger?: boolean }[] = [
    { id: 'profile', label: 'Profile', hint: 'Name, photo, location', icon: <UserIcon size={18} /> },
    { id: 'notifications', label: 'Notifications', hint: 'What we tell you about', icon: <BellIcon size={18} /> },
    { id: 'language', label: 'Language & currency', hint: 'English · Français · Kinyarwanda', icon: <span aria-hidden="true" style={{ fontWeight: 800, fontSize: '.85rem' }}>Aa</span> },
    { id: 'security', label: 'Security', hint: 'Password and sign-in', icon: <ShieldCheckIcon size={18} /> },
    {
      id: 'payments',
      label: isSystemAdmin ? 'Platform' : isOwner ? 'Owner page & payments' : 'Payments',
      hint: isSystemAdmin ? 'Fees and platform defaults'
        : isOwner ? 'Public page, fees, rent roll'
        : 'Pay rent and receipts',
      icon: <WalletIcon size={18} />,
    },
    { id: 'danger', label: 'Danger zone', hint: 'Sign out, delete account', icon: <AlertTriangleIcon size={18} />, danger: true },
  ];

  const paramSection = params.get('section') as SectionId | null;
  const [section, setSection] = useState<SectionId>(
    paramSection && sections.some(s => s.id === paramSection) ? paramSection : 'profile',
  );
  const [detailOpen, setDetailOpen] = useState(!!paramSection);

  const openSection = (id: SectionId) => {
    setSection(id);
    setDetailOpen(true);
    setParams({ section: id }, { replace: true });
  };
  const backToList = () => {
    setDetailOpen(false);
    setParams({}, { replace: true });
  };

  // Profile + language/currency (one save, as before)
  const [name, setName] = useState(userProfile?.name || '');
  const [locationVal, setLocationVal] = useState(userProfile?.location || '');
  const [selectedLang, setSelectedLang] = useState<Language>(language);
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>(userProfile?.currency || 'USD');
  const [profileState, setProfileState] = useState<SaveState>('idle');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Notifications
  const savedPrefs = (userProfile as any)?.notificationPrefs as Partial<NotificationPrefs> | undefined;
  const [prefs, setPrefs] = useState<NotificationPrefs>({
    messages: savedPrefs?.messages ?? true,
    payments: savedPrefs?.payments ?? true,
    maintenance: savedPrefs?.maintenance ?? true,
    requests: savedPrefs?.requests ?? true,
  });
  const [prefsState, setPrefsState] = useState<SaveState>('idle');

  // Owner public page
  const [ownerEnabled, setOwnerEnabled] = useState(!!userProfile?.ownerSettings?.enabled);
  const [ownerSlug, setOwnerSlug] = useState(userProfile?.ownerSettings?.slug || '');
  const [ownerDisplayName, setOwnerDisplayName] = useState(userProfile?.ownerSettings?.displayName || '');
  const [ownerState, setOwnerState] = useState<SaveState>('idle');

  // Password
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdState, setPwdState] = useState<SaveState>('idle');
  const [pwdError, setPwdError] = useState('');

  if (!userProfile) return null;

  const dirtyProfile = () => setProfileState(s => (s === 'saving' ? s : 'dirty'));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileState('saving');
    try {
      await updateUserProfile(userProfile.id, {
        name,
        location: locationVal,
        language: selectedLang,
        currency: selectedCurrency,
      });
      setLanguage(selectedLang);
      await refreshProfile();
      setProfileState('saved');
      show(t('profileUpdated'));
    } catch (err: any) {
      setProfileState('error');
      show(err.message || 'Failed', 'error');
    }
  };

  const handleSavePrefs = async () => {
    setPrefsState('saving');
    try {
      await updateUserProfile(userProfile.id, { notificationPrefs: prefs } as any);
      await refreshProfile();
      setPrefsState('saved');
      show('Notification preferences saved.');
    } catch (err: any) {
      setPrefsState('error');
      show(err.message || 'Failed', 'error');
    }
  };

  const handleSaveOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnerState('saving');
    try {
      await updateUserProfile(userProfile.id, {
        ownerSettings: {
          ...(userProfile.ownerSettings ?? { bio: '', template: 'residential' as const }),
          enabled: ownerEnabled,
          slug: ownerSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-'),
          displayName: ownerDisplayName.trim(),
        },
      });
      await refreshProfile();
      setOwnerState('saved');
      show('Owner page settings saved.');
    } catch (err: any) {
      setOwnerState('error');
      show(err.message || 'Failed', 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (newPwd.length < 6) { setPwdError('Password must be at least 6 characters.'); return; }
    if (newPwd !== confirmPwd) { setPwdError('Passwords do not match.'); return; }
    setPwdState('saving');
    try {
      const user = auth.currentUser;
      if (!user || !user.email) throw new Error('Not authenticated');
      const cred = EmailAuthProvider.credential(user.email, currentPwd);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, newPwd);
      setPwdState('saved');
      show(t('passwordUpdated'));
      setCurrentPwd(''); setNewPwd(''); setConfirmPwd('');
    } catch (err: any) {
      setPwdState('error');
      const msg = err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential'
        ? 'Current password is incorrect.'
        : err.message || 'Failed to update password.';
      setPwdError(msg);
    }
  };

  const handleSignOut = async () => {
    await logoutUser();
    navigate('/login');
  };

  const saveStateLabel = (state: SaveState) => {
    switch (state) {
      case 'dirty': return <span className="tv-save-state is-dirty" role="status">Unsaved changes</span>;
      case 'saving': return <span className="tv-save-state" role="status"><span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} aria-hidden="true" /> Saving…</span>;
      case 'saved': return <span className="tv-save-state is-saved" role="status">✓ Saved</span>;
      case 'error': return <span className="tv-save-state" role="alert" style={{ color: 'var(--red)' }}>Could not save — try again</span>;
      default: return null;
    }
  };

  const switchRow = (
    key: keyof NotificationPrefs, title: string, hint: string,
  ) => (
    <div className="tv-settings__row" key={key}>
      <div className="tv-settings__row-text">
        <strong>{title}</strong>
        <span>{hint}</span>
      </div>
      <button
        type="button" role="switch" aria-checked={prefs[key]}
        aria-label={title} className="tv-switch"
        onClick={() => { setPrefs(p => ({ ...p, [key]: !p[key] })); setPrefsState('dirty'); }}
      >
        <span className="tv-switch__track" aria-hidden="true" />
      </button>
    </div>
  );

  const active = sections.find(s => s.id === section) ?? sections[0];

  return (
    <div className={`tv-settings${detailOpen ? ' is-detail' : ''}`}>
      <ToastContainer />
      <div className="tv-settings__head">
        <h2>{t('userSettings')}</h2>
        <p>Manage your profile, preferences and security — {ROLE_LABELS[role]} account.</p>
      </div>

      <div className="tv-settings__layout">
        <nav className="tv-settings__list" aria-label="Settings sections">
          {sections.map(s => (
            <button
              key={s.id} type="button"
              className={`tv-settings__list-item${section === s.id ? ' is-active' : ''}${s.danger ? ' is-danger' : ''}`}
              aria-current={section === s.id ? 'page' : undefined}
              onClick={() => openSection(s.id)}
            >
              <span aria-hidden="true" style={{ display: 'flex', flexShrink: 0 }}>{s.icon}</span>
              <span>{s.label}<small>{s.hint}</small></span>
              <span className="tv-settings__chevron" aria-hidden="true">›</span>
            </button>
          ))}
        </nav>

        <section className="tv-settings__detail" aria-labelledby="settings-detail-title">
          <button type="button" className="tv-settings__back" onClick={backToList}>
            ‹ Settings
          </button>
          <h3 id="settings-detail-title">{active.label}</h3>

          {section === 'profile' && (
            <>
              <p className="tv-settings__detail-sub">How you appear on TerraViser.</p>
              <div className="tv-settings__row" style={{ alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
                  {userProfile.photoURL ? (
                    <img src={userProfile.photoURL} alt="" width={64} height={64} style={{ borderRadius: '50%', objectFit: 'cover' }} />
                  ) : (
                    <span className="tv-shell__avatar" aria-hidden="true" style={{ width: 64, height: 64, fontSize: '1.5rem' }}>
                      {userProfile.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="tv-settings__row-text">
                    <strong>{userProfile.name}</strong>
                    <span>{userProfile.email}</span>
                    <span><span className="badge badge-blue">{ROLE_LABELS[role]}</span></span>
                  </div>
                </div>
                <label className="btn btn-secondary" style={{ cursor: 'pointer', flexShrink: 0 }}>
                  {uploadingPhoto ? 'Uploading…' : 'Change photo'}
                  <input
                    type="file" accept="image/*" hidden disabled={uploadingPhoto}
                    aria-label="Change profile photo"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploadingPhoto(true);
                      try {
                        const url = await uploadContent(f, 'profiles');
                        await updateUserProfile(userProfile.id, { photoURL: url });
                        await refreshProfile();
                        show(t('profileUpdated'));
                      } catch (err: any) {
                        show(err.message || 'Failed', 'error');
                      } finally {
                        setUploadingPhoto(false);
                      }
                    }}
                  />
                </label>
              </div>

              <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 24 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-name">{t('name')}</label>
                  <input id="set-name" className="form-input" value={name} autoComplete="name"
                    onChange={e => { setName(e.target.value); dirtyProfile(); }} required />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-location">{t('location')}</label>
                  <input id="set-location" className="form-input" value={locationVal}
                    onChange={e => { setLocationVal(e.target.value); dirtyProfile(); }}
                    placeholder="e.g. Kigali, Rwanda" autoComplete="address-level2" />
                </div>
                <div className="tv-settings__actions">
                  <button type="submit" className="btn btn-primary" disabled={profileState === 'saving'}>
                    {profileState === 'saving' ? 'Saving…' : t('saveChanges')}
                  </button>
                  {saveStateLabel(profileState)}
                </div>
              </form>

              <div className="tv-settings__group" style={{ marginTop: 8 }}>
                <div className="tv-settings__row">
                  <div className="tv-settings__row-text"><strong>Member since</strong></div>
                  <span>{new Date(userProfile.createdAt).toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                </div>
                <div className="tv-settings__row">
                  <div className="tv-settings__row-text"><strong>Account ID</strong></div>
                  <span style={{ fontFamily: 'monospace', fontSize: '.85rem', wordBreak: 'break-all', textAlign: 'right' }}>{userProfile.id}</span>
                </div>
              </div>
            </>
          )}

          {section === 'notifications' && (
            <>
              <p className="tv-settings__detail-sub">
                Choose what TerraViser tells you about. Preferences are saved on your account.
              </p>
              {switchRow('messages', 'Messages', 'New messages about a property.')}
              {switchRow('payments', isOwner ? 'Rent payments' : 'Payment updates',
                isOwner ? 'Payment proof submitted or rent due.' : 'Your payment proof verified or rejected.')}
              {switchRow('maintenance', isRenter ? 'Repair updates' : 'Maintenance',
                isRenter ? 'Status changes on your repair requests.' : 'New or updated maintenance requests.')}
              {(isOwner || isSystemAdmin) && switchRow('requests',
                isOwner ? 'Booking requests' : 'Moderation queue',
                isOwner ? 'A renter asks to reserve your property.' : 'Listings or payments waiting for review.')}
              <div className="tv-settings__actions">
                <button type="button" className="btn btn-primary" onClick={handleSavePrefs} disabled={prefsState === 'saving'}>
                  {prefsState === 'saving' ? 'Saving…' : t('saveChanges')}
                </button>
                {saveStateLabel(prefsState)}
              </div>
            </>
          )}

          {section === 'language' && (
            <>
              <p className="tv-settings__detail-sub">Language applies immediately; saving keeps it on your account for every device.</p>
              <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
                  <legend className="form-label" style={{ marginBottom: 8 }}>{t('language')}</legend>
                  <div className="tv-choice-row">
                    {LANGUAGES.map(l => (
                      <button key={l.code} type="button" className="tv-choice"
                        aria-pressed={selectedLang === l.code}
                        onClick={() => { setSelectedLang(l.code); setLanguage(l.code); dirtyProfile(); }}>
                        {l.native}<small>{l.label}</small>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
                  <legend className="form-label" style={{ marginBottom: 8 }}>Default currency</legend>
                  <div className="tv-choice-row">
                    {(['USD', 'RWF'] as Currency[]).map(c => (
                      <button key={c} type="button" className="tv-choice"
                        aria-pressed={selectedCurrency === c}
                        onClick={() => { setSelectedCurrency(c); dirtyProfile(); }}>
                        {c}<small>{c === 'USD' ? 'US Dollar' : 'Rwandan Franc'}</small>
                      </button>
                    ))}
                  </div>
                  <p className="tv-field-help">Prices are shown in this currency where conversion applies.</p>
                </fieldset>
                <div className="tv-settings__actions" style={{ marginTop: 0 }}>
                  <button type="submit" className="btn btn-primary" disabled={profileState === 'saving'}>
                    {profileState === 'saving' ? 'Saving…' : t('saveChanges')}
                  </button>
                  {saveStateLabel(profileState)}
                </div>
              </form>
            </>
          )}

          {section === 'security' && (
            <>
              <p className="tv-settings__detail-sub">Change your password. You will stay signed in on this device.</p>
              <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {pwdError && <div className="tv-auth__error" role="alert"><span>{pwdError}</span></div>}
                <div className="form-group">
                  <label className="form-label" htmlFor="set-current-pwd">Current password</label>
                  <input id="set-current-pwd" className="form-input" type="password" value={currentPwd}
                    onChange={e => setCurrentPwd(e.target.value)} required placeholder="••••••••"
                    autoComplete="current-password" />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-new-pwd">{t('newPassword')}</label>
                  <input id="set-new-pwd" className="form-input" type="password" value={newPwd}
                    onChange={e => setNewPwd(e.target.value)} required placeholder="Min. 6 characters"
                    autoComplete="new-password" aria-describedby="set-pwd-help" />
                  <p className="tv-field-help" id="set-pwd-help">At least 6 characters.</p>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-confirm-pwd">{t('confirmPassword')}</label>
                  <input id="set-confirm-pwd" className="form-input" type="password" value={confirmPwd}
                    onChange={e => setConfirmPwd(e.target.value)} required placeholder="Repeat password"
                    autoComplete="new-password" />
                </div>
                <div className="tv-settings__actions">
                  <button type="submit" className="btn btn-primary" disabled={pwdState === 'saving'}>
                    {pwdState === 'saving' ? 'Updating…' : t('changePassword')}
                  </button>
                  {saveStateLabel(pwdState)}
                </div>
              </form>
              <div className="tv-settings__group" style={{ marginTop: 8 }}>
                <div className="tv-settings__row">
                  <div className="tv-settings__row-text">
                    <strong>Signed in as</strong>
                    <span>{userProfile.email}</span>
                  </div>
                  <button type="button" className="btn btn-ghost" onClick={handleSignOut}>{t('signOut')}</button>
                </div>
              </div>
            </>
          )}

          {section === 'payments' && isRenter && (
            <>
              <p className="tv-settings__detail-sub">Rent, payment proof and receipts for your home.</p>
              <div className="tv-settings__row">
                <div className="tv-settings__row-text">
                  <strong>Pay rent</strong>
                  <span>See what is due, submit payment proof and keep your EBM receipt.</span>
                </div>
                <Link className="btn btn-primary" to="/my-rent?view=payments">Pay rent</Link>
              </div>
              <div className="tv-settings__row">
                <div className="tv-settings__row-text">
                  <strong>Default currency</strong>
                  <span>{selectedCurrency} — change it under Language &amp; currency.</span>
                </div>
                <button type="button" className="btn btn-secondary" onClick={() => openSection('language')}>Change</button>
              </div>
            </>
          )}

          {section === 'payments' && isOwner && (
            <>
              <p className="tv-settings__detail-sub">
                Your public owner page and how rent money is tracked.
                {typeof userProfile.platformFee === 'number'
                  ? ` Your platform fee is ${userProfile.platformFee}%.`
                  : ''}
              </p>
              <form onSubmit={handleSaveOwner} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="tv-settings__row" style={{ paddingTop: 0 }}>
                  <div className="tv-settings__row-text">
                    <strong>Public owner page</strong>
                    <span>Renters can open your page and see your listed homes.</span>
                  </div>
                  <button type="button" role="switch" aria-checked={ownerEnabled}
                    aria-label="Public owner page" className="tv-switch"
                    onClick={() => { setOwnerEnabled(v => !v); setOwnerState('dirty'); }}>
                    <span className="tv-switch__track" aria-hidden="true" />
                  </button>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-owner-name">Page name</label>
                  <input id="set-owner-name" className="form-input" value={ownerDisplayName}
                    onChange={e => { setOwnerDisplayName(e.target.value); setOwnerState('dirty'); }}
                    placeholder={userProfile.name} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-owner-slug">Page address</label>
                  <input id="set-owner-slug" className="form-input" value={ownerSlug}
                    onChange={e => { setOwnerSlug(e.target.value); setOwnerState('dirty'); }}
                    placeholder="your-name" autoComplete="off"
                    aria-describedby="set-owner-slug-help" />
                  <p className="tv-field-help" id="set-owner-slug-help">
                    terraviser.com/p/{ownerSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-') || 'your-name'}
                  </p>
                </div>
                <div className="tv-settings__actions">
                  <button type="submit" className="btn btn-primary" disabled={ownerState === 'saving'}>
                    {ownerState === 'saving' ? 'Saving…' : t('saveChanges')}
                  </button>
                  {saveStateLabel(ownerState)}
                </div>
              </form>
              <div className="tv-settings__group" style={{ marginTop: 8 }}>
                <div className="tv-settings__row">
                  <div className="tv-settings__row-text">
                    <strong>Money · Rent roll</strong>
                    <span>Verify payment proof, record payments, share EBM receipts.</span>
                  </div>
                  <Link className="btn btn-secondary" to="/dashboard?view=finance">Open</Link>
                </div>
              </div>
            </>
          )}

          {section === 'payments' && isSystemAdmin && (
            <>
              <p className="tv-settings__detail-sub">
                Platform-wide fees and defaults. These apply to every renter and owner.
              </p>
              <div className="tv-settings__row">
                <div className="tv-settings__row-text">
                  <strong>Platform settings</strong>
                  <span>Service fee, default currency and default language.</span>
                </div>
                <Link className="btn btn-primary" to="/system-admin?view=settings">Open</Link>
              </div>
              <div className="tv-settings__row">
                <div className="tv-settings__row-text">
                  <strong>Payment reviews</strong>
                  <span>Check rent payment proof waiting for review.</span>
                </div>
                <Link className="btn btn-secondary" to="/system-admin?view=payments">Review</Link>
              </div>
            </>
          )}

          {section === 'danger' && (
            <>
              <p className="tv-settings__detail-sub">Actions that end your session or your account.</p>
              <div className="tv-danger-zone">
                <div className="tv-settings__row" style={{ paddingTop: 0 }}>
                  <div className="tv-settings__row-text">
                    <strong>Sign out</strong>
                    <span>Sign out of TerraViser on this device.</span>
                  </div>
                  <button type="button" className="btn btn-secondary" onClick={handleSignOut}>{t('signOut')}</button>
                </div>
                <div className="tv-settings__row" style={{ paddingBottom: 0 }}>
                  <div className="tv-settings__row-text">
                    <strong>Delete account</strong>
                    <span>
                      Account deletion is handled by the TerraViser team so leases and
                      payment records are closed correctly. Email us from {userProfile.email}.
                    </span>
                  </div>
                  <a
                    className="btn btn-danger"
                    href={`mailto:info@terraviser.com?subject=${encodeURIComponent('Delete my TerraViser account')}`}
                  >
                    Request deletion
                  </a>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
