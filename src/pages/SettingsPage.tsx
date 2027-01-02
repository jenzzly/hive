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
import {
  normalizeUserRole, type Currency, type Language,
  type OwnerPrivateContact, type OwnerPublicPageSettings, type Property,
  type PublicPageButtonRadius, type PublicPageFont, type PublicPageLayout,
  type PublicPageTheme,
} from '../types';
import OwnerPublicView from '../components/OwnerPublicView';
import {
  FONTS, LAYOUTS, THEMES, cleanList, cleanSlug, deriveOwnerSlug,
  resolvePublicPage,
} from '../features/owner-public/presets';
import {
  PublicProfileError, assertSlugAvailable, getOwnerPrivateContact,
  publishPublicProfile, saveOwnerPrivateContact,
} from '../services/publicProfileService';
import { buildOwnerSettingsWrite } from '../features/owner-public/payloads';
import { getOwnerPublicProperties } from '../services/propertyService';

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

  // Owner public page + customizer (ownerSettings.publicPage)
  const [ownerEnabled, setOwnerEnabled] = useState(!!userProfile?.ownerSettings?.enabled);
  // Legacy owners have no slug fields: derive (publicSlug > ownerSlug
  // > ownerSettings.slug > first name, e.g. "janvier") so the form
  // renders a claimable address instead of an unpublishable blank.
  const [ownerSlug, setOwnerSlug] = useState(() => deriveOwnerSlug(userProfile));
  const [ownerDisplayName, setOwnerDisplayName] = useState(
    userProfile?.ownerSettings?.displayName || userProfile?.name || '');
  const [ownerBio, setOwnerBio] = useState(userProfile?.ownerSettings?.bio || '');
  const [pageCfg, setPageCfg] = useState<OwnerPublicPageSettings>(
    () => resolvePublicPage(userProfile?.ownerSettings, userProfile),
  );
  const [servicesText, setServicesText] = useState(
    () => resolvePublicPage(userProfile?.ownerSettings, userProfile).services?.join(', ') ?? '',
  );
  const [areasText, setAreasText] = useState(
    () => resolvePublicPage(userProfile?.ownerSettings, userProfile).areas?.join(', ') ?? '',
  );
  const [contact, setContact] = useState<OwnerPrivateContact>(() => ({
    // Legacy published WhatsApp seeds the private contact once.
    whatsapp: userProfile?.ownerSettings?.socialLinks?.whatsapp || '',
  }));
  const [ownerProps, setOwnerProps] = useState<Property[]>([]);
  const [uploadingImg, setUploadingImg] = useState<'cover' | 'logo' | null>(null);
  const [ownerState, setOwnerState] = useState<SaveState>('idle');
  const [ownerError, setOwnerError] = useState('');

  useEffect(() => {
    if (!isOwner || !userProfile) return;
    let cancelled = false;
    getOwnerPrivateContact(userProfile.id).then(c => {
      if (!cancelled && (c.phone || c.whatsapp || c.email)) {
        setContact(prev => ({ ...prev, ...c }));
      }
    }).catch(() => undefined);
    getOwnerPublicProperties(userProfile.id)
      .then(props => { if (!cancelled) setOwnerProps(props); })
      .catch(() => undefined);
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner, userProfile?.id]);

  const patchPage = (patch: Partial<OwnerPublicPageSettings>) => {
    setPageCfg(prev => ({ ...prev, ...patch }));
    setOwnerState('dirty');
  };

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
    const slug = cleanSlug(ownerSlug) || deriveOwnerSlug(userProfile);
    if (ownerEnabled && !slug) {
      setOwnerState('error'); setOwnerError(t('opSlugRequired')); return;
    }
    setOwnerState('saving');
    setOwnerError('');
    const publicPage: OwnerPublicPageSettings = {
      ...pageCfg,
      headline: pageCfg.headline?.trim() ?? '',
      location: pageCfg.location?.trim() ?? '',
      coverImage: pageCfg.coverImage?.trim() ?? '',
      logoImage: pageCfg.logoImage?.trim() ?? '',
      services: cleanList(servicesText.split(',')),
      areas: cleanList(areasText.split(',')),
    };
    try {
      // 0) Fail before touching anything if another owner holds the
      //    slug (mirror doc id = slug; rules deny the write too).
      if (slug) await assertSlugAvailable(userProfile.id, slug);
      // 1) Canonical copy on the user doc, INCLUDING the publicSlug
      //    claim: live rules only allow publicProfiles/{slug}
      //    create/update when slug == users/{uid}.publicSlug, which
      //    legacy owners lack — omitting it made every save fail at
      //    step 3 and left /p/:slug unpublished. Contact VALUES are
      //    not stored here — see private contact below.
      // Built by buildOwnerSettingsWrite: no undefined at any depth.
      // The inline object this replaces set headerImage/profileImage/
      // primaryColor and publicPage optionals to undefined for a
      // legacy owner on defaults, and Firestore rejected the whole
      // updateDoc with invalid-argument (2 Jan 2027, slug janvier,
      // accent #255db6) before the claim or mirror were written.
      await updateUserProfile(userProfile.id, buildOwnerSettingsWrite({
        existing: userProfile.ownerSettings,
        enabled: ownerEnabled,
        slug,
        displayName: ownerDisplayName.trim() || userProfile.name,
        bio: ownerBio,
        page: publicPage,
      }));
      // 2) Owner-only contact values.
      await saveOwnerPrivateContact(userProfile.id, contact);
      // 3) Sanitized public mirror — signed-out visitors read this,
      //    never the users doc. Hidden contact values are deleted
      //    from the mirror by publishPublicProfile.
      if (slug) {
        await publishPublicProfile({
          uid: userProfile.id,
          slug,
          previousSlug: userProfile.ownerSettings?.slug,
          enabled: ownerEnabled,
          displayName: ownerDisplayName.trim() || userProfile.name,
          bio: ownerBio,
          memberSince: userProfile.createdAt || undefined,
          accountEmail: userProfile.email,
          contact,
          page: publicPage,
        });
      }
      if (slug) setOwnerSlug(slug);
      await refreshProfile();
      setOwnerState('saved');
      show(t('ownerPageSaved'));
    } catch (err: any) {
      setOwnerState('error');
      // Clear error codes, never a bare "Failed": localized text for
      // the known cases + the machine code for diagnosis/support.
      const code = err instanceof PublicProfileError ? err.code
        : typeof err?.code === 'string' ? err.code : '';
      const base = code === 'slug-taken' ? t('opSlugTaken')
        : code === 'slug-empty' ? t('opSlugRequired')
        : t('failed');
      setOwnerError(code ? `${base} (${code})` : base);
      show(code ? `${t('failed')} (${code})` : t('failed'), 'error');
    }
  };

  const uploadPageImage = async (kind: 'cover' | 'logo', file: File) => {
    setUploadingImg(kind);
    try {
      const url = await uploadContent(file, 'profiles');
      patchPage(kind === 'cover' ? { coverImage: url } : { logoImage: url });
    } catch {
      show(t('failed'), 'error');
    } finally {
      setUploadingImg(null);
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
              <div className="op-custom">
              <form onSubmit={handleSaveOwner} style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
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
                <p className="tv-field-help" style={{ margin: 0 }}>{t('opCustomizeHint')}</p>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-owner-name">{t('pageName')}</label>
                  <input id="set-owner-name" className="form-input" value={ownerDisplayName}
                    onChange={e => { setOwnerDisplayName(e.target.value); setOwnerState('dirty'); }}
                    placeholder={userProfile.name} maxLength={80} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-owner-slug">{t('pageAddress')}</label>
                  <input id="set-owner-slug" className="form-input" value={ownerSlug}
                    onChange={e => { setOwnerSlug(e.target.value); setOwnerState('dirty'); }}
                    placeholder={t('yourNameSlug')} autoComplete="off"
                    aria-describedby="set-owner-slug-help" />
                  <p className="tv-field-help" id="set-owner-slug-help">
                    terraviser.com/p/{cleanSlug(ownerSlug) || t('yourNameSlug')}
                    {cleanSlug(ownerSlug) && (
                      <> · <a href={`/p/${cleanSlug(ownerSlug)}`} target="_blank" rel="noreferrer">{t('opViewPage')}</a></>
                    )}
                  </p>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-owner-headline">{t('opHeadline')}</label>
                  <input id="set-owner-headline" className="form-input" value={pageCfg.headline ?? ''}
                    onChange={e => patchPage({ headline: e.target.value })}
                    placeholder={t('opHeadlinePh')} maxLength={120} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-owner-bio">{t('opBio')}</label>
                  <textarea id="set-owner-bio" className="form-input" value={ownerBio} rows={4}
                    onChange={e => { setOwnerBio(e.target.value); setOwnerState('dirty'); }}
                    placeholder={t('opBioPh')} maxLength={1200} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="set-owner-location">{t('location')}</label>
                  <input id="set-owner-location" className="form-input" value={pageCfg.location ?? ''}
                    onChange={e => patchPage({ location: e.target.value })}
                    placeholder={t('locationPlaceholder')} maxLength={80} />
                </div>

                <div className="op-custom__group">
                  <h4>{t('opCustomize')}</h4>
                  <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
                    <legend className="form-label" style={{ marginBottom: 8 }}>{t('opTheme')}</legend>
                    <div className="op-swatches">
                      {THEMES.map(th => (
                        <button key={th.id} type="button" className="op-swatch"
                          aria-pressed={pageCfg.theme === th.id}
                          onClick={() => patchPage({ theme: th.id as PublicPageTheme })}>
                          <span className="op-swatch__dot" style={{ background: `linear-gradient(135deg, ${th.accent}, ${th.accent2})` }} aria-hidden="true" />
                          {t(({
                            violet: 'opThemeViolet', emerald: 'opThemeEmerald', navy: 'opThemeNavy',
                            sunset: 'opThemeSunset', mono: 'opThemeMono', sand: 'opThemeSand',
                          } as const)[th.id])}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
                    <legend className="form-label" style={{ marginBottom: 8 }}>{t('opLayout')}</legend>
                    <div className="tv-choice-row">
                      {LAYOUTS.map(l => (
                        <button key={l} type="button" className="tv-choice" aria-pressed={pageCfg.layout === l}
                          onClick={() => patchPage({ layout: l as PublicPageLayout })}>
                          {t(({
                            classic: 'opLayoutClassic', gallery: 'opLayoutGallery',
                            minimal: 'opLayoutMinimal', bold: 'opLayoutBold',
                          } as const)[l])}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <div className="form-group">
                    <label className="form-label" htmlFor="set-owner-accent">{t('opAccent')}</label>
                    <div className="op-accent-row">
                      <input id="set-owner-accent" type="color"
                        value={pageCfg.accentColor ?? THEMES.find(th => th.id === pageCfg.theme)?.accent ?? '#6d28d9'}
                        onChange={e => patchPage({ accentColor: e.target.value })} />
                      <span style={{ fontFamily: 'monospace', fontSize: '0.8125rem' }}>
                        {pageCfg.accentColor ?? THEMES.find(th => th.id === pageCfg.theme)?.accent}
                      </span>
                      {pageCfg.accentColor && (
                        <button type="button" className="btn btn-ghost"
                          onClick={() => patchPage({ accentColor: undefined })}>
                          {t('opUseThemeColor')}
                        </button>
                      )}
                    </div>
                    <p className="tv-field-help">{t('opAccentHint')}</p>
                  </div>
                  <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
                    <legend className="form-label" style={{ marginBottom: 8 }}>{t('opFont')}</legend>
                    <div className="tv-choice-row">
                      {FONTS.map(f => (
                        <button key={f} type="button" className="tv-choice" aria-pressed={pageCfg.font === f}
                          onClick={() => patchPage({ font: f as PublicPageFont })}>
                          {t(({ inter: 'opFontInter', serif: 'opFontSerif', rounded: 'opFontRounded' } as const)[f])}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
                    <legend className="form-label" style={{ marginBottom: 8 }}>{t('opButtonStyle')}</legend>
                    <div className="tv-choice-row">
                      {(['pill', 'rounded', 'square'] as PublicPageButtonRadius[]).map(r => (
                        <button key={r} type="button" className="tv-choice" aria-pressed={pageCfg.buttonRadius === r}
                          onClick={() => patchPage({ buttonRadius: r })}>
                          {t(({ pill: 'opBtnPill', rounded: 'opBtnRounded', square: 'opBtnSquare' } as const)[r])}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </div>

                <div className="op-custom__group">
                  <h4>{t('opCoverImage')} · {t('opLogoImage')}</h4>
                  {(['cover', 'logo'] as const).map(kind => (
                    <div className="form-group" key={kind}>
                      <label className="form-label" htmlFor={`set-owner-${kind}`}>
                        {kind === 'cover' ? t('opCoverImage') : t('opLogoImage')}
                      </label>
                      <div className="op-img-row">
                        <input id={`set-owner-${kind}`} className="form-input"
                          value={(kind === 'cover' ? pageCfg.coverImage : pageCfg.logoImage) ?? ''}
                          onChange={e => patchPage(kind === 'cover'
                            ? { coverImage: e.target.value } : { logoImage: e.target.value })}
                          placeholder={t('opImageUrlPh')} inputMode="url" />
                        <label className="btn btn-secondary">
                          {uploadingImg === kind ? t('uploading') : t('opUploadImage')}
                          <input type="file" accept="image/*" hidden disabled={uploadingImg !== null}
                            aria-label={kind === 'cover' ? t('opCoverImage') : t('opLogoImage')}
                            onChange={e => {
                              const f = e.target.files?.[0];
                              if (f) void uploadPageImage(kind, f);
                              e.target.value = '';
                            }} />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="op-custom__group">
                  <h4>{t('opServices')} · {t('opAreas')}</h4>
                  <div className="form-group">
                    <label className="form-label" htmlFor="set-owner-services">{t('opServices')}</label>
                    <input id="set-owner-services" className="form-input" value={servicesText}
                      onChange={e => { setServicesText(e.target.value); setOwnerState('dirty'); }}
                      placeholder={t('opServicesPh')} aria-describedby="set-owner-services-help" />
                    <p className="tv-field-help" id="set-owner-services-help">{t('opCommaHint')}</p>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="set-owner-areas">{t('opAreas')}</label>
                    <input id="set-owner-areas" className="form-input" value={areasText}
                      onChange={e => { setAreasText(e.target.value); setOwnerState('dirty'); }}
                      placeholder={t('opAreasPh')} aria-describedby="set-owner-areas-help" />
                    <p className="tv-field-help" id="set-owner-areas-help">{t('opCommaHint')}</p>
                  </div>
                  {/* Anti-bypass: no social links on the public page;
                      renters contact the owner via Terraviser. */}
                </div>

                <div className="op-custom__group">
                  <h4>{t('opContactPrivacy')}</h4>
                  <p className="tv-field-help" style={{ margin: 0 }}>{t('opContactPrivacyHint')}</p>
                  <div className="form-group">
                    <label className="form-label" htmlFor="set-owner-phone">{t('opPhone')}</label>
                    <input id="set-owner-phone" className="form-input" value={contact.phone ?? ''}
                      onChange={e => { setContact(c => ({ ...c, phone: e.target.value })); setOwnerState('dirty'); }}
                      placeholder="+250 7…" autoComplete="tel" inputMode="tel" />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="set-owner-whatsapp">{t('opWhatsAppNumber')}</label>
                    <input id="set-owner-whatsapp" className="form-input" value={contact.whatsapp ?? ''}
                      onChange={e => { setContact(c => ({ ...c, whatsapp: e.target.value })); setOwnerState('dirty'); }}
                      placeholder="+250 7…" autoComplete="tel" inputMode="tel" />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="set-owner-email">{t('opDisplayEmail')}</label>
                    <input id="set-owner-email" className="form-input" value={contact.email ?? ''}
                      onChange={e => { setContact(c => ({ ...c, email: e.target.value })); setOwnerState('dirty'); }}
                      placeholder={userProfile.email} autoComplete="email" inputMode="email"
                      aria-describedby="set-owner-email-help" />
                    <p className="tv-field-help" id="set-owner-email-help">{t('opDisplayEmailHint')}</p>
                  </div>
                  {([
                    ['showStats', t('opShowStats')],
                    ['showListings', t('opShowListings')],
                  ] as const).map(([key, label]) => (
                    <div className="tv-settings__row" key={key}>
                      <div className="tv-settings__row-text"><strong>{label}</strong></div>
                      <button type="button" role="switch" aria-checked={pageCfg[key]}
                        aria-label={label} className="tv-switch"
                        onClick={() => patchPage({ [key]: !pageCfg[key] })}>
                        <span className="tv-switch__track" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>

                {ownerError && <p className="tv-auth__error" role="alert">{ownerError}</p>}
                <div className="tv-settings__actions">
                  <button type="submit" className="btn btn-primary" disabled={ownerState === 'saving'}>
                    {ownerState === 'saving' ? t('saving') : t('saveChanges')}
                  </button>
                  {saveStateLabel(ownerState)}
                </div>
              </form>
              <div className="op-custom__preview">
                <p className="form-label" style={{ marginBottom: 8 }}>{t('opPreview')}</p>
                <OwnerPublicView
                  preview
                  pageUrl={`https://terraviser.com/p/${cleanSlug(ownerSlug) || t('yourNameSlug')}`}
                  properties={ownerProps}
                  profile={{
                    slug: cleanSlug(ownerSlug),
                    ownerId: userProfile.id,
                    enabled: ownerEnabled,
                    displayName: ownerDisplayName.trim() || userProfile.name,
                    headline: pageCfg.headline,
                    bio: ownerBio || undefined,
                    location: pageCfg.location,
                    coverImage: pageCfg.coverImage,
                    logoImage: pageCfg.logoImage,
                    memberSince: userProfile.createdAt || undefined,
                    services: cleanList(servicesText.split(',')),
                    areas: cleanList(areasText.split(',')),
                    publicPage: pageCfg,
                  }}
                />
              </div>
              </div>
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
