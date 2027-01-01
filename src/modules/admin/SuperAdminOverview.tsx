import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { countDocs, countWhere, verifiedRentTotal } from '../../services/aggregates';
import { formatCurrency } from '../../utils/format';
import { useLang } from '../../contexts/LanguageContext';
import { LoadingState, ErrorState, StatCard } from '../../components/StateViews';

/**
 * Real system-admin overview (server-side counts/sums, split by currency).
 * Replaces hardcoded mock GMV/users/properties/alerts and the dead
 * "Export Global PDF" button (real export lives on /reports).
 */
export const SuperAdminOverview: React.FC = () => {
  const navigate = useNavigate();
  const { t, language, formatNumber } = useLang();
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
      setError(t('platformLoadError'));
    } finally { setLoading(false); }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState label={t('loadingPlatformOverview')} />;
  if (error || !stats) return <ErrorState message={error || t('noData')} onRetry={load} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="tv-stat-grid">
        <StatCard label={t('users')} value={formatNumber(stats.users)} hint={t('systemAdminAccounts', { count: stats.admins })} />
        <StatCard label={t('properties')} value={formatNumber(stats.properties)} />
        <StatCard
          label={t('verifiedRentRwf')}
          value={formatCurrency(stats.verifiedRwf, 'RWF', language)}
          hint={stats.verifiedUsd > 0 ? t('plusAmount', { amount: formatCurrency(stats.verifiedUsd, 'USD', language) }) : t('allTimeVerified')}
        />
        <StatCard label={t('paymentsToVerify')} value={formatNumber(stats.pendingPayments)} />
      </div>
      <div className="tv-actions">
        <button type="button" className="btn btn-primary" onClick={() => navigate('/reports')}>{t('reportsPdfExport')}</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/system-admin?view=properties')}>{t('allProperties')}</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/system-admin?view=users')}>{t('allUsers')}</button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/system-admin?view=settings')}>{t('platformSettings')}</button>
      </div>
    </div>
  );
};
