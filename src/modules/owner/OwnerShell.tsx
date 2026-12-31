import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import { journeyNav, navigateJourney, ROLE_HOME } from '../../components/JourneyNav';
import { OverviewView } from './OverviewView';
import { InventoryView } from './InventoryView';
import { LeasesView } from './LeasesView';
import { FinanceView } from './FinanceView';
import { MaintenanceView } from './MaintenanceView';
import { useAuth } from '../../contexts/AuthContext';
import { logoutUser } from '../../services/authService';

const VIEWS = ['overview', 'inventory', 'leases', 'finance', 'maintenance'] as const;
type View = typeof VIEWS[number];
const TITLES: Record<View, string> = {
  overview: 'Overview', inventory: 'Properties', leases: 'Leases',
  finance: 'Money · Rent roll', maintenance: 'Maintenance',
};

/** Owner journey: exceptions (Overview) -> Properties -> Money -> Leases
 *  -> Maintenance -> Messages -> Analytics -> Settings. One menu only;
 *  ?view= deep links preserved. */
export const OwnerShell: React.FC = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('view') as View | null;
  const view: View = raw && VIEWS.includes(raw) ? raw : 'overview';

  return (
    <AppShell
      title={TITLES[view]}
      roleLabel="Owner"
      userName={userProfile?.name}
      homePath={ROLE_HOME.owner}
      active={view}
      nav={journeyNav('owner')}
      onNavigate={id => navigateJourney(navigate, 'owner', id, v => setParams({ view: v }))}
      onLogout={async () => { await logoutUser(); navigate('/login'); }}
      primaryAction={view === 'overview'
        ? { label: 'Add property', onClick: () => setParams({ view: 'inventory' }) }
        : undefined}
    >
      {view === 'overview' && <OverviewView />}
      {view === 'inventory' && <InventoryView />}
      {view === 'leases' && <LeasesView />}
      {view === 'finance' && <FinanceView />}
      {view === 'maintenance' && <MaintenanceView />}
    </AppShell>
  );
};
