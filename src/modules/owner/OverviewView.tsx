import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLang } from '../../contexts/LanguageContext';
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
  const { t, language, formatNumber } = useLang();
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
      setError(t('portfolioLoadError'));
    } finally { setLoading(false); }
  }, [userProfile?.id, t]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState label={t('loadingPortfolio')} />;
  if (error || !stats) return <ErrorState message={error || t('noData')} onRetry={load} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h2>{t('helloName', { name: userProfile?.name?.split(' ')[0] || t('there') })}</h2>
        <p style={{ color: 'var(--text-secondary)' }}>{t('portfolioGlance')}</p>
      </div>

      {stats.properties === 0 ? (
        <EmptyState
          title={t('noPropertiesYet')}
          message={t('addFirstProperty')}
          actionLabel={t('addAProperty')}
          onAction={() => navigate('/dashboard?view=inventory')}
        />
      ) : (
        <div className="tv-stat-grid">
          <StatCard label={t('properties')} value={formatNumber(stats.properties)} hint={t('occupiedCount', { count: stats.occupied })} />
          <StatCard label={t('activeContracts')} value={formatNumber(stats.activeContracts)} />
          <StatCard
            label={t('verifiedRentCollected')}
            value={formatCurrency(stats.verifiedRwf, 'RWF', language)}
            hint={stats.verifiedUsd > 0 ? t('plusAmount', { amount: formatCurrency(stats.verifiedUsd, 'USD', language) }) : t('allTimeVerified')}
          />
          <StatCard label={t('paymentsToVerify')} value={formatNumber(stats.pendingPayments)} hint={t('awaitingApproval')} />
          <StatCard label={t('openRepairs')} value={formatNumber(stats.openRepairs)} />
        </div>
      )}

      <div className="tv-actions">
        <button type="button" className="btn btn-primary" onClick={() => navigate('/dashboard?view=inventory')}>{t('manageProperties')}</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/dashboard?view=finance')}>{t('verifyPayments')}</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/dashboard?view=maintenance')}>{t('maintenance')}</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/messages')}>{t('messages')}</button>
      </div>
    </div>
  );
};
