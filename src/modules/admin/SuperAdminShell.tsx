import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import AdminNotificationsBanner from '../../components/AdminNotificationsBanner';
import { SuperAdminOverview } from './SuperAdminOverview';
import { GlobalPropertyGrid } from './GlobalPropertyGrid';
import { GlobalUserDirectory } from './GlobalUserDirectory';
import { SystemHealthView } from './SystemHealthView';
import { PlatformSettingsView } from './PlatformSettingsView';
import { TrendingUpIcon, ShieldCheckIcon, HomeIcon, UsersIcon, AlertCircleIcon, SettingsIcon, AnalyticsIcon } from '../../components/Icons';
import { useAuth } from '../../contexts/AuthContext';
import { logoutUser } from '../../services/authService';

const VIEWS = ['overview', 'admins', 'properties', 'users', 'system', 'settings'] as const;
type View = typeof VIEWS[number];
const TITLES: Record<View, string> = {
  overview: 'Platform overview', admins: 'Admins', properties: 'All properties',
  users: 'All users', system: 'System health', settings: 'Platform settings',
};

export const SuperAdminShell: React.FC = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('view') as View | null;
  const view: View = raw && VIEWS.includes(raw) ? raw : 'overview';

  const go = (id: string) => {
    if (id === 'reports') return navigate('/reports');
    if (id === 'admin') return navigate('/admin');
    setParams({ view: id });
  };

  return (
    <AppShell
      title={TITLES[view]}
      roleLabel="System admin"
      userName={userProfile?.name}
      active={view}
      onNavigate={go}
      onLogout={async () => { await logoutUser(); navigate('/login'); }}
      nav={[
        { id: 'overview', label: 'Overview', icon: <TrendingUpIcon size={18} /> },
        { id: 'properties', label: 'Properties', icon: <HomeIcon size={18} /> },
        { id: 'users', label: 'Users', icon: <UsersIcon size={18} /> },
        { id: 'admins', label: 'Admins', icon: <ShieldCheckIcon size={18} /> },
        { id: 'system', label: 'Health', icon: <AlertCircleIcon size={18} /> },
        { id: 'settings', label: 'Settings', icon: <SettingsIcon size={18} /> },
        { id: 'admin', label: 'Admin center', icon: <ShieldCheckIcon size={18} /> },
        { id: 'reports', label: 'Reports', icon: <AnalyticsIcon size={18} /> },
      ]}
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
