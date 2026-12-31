import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { RentPayment } from '../../types';
import { getOwnerPayments, updatePaymentStatus, updatePayment } from '../../services/paymentService';
import { uploadContent } from '../../utils/contentsUpload';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/format';
import { LoadingState, ErrorState, EmptyState, StatCard } from '../../components/StateViews';
import { useToast } from '../../hooks/useToast';

/**
 * Owner finance. Wires the previously dead Proof / +EBM buttons, adds the
 * missing verify/reject actions (updatePaymentStatus was imported but never
 * called), and removes mock "+12% / 92% occupancy" numbers. Verified totals
 * are split by currency instead of summed as if all RWF.
 */
export const FinanceView: React.FC = () => {
  const { userProfile } = useAuth();
  const { show, ToastContainer } = useToast();
  const [payments, setPayments] = useState<RentPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const ebmTarget = useRef<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!userProfile?.id) return;
    setLoading(true); setError(null);
    try { setPayments(await getOwnerPayments(userProfile.id)); }
    catch (err) { console.error(err); setError('Payments could not be loaded.'); }
    finally { setLoading(false); }
  }, [userProfile?.id]);

  useEffect(() => { load(); }, [load]);

  const act = async (id: string, status: 'verified' | 'rejected') => {
    setBusyId(id);
    try {
      await updatePaymentStatus(id, status);
      setPayments(prev => prev.map(p => (p.id === id ? { ...p, status } : p)));
      show(status === 'verified' ? 'Payment verified.' : 'Payment rejected.');
    } catch (err: any) {
      show(err?.message || 'Could not update this payment.', 'error');
    } finally { setBusyId(null); }
  };

  const uploadEbm = async (file: File) => {
    const id = ebmTarget.current;
    if (!id) return;
    setBusyId(id);
    try {
      const ebmUrl = await uploadContent(file, 'receipts');
      await updatePayment(id, { ebmUrl });
      setPayments(prev => prev.map(p => (p.id === id ? { ...p, ebmUrl } : p)));
      show('EBM receipt uploaded. Your renter can now download it.');
    } catch (err: any) {
      show(err?.message || 'EBM upload failed.', 'error');
    } finally { setBusyId(null); ebmTarget.current = null; }
  };

  if (loading) return <LoadingState label="Loading payments…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const verified = payments.filter(p => p.status === 'verified');
  const verifiedRwf = verified.filter(p => p.currency === 'RWF').reduce((a, p) => a + p.amount, 0);
  const verifiedUsd = verified.filter(p => p.currency === 'USD').reduce((a, p) => a + p.amount, 0);
  const pending = payments.filter(p => p.status === 'pending').length;
  const missingEbm = verified.filter(p => !p.ebmUrl).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <ToastContainer />
      <input
        ref={fileRef} type="file" accept="image/*,.pdf" hidden
        onChange={e => { const f = e.target.files?.[0]; if (f) uploadEbm(f); e.target.value = ''; }}
      />
      <div className="tv-stat-grid">
        <StatCard label="Verified rent (RWF)" value={formatCurrency(verifiedRwf, 'RWF')}
          hint={verifiedUsd > 0 ? `Plus ${formatCurrency(verifiedUsd, 'USD')}` : 'All time, verified only'} />
        <StatCard label="Payments to verify" value={String(pending)} />
        <StatCard label="EBM receipts missing" value={String(missingEbm)} hint="Verified payments without a receipt" />
      </div>

      {payments.length === 0 ? (
        <EmptyState title="No payments yet" message="Rent payments from your renters will appear here for verification." />
      ) : (
        <div className="tv-card" style={{ overflowX: 'auto' }}>
          <h2 style={{ marginBottom: 12 }}>Rent payments</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead><tr><th>Month</th><th>Amount</th><th>Status</th><th>EBM</th><th>Actions</th></tr></thead>
            <tbody>
              {payments.map(pay => (
                <tr key={pay.id}>
                  <td style={{ padding: '12px 8px' }}><strong>{pay.month}</strong></td>
                  <td style={{ padding: '12px 8px' }}>{formatCurrency(pay.amount, pay.currency)}</td>
                  <td style={{ padding: '12px 8px', textTransform: 'capitalize' }}>{pay.status}</td>
                  <td style={{ padding: '12px 8px' }}>
                    {pay.ebmUrl
                      ? <a href={pay.ebmUrl} target="_blank" rel="noreferrer">Uploaded</a>
                      : 'Required'}
                  </td>
                  <td style={{ padding: '12px 8px' }}>
                    <div className="tv-actions">
                      {pay.proofUrl && (
                        <a className="btn btn-ghost btn-sm" href={pay.proofUrl} target="_blank" rel="noreferrer">Proof</a>
                      )}
                      {pay.status === 'pending' && (
                        <>
                          <button type="button" className="btn btn-primary btn-sm" disabled={busyId === pay.id} onClick={() => act(pay.id, 'verified')}>Verify</button>
                          <button type="button" className="btn btn-ghost btn-sm" disabled={busyId === pay.id} onClick={() => act(pay.id, 'rejected')}>Reject</button>
                        </>
                      )}
                      {!pay.ebmUrl && pay.status === 'verified' && (
                        <button type="button" className="btn btn-secondary btn-sm" disabled={busyId === pay.id}
                          onClick={() => { ebmTarget.current = pay.id; fileRef.current?.click(); }}>
                          Upload EBM
                        </button>
                      )}
                    </div>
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
