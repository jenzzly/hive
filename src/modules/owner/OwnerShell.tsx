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
import { useLang, type TranslationKey } from '../../contexts/LanguageContext';
import { logoutUser } from '../../services/authService';

const VIEWS = ['overview', 'inventory', 'leases', 'finance', 'maintenance'] as const;
type View = typeof VIEWS[number];
const TITLES: Record<View, TranslationKey> = {
  overview: 'overview', inventory: 'properties', leases: 'leases',
  finance: 'moneyRentRoll', maintenance: 'maintenance',
};

/** Owner journey: exceptions (Overview) -> Properties -> Money -> Leases
 *  -> Maintenance -> Messages -> Analytics -> Settings. One menu only;
 *  ?view= deep links preserved. */
export const OwnerShell: React.FC = () => {
  const { userProfile } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('view') as View | null;
  const view: View = raw && VIEWS.includes(raw) ? raw : 'overview';

  return (
    <AppShell
      title={t(TITLES[view])}
      roleLabel={t('owner')}
      userName={userProfile?.name}
      homePath={ROLE_HOME.owner}
      active={view}
      nav={journeyNav('owner', t)}
      onNavigate={id => navigateJourney(navigate, 'owner', id, v => setParams({ view: v }))}
      onLogout={async () => { await logoutUser(); navigate('/login'); }}
      primaryAction={view === 'overview'
        ? { label: t('addProperty'), onClick: () => setParams({ view: 'inventory' }) }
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
