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
import { ModerationView } from './ModerationView';
import { ComplianceView } from './ComplianceView';
import { PaymentReviewsView } from './PaymentReviewsView';
import { useAuth } from '../../contexts/AuthContext';
import { useLang, type TranslationKey } from '../../contexts/LanguageContext';
import { logoutUser } from '../../services/authService';

const VIEWS = ['overview', 'moderation', 'payments', 'admins', 'properties', 'users', 'compliance', 'system', 'settings'] as const;
type View = typeof VIEWS[number];
const TITLES: Record<View, TranslationKey> = {
  overview: 'overview', moderation: 'moderation',
  payments: 'paymentReviews', admins: 'systemAdmins',
  properties: 'properties', users: 'users', compliance: 'compliance',
  system: 'health', settings: 'settings',
};

/** The one system-admin area (canonical role systemAdmin; legacy
 *  admin/superAdmin docs normalize into it). Overview -> Moderation
 *  -> Payment reviews -> Properties -> Users -> Compliance -> Health
 *  -> Reports -> Settings. /admin and /super-admin render this same
 *  shell as bookmark aliases; ?view=admins still deep-links. */
export const SuperAdminShell: React.FC = () => {
  const { userProfile } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('view') as View | null;
  const view: View = raw && VIEWS.includes(raw) ? raw : 'overview';

  return (
    <AppShell
      title={t(TITLES[view])}
      roleLabel={t('systemAdmin')}
      userName={userProfile?.name}
      homePath={ROLE_HOME.systemAdmin}
      active={view}
      nav={journeyNav('systemAdmin', t)}
      onNavigate={id => navigateJourney(navigate, 'systemAdmin', id, v => setParams({ view: v }))}
      onLogout={async () => { await logoutUser(); navigate('/login'); }}
    >
      <AdminNotificationsBanner />
      {view === 'overview' && <SuperAdminOverview />}
      {view === 'moderation' && <ModerationView />}
      {view === 'payments' && <PaymentReviewsView />}
      {view === 'admins' && <GlobalUserDirectory initialRole="systemAdmin" />}
      {view === 'properties' && <GlobalPropertyGrid />}
      {view === 'users' && <GlobalUserDirectory initialRole="all" />}
      {view === 'compliance' && <ComplianceView />}
      {view === 'system' && <SystemHealthView />}
      {view === 'settings' && <PlatformSettingsView />}
    </AppShell>
  );
};
