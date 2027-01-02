import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useAdminNotifications } from '../hooks/useAdminNotifications';
import { useLang } from '../contexts/LanguageContext';
import { logoutUser } from '../services/authService';
import { subscribeToConversations } from '../services/messageService';
import type { Conversation } from '../types';
import { ClipboardIcon, HomeIcon, MessagesIcon, SignOutIcon, UserIcon, WalletIcon } from './Icons';
import { Logo } from './Logo';
import LanguageSelect from './LanguageSelect';
import { PUBLIC_NAV, ROLE_HOME, isAppRoute, normalizeJourneyRole } from './JourneyNav';

/**
 * Public marketplace chrome ONLY (journey redesign, 31 Dec 2026).
 *
 * Before: this bar rendered above every screen, including signed-in
 * shells, repeating Dashboard/Maintenance/Analytics/Messages/Settings
 * that the sidebar and profile menu also carried — three menus deep.
 *
 * Now:
 * - App routes render no marketplace bar at all (AppShell is the one
 *   navigation system inside the app; App.tsx also drops the footer).
 * - Visitors: Browse homes · How it works · For owners (the shared
 *   PUBLIC_NAV definition — the same Browse homes item the app menu
 *   carries), language selector, then outlined Sign in + solid
 *   violet Get started.
 * - Signed-in on public pages: same discovery links + one "Open app"
 *   primary action to the role home (unread badge rides on it, so the
 *   signal survives without a duplicate Messages link) and a profile
 *   menu with only Profile + Sign out.
 */
export default function Navbar() {
  const { userProfile } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const profileRef = useRef<HTMLDivElement>(null);
  const role = normalizeJourneyRole(userProfile?.role);
  const { unreadCount: unreadAdmin } = useAdminNotifications(role === 'systemAdmin');

  useEffect(() => { setMenuOpen(false); setProfileOpen(false); }, [location.pathname]);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setProfileOpen(false); setMenuOpen(false); } };
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, []);

  useEffect(() => {
    if (!userProfile || (role !== 'owner' && role !== 'renter')) return;
    const svcRole = role === 'owner' ? 'owner' : 'renter';
    const unsub = subscribeToConversations(userProfile.id, svcRole, (convs: Conversation[]) => {
      setUnreadMessages(convs.reduce(
        (sum, c) => sum + (svcRole === 'owner' ? c.unreadOwner : c.unreadTenant), 0));
    });
    return unsub;
  }, [userProfile, role]);

  // Inside the app, AppShell owns navigation. No second menu.
  if (isAppRoute(location.pathname)) return null;

  const unread = unreadMessages + unreadAdmin;
  const handleLogout = async () => {
    await logoutUser();
    setMenuOpen(false);
    navigate('/');
  };
  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const navIcons: Record<string, ReactNode> = {
    browse: <HomeIcon size={18} />,
    owners: <WalletIcon size={18} />,
    pricing: <WalletIcon size={18} />,
    work: <ClipboardIcon size={18} />,
    help: <MessagesIcon size={18} />,
  };
  const discoveryLinks = PUBLIC_NAV;

  return (
    <header className="tv-public-nav">
      <nav className="tv-public-nav__inner" aria-label={t('primaryNav')}>
        <Link to="/" className="tv-public-nav__brand" aria-label={t('terraviserHome')}>
          <Logo size={28} />
        </Link>

        <div className="tv-public-nav__links">
          {discoveryLinks.map(l => (
            <Link key={l.to} to={l.to}
              className={`tv-public-nav__link${isActive(l.to) ? ' is-active' : ''}`}
              aria-current={isActive(l.to) ? 'page' : undefined}>
              <span aria-hidden="true">{navIcons[l.id]}</span>
              {t(l.labelKey)}
            </Link>
          ))}
        </div>

        <div className="tv-public-nav__actions">
          <LanguageSelect id="tv-language-public" />
          {userProfile && role ? (
            <>
              <Link to={ROLE_HOME[role]} className="tv-public-nav__cta">
                {t('openApp')}
                {unread > 0 && <span className="tv-shell__badge" aria-label={t('unreadCount', { count: unread })}>{unread}</span>}
              </Link>
              <div className="tv-shell__profile" ref={profileRef}>
                <button type="button" className="tv-shell__profile-btn"
                  aria-haspopup="menu" aria-expanded={profileOpen}
                  aria-label={t('accountMenuFor', { name: userProfile.name })}
                  onClick={() => setProfileOpen(o => !o)}>
                  {userProfile.photoURL ? (
                    <img src={userProfile.photoURL} alt="" width={32} height={32} className="tv-public-nav__photo" />
                  ) : (
                    <span className="tv-shell__avatar" aria-hidden="true">
                      {userProfile.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="tv-public-nav__name">{userProfile.name}</span>
                </button>
                {profileOpen && (
                  <div className="tv-shell__menu" role="menu">
                    <button type="button" role="menuitem" className="tv-shell__menu-item"
                      onClick={() => { setProfileOpen(false); navigate('/settings'); }}>
                      <UserIcon size={16} /> {t('profile')}
                    </button>
                    <button type="button" role="menuitem" className="tv-shell__menu-item tv-shell__menu-item--danger"
                      onClick={handleLogout}>
                      <SignOutIcon size={16} /> {t('signOut')}
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link to="/login" className="tv-public-nav__signin">{t('signIn')}</Link>
              <Link to="/register" className="tv-public-nav__cta">{t('getStarted')}</Link>
            </>
          )}
          <button type="button" className="tv-public-nav__burger"
            aria-label={menuOpen ? t('closeMenu') : t('openMenu')}
            aria-expanded={menuOpen} aria-controls="public-nav-drawer"
            onClick={() => setMenuOpen(o => !o)}>
            <span aria-hidden="true">{menuOpen ? '✕' : '☰'}</span>
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div id="public-nav-drawer" className="tv-public-nav__drawer">
          <LanguageSelect id="tv-language-drawer" />
          {discoveryLinks.map(l => (
            <Link key={l.to} to={l.to}
              className={`tv-public-nav__drawer-link${isActive(l.to) ? ' is-active' : ''}`}
              aria-current={isActive(l.to) ? 'page' : undefined}>
              <span aria-hidden="true">{navIcons[l.id]}</span>
              {t(l.labelKey)}
            </Link>
          ))}
          {userProfile && role ? (
            <>
              <Link to={ROLE_HOME[role]} className="tv-public-nav__drawer-link">
                {t('openApp')}{unread > 0 ? ` (${t('unreadCount', { count: unread })})` : ''}
              </Link>
              <Link to="/settings" className="tv-public-nav__drawer-link">{t('profile')}</Link>
              <button type="button" className="tv-public-nav__drawer-link tv-public-nav__drawer-link--danger"
                onClick={handleLogout}>
                {t('signOut')}
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="tv-public-nav__drawer-link">{t('signIn')}</Link>
              <Link to="/register" className="tv-public-nav__drawer-link">{t('getStarted')}</Link>
            </>
          )}
        </div>
      )}
    </header>
  );
}
