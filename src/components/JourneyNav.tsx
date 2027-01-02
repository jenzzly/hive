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
import { normalizeUserRole, ROLE_LABELS, type UserRole } from '../types';
import { useLang, type Translate, type TranslationKey } from '../contexts/LanguageContext';

/**
 * Single source of truth for ALL navigation — public and signed-in
 * (31 Dec 2026 journey redesign + 1 Jan 2027 one-menu merge).
 * Browsing the marketplace and viewing the public site were the same
 * destination (/) under two labels; they are now one menu item,
 * BROWSE_HOMES, shared by the public header, footer and every role
 * shell. No duplicate public-site entry exists anywhere. Every other
 * destination also appears exactly once, in journey order. Public
 * chrome (Navbar/Footer) never renders inside app routes, and the
 * profile menu carries only Profile + Sign out.
 *
 * Canonical roles: renter / owner / systemAdmin. Legacy tenant /
 * admin / superAdmin docs normalize here (and at the user-read
 * boundary) until scripts/migrate-roles.mjs renames them.
 */
export type JourneyRole = UserRole;

export function normalizeJourneyRole(role: string | undefined): JourneyRole | null {
  if (!role) return null;
  return normalizeUserRole(role);
}

export const ROLE_LABEL: Record<JourneyRole, string> = ROLE_LABELS;

/** Where "Open app" / brand / post-login landing goes, per role.
 *  /admin and /super-admin remain as route aliases for bookmarks. */
export const ROLE_HOME: Record<JourneyRole, string> = {
  renter: '/my-rent',
  owner: '/dashboard',
  systemAdmin: '/system-admin',
};

/** The one marketplace entry, identical in public and app menus. */
export const BROWSE_HOMES = { id: 'browse', labelKey: 'browseHomes', to: '/' } as const;

/** Public header/footer menu, in order. Navbar adds icons by id. */
export const PUBLIC_NAV = [
  BROWSE_HOMES,
  { id: 'owners', labelKey: 'forOwners', to: '/partnership' },
  { id: 'pricing', labelKey: 'pgPricing', to: '/pricing' },
  { id: 'work', labelKey: 'careers', to: '/work' },
  { id: 'help', labelKey: 'pgHelp', to: '/help' },
] as const;

/** Routes that live inside the app shell — no marketplace top bar/footer. */
export const APP_ROUTE_PREFIXES = [
  '/dashboard', '/my-rent', '/my-property', '/admin', '/super-admin',
  '/system-admin', '/messages', '/maintenance', '/analytics',
  '/tenant-analytics', '/renter-analytics', '/settings', '/reports',
  '/owner',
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
export function journeyNav(role: JourneyRole, t: Translate): ShellNavItem[] {
  switch (role) {
    case 'owner':
      return [
        { id: 'overview', label: t('overview'), icon: icon(HomeIcon) },
        { id: 'inventory', label: t('properties'), icon: icon(HomeIcon) },
        { id: 'finance', label: t('money'), icon: icon(WalletIcon) },
        { id: 'leases', label: t('leases'), icon: icon(FileTextIcon) },
        { id: 'maintenance', label: t('maintenance'), icon: icon(ToolsIcon) },
        { id: 'messages', label: t('messages'), icon: icon(MessagesIcon) },
        { id: 'analytics', label: t('analytics'), icon: icon(AnalyticsIcon) },
        { id: BROWSE_HOMES.id, label: t(BROWSE_HOMES.labelKey), icon: icon(HomeIcon) },
        { id: 'settings', label: t('settings'), icon: icon(SettingsIcon) },
      ];
    case 'renter':
      return [
        { id: 'overview', label: t('myHome'), icon: icon(HomeIcon) },
        { id: 'payments', label: t('payRent'), icon: icon(WalletIcon) },
        { id: 'maintenance', label: t('repair'), icon: icon(ToolsIcon) },
        { id: 'messages', label: t('messages'), icon: icon(MessagesIcon) },
        { id: 'lease', label: t('lease'), icon: icon(FileTextIcon) },
        { id: 'renter-analytics', label: t('analytics'), icon: icon(AnalyticsIcon) },
        { id: BROWSE_HOMES.id, label: t(BROWSE_HOMES.labelKey), icon: icon(HomeIcon) },
        { id: 'settings', label: t('settings'), icon: icon(SettingsIcon) },
      ];
    case 'systemAdmin':
      // One system-admin journey: queues first (Moderation, Payment
      // reviews), then Properties, Users, Compliance, Health.
      return [
        { id: 'overview', label: t('overview'), icon: icon(TrendingUpIcon) },
        { id: 'moderation', label: t('moderation'), icon: icon(ShieldCheckIcon) },
        { id: 'payments', label: t('paymentReviews'), icon: icon(AlertCircleIcon) },
        { id: 'properties', label: t('properties'), icon: icon(HomeIcon) },
        { id: 'users', label: t('users'), icon: icon(UsersIcon) },
        { id: 'compliance', label: t('compliance'), icon: icon(CheckCircleIcon) },
        { id: 'system', label: t('health'), icon: icon(AlertCircleIcon) },
        { id: 'reports', label: t('reports'), icon: icon(AnalyticsIcon) },
        { id: BROWSE_HOMES.id, label: t(BROWSE_HOMES.labelKey), icon: icon(HomeIcon) },
        { id: 'settings', label: t('settings'), icon: icon(SettingsIcon) },
      ];
  }
}

/** Standalone-route destinations shared by shells and RoleAppShell. */
const ROUTE_IDS: Record<string, string> = {
  messages: '/messages',
  analytics: '/analytics',
  'renter-analytics': '/renter-analytics',
  settings: '/settings',
  reports: '/reports',
  [BROWSE_HOMES.id]: BROWSE_HOMES.to,
};

/**
 * Resolve a nav id to navigation. In-shell views keep ?view= deep links
 * (back button works); standalone pages keep their existing routes so no
 * bookmark breaks.
 */
export function navigateJourney(
  navigate: ReturnType<typeof useNavigate>,
  role: JourneyRole,
  id: string,
  setView?: (view: string) => void,
): void {
  if (id === 'settings' && role === 'systemAdmin') {
    // Platform settings is the system-admin Settings view; personal
    // profile stays reachable from the profile menu.
    if (setView) { setView('settings'); return; }
    navigate('/system-admin?view=settings');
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
  const { t } = useLang();
  const navigate = useNavigate();
  const location = useLocation();
  const role = normalizeJourneyRole(userProfile?.role) ?? 'renter';
  // Maintenance is a shell view for owner/renter but a standalone page
  // route; highlight it either way.
  const activeId = location.pathname === '/maintenance' ? 'maintenance' : active;
  return (
    <AppShell
      title={title}
      roleLabel={t(role === 'systemAdmin' ? 'systemAdmin' : role)}
      userName={userProfile?.name}
      homePath={ROLE_HOME[role]}
      nav={journeyNav(role, t)}
      active={activeId}
      onNavigate={id => navigateJourney(navigate, role, id)}
      onLogout={async () => { await logoutUser(); navigate('/login'); }}
    >
      {children}
    </AppShell>
  );
};
