import React, { useCallback, useEffect, useState } from 'react';
import { getOwnerContracts } from '../../services/contractService';
import type { Contract } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/format';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateViews';
import { useLang } from '../../contexts/LanguageContext';

interface Row {
  id: string; source: 'Contract' | 'Lease'; status: string;
  rent: number; deposit: number; currency: Contract['currency'];
  start: string; end: string; tenantId: string; documentUrl?: string;
}

/**
 * Leases from the canonical contracts collection. The legacy leases
 * collection has no live data and no rules match; reads were removed
 * (31 Dec 2026 rules fix) instead of opening a second collection.
 */
export const LeasesView: React.FC = () => {
  const { t } = useLang();
  const { userProfile } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');

  const load = useCallback(async () => {
    if (!userProfile?.id) return;
    setLoading(true); setError(null);
    try {
      const contracts = await getOwnerContracts(userProfile.id);
      setRows([
        ...contracts.map((c): Row => ({
          id: c.id, source: 'Contract', status: c.status, rent: c.rentAmount,
          deposit: c.depositAmount, currency: c.currency, start: c.startDate,
          end: c.endDate, tenantId: c.tenantId, documentUrl: c.contractDocumentURL,
        })),
      ]);
    } catch (err) {
      console.error(err);
      setError('Leases could not be loaded.');
    } finally { setLoading(false); }
  }, [userProfile?.id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState label={t('loadingLeases')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const filtered = filter === 'all' ? rows : rows.filter(r => r.status === filter);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="tv-actions" role="group" aria-label={t('filterByStatus')}>
        {['all', 'active', 'on_notice', 'expired', 'draft'].map(s => (
          <button key={s} type="button" className={`btn ${filter === s ? 'btn-primary' : 'btn-ghost'} btn-sm`}
            aria-pressed={filter === s} onClick={() => setFilter(s)}>
            {s === 'all' ? 'All' : s.replace('_', ' ')}
          </button>
        ))}
      </div>
      {filtered.length === 0 ? (
        <EmptyState title={t('noLeasesCategory')} message="Contracts and leases for your properties will appear here." />
      ) : (
        <div className="tv-card" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead><tr><th>Record</th><th>Status</th><th>Rent</th><th>Dates</th><th>Agreement</th></tr></thead>
            <tbody>
              {filtered.map(r => (
                <tr key={`${r.source}-${r.id}`}>
                  <td style={{ padding: '12px 8px' }}><strong>{r.source}</strong><br /><small>Renter {r.tenantId}</small></td>
                  <td style={{ padding: '12px 8px', textTransform: 'capitalize' }}>{r.status.replace('_', ' ')}</td>
                  <td style={{ padding: '12px 8px' }}>{formatCurrency(r.rent, r.currency)}<br /><small>Deposit {formatCurrency(r.deposit, r.currency)}</small></td>
                  <td style={{ padding: '12px 8px' }}>{r.start} → {r.end}</td>
                  <td style={{ padding: '12px 8px' }}>
                    {r.documentUrl
                      ? <a href={r.documentUrl} target="_blank" rel="noreferrer">View agreement</a>
                      : <span style={{ color: 'var(--text-secondary)' }}>No file attached</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
