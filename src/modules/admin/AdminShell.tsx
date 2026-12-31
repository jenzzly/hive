import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import AdminNotificationsBanner from '../../components/AdminNotificationsBanner';
import { AdminOverview } from './OverviewView';
import { ModerationView } from './ModerationView';
import { ComplianceView } from './ComplianceView';
import { AdminUsersView } from './UsersView';
import { PaymentReviewsView } from './PaymentReviewsView';
import { HomeIcon, UsersIcon, AlertCircleIcon, CheckCircleIcon, SettingsIcon, AnalyticsIcon } from '../../components/Icons';
import { useAuth } from '../../contexts/AuthContext';
import { logoutUser } from '../../services/authService';

const VIEWS = ['overview', 'moderation', 'users', 'payments', 'compliance'] as const;
type View = typeof VIEWS[number];
const TITLES: Record<View, string> = {
  overview: 'Insights', moderation: 'Moderation', users: 'Users',
  payments: 'Payment reviews', compliance: 'Compliance (EBM)',
};

export const AdminShell: React.FC = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('view') as View | null;
  const view: View = raw && VIEWS.includes(raw) ? raw : 'overview';

  const go = (id: string) => {
    if (id === 'reports') return navigate('/reports');
    if (id === 'settings') return navigate('/settings');
    setParams({ view: id });
  };

  return (
    <AppShell
      title={TITLES[view]}
      roleLabel="Admin"
      userName={userProfile?.name}
      active={view}
      onNavigate={go}
      onLogout={async () => { await logoutUser(); navigate('/login'); }}
      nav={[
        { id: 'overview', label: 'Insights', icon: <HomeIcon size={18} /> },
        { id: 'moderation', label: 'Moderation', icon: <HomeIcon size={18} /> },
        { id: 'users', label: 'Users', icon: <UsersIcon size={18} /> },
        { id: 'payments', label: 'Payments', icon: <AlertCircleIcon size={18} /> },
        { id: 'compliance', label: 'EBM', icon: <CheckCircleIcon size={18} /> },
        { id: 'reports', label: 'Reports', icon: <AnalyticsIcon size={18} /> },
        { id: 'settings', label: 'My settings', icon: <SettingsIcon size={18} /> },
      ]}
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
