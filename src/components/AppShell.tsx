import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo, SignOutIcon } from './Icons';

export interface ShellNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

/**
 * One parameterised shell replacing OwnerShell / TenantShell / AdminShell /
 * SuperAdminShell chrome. A single menu: desktop left sidebar (white, navy
 * text, teal active pill); mobile (<=900px) header with title + user only,
 * plus a thumb-zone bottom navigation showing the first five nav items.
 * No duplicate top module nav. Navigation is real <button>s with
 * aria-current; the active view is mirrored in ?view= by each wrapper so
 * views are deep-linkable and the back button works.
 */
export const AppShell: React.FC<{
  title: string;
  roleLabel: string;
  userName?: string;
  nav: ShellNavItem[];
  active: string;
  onNavigate: (id: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
}> = ({ title, roleLabel, userName, nav, active, onNavigate, onLogout, children }) => (
  <div className="tv-shell">
    <aside className="tv-shell__sidebar">
      <Link to="/" className="tv-shell__brand" aria-label="TerraViser home">
        <BrandLogo size={30} />
        <span>TerraViser</span>
      </Link>
      <p className="tv-shell__role">{roleLabel}</p>
      <nav className="tv-shell__nav" aria-label={`${roleLabel} navigation`}>
        {nav.map(item => (
          <button
            key={item.id}
            type="button"
            className={`tv-shell__nav-item${active === item.id ? ' is-active' : ''}`}
            aria-current={active === item.id ? 'page' : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <span aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
            {!!item.badge && <span className="tv-shell__badge">{item.badge}</span>}
          </button>
        ))}
      </nav>
      <button type="button" className="tv-shell__nav-item tv-shell__logout" onClick={onLogout}>
        <SignOutIcon size={18} /> <span>Sign out</span>
      </button>
    </aside>

    <div className="tv-shell__main">
      <header className="tv-shell__header">
        <h1>{title}</h1>
        <div className="tv-shell__user">
          <span className="tv-shell__avatar" aria-hidden="true">
            {(userName || 'U').charAt(0).toUpperCase()}
          </span>
          <span className="tv-shell__user-text">
            <strong>{userName || 'User'}</strong>
            <small>{roleLabel}</small>
          </span>
          <button type="button" className="tv-shell__icon-btn" onClick={onLogout} aria-label="Sign out">
            <SignOutIcon size={18} />
          </button>
        </div>
      </header>
      <section className="tv-shell__content">{children}</section>
    </div>

    <nav className="tv-shell__bottom-nav" aria-label={`${roleLabel} navigation`}>
      {nav.slice(0, 5).map(item => (
        <button
          key={item.id}
          type="button"
          className={`tv-shell__bottom-item${active === item.id ? ' is-active' : ''}`}
          aria-current={active === item.id ? 'page' : undefined}
          onClick={() => onNavigate(item.id)}
        >
          <span aria-hidden="true">{item.icon}</span>
          <span>{item.label}</span>
          {!!item.badge && <span className="tv-shell__badge">{item.badge}</span>}
        </button>
      ))}
    </nav>
  </div>
);
