import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import { TenantOverview } from './OverviewView';
import { PaymentsView } from './PaymentsView';
import { MaintenanceView } from './MaintenanceView';
import { LeaseView } from './LeaseView';
import { HomeIcon, WalletIcon, ToolsIcon, FileTextIcon, MessagesIcon, SettingsIcon } from '../../components/Icons';
import { useAuth } from '../../contexts/AuthContext';
import { logoutUser } from '../../services/authService';

const VIEWS = ['overview', 'payments', 'maintenance', 'lease'] as const;
type View = typeof VIEWS[number];
const TITLES: Record<View, string> = {
  overview: 'My home', payments: 'Rent & payments', maintenance: 'Maintenance', lease: 'My lease',
};

export const TenantShell: React.FC = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('view') as View | null;
  const view: View = raw && VIEWS.includes(raw) ? raw : 'overview';

  const go = (id: string) => {
    if (id === 'messages') return navigate('/messages');
    if (id === 'settings') return navigate('/settings');
    if (id === 'browse') return navigate('/');
    setParams({ view: id });
  };

  return (
    <AppShell
      title={TITLES[view]}
      roleLabel="Renter"
      userName={userProfile?.name}
      active={view}
      onNavigate={go}
      onLogout={async () => { await logoutUser(); navigate('/login'); }}
      nav={[
        { id: 'overview', label: 'My home', icon: <HomeIcon size={18} /> },
        { id: 'payments', label: 'Payments', icon: <WalletIcon size={18} /> },
        { id: 'maintenance', label: 'Repairs', icon: <ToolsIcon size={18} /> },
        { id: 'lease', label: 'My lease', icon: <FileTextIcon size={18} /> },
        { id: 'browse', label: 'Browse', icon: <HomeIcon size={18} /> },
        { id: 'messages', label: 'Messages', icon: <MessagesIcon size={18} /> },
        { id: 'settings', label: 'Settings', icon: <SettingsIcon size={18} /> },
      ]}
    >
      {view === 'overview' && <TenantOverview />}
      {view === 'payments' && <PaymentsView />}
      {view === 'maintenance' && <MaintenanceView />}
      {view === 'lease' && <LeaseView />}
    </AppShell>
  );
};
