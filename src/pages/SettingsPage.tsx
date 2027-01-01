import { useEffect, useState } from 'react';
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
import { normalizeUserRole, type Currency, type Language } from '../types';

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

/** Member-since date in the active UI locale (en-RW / fr-RW / rw-RW).
 * Accepts ISO strings, epoch numbers and Firestore Timestamp-like
 * values ({ toDate() } / { seconds }); anything unparseable shows '—'
 * instead of a raw English/ISO string. */
function memberSinceLabel(value: unknown, locale: string): string {
  const v = value as { toDate?: () => Date; seconds?: number } | string | number | Date | null | undefined;
  const d = v instanceof Date ? v
    : typeof v === 'string' || typeof v === 'number' ? new Date(v)
    : typeof v?.toDate === 'function' ? v.toDate()
    : typeof v?.seconds === 'number' ? new Date(v.seconds * 1000)
    : null;
  if (!d || Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', day: 'numeric' }).format(d);
}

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
  const { language, locale, setLanguage, t } = useLang();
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
    { id: 'profile', label: t('profile'), hint: t('profileHint'), icon: <UserIcon size={18} /> },
    { id: 'notifications', label: t('notifications'), hint: t('notificationsHint'), icon: <BellIcon size={18} /> },
    { id: 'language', label: t('languageCurrency'), hint: 'English · Français · Kinyarwanda', icon: <span aria-hidden="true" style={{ fontWeight: 800, fontSize: '0.8125rem' }}>Aa</span> },
    { id: 'security', label: t('security'), hint: t('securityHint'), icon: <ShieldCheckIcon size={18} /> },
    {
      id: 'payments',
      label: isSystemAdmin ? t('platform') : isOwner ? t('ownerPagePayments') : t('payments'),
      hint: isSystemAdmin ? t('platformHint')
        : isOwner ? t('ownerPaymentsHint')
        : t('payRentReceiptsHint'),
      icon: <WalletIcon size={18} />,
    },
    { id: 'danger', label: t('dangerZone'), hint: t('dangerHint'), icon: <AlertTriangleIcon size={18} />, danger: true },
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
  useEffect(() => { setSelectedLang(language); }, [language]);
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
      show(t('failed'), 'error');
    }
  };

  const handleSavePrefs = async () => {
    setPrefsState('saving');
    try {
      await updateUserProfile(userProfile.id, { notificationPrefs: prefs } as any);
      await refreshProfile();
      setPrefsState('saved');
      show(t('notificationPrefsSaved'));
    } catch (err: any) {
      setPrefsState('error');
      show(t('failed'), 'error');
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
      show(t('ownerPageSaved'));
    } catch (err: any) {
      setOwnerState('error');
      show(t('failed'), 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (newPwd.length < 6) { setPwdError(t('passwordMin6')); return; }
    if (newPwd !== confirmPwd) { setPwdError(t('passwordsDoNotMatch')); return; }
    setPwdState('saving');
    try {
      const user = auth.currentUser;
      if (!user || !user.email) throw new Error(t('notAuthenticated'));
      const cred = EmailAuthProvider.credential(user.email, currentPwd);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, newPwd);
      setPwdState('saved');
      show(t('passwordUpdated'));
      setCurrentPwd(''); setNewPwd(''); setConfirmPwd('');
    } catch (err: any) {
      setPwdState('error');
      const msg = err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential'
        ? t('currentPasswordIncorrect')
        : t('failedUpdatePassword');
      setPwdError(msg);
    }
  };

  const handleSignOut = async () => {
    await logoutUser();
    navigate('/login');
  };

  const saveStateLabel = (state: SaveState) => {
    switch (state) {
      case 'dirty': return <span className="tv-save-state is-dirty" role="status">{t('unsavedChanges')}</span>;
      case 'saving': return <span className="tv-save-state" role="status"><span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} aria-hidden="true" /> {t('saving')}</span>;
      case 'saved': return <span className="tv-save-state is-saved" role="status">{t('saved')}</span>;
      case 'error': return <span className="tv-save-state" role="alert" style={{ color: 'var(--red)' }}>{t('couldNotSave')}</span>;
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
        <p>{t('settingsSub', { role: t(role === 'systemAdmin' ? 'systemAdmin' : role) })}</p>
      </div>

      <div className="tv-settings__layout">
        <nav className="tv-settings__list" aria-label={t('settingsSections')}>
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
            ‹ {t('settings')}
          </button>
          <h3 id="settings-detail-title">{active.label}</h3>

          {section === 'profile' && (
            <>
              <p className="tv-settings__detail-sub">{t('howYouAppear')}</p>
              <div className="tv-settings__row" style={{ alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
                  {userProfile.photoURL ? (
                    <img src={userProfile.photoURL} alt="" width={64} height={64} style={{ borderRadius: '50%', objectFit: 'cover' }} />
                  ) : (
                    <span className="tv-shell__avatar" aria-hidden="true" style={{ width: 64, height: 64, fontSize: '1.125rem' }}>
                      {userProfile.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="tv-settings__row-text">
                    <strong>{userProfile.name}</strong>
                    <span>{userProfile.email}</span>
                    <span><span className="badge badge-blue">{t(role === 'systemAdmin' ? 'systemAdmin' : role)}</span></span>
                  </div>
                </div>
                <label className="btn btn-secondary" style={{ cursor: 'pointer', flexShrink: 0 }}>
                  {uploadingPhoto ? t('uploading') : t('changePhoto')}
                  <input
                    type="file" accept="image/*" hidden disabled={uploadingPhoto}
                    aria-label={t('changeProfilePhoto')}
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
                        show(t('failed'), 'error');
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
                    placeholder={t('locationPlaceholder')} autoComplete="address-level2" />
                </div>
                <div className="tv-settings__actions">
                  <button type="submit" className="btn btn-primary" disabled={profileState === 'saving'}>
                    {profileState === 'saving' ? t('saving') : t('saveChanges')}
                  </button>
                  {saveStateLabel(profileState)}
                </div>
              </form>

              <div className="tv-settings__group" style={{ marginTop: 8 }}>
                <div className="tv-settings__row">
                  <div className="tv-settings__row-text"><strong>{t('memberSince')}</strong></div>
                  <span>{memberSinceLabel(userProfile.createdAt, locale)}</span>
                </div>
                <div className="tv-settings__row">
                  <div className="tv-settings__row-text"><strong>{t('accountId')}</strong></div>
                  <span style={{ fontFamily: 'monospace', fontSize: '0.8125rem', wordBreak: 'break-all', textAlign: 'right' }}>{userProfile.id}</span>
                </div>
              </div>
            </>
          )}

          {section === 'notifications' && (
            <>
              <p className="tv-settings__detail-sub">{t('notificationsSub')}</p>
              {switchRow('messages', t('messages'), t('newMessagesHint'))}
              {switchRow('payments', isOwner ? t('rentPayments') : t('paymentUpdates'),
                isOwner ? t('ownerPaymentHint') : t('renterPaymentHint'))}
              {switchRow('maintenance', isRenter ? t('repairUpdates') : t('maintenance'),
                isRenter ? t('repairHint') : t('maintenanceHint'))}
              {(isOwner || isSystemAdmin) && switchRow('requests',
                isOwner ? t('bookingRequests') : t('moderationQueue'),
                isOwner ? t('bookingRequestsHint') : t('moderationHint'))}
              <div className="tv-settings__actions">
                <button type="button" className="btn btn-primary" onClick={handleSavePrefs} disabled={prefsState === 'saving'}>
                  {prefsState === 'saving' ? t('saving') : t('saveChanges')}
                </button>
                {saveStateLabel(prefsState)}
              </div>
            </>
          )}

          {section === 'language' && (
            <>
              <p className="tv-settings__detail-sub">{t('languageSub')}</p>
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
                  <legend className="form-label" style={{ marginBottom: 8 }}>{t('defaultCurrency')}</legend>
                  <div className="tv-choice-row">
                    {(['USD', 'RWF'] as Currency[]).map(c => (
                      <button key={c} type="button" className="tv-choice"
                        aria-pressed={selectedCurrency === c}
                        onClick={() => { setSelectedCurrency(c); dirtyProfile(); }}>
                        {c}<small>{c === 'USD' ? t('usDollar') : t('rwandanFranc')}</small>
                      </button>
                    ))}
                  </div>
                  <p className="tv-field-help">{t('currencyHelp')}</p>
                </fieldset>
                <div className="tv-settings__actions" style={{ marginTop: 0 }}>
                  <button type="submit" className="btn btn-primary" disabled={profileState === 'saving'}>
                    {profileState === 'saving' ? t('saving') : t('saveChanges')}
                  </button>
                  {saveStateLabel(profileState)}
                </div>
              </form>
            </>
          )}

          {section === 'security' && (
            <>
              <p className="tv-settings__detail-sub">{t('securitySub')}</p>
              <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {pwdError && <div className="tv-auth__error" role="alert"><span>{pwdError}</span></div>}
                <div className="form-group">
                  <label className="form-label" htmlFor="set-current-pwd">{t('currentPassword')}</label>
                  <input id="set-current-pwd" className="form-input" type="password" value={currentPwd}
                    onChange={e => setCurrentPwd(e.target.value)} required placeholder="••••••••"
                    autoComplete="current-password" />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-new-pwd">{t('newPassword')}</label>
                  <input id="set-new-pwd" className="form-input" type="password" value={newPwd}
                    onChange={e => setNewPwd(e.target.value)} required placeholder={t('min6Placeholder')}
                    autoComplete="new-password" aria-describedby="set-pwd-help" />
                  <p className="tv-field-help" id="set-pwd-help">{t('atLeast6')}</p>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-confirm-pwd">{t('confirmPassword')}</label>
                  <input id="set-confirm-pwd" className="form-input" type="password" value={confirmPwd}
                    onChange={e => setConfirmPwd(e.target.value)} required placeholder={t('repeatPassword')}
                    autoComplete="new-password" />
                </div>
                <div className="tv-settings__actions">
                  <button type="submit" className="btn btn-primary" disabled={pwdState === 'saving'}>
                    {pwdState === 'saving' ? t('updating') : t('changePassword')}
                  </button>
                  {saveStateLabel(pwdState)}
                </div>
              </form>
              <div className="tv-settings__group" style={{ marginTop: 8 }}>
                <div className="tv-settings__row">
                  <div className="tv-settings__row-text">
                    <strong>{t('signedInAs')}</strong>
                    <span>{userProfile.email}</span>
                  </div>
                  <button type="button" className="btn btn-ghost" onClick={handleSignOut}>{t('signOut')}</button>
                </div>
              </div>
            </>
          )}

          {section === 'payments' && isRenter && (
            <>
              <p className="tv-settings__detail-sub">{t('renterPaymentsSub')}</p>
              <div className="tv-settings__row">
                <div className="tv-settings__row-text">
                  <strong>{t('payRent')}</strong>
                  <span>{t('payRentHint')}</span>
                </div>
                <Link className="btn btn-primary" to="/my-rent?view=payments">{t('payRent')}</Link>
              </div>
              <div className="tv-settings__row">
                <div className="tv-settings__row-text">
                  <strong>{t('defaultCurrency')}</strong>
                  <span>{t('currencyChangeHint', { currency: selectedCurrency })}</span>
                </div>
                <button type="button" className="btn btn-secondary" onClick={() => openSection('language')}>{t('change')}</button>
              </div>
            </>
          )}

          {section === 'payments' && isOwner && (
            <>
              <p className="tv-settings__detail-sub">
                {t('ownerPaymentsSub')}
                {typeof userProfile.platformFee === 'number'
                  ? ` ${t('platformFeeNote', { fee: userProfile.platformFee })}`
                  : ''}
              </p>
              <form onSubmit={handleSaveOwner} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="tv-settings__row" style={{ paddingTop: 0 }}>
                  <div className="tv-settings__row-text">
                    <strong>{t('publicOwnerPage')}</strong>
                    <span>{t('publicOwnerPageHint')}</span>
                  </div>
                  <button type="button" role="switch" aria-checked={ownerEnabled}
                    aria-label={t('publicOwnerPage')} className="tv-switch"
                    onClick={() => { setOwnerEnabled(v => !v); setOwnerState('dirty'); }}>
                    <span className="tv-switch__track" aria-hidden="true" />
                  </button>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-owner-name">{t('pageName')}</label>
                  <input id="set-owner-name" className="form-input" value={ownerDisplayName}
                    onChange={e => { setOwnerDisplayName(e.target.value); setOwnerState('dirty'); }}
                    placeholder={userProfile.name} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-owner-slug">{t('pageAddress')}</label>
                  <input id="set-owner-slug" className="form-input" value={ownerSlug}
                    onChange={e => { setOwnerSlug(e.target.value); setOwnerState('dirty'); }}
                    placeholder={t('yourNameSlug')} autoComplete="off"
                    aria-describedby="set-owner-slug-help" />
                  <p className="tv-field-help" id="set-owner-slug-help">
                    terraviser.com/p/{ownerSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-') || t('yourNameSlug')}
                  </p>
                </div>
                <div className="tv-settings__actions">
                  <button type="submit" className="btn btn-primary" disabled={ownerState === 'saving'}>
                    {ownerState === 'saving' ? t('saving') : t('saveChanges')}
                  </button>
                  {saveStateLabel(ownerState)}
                </div>
              </form>
              <div className="tv-settings__group" style={{ marginTop: 8 }}>
                <div className="tv-settings__row">
                  <div className="tv-settings__row-text">
                    <strong>{t('moneyRentRoll')}</strong>
                    <span>{t('moneyRentRollHint')}</span>
                  </div>
                  <Link className="btn btn-secondary" to="/dashboard?view=finance">{t('open')}</Link>
                </div>
              </div>
            </>
          )}

          {section === 'payments' && isSystemAdmin && (
            <>
              <p className="tv-settings__detail-sub">{t('platformSub')}</p>
              <div className="tv-settings__row">
                <div className="tv-settings__row-text">
                  <strong>{t('platformSettings')}</strong>
                  <span>{t('platformSettingsHint')}</span>
                </div>
                <Link className="btn btn-primary" to="/system-admin?view=settings">{t('open')}</Link>
              </div>
              <div className="tv-settings__row">
                <div className="tv-settings__row-text">
                  <strong>{t('paymentReviews')}</strong>
                  <span>{t('paymentReviewsHint')}</span>
                </div>
                <Link className="btn btn-secondary" to="/system-admin?view=payments">{t('review')}</Link>
              </div>
            </>
          )}

          {section === 'danger' && (
            <>
              <p className="tv-settings__detail-sub">{t('dangerSub')}</p>
              <div className="tv-danger-zone">
                <div className="tv-settings__row" style={{ paddingTop: 0 }}>
                  <div className="tv-settings__row-text">
                    <strong>{t('signOut')}</strong>
                    <span>{t('signOutDeviceHint')}</span>
                  </div>
                  <button type="button" className="btn btn-secondary" onClick={handleSignOut}>{t('signOut')}</button>
                </div>
                <div className="tv-settings__row" style={{ paddingBottom: 0 }}>
                  <div className="tv-settings__row-text">
                    <strong>{t('deleteAccount')}</strong>
                    <span>{t('deleteAccountHint', { email: userProfile.email })}</span>
                  </div>
                  <a
                    className="btn btn-danger"
                    href={`mailto:info@terraviser.com?subject=${encodeURIComponent(t('deleteAccountSubject'))}`}
                  >
                    {t('requestDeletion')}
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
