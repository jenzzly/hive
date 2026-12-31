import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getOwnerProperties } from '../../services/propertyService';
import { getOwnerContracts } from '../../services/contractService';
import { getOwnerPayments } from '../../services/paymentService';
import { getOwnerRequests } from '../../services/maintenanceService';
import { formatCurrency } from '../../utils/format';
import { LoadingState, ErrorState, EmptyState, StatCard } from '../../components/StateViews';

/**
 * Real owner overview. Replaces hardcoded mock stats (24 leases /
 * 1,250,000 RWF / 48 units / fake activity feed) shown to every owner.
 */
export const OverviewView: React.FC = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<null | {
    properties: number; occupied: number; activeContracts: number;
    pendingPayments: number; verifiedRwf: number; verifiedUsd: number; openRepairs: number;
  }>(null);

  const load = useCallback(async () => {
    if (!userProfile?.id) return;
    setLoading(true); setError(null);
    try {
      const [properties, contracts, payments] = await Promise.all([
        getOwnerProperties(userProfile.id),
        getOwnerContracts(userProfile.id),
        getOwnerPayments(userProfile.id),
      ]);
      // getOwnerRequests uses an 'in' query (max 30 ids per chunk).
      const ids = properties.map(p => p.id);
      const chunks: string[][] = [];
      for (let i = 0; i < ids.length; i += 30) chunks.push(ids.slice(i, i + 30));
      const requests = (await Promise.all(chunks.map(c => getOwnerRequests(c)))).flat();
      const verified = payments.filter(p => p.status === 'verified');
      setStats({
        properties: properties.length,
        occupied: properties.filter(p => p.status === 'occupied').length,
        activeContracts: contracts.filter(c => c.status === 'active').length,
        pendingPayments: payments.filter(p => p.status === 'pending').length,
        verifiedRwf: verified.filter(p => p.currency === 'RWF').reduce((a, p) => a + p.amount, 0),
        verifiedUsd: verified.filter(p => p.currency === 'USD').reduce((a, p) => a + p.amount, 0),
        openRepairs: requests.filter(r => r.status === 'open' || r.status === 'in_progress').length,
      });
    } catch (err) {
      console.error(err);
      setError('Your portfolio summary could not be loaded.');
    } finally { setLoading(false); }
  }, [userProfile?.id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState label="Loading your portfolio…" />;
  if (error || !stats) return <ErrorState message={error || 'No data.'} onRetry={load} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h2>Hello, {userProfile?.name?.split(' ')[0] || 'there'}</h2>
        <p style={{ color: 'var(--text-secondary)' }}>Your properties, rent and repairs at a glance.</p>
      </div>

      {stats.properties === 0 ? (
        <EmptyState
          title="No properties yet"
          message="Add your first property to start receiving renters."
          actionLabel="Add a property"
          onAction={() => navigate('/dashboard?view=inventory')}
        />
      ) : (
        <div className="tv-stat-grid">
          <StatCard label="Properties" value={String(stats.properties)} hint={`${stats.occupied} occupied`} />
          <StatCard label="Active contracts" value={String(stats.activeContracts)} />
          <StatCard
            label="Verified rent collected"
            value={formatCurrency(stats.verifiedRwf, 'RWF')}
            hint={stats.verifiedUsd > 0 ? `Plus ${formatCurrency(stats.verifiedUsd, 'USD')}` : 'All time, verified only'}
          />
          <StatCard label="Payments to verify" value={String(stats.pendingPayments)} hint="Awaiting your approval" />
          <StatCard label="Open repairs" value={String(stats.openRepairs)} />
        </div>
      )}

      <div className="tv-actions">
        <button type="button" className="btn btn-primary" onClick={() => navigate('/dashboard?view=inventory')}>Manage properties</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/dashboard?view=finance')}>Verify payments</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/dashboard?view=maintenance')}>Maintenance</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/messages')}>Messages</button>
      </div>
    </div>
  );
};
