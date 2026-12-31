import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import { OverviewView } from './OverviewView';
import { InventoryView } from './InventoryView';
import { LeasesView } from './LeasesView';
import { FinanceView } from './FinanceView';
import { MaintenanceView } from './MaintenanceView';
import { HomeIcon, FileTextIcon, WalletIcon, ToolsIcon, MessagesIcon, SettingsIcon, AnalyticsIcon } from '../../components/Icons';
import { useAuth } from '../../contexts/AuthContext';
import { logoutUser } from '../../services/authService';

const VIEWS = ['overview', 'inventory', 'leases', 'finance', 'maintenance'] as const;
type View = typeof VIEWS[number];
const TITLES: Record<View, string> = {
  overview: 'Overview', inventory: 'My properties', leases: 'Leases & contracts',
  finance: 'Money · Rent roll', maintenance: 'Maintenance',
};

export const OwnerShell: React.FC = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('view') as View | null;
  const view: View = raw && VIEWS.includes(raw) ? raw : 'overview';

  const go = (id: string) => {
    if (id === 'messages') return navigate('/messages');
    if (id === 'analytics') return navigate('/analytics');
    if (id === 'settings') return navigate('/settings');
    setParams({ view: id });
  };

  return (
    <AppShell
      title={TITLES[view]}
      roleLabel="Owner"
      userName={userProfile?.name}
      active={view}
      onNavigate={go}
      onLogout={async () => { await logoutUser(); navigate('/login'); }}
      nav={[
        { id: 'overview', label: 'Overview', icon: <HomeIcon size={18} /> },
        { id: 'inventory', label: 'Properties', icon: <HomeIcon size={18} /> },
        { id: 'finance', label: 'Money', icon: <WalletIcon size={18} /> },
        { id: 'leases', label: 'Leases', icon: <FileTextIcon size={18} /> },
        { id: 'maintenance', label: 'Maintenance', icon: <ToolsIcon size={18} /> },
        { id: 'messages', label: 'Messages', icon: <MessagesIcon size={18} /> },
        { id: 'analytics', label: 'Analytics', icon: <AnalyticsIcon size={18} /> },
        { id: 'settings', label: 'Settings', icon: <SettingsIcon size={18} /> },
      ]}
    >
      {view === 'overview' && <OverviewView />}
      {view === 'inventory' && <InventoryView />}
      {view === 'leases' && <LeasesView />}
      {view === 'finance' && <FinanceView />}
      {view === 'maintenance' && <MaintenanceView />}
    </AppShell>
  );
};
