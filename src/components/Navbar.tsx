import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useAdminNotifications } from '../hooks/useAdminNotifications';
import { useLang } from '../contexts/LanguageContext';
import { logoutUser } from '../services/authService';
import { subscribeToConversations } from '../services/messageService';
import type { Conversation } from '../types';
import {
  BrandLogo, HomeIcon, DashboardIcon, AnalyticsIcon, MessagesIcon,
  SettingsIcon, SignOutIcon, AdminIcon, SuperAdminIcon, RentIcon,
} from './Icons';

function AvatarMenu({ name, role, photoURL, unreadMessages, onLogout, t }: {
  name: string; role: string; photoURL?: string; unreadMessages: number; onLogout: () => void; t: (k: any) => string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open} style={{
        display: 'flex', alignItems: 'center', gap: 8, minHeight: 44,
        padding: '5px 10px 5px 5px', borderRadius: 20,
        background: open ? 'var(--blue-50)' : 'var(--white)',
        border: '1px solid var(--border)',
        cursor: 'pointer', transition: 'all 0.15s',
      }}>
        {photoURL ? (
          <img src={photoURL} alt="" width={28} height={28} style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }} />
        ) : (
          <div style={{
            width: 28, height: 28, borderRadius: '50%',
            background: 'var(--blue-50)', color: 'var(--blue-900)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 700, fontSize: '0.82rem', flexShrink: 0,
            border: '1.5px solid var(--border)',
          }}>
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: 600, maxWidth: 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
        {unreadMessages > 0 && (
          <span style={{ background: 'var(--teal)', color: 'var(--white)', fontSize: '0.6rem', fontWeight: 800, padding: '1px 5px', borderRadius: 10 }}>
            {unreadMessages}
          </span>
        )}
      </button>
      {open && (
        <div style={{
          position: 'absolute', right: 0, top: 'calc(100% + 6px)',
          background: 'var(--white)', border: '1px solid var(--border)',
          borderRadius: 8, boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
          minWidth: 200, zIndex: 200, overflow: 'hidden',
        }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', background: 'var(--gray-50)' }}>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{name}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'capitalize', marginTop: 1 }}>{role}</div>
          </div>

          {/* Messages — always shown for applicable roles */}
          <button onClick={() => { navigate('/messages'); setOpen(false); }} style={{
            display: 'flex', alignItems: 'center', gap: 10, width: '100%',
            padding: '12px 16px', minHeight: 44, background: 'none', border: 'none',
            cursor: 'pointer', fontSize: '0.88rem', color: 'var(--text-primary)',
            fontFamily: 'var(--font-body)', borderBottom: '1px solid var(--border)',
            justifyContent: 'space-between',
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <MessagesIcon size={15} color="#595959" />
              Messages
            </span>
            {unreadMessages > 0 && (
              <span style={{ background: 'var(--teal)', color: 'var(--white)', fontSize: '0.6rem', fontWeight: 800, padding: '2px 6px', borderRadius: 10 }}>{unreadMessages}</span>
            )}
          </button>

          <button onClick={() => { navigate('/settings'); setOpen(false); }} style={{
            display: 'flex', alignItems: 'center', gap: 8, width: '100%',
            padding: '12px 16px', minHeight: 44, background: 'none', border: 'none',
            cursor: 'pointer', fontSize: '0.88rem', color: 'var(--text-primary)',
            textAlign: 'left', fontFamily: 'var(--font-body)',
          }}>
            <SettingsIcon size={15} color="#595959" /> {t('settings')}
          </button>
          <button onClick={onLogout} style={{
            display: 'flex', alignItems: 'center', gap: 8, width: '100%',
            padding: '12px 16px', minHeight: 44, background: 'none', borderTop: '1px solid var(--border)',
            cursor: 'pointer', fontSize: '0.88rem', color: 'var(--red)',
            textAlign: 'left', fontFamily: 'var(--font-body)',
          }}>
            <SignOutIcon size={15} color="#cc0000" /> {t('signOut')}
          </button>
        </div>
      )}
    </div>
  );
}

const S: Record<string, React.CSSProperties> = {
  nav: {
    position: 'sticky', top: 0, zIndex: 100,
    background: 'var(--white)',
    borderBottom: '1px solid var(--border)',
    boxShadow: '0 1px 0 rgba(11,42,74,0.04)',
    height: 'var(--nav-height)',
  },
  inner: {
    maxWidth: 1200, margin: '0 auto', padding: '0 24px',
    height: '100%', display: 'flex', alignItems: 'center',
    gap: 20,
  },
  logo: {
    display: 'flex', alignItems: 'center', gap: 8, minHeight: 44,
    fontFamily: 'var(--font-body)', fontSize: '1.3rem',
    fontWeight: 800, color: 'var(--blue-900)', flexShrink: 0,
    letterSpacing: '-0.3px',
  },
  logoText: { color: 'var(--blue-900)' },
  centerLinks: { display: 'flex', alignItems: 'center', gap: 2, flex: 1 },
  link: {
    padding: '10px 11px', minHeight: 44, display: 'inline-flex', alignItems: 'center', borderRadius: 20, fontSize: '0.85rem',
    color: 'var(--text-secondary)', fontWeight: 500,
    transition: 'all 0.15s', whiteSpace: 'nowrap',
    border: '1px solid transparent',
  },
  linkActive: {
    color: 'var(--blue-900)', background: 'var(--blue-50)',
    border: '1px solid var(--border)', fontWeight: 600,
  },
  rightSection: {
    display: 'flex', alignItems: 'center', gap: 8,
    marginLeft: 'auto', flexShrink: 0,
  },
  rightLinks: { display: 'flex', alignItems: 'center', gap: 4 },
  rightLink: {
    padding: '10px 11px', minHeight: 44, display: 'inline-flex', alignItems: 'center', borderRadius: 20, fontSize: '0.85rem',
    color: 'var(--text-secondary)', fontWeight: 500,
    transition: 'all 0.15s', whiteSpace: 'nowrap',
    border: '1px solid transparent',
  },
  rightLinkActive: {
    color: 'var(--blue-900)', background: 'var(--blue-50)',
    border: '1px solid var(--border)', fontWeight: 600,
  },
  burger: {
    display: 'flex', flexDirection: 'column', gap: 5,
    alignItems: 'center', justifyContent: 'center',
    width: 44, height: 44,
    background: 'none', padding: 8, marginLeft: 8, cursor: 'pointer',
  },
  bar: {
    width: 22, height: 2, background: 'var(--blue-900)',
    borderRadius: 2, transition: 'all 0.25s', display: 'block',
  },
  overlay: {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)',
    zIndex: 150,
  },
  drawer: {
    position: 'fixed', top: 0, right: 0, bottom: 0, width: 280,
    background: 'var(--white)', zIndex: 200,
    boxShadow: '-4px 0 28px rgba(0,0,0,0.2)',
    transition: 'transform 0.28s cubic-bezier(0.4,0,0.2,1), visibility 0.28s',
    display: 'flex', flexDirection: 'column', overflowY: 'auto',
  },
  drawerUser: {
    display: 'flex', alignItems: 'center', gap: 12,
    padding: '20px 20px 16px',
    background: 'var(--white)',
    borderBottom: '1px solid var(--border)',
    boxShadow: '0 1px 0 rgba(11,42,74,0.04)',
  },
  drawerAvatar: {
    width: 40, height: 40, borderRadius: '50%',
    background: 'var(--blue-50)', color: 'var(--blue-900)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 700, fontSize: '1rem', flexShrink: 0,
    border: '2px solid var(--border)',
  },
  drawerLinks: { padding: '10px 12px', flex: 1 },
  drawerLink: {
    display: 'block', padding: '12px', minHeight: 44, borderRadius: 6,
    fontSize: '0.92rem', color: 'var(--text-secondary)',
    transition: 'all 0.15s', marginBottom: 2,
  },
  drawerLinkActive: {
    color: 'var(--blue-700)', background: 'var(--blue-50)', fontWeight: 600,
  },
  drawerFooter: {
    padding: '14px 12px 20px',
    borderTop: '1px solid var(--border)',
    display: 'flex', flexDirection: 'column', gap: 8,
  },
};

export default function Navbar() {
  const { userProfile } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const drawerRef = useRef<HTMLDivElement>(null);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const { unreadCount: unreadAdminNotifications } = useAdminNotifications(
    userProfile?.role === 'admin' || userProfile?.role === 'superAdmin',
  );

  useEffect(() => {
    const h = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, []);

  useEffect(() => {
    if (!userProfile || (userProfile.role !== 'owner' && userProfile.role !== 'tenant' && userProfile.role !== 'admin' && userProfile.role !== 'superAdmin')) return;
    const role = userProfile.role === 'tenant' ? 'tenant' : 'owner';
    const unsub = subscribeToConversations(userProfile.id, role, (convs: Conversation[]) => {
      const total = convs.reduce((sum: number, c: Conversation) =>
        sum + (role === 'owner' ? c.unreadOwner : c.unreadTenant), 0);
      setUnreadMessages(total);
    });
    return unsub;
  }, [userProfile]);

  useEffect(() => { setMenuOpen(false); }, [location.pathname]);

  const handleLogout = async () => {
    await logoutUser();
    setMenuOpen(false);
    navigate('/');
  };

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  // Icon helper for nav labels
  const NavLabel = ({ icon, text }: { icon: React.ReactNode; text: string }) => (
    <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>{icon}{text}</span>
  );

  // Main nav links
  const mainLinks = () => {
    // Transitional aliases: renter == tenant, systemAdmin == superAdmin.
    const raw = userProfile?.role as string | undefined;
    const r = raw === 'renter' ? 'tenant' : raw === 'systemAdmin' ? 'superAdmin' : raw;
    const browse = { to: '/', label: <NavLabel icon={<HomeIcon size={15} color="currentColor" />} text="Browse" /> };
    if (r === 'superAdmin') return [
      browse,
      { to: '/super-admin', label: <NavLabel icon={<SuperAdminIcon size={15} color="currentColor" />} text="System admin" /> },
      { to: '/admin', label: <NavLabel icon={<AdminIcon size={15} color="currentColor" />} text={t('admin')} /> },
      { to: '/reports', label: <NavLabel icon={<AnalyticsIcon size={15} color="currentColor" />} text="Reports" /> },
    ];
    if (r === 'admin') return [
      browse,
      { to: '/admin', label: <NavLabel icon={<AdminIcon size={15} color="currentColor" />} text={t('admin')} /> },
      { to: '/reports', label: <NavLabel icon={<AnalyticsIcon size={15} color="currentColor" />} text="Reports" /> },
    ];
    if (r === 'owner') return [
      browse,
      { to: '/dashboard', label: <NavLabel icon={<DashboardIcon size={15} color="currentColor" />} text={t('dashboard')} /> },
      { to: '/maintenance', label: <NavLabel icon={<DashboardIcon size={15} color="currentColor" />} text="Maintenance" /> },
      { to: '/analytics', label: <NavLabel icon={<AnalyticsIcon size={15} color="currentColor" />} text="Analytics" /> },
    ];
    if (r === 'tenant') return [
      browse,
      { to: '/my-rent', label: <NavLabel icon={<RentIcon size={15} color="currentColor" />} text="My Rent" /> },
      { to: '/maintenance', label: <NavLabel icon={<DashboardIcon size={15} color="currentColor" />} text="Maintenance" /> },
    ];
    return [browse];
  };

  const rightActionLinks = (): { to: string; label: React.ReactNode }[] => {
    // Messages moved to avatar dropdown — no separate right link needed
    return [];
  };

  const centerLinks = [...mainLinks().map(l => ({
    ...l,
    unread: l.to === '/admin' || l.to === '/super-admin' ? unreadAdminNotifications : 0,
  }))];
  const rLinks = rightActionLinks().map(l => ({
    ...l,
    unread: (l as any).to === '/messages' ? unreadMessages : 0
  }));

  return (
    <>
      <nav style={S.nav} aria-label="Primary">
        <div style={S.inner}>
          {/* LEFT — Logo */}
          <Link to="/" style={S.logo}>
            <BrandLogo size={28} />
            <span style={S.logoText}>TerraViser</span>
          </Link>

          {/* CENTER — Desktop nav */}
          {!isMobile && (
            <div style={S.rightSection}>
              {centerLinks.map(l => (
                <Link key={l.to} to={l.to}
                  style={{ ...S.link, ...(isActive(l.to) ? S.linkActive : {}), display: 'flex', alignItems: 'center', gap: 5 }}>
                  {l.label}
                  {(l.unread ?? 0) > 0 && (
                    <span style={{ background: 'var(--red)', color: 'var(--white)', fontSize: '0.62rem', fontWeight: 700, padding: '1px 5px', borderRadius: 10 }}>
                      {l.unread}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}

          {/* RIGHT — Contracts + Auth */}
          <div style={S.rightSection}>
            {!isMobile && rLinks.length > 0 && (
              <div style={S.rightLinks}>
                {rLinks.map(l => (
                  <Link key={l.to} to={l.to}
                    style={{ ...S.rightLink, ...(isActive(l.to) ? S.rightLinkActive : {}), display: 'flex', alignItems: 'center', gap: 5 }}>
                    {l.label}
                    {(l.unread ?? 0) > 0 && (
                      <span style={{ background: 'var(--red)', color: 'var(--white)', fontSize: '0.62rem', fontWeight: 700, padding: '1px 5px', borderRadius: 10 }}>
                        {l.unread}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            )}

            {!isMobile && (
              userProfile ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <AvatarMenu name={userProfile.name} role={userProfile.role} photoURL={userProfile.photoURL} unreadMessages={unreadMessages} onLogout={handleLogout} t={t} />
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 8 }}>
                  <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '10px 14px', borderRadius: 20, fontSize: '0.85rem', fontWeight: 600, color: 'var(--blue-900)', border: '1px solid var(--border-strong)', transition: 'all 0.15s', background: 'transparent' }} onMouseEnter={e => e.currentTarget.style.background='var(--blue-50)'} onMouseLeave={e => e.currentTarget.style.background='transparent'}>{t('signIn')}</Link>
                  <Link to="/register" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '10px 14px', borderRadius: 20, fontSize: '0.85rem', fontWeight: 700, color: 'var(--white)', background: 'var(--teal)', border: 'none', transition: 'all 0.15s' }} onMouseEnter={e => e.currentTarget.style.background='var(--teal-dark)'} onMouseLeave={e => e.currentTarget.style.background='var(--teal)'}>{t('getStarted')}</Link>
                </div>
              )
            )}

            {isMobile && (
              <button onClick={() => setMenuOpen(o => !o)} style={S.burger} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} aria-controls="mobile-nav-drawer">
                <span style={{ ...S.bar, transform: menuOpen ? 'rotate(45deg) translate(0,7px)' : 'none' }} />
                <span style={{ ...S.bar, opacity: menuOpen ? 0 : 1 }} />
                <span style={{ ...S.bar, transform: menuOpen ? 'rotate(-45deg) translate(0,-7px)' : 'none' }} />
              </button>
            )}
          </div>
        </div>
      </nav>

      {isMobile && menuOpen && <div style={S.overlay} onClick={() => setMenuOpen(false)} />}

      {isMobile && (
        <div ref={drawerRef} id="mobile-nav-drawer" style={{ ...S.drawer, transform: menuOpen ? 'translateX(0)' : 'translateX(100%)', visibility: menuOpen ? 'visible' : 'hidden' }}>
          {userProfile && (
            <div style={S.drawerUser}>
              {userProfile.photoURL ? (
                <img src={userProfile.photoURL} alt="" width={40} height={40} style={{ ...S.drawerAvatar, objectFit: 'cover' }} />
              ) : (
                <div style={S.drawerAvatar}>{userProfile.name.charAt(0).toUpperCase()}</div>
              )}
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>{userProfile.name}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'capitalize', marginTop: 1 }}>{userProfile.role}</div>
              </div>
            </div>
          )}

          <div style={S.drawerLinks}>
            {[...centerLinks, ...rLinks].map(l => (
              <Link key={l.to} to={l.to}
                style={{ ...S.drawerLink, ...(isActive(l.to) ? S.drawerLinkActive : {}), display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                onClick={() => setMenuOpen(false)}>
                <span>{l.label}</span>
                {((l as any).unread ?? 0) > 0 && (
                  <span style={{ background: 'var(--red)', color: 'var(--white)', fontSize: '0.65rem', fontWeight: 700, padding: '2px 6px', borderRadius: 10 }}>
                    {(l as any).unread}
                  </span>
                )}
              </Link>
            ))}
            {unreadMessages > 0 && (
              <Link to="/messages" style={{ ...S.drawerLink, ...(isActive('/messages') ? S.drawerLinkActive : {}), display: 'flex', alignItems: 'center', justifyContent: 'space-between' }} onClick={() => setMenuOpen(false)}>
                <span>💬 Messages</span>
                <span style={{ background: 'var(--red)', color: 'var(--white)', fontSize: '0.65rem', fontWeight: 700, padding: '2px 6px', borderRadius: 10 }}>{unreadMessages}</span>
              </Link>
            )}
          </div>

          <div style={S.drawerFooter}>
            {userProfile ? (
              <>
                <Link to="/settings" className="btn btn-ghost" style={{ justifyContent: 'center', fontSize: '0.9rem' }} onClick={() => setMenuOpen(false)}>⚙️ {t('settings')}</Link>
                <button className="btn btn-danger" style={{ justifyContent: 'center', fontSize: '0.9rem' }} onClick={handleLogout}>🚪 {t('signOut')}</button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost" style={{ justifyContent: 'center' }} onClick={() => setMenuOpen(false)}>{t('signIn')}</Link>
                <Link to="/register" className="btn btn-primary" style={{ justifyContent: 'center' }} onClick={() => setMenuOpen(false)}>{t('getStarted')}</Link>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}