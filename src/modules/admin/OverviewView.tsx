import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { countDocs, countWhere } from '../../services/aggregates';
import { LoadingState, ErrorState, StatCard } from '../../components/StateViews';
import { useLang } from '../../contexts/LanguageContext';

/**
 * Real admin insights (server-side counts). Replaces hardcoded mock
 * numbers (RWF 45.2M / 1,240 users / 84 properties / fake queue & alerts).
 */
export const AdminOverview: React.FC = () => {
  const { t } = useLang();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<null | {
    users: number; properties: number; available: number;
    pendingPayments: number; newRegistrations: number;
  }>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [users, properties, available, pendingPayments, newRegistrations] = await Promise.all([
        countDocs('users'),
        countDocs('properties'),
        countWhere('properties', 'status', 'available'),
        countWhere('rentPayments', 'status', 'pending'),
        countWhere('adminNotifications', 'read', false),
      ]);
      setStats({ users, properties, available, pendingPayments, newRegistrations });
    } catch (err) {
      console.error(err);
      setError('Platform insights could not be loaded.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState label="Loading insights…" />;
  if (error || !stats) return <ErrorState message={error || 'No data.'} onRetry={load} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="tv-stat-grid">
        <StatCard label="Users" value={stats.users.toLocaleString()} />
        <StatCard label="Properties" value={stats.properties.toLocaleString()} hint={`${stats.available} listed as available`} />
        <StatCard label="Payments to verify" value={stats.pendingPayments.toLocaleString()} />
        <StatCard label="New registrations" value={stats.newRegistrations.toLocaleString()} hint="Unread admin notifications" />
      </div>
      <div className="tv-actions">
        <button type="button" className="btn btn-primary" onClick={() => navigate('/admin?view=moderation')}>Moderate listings</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/admin?view=payments')}>Review payments</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/admin?view=compliance')}>{t('ebmCompliance')}</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/admin?view=users')}>Users</button>
      </div>
    </div>
  );
};
