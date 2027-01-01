import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLang } from '../../contexts/LanguageContext';
import { getTenantContracts } from '../../services/contractService';
import { getTenantPayments } from '../../services/paymentService';
import { getTenantRequests } from '../../services/maintenanceService';
import { formatCurrency } from '../../utils/format';
import { LoadingState, ErrorState, EmptyState, StatCard } from '../../components/StateViews';
import type { Contract, RentPayment } from '../../types';

/**
 * Real renter overview. Replaces the hardcoded mock (May 2026 / 450,000 RWF /
 * Unit 302) that every renter saw regardless of their actual lease.
 * Reads the canonical contracts collection (legacy leases reads removed
 * 31 Dec 2026: no live data, no rules match).
 */
export const TenantOverview: React.FC = () => {
  const { userProfile } = useAuth();
  const { t, language, formatDate } = useLang();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [contract, setContract] = useState<Contract | null>(null);
  const [latestPayment, setLatestPayment] = useState<RentPayment | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [openRepairs, setOpenRepairs] = useState(0);

  const load = useCallback(async () => {
    if (!userProfile?.id) return;
    setLoading(true); setError(null);
    try {
      const [contracts, payments, requests] = await Promise.all([
        getTenantContracts(userProfile.id),
        getTenantPayments(userProfile.id),
        getTenantRequests(userProfile.id),
      ]);
      setContract(contracts.find(c => c.status === 'active' || c.status === 'on_notice') ?? null);
      setLatestPayment(payments[0] ?? null);
      setPendingCount(payments.filter(p => p.status === 'pending').length);
      setOpenRepairs(requests.filter(r => r.status === 'open' || r.status === 'in_progress').length);
    } catch (err) {
      console.error(err);
      setError(t('homeSummaryLoadError'));
    } finally { setLoading(false); }
  }, [userProfile?.id, t]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState label={t('loadingYourHome')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const hasLease = !!contract;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h2>{t('welcomeHome', { name: userProfile?.name?.split(' ')[0] || t('there') })}</h2>
        <p style={{ color: 'var(--text-secondary)' }}>
          {hasLease ? t('leaseGlance')
            : latestPayment ? t('paymentHistoryNoLease')
            : t('noActiveLeaseYet')}
        </p>
      </div>

      {!hasLease && (
        <EmptyState
          title={t('noActiveLease')}
          message={latestPayment ? t('noLeaseHistoryKept') : t('noLeaseAssign')}
          actionLabel={t('browseProperties')}
          onAction={() => navigate('/')}
        />
      )}

      <div className="tv-stat-grid">
        <StatCard
          label={t('monthlyRent')}
          value={contract ? formatCurrency(contract.rentAmount, contract.currency, language) : '—'}
          hint={contract ? t('leaseEnds', { date: formatDate(contract.endDate) }) : t('noActiveLease')}
        />
        <StatCard
          label={t('latestPayment')}
          value={latestPayment ? formatCurrency(latestPayment.amount, latestPayment.currency, language) : '—'}
          hint={latestPayment ? `${latestPayment.month} · ${latestPayment.status}` : t('noPaymentsYet')}
        />
        <StatCard label={t('awaitingVerification')} value={String(pendingCount)} hint={t('awaitingVerificationHint')} />
        <StatCard label={t('openRepairs')} value={String(openRepairs)} hint={t('openRepairsHint')} />
      </div>

      <div className="tv-actions">
        <button type="button" className="btn btn-primary" disabled={!hasLease} aria-describedby={!hasLease ? 'tv-no-lease-helper' : undefined} onClick={() => navigate('/my-rent?view=payments')}>{t('submitRentPayment')}</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/maintenance')}>{t('requestRepair')}</button>
        <button type="button" className="btn btn-ghost" disabled={!hasLease} aria-describedby={!hasLease ? 'tv-no-lease-helper' : undefined} onClick={() => navigate('/my-rent?view=lease')}>{t('viewMyLease')}</button>
        {!hasLease && <p id="tv-no-lease-helper" style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', flexBasis: '100%' }}>{latestPayment ? t('noLeaseHelperHistory') : t('noLeaseHelper')}</p>}
        {latestPayment?.ebmUrl && (
          <a className="btn btn-ghost" href={latestPayment.ebmUrl} target="_blank" rel="noreferrer">{t('latestEbmReceipt')}</a>
        )}
      </div>
    </div>
  );
};
