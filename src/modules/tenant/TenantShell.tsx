import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import { journeyNav, navigateJourney, ROLE_HOME } from '../../components/JourneyNav';
import { TenantOverview } from './OverviewView';
import { PaymentsView } from './PaymentsView';
import { MaintenanceView } from './MaintenanceView';
import { LeaseView } from './LeaseView';
import { useAuth } from '../../contexts/AuthContext';
import { useLang, type TranslationKey } from '../../contexts/LanguageContext';
import { logoutUser } from '../../services/authService';

const VIEWS = ['overview', 'payments', 'maintenance', 'lease'] as const;
type View = typeof VIEWS[number];
const TITLES: Record<View, TranslationKey> = {
  overview: 'myHome', payments: 'payRent', maintenance: 'repair', lease: 'lease',
};

/** Renter journey, tiny by design: My home (due) -> Pay rent -> Repair
 *  -> Messages -> Lease. Browse/Settings live under More on mobile. */
export const TenantShell: React.FC = () => {
  const { userProfile } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('view') as View | null;
  const view: View = raw && VIEWS.includes(raw) ? raw : 'overview';

  return (
    <AppShell
      title={t(TITLES[view])}
      roleLabel={t('renter')}
      userName={userProfile?.name}
      homePath={ROLE_HOME.renter}
      active={view}
      nav={journeyNav('renter', t)}
      onNavigate={id => navigateJourney(navigate, 'renter', id, v => setParams({ view: v }))}
      onLogout={async () => { await logoutUser(); navigate('/login'); }}
      primaryAction={view === 'overview'
        ? { label: t('payRent'), onClick: () => setParams({ view: 'payments' }) }
        : undefined}
    >
      {view === 'overview' && <TenantOverview />}
      {view === 'payments' && <PaymentsView />}
      {view === 'maintenance' && <MaintenanceView />}
      {view === 'lease' && <LeaseView />}
    </AppShell>
  );
};

/** Canonical-name alias (role is renter; file rename is later cleanup). */
export { TenantShell as RenterShell };
