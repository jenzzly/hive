import React, { useCallback, useEffect, useState } from 'react';
import { collection, query, where, limit, getDocs } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { getUserById } from '../../services/userService';
import type { RentPayment } from '../../types';
import { formatCurrency } from '../../utils/format';
import { LoadingState, ErrorState, EmptyState, StatCard } from '../../components/StateViews';
import { useToast } from '../../hooks/useToast';
import { useLang } from '../../contexts/LanguageContext';

/**
 * EBM compliance. Fixes: queried a non-existent 'payments' collection
 * (always empty), hardcoded 84% / 12 missing, and a dead Notify button.
 * Now reads rentPayments, computes the real rate, and Notify opens a
 * prefilled email to the owner. Bounded to 200 verified payments.
 */
export const ComplianceView: React.FC = () => {
  const { t } = useLang();
  const { show, ToastContainer } = useToast();
  const [payments, setPayments] = useState<RentPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const q = query(collection(db, 'rentPayments'), where('status', '==', 'verified'), limit(200));
      const snap = await getDocs(q);
      setPayments(snap.docs.map(d => ({ id: d.id, ...d.data() } as RentPayment)));
    } catch (err) {
      console.error(err);
      setError('Compliance data could not be loaded.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const notify = async (pay: RentPayment) => {
    try {
      const owner = await getUserById(pay.ownerId);
      if (!owner?.email) { show('Owner email not found for this payment.', 'error'); return; }
      const subject = encodeURIComponent('EBM receipt needed for a verified rent payment');
      const body = encodeURIComponent(
        `Hello ${owner.name || ''},\n\nA verified rent payment (${formatCurrency(pay.amount, pay.currency)}, ${pay.month}) ` +
        `on TerraViser still needs its EBM receipt. Please upload it from your Finance page.\n\nThank you.`,
      );
      window.location.href = `mailto:${owner.email}?subject=${subject}&body=${body}`;
    } catch (err: any) {
      show(err?.message || 'Could not look up the owner.', 'error');
    }
  };

  if (loading) return <LoadingState label={t('loadingCompliance')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const missing = payments.filter(p => !p.ebmUrl);
  const rate = payments.length === 0 ? null : Math.round(((payments.length - missing.length) / payments.length) * 100);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <ToastContainer />
      <div className="tv-stat-grid">
        <StatCard label={t('ebmCompliance')} value={rate === null ? '—' : `${rate}%`}
          hint={payments.length ? `${payments.length - missing.length} of ${payments.length} verified payments` : 'No verified payments yet'} />
        <StatCard label={t('missingEbmReceipts')} value={String(missing.length)} />
      </div>
      {missing.length === 0 ? (
        <EmptyState title={t('fullyCompliant')} message="Every verified payment has an EBM receipt." />
      ) : (
        <div className="tv-card" style={{ overflowX: 'auto' }}>
          <h2 style={{ marginBottom: 12 }}>{t('verifiedMissingEbm')}</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead><tr><th>Month</th><th>Amount</th><th>Owner</th><th>Action</th></tr></thead>
            <tbody>
              {missing.map(pay => (
                <tr key={pay.id}>
                  <td style={{ padding: '12px 8px' }}>{pay.month}</td>
                  <td style={{ padding: '12px 8px' }}>{formatCurrency(pay.amount, pay.currency)}</td>
                  <td style={{ padding: '12px 8px' }}>{pay.ownerId}</td>
                  <td style={{ padding: '12px 8px' }}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => notify(pay)}>Notify owner</button>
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
