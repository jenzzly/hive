import React, { useCallback, useEffect, useState } from 'react';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { updatePaymentStatus } from '../../services/paymentService';
import type { RentPayment } from '../../types';
import { formatCurrency } from '../../utils/format';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateViews';
import { useToast } from '../../hooks/useToast';
import { useLang } from '../../contexts/LanguageContext';

/**
 * Replaces the blank "Disputes" nav item. There is no disputes collection;
 * what admins can actually act on is rent payments awaiting verification
 * (and rejected ones). Bounded to the 100 most recent.
 */
export const PaymentReviewsView: React.FC = () => {
  const { t } = useLang();
  const { show, ToastContainer } = useToast();
  const [payments, setPayments] = useState<RentPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const q = query(
        collection(db, 'rentPayments'),
        where('status', 'in', ['pending', 'rejected']),
        orderBy('createdAt', 'desc'),
        limit(100),
      );
      const snap = await getDocs(q);
      setPayments(snap.docs.map(d => ({ id: d.id, ...d.data() } as RentPayment)));
    } catch (err) {
      console.error(err);
      setError('Payment reviews could not be loaded. Check your connection and try again.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (id: string, status: 'verified' | 'rejected') => {
    setBusyId(id);
    try {
      await updatePaymentStatus(id, status);
      show(status === 'verified' ? 'Payment verified.' : 'Payment rejected.');
      setPayments(prev => prev.filter(p => p.id !== id || status === 'rejected'));
      if (status === 'rejected') {
        setPayments(prev => prev.map(p => (p.id === id ? { ...p, status } : p)));
      }
    } catch (err: any) {
      show(err?.message || 'Could not update this payment.', 'error');
    } finally { setBusyId(null); }
  };

  if (loading) return <LoadingState label={t('loadingPaymentReviews')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (payments.length === 0) {
    return <EmptyState title={t('nothingToReview')} message="No rent payments are waiting for verification." />;
  }

  return (
    <div className="tv-card">
      <ToastContainer />
      <h2>{t('paymentsAwaitingVerification')}</h2>
      <p style={{ color: 'var(--text-secondary)', margin: '8px 0 16px' }}>
        Verify only after checking the proof of payment. Rejected payments stay listed for the record.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {payments.map(p => (
          <div key={p.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--tv-border)', paddingTop: 12 }}>
            <div>
              <strong>{formatCurrency(p.amount, p.currency || 'RWF')}</strong> · {p.month} · {p.status}
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
                Property {p.propertyId} · Renter {p.tenantId}
                {p.notes ? ` · ${p.notes}` : ''}
              </div>
            </div>
            <div className="tv-actions">
              {p.proofUrl && (
                <a className="btn btn-ghost" href={p.proofUrl} target="_blank" rel="noreferrer">View proof</a>
              )}
              {p.status === 'pending' && (
                <>
                  <button type="button" className="btn btn-primary" disabled={busyId === p.id} onClick={() => act(p.id, 'verified')}>Verify</button>
                  <button type="button" className="btn btn-ghost" disabled={busyId === p.id} onClick={() => act(p.id, 'rejected')}>Reject</button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
