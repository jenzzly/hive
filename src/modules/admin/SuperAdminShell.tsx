import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import { journeyNav, navigateJourney, ROLE_HOME } from '../../components/JourneyNav';
import AdminNotificationsBanner from '../../components/AdminNotificationsBanner';
import { SuperAdminOverview } from './SuperAdminOverview';
import { GlobalPropertyGrid } from './GlobalPropertyGrid';
import { GlobalUserDirectory } from './GlobalUserDirectory';
import { SystemHealthView } from './SystemHealthView';
import { PlatformSettingsView } from './PlatformSettingsView';
import { useAuth } from '../../contexts/AuthContext';
import { logoutUser } from '../../services/authService';

const VIEWS = ['overview', 'admins', 'properties', 'users', 'system', 'settings'] as const;
type View = typeof VIEWS[number];
const TITLES: Record<View, string> = {
  overview: 'Overview', admins: 'Admins', properties: 'Properties',
  users: 'Users', system: 'Health', settings: 'Settings',
};

/** System-admin journey: Overview -> Moderation -> Payment reviews
 *  (queues in admin shell, linked directly) -> Properties -> Users ->
 *  Health -> Reports -> Settings. The old "Admin center" hop and the
 *  duplicate Admins/Users split are gone from nav; ?view=admins still
 *  deep-links for existing bookmarks. */
export const SuperAdminShell: React.FC = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('view') as View | null;
  const view: View = raw && VIEWS.includes(raw) ? raw : 'overview';

  return (
    <AppShell
      title={TITLES[view]}
      roleLabel="System admin"
      userName={userProfile?.name}
      homePath={ROLE_HOME.systemAdmin}
      active={view}
      nav={journeyNav('systemAdmin')}
      onNavigate={id => navigateJourney(navigate, 'systemAdmin', id, v => setParams({ view: v }))}
      onLogout={async () => { await logoutUser(); navigate('/login'); }}
    >
      <AdminNotificationsBanner />
      {view === 'overview' && <SuperAdminOverview />}
      {view === 'admins' && <GlobalUserDirectory initialRole="admin" />}
      {view === 'properties' && <GlobalPropertyGrid />}
      {view === 'users' && <GlobalUserDirectory initialRole="all" />}
      {view === 'system' && <SystemHealthView />}
      {view === 'settings' && <PlatformSettingsView />}
    </AppShell>
  );
};
