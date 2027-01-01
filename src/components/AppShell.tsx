import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo, SignOutIcon, UserIcon } from './Icons';
import LanguageSelect from './LanguageSelect';
import { useLang } from '../contexts/LanguageContext';

export interface ShellNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

/**
 * The one signed-in navigation system (journey redesign, 31 Dec 2026).
 *
 * - Desktop: one left sidebar. Mobile: thumb-zone bottom nav with the
 *   four daily jobs + More; More opens a sheet with the remaining items
 *   (previously Messages/Analytics/Settings were unreachable on phones
 *   because bottom nav silently truncated to five).
 * - Header is context, not a second menu: breadcrumb (role / section),
 *   optional single primary action, profile menu with ONLY Profile and
 *   Sign out. No module links, no duplicate Messages/Settings.
 * - Sign out lives in the profile menu and at the sidebar foot on
 *   desktop; the old header sign-out icon duplicated both — removed.
 * - Active item: pale-lavender pill + violet text + aria-current.
 *   Targets >=44px, reduced-motion respected in CSS.
 * - Marketplace access is the single "Browse homes" nav item in
 *   JourneyNav (all roles); there is no separate public-site link.
 */
export const AppShell: React.FC<{
  title: string;
  roleLabel: string;
  userName?: string;
  homePath?: string;
  nav: ShellNavItem[];
  active: string;
  onNavigate: (id: string) => void;
  onLogout: () => void;
  primaryAction?: { label: string; onClick: () => void };
  children: React.ReactNode;
}> = ({ title, roleLabel, userName, homePath = '/', nav, active, onNavigate, onLogout, primaryAction, children }) => {
  const navigate = useNavigate();
  const { t } = useLang();
  const [profileOpen, setProfileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setProfileOpen(false); setMoreOpen(false); }
    };
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, []);

  const go = (id: string) => { setMoreOpen(false); onNavigate(id); };
  const bottomItems = nav.slice(0, 4);
  const moreItems = nav.slice(4);
  const moreActive = moreItems.some(i => i.id === active);
  const moreBadge = moreItems.reduce((s, i) => s + (i.badge ?? 0), 0);

  const navButton = (item: ShellNavItem) => (
    <button
      key={item.id}
      type="button"
      className={`tv-shell__nav-item${active === item.id ? ' is-active' : ''}`}
      aria-current={active === item.id ? 'page' : undefined}
      onClick={() => go(item.id)}
    >
      <span aria-hidden="true">{item.icon}</span>
      <span>{item.label}</span>
      {!!item.badge && <span className="tv-shell__badge" aria-label={t('unreadCount', { count: item.badge })}>{item.badge}</span>}
    </button>
  );

  return (
    <div className="tv-shell">
      <aside className="tv-shell__sidebar">
        <Link to={homePath} className="tv-shell__brand" aria-label={t('roleHome', { role: roleLabel })}>
          <BrandLogo size={30} />
          <span>TerraViser</span>
        </Link>
        <p className="tv-shell__role">{roleLabel}</p>
        <nav className="tv-shell__nav" aria-label={t('navigationFor', { role: roleLabel })}>
          {nav.map(navButton)}
        </nav>
        <button type="button" className="tv-shell__nav-item tv-shell__logout" onClick={onLogout}>
          <SignOutIcon size={18} /> <span>{t('signOut')}</span>
        </button>
      </aside>

      <div className="tv-shell__main">
        <header className="tv-shell__header">
          <div className="tv-shell__context">
            <nav aria-label={t('breadcrumb')} className="tv-shell__breadcrumb">
              <Link to={homePath}>{roleLabel}</Link>
              <span aria-hidden="true"> / </span>
              <span aria-current="page">{title}</span>
            </nav>
            <h1>{title}</h1>
          </div>
          <div className="tv-shell__header-actions">
            <LanguageSelect id="tv-language-app" />
            {primaryAction && (
              <button type="button" className="btn btn-primary tv-shell__primary" onClick={primaryAction.onClick}>
                {primaryAction.label}
              </button>
            )}
            <div className="tv-shell__profile" ref={profileRef}>
              <button
                type="button"
                className="tv-shell__profile-btn"
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                aria-label={t('accountMenuFor', { name: userName || t('user') })}
                onClick={() => setProfileOpen(o => !o)}
              >
                <span className="tv-shell__avatar" aria-hidden="true">
                  {(userName || 'U').charAt(0).toUpperCase()}
                </span>
                <span className="tv-shell__user-text">
                  <strong>{userName || t('user')}</strong>
                  <small>{roleLabel}</small>
                </span>
              </button>
              {profileOpen && (
                <div className="tv-shell__menu" role="menu">
                  <button type="button" role="menuitem" className="tv-shell__menu-item"
                    onClick={() => { setProfileOpen(false); navigate('/settings'); }}>
                    <UserIcon size={16} /> {t('profile')}
                  </button>
                  <button type="button" role="menuitem" className="tv-shell__menu-item tv-shell__menu-item--danger"
                    onClick={() => { setProfileOpen(false); onLogout(); }}>
                    <SignOutIcon size={16} /> {t('signOut')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <section className="tv-shell__content">{children}</section>
      </div>

      <nav className="tv-shell__bottom-nav" aria-label={t('navigationFor', { role: roleLabel })}>
        {bottomItems.map(item => (
          <button
            key={item.id}
            type="button"
            className={`tv-shell__bottom-item${active === item.id ? ' is-active' : ''}`}
            aria-current={active === item.id ? 'page' : undefined}
            onClick={() => go(item.id)}
          >
            <span aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
            {!!item.badge && <span className="tv-shell__badge" aria-label={t('unreadCount', { count: item.badge })}>{item.badge}</span>}
          </button>
        ))}
        {moreItems.length > 0 && (
          <button
            type="button"
            className={`tv-shell__bottom-item${moreActive ? ' is-active' : ''}`}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(o => !o)}
          >
            <span aria-hidden="true" className="tv-shell__more-dots">•••</span>
            <span>{t('more')}</span>
            {moreBadge > 0 && <span className="tv-shell__badge" aria-label={t('unreadCount', { count: moreBadge })}>{moreBadge}</span>}
          </button>
        )}
      </nav>

      {moreOpen && (
        <>
          <div className="tv-shell__sheet-overlay" onClick={() => setMoreOpen(false)} aria-hidden="true" />
          <div className="tv-shell__sheet" role="dialog" aria-modal="true" aria-label={t('moreNavigation')}>
            <p className="tv-shell__role">{roleLabel}</p>
            <nav aria-label={t('more')} className="tv-shell__sheet-nav">
              {moreItems.map(navButton)}
              <button type="button" className="tv-shell__nav-item"
                onClick={() => { setMoreOpen(false); navigate('/settings'); }}>
                <span aria-hidden="true"><UserIcon size={18} /></span>
                <span>{t('profile')}</span>
              </button>
              <button type="button" className="tv-shell__nav-item tv-shell__logout"
                onClick={() => { setMoreOpen(false); onLogout(); }}>
                <SignOutIcon size={18} /> <span>{t('signOut')}</span>
              </button>
            </nav>
          </div>
        </>
      )}
    </div>
  );
};
