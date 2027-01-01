import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { countDocs, countWhere, verifiedRentTotal } from '../../services/aggregates';
import { formatCurrency } from '../../utils/format';
import { LoadingState, ErrorState, StatCard } from '../../components/StateViews';

/**
 * Real system-admin overview (server-side counts/sums, split by currency).
 * Replaces hardcoded mock GMV/users/properties/alerts and the dead
 * "Export Global PDF" button (real export lives on /reports).
 */
export const SuperAdminOverview: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<null | {
    users: number; properties: number; admins: number;
    pendingPayments: number; verifiedRwf: number; verifiedUsd: number;
  }>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      // Count canonical + legacy spellings until the role migration
      // renames admin/superAdmin docs to systemAdmin.
      const [users, properties, adminCount, superCount, systemCount, pendingPayments, verifiedRwf, verifiedUsd] =
        await Promise.all([
          countDocs('users'),
          countDocs('properties'),
          countWhere('users', 'role', 'admin'),
          countWhere('users', 'role', 'superAdmin'),
          countWhere('users', 'role', 'systemAdmin'),
          countWhere('rentPayments', 'status', 'pending'),
          verifiedRentTotal('RWF'),
          verifiedRentTotal('USD'),
        ]);
      setStats({
        users, properties, admins: adminCount + superCount + systemCount,
        pendingPayments, verifiedRwf, verifiedUsd,
      });
    } catch (err) {
      console.error(err);
      setError('Platform overview could not be loaded.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState label="Loading platform overview…" />;
  if (error || !stats) return <ErrorState message={error || 'No data.'} onRetry={load} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="tv-stat-grid">
        <StatCard label="Users" value={stats.users.toLocaleString()} hint={`${stats.admins} system admin accounts`} />
        <StatCard label="Properties" value={stats.properties.toLocaleString()} />
        <StatCard
          label="Verified rent (RWF)"
          value={formatCurrency(stats.verifiedRwf, 'RWF')}
          hint={stats.verifiedUsd > 0 ? `Plus ${formatCurrency(stats.verifiedUsd, 'USD')}` : 'All time, verified only'}
        />
        <StatCard label="Payments to verify" value={stats.pendingPayments.toLocaleString()} />
      </div>
      <div className="tv-actions">
        <button type="button" className="btn btn-primary" onClick={() => navigate('/reports')}>Reports & PDF export</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/system-admin?view=properties')}>All properties</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/system-admin?view=users')}>All users</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/system-admin?view=settings')}>Platform settings</button>
      </div>
    </div>
  );
};
