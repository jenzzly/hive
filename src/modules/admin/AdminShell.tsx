import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import { journeyNav, navigateJourney, ROLE_HOME } from '../../components/JourneyNav';
import AdminNotificationsBanner from '../../components/AdminNotificationsBanner';
import { AdminOverview } from './OverviewView';
import { ModerationView } from './ModerationView';
import { ComplianceView } from './ComplianceView';
import { AdminUsersView } from './UsersView';
import { PaymentReviewsView } from './PaymentReviewsView';
import { useAuth } from '../../contexts/AuthContext';
import { logoutUser } from '../../services/authService';

const VIEWS = ['overview', 'moderation', 'users', 'payments', 'compliance'] as const;
type View = typeof VIEWS[number];
const TITLES: Record<View, string> = {
  overview: 'Overview', moderation: 'Moderation', users: 'Users',
  payments: 'Payment reviews', compliance: 'Compliance',
};

/** Admin journey: queues first (Moderation, Payment reviews), then
 *  Users, Compliance, Reports, Settings. Labels match system admin. */
export const AdminShell: React.FC = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('view') as View | null;
  const view: View = raw && VIEWS.includes(raw) ? raw : 'overview';

  return (
    <AppShell
      title={TITLES[view]}
      roleLabel="Admin"
      userName={userProfile?.name}
      homePath={ROLE_HOME.admin}
      active={view}
      nav={journeyNav('admin')}
      onNavigate={id => navigateJourney(navigate, 'admin', id, v => setParams({ view: v }))}
      onLogout={async () => { await logoutUser(); navigate('/login'); }}
    >
      <AdminNotificationsBanner />
      {view === 'overview' && <AdminOverview />}
      {view === 'moderation' && <ModerationView />}
      {view === 'users' && <AdminUsersView />}
      {view === 'payments' && <PaymentReviewsView />}
      {view === 'compliance' && <ComplianceView />}
    </AppShell>
  );
};
