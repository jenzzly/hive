import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getTenantContracts } from '../../services/contractService';
import { getTenantPayments } from '../../services/paymentService';
import { getTenantRequests } from '../../services/maintenanceService';
import { LeaseService } from '../../features/contracts/leaseService';
import { formatCurrency } from '../../utils/format';
import { LoadingState, ErrorState, EmptyState, StatCard } from '../../components/StateViews';
import type { Contract, RentPayment } from '../../types';

/**
 * Real renter overview. Replaces the hardcoded mock (May 2026 / 450,000 RWF /
 * Unit 302) that every renter saw regardless of their actual lease.
 * Reads both data models (contracts + leases) until they are unified.
 */
export const TenantOverview: React.FC = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [contract, setContract] = useState<Contract | null>(null);
  const [leaseEnd, setLeaseEnd] = useState<string | null>(null);
  const [latestPayment, setLatestPayment] = useState<RentPayment | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [openRepairs, setOpenRepairs] = useState(0);

  const load = useCallback(async () => {
    if (!userProfile?.id) return;
    setLoading(true); setError(null);
    try {
      const [contracts, payments, requests, leases] = await Promise.all([
        getTenantContracts(userProfile.id),
        getTenantPayments(userProfile.id),
        getTenantRequests(userProfile.id),
        // leases collection has no Firestore rule for renters yet (Phase 2);
        // a denial must not blank the whole overview.
        LeaseService.getLeases('tenantId', userProfile.id).catch(() => []),
      ]);
      setContract(contracts.find(c => c.status === 'active' || c.status === 'on_notice') ?? null);
      const lease = leases.find(l => String(l.status) === 'active' || String(l.status) === 'on_notice');
      setLeaseEnd(lease?.endDate ?? null);
      setLatestPayment(payments[0] ?? null);
      setPendingCount(payments.filter(p => p.status === 'pending').length);
      setOpenRepairs(requests.filter(r => r.status === 'open' || r.status === 'in_progress').length);
    } catch (err) {
      console.error(err);
      setError('Your home summary could not be loaded.');
    } finally { setLoading(false); }
  }, [userProfile?.id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState label="Loading your home…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const hasLease = !!contract || !!leaseEnd;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h2>Welcome home, {userProfile?.name?.split(' ')[0] || 'there'}</h2>
        <p style={{ color: 'var(--text-secondary)' }}>
          {hasLease ? 'Your lease, payments and repairs at a glance.'
            : latestPayment ? 'We found payment history, but no active lease is linked to your account yet — ask your owner to link your lease so rent actions unlock.'
            : 'You do not have an active lease yet.'}
        </p>
      </div>

      {!hasLease && (
        <EmptyState
          title="No active lease"
          message={latestPayment
            ? 'Your verified payment history below is kept. Once your owner links an active lease, submitting rent and viewing the lease will be enabled here.'
            : 'When an owner assigns you a home, your lease and rent will appear here.'}
          actionLabel="Browse properties"
          onAction={() => navigate('/')}
        />
      )}

      <div className="tv-stat-grid">
        <StatCard
          label="Monthly rent"
          value={contract ? formatCurrency(contract.rentAmount, contract.currency) : '—'}
          hint={contract ? `Lease ends ${contract.endDate}` : leaseEnd ? `Lease ends ${leaseEnd}` : 'No active lease'}
        />
        <StatCard
          label="Latest payment"
          value={latestPayment ? formatCurrency(latestPayment.amount, latestPayment.currency) : '—'}
          hint={latestPayment ? `${latestPayment.month} · ${latestPayment.status}` : 'No payments submitted yet'}
        />
        <StatCard label="Awaiting verification" value={String(pendingCount)} hint="Payments your owner has not verified yet" />
        <StatCard label="Open repairs" value={String(openRepairs)} hint="Maintenance requests in progress" />
      </div>

      <div className="tv-actions">
        <button type="button" className="btn btn-primary" disabled={!hasLease} aria-describedby={!hasLease ? 'tv-no-lease-helper' : undefined} onClick={() => navigate('/my-rent?view=payments')}>Submit rent payment</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/maintenance')}>Request a repair</button>
        <button type="button" className="btn btn-ghost" disabled={!hasLease} aria-describedby={!hasLease ? 'tv-no-lease-helper' : undefined} onClick={() => navigate('/my-rent?view=lease')}>View my lease</button>
        {!hasLease && <p id="tv-no-lease-helper" style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', flexBasis: '100%' }}>Submit rent and View my lease unlock once an active lease is linked{latestPayment ? '; your existing payment history stays visible above' : ''}.</p>}
        {latestPayment?.ebmUrl && (
          <a className="btn btn-ghost" href={latestPayment.ebmUrl} target="_blank" rel="noreferrer">Latest EBM receipt</a>
        )}
      </div>
    </div>
  );
};
