import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AppShell, type ShellNavItem } from './AppShell';
import {
  HomeIcon, WalletIcon, ToolsIcon, FileTextIcon, MessagesIcon,
  SettingsIcon, AnalyticsIcon, UsersIcon, AlertCircleIcon,
  CheckCircleIcon, ShieldCheckIcon, TrendingUpIcon,
} from './Icons';
import { useAuth } from '../contexts/AuthContext';
import { logoutUser } from '../services/authService';

/**
 * Single source of truth for signed-in navigation (31 Dec 2026 journey
 * redesign). Every destination appears exactly once, in journey order.
 * Public chrome (Navbar/Footer) never renders inside these routes, and
 * the profile menu carries only Profile + Sign out.
 *
 * Transitional role aliases: renter == tenant, systemAdmin == superAdmin
 * (data migration pending, see Phase 2). Labels already use the target
 * vocabulary: Renter / Owner / System admin.
 */
export type JourneyRole = 'renter' | 'owner' | 'admin' | 'systemAdmin';

export function normalizeJourneyRole(role: string | undefined): JourneyRole | null {
  if (role === 'tenant' || role === 'renter') return 'renter';
  if (role === 'owner') return 'owner';
  if (role === 'admin') return 'admin';
  if (role === 'superAdmin' || role === 'systemAdmin') return 'systemAdmin';
  return null;
}

export const ROLE_LABEL: Record<JourneyRole, string> = {
  renter: 'Renter', owner: 'Owner', admin: 'Admin', systemAdmin: 'System admin',
};

/** Where "Open app" / brand / post-login landing goes, per role. */
export const ROLE_HOME: Record<JourneyRole, string> = {
  renter: '/my-rent',
  owner: '/dashboard',
  admin: '/admin',
  systemAdmin: '/super-admin',
};

/** Routes that live inside the app shell — no marketplace top bar/footer. */
export const APP_ROUTE_PREFIXES = [
  '/dashboard', '/my-rent', '/my-property', '/admin', '/super-admin',
  '/messages', '/maintenance', '/analytics', '/tenant-analytics',
  '/settings', '/reports', '/owner',
] as const;

export function isAppRoute(pathname: string): boolean {
  return APP_ROUTE_PREFIXES.some(p => pathname === p || pathname.startsWith(`${p}/`));
}

const icon = (Icon: React.FC<{ size?: number }>) => <Icon size={18} />;

/**
 * Nav definitions. `id` is either a ?view= value inside the role shell or
 * a standalone route id resolved by navigateJourney() below. Order is the
 * journey: home/exceptions first, money and records next, settings last.
 * Mobile bottom nav shows the first four + More (see AppShell), so the
 * first four must be the daily jobs.
 */
export function journeyNav(role: JourneyRole): ShellNavItem[] {
  switch (role) {
    case 'owner':
      return [
        { id: 'overview', label: 'Overview', icon: icon(HomeIcon) },
        { id: 'inventory', label: 'Properties', icon: icon(HomeIcon) },
        { id: 'finance', label: 'Money', icon: icon(WalletIcon) },
        { id: 'leases', label: 'Leases', icon: icon(FileTextIcon) },
        { id: 'maintenance', label: 'Maintenance', icon: icon(ToolsIcon) },
        { id: 'messages', label: 'Messages', icon: icon(MessagesIcon) },
        { id: 'analytics', label: 'Analytics', icon: icon(AnalyticsIcon) },
        { id: 'settings', label: 'Settings', icon: icon(SettingsIcon) },
      ];
    case 'renter':
      return [
        { id: 'overview', label: 'My home', icon: icon(HomeIcon) },
        { id: 'payments', label: 'Pay rent', icon: icon(WalletIcon) },
        { id: 'maintenance', label: 'Repair', icon: icon(ToolsIcon) },
        { id: 'messages', label: 'Messages', icon: icon(MessagesIcon) },
        { id: 'lease', label: 'Lease', icon: icon(FileTextIcon) },
        { id: 'browse', label: 'Browse homes', icon: icon(HomeIcon) },
        { id: 'settings', label: 'Settings', icon: icon(SettingsIcon) },
      ];
    case 'admin':
      return [
        { id: 'overview', label: 'Overview', icon: icon(TrendingUpIcon) },
        { id: 'moderation', label: 'Moderation', icon: icon(ShieldCheckIcon) },
        { id: 'payments', label: 'Payment reviews', icon: icon(AlertCircleIcon) },
        { id: 'users', label: 'Users', icon: icon(UsersIcon) },
        { id: 'compliance', label: 'Compliance', icon: icon(CheckCircleIcon) },
        { id: 'reports', label: 'Reports', icon: icon(AnalyticsIcon) },
        { id: 'settings', label: 'Settings', icon: icon(SettingsIcon) },
      ];
    case 'systemAdmin':
      return [
        { id: 'overview', label: 'Overview', icon: icon(TrendingUpIcon) },
        { id: 'moderation', label: 'Moderation', icon: icon(ShieldCheckIcon) },
        { id: 'payments', label: 'Payment reviews', icon: icon(AlertCircleIcon) },
        { id: 'properties', label: 'Properties', icon: icon(HomeIcon) },
        { id: 'users', label: 'Users', icon: icon(UsersIcon) },
        { id: 'system', label: 'Health', icon: icon(AlertCircleIcon) },
        { id: 'reports', label: 'Reports', icon: icon(AnalyticsIcon) },
        { id: 'settings', label: 'Settings', icon: icon(SettingsIcon) },
      ];
  }
}

/** Standalone-route destinations shared by shells and RoleAppShell. */
const ROUTE_IDS: Record<string, string> = {
  messages: '/messages',
  analytics: '/analytics',
  settings: '/settings',
  reports: '/reports',
  browse: '/',
};

/**
 * Resolve a nav id to navigation. In-shell views keep ?view= deep links
 * (back button works); standalone pages keep their existing routes so no
 * bookmark breaks. System-admin moderation/payment queues live in the
 * admin shell views — link straight to the queue, not an "Admin center".
 */
export function navigateJourney(
  navigate: ReturnType<typeof useNavigate>,
  role: JourneyRole,
  id: string,
  setView?: (view: string) => void,
): void {
  if (role === 'systemAdmin' && (id === 'moderation' || id === 'payments')) {
    navigate(`/admin?view=${id}`);
    return;
  }
  if (id === 'settings' && role === 'systemAdmin') {
    // Platform settings is the system-admin Settings view; personal
    // profile stays reachable from the profile menu.
    if (setView) { setView('settings'); return; }
    navigate('/super-admin?view=settings');
    return;
  }
  const route = ROUTE_IDS[id];
  if (route) { navigate(route); return; }
  if (setView) { setView(id); return; }
  navigate(`${ROLE_HOME[role]}?view=${id}`);
}

/**
 * Shell wrapper for standalone app pages (/messages, /maintenance,
 * /analytics, /settings, /reports) so leaving a ?view= screen no longer
 * drops the user out of the app into marketplace chrome with no way back.
 * The page keeps its own heading; the shell header is breadcrumb context.
 */
export const RoleAppShell: React.FC<{
  active: string;
  title: string;
  children: React.ReactNode;
}> = ({ active, title, children }) => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const role = normalizeJourneyRole(userProfile?.role) ?? 'renter';
  // Maintenance is a shell view for owner/renter but a standalone page
  // route; highlight it either way.
  const activeId = location.pathname === '/maintenance' ? 'maintenance' : active;
  return (
    <AppShell
      title={title}
      roleLabel={ROLE_LABEL[role]}
      userName={userProfile?.name}
      homePath={ROLE_HOME[role]}
      nav={journeyNav(role)}
      active={activeId}
      onNavigate={id => navigateJourney(navigate, role, id)}
      onLogout={async () => { await logoutUser(); navigate('/login'); }}
    >
      {children}
    </AppShell>
  );
};
