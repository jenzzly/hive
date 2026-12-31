import React, { useCallback, useEffect, useState } from 'react';
import type { RentPayment, Contract, Property, Currency } from '../../types';
import { getTenantPayments, createRentPayment } from '../../services/paymentService';
import { getTenantContracts } from '../../services/contractService';
import { getTenantProperty } from '../../services/propertyService';
import { uploadContent } from '../../utils/contentsUpload';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/format';
import { LoadingState, ErrorState, EmptyState, StatCard } from '../../components/StateViews';
import { useToast } from '../../hooks/useToast';

/**
 * Rent payments with the submit-proof flow ported from the stranded
 * TenantDashboard (the live "Pay Rent" button previously did nothing and
 * the balance card always claimed "0 RWF / All paid").
 */
export const PaymentsView: React.FC = () => {
  const { userProfile } = useAuth();
  const { show, ToastContainer } = useToast();
  const [payments, setPayments] = useState<RentPayment[]>([]);
  const [contract, setContract] = useState<Contract | null>(null);
  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [month, setMonth] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('RWF');
  const [notes, setNotes] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    if (!userProfile?.id) return;
    setLoading(true); setError(null);
    try {
      const [pays, contracts, prop] = await Promise.all([
        getTenantPayments(userProfile.id),
        getTenantContracts(userProfile.id),
        getTenantProperty(userProfile.id),
      ]);
      setPayments(pays);
      const active = contracts.find(c => c.status === 'active' || c.status === 'on_notice') ?? null;
      setContract(active);
      setProperty(prop);
      if (active) { setAmount(String(active.rentAmount)); setCurrency(active.currency); }
    } catch (err) {
      console.error(err);
      setError('Your payments could not be loaded.');
    } finally { setLoading(false); }
  }, [userProfile?.id]);

  useEffect(() => { load(); }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;
    const propertyId = contract?.propertyId || property?.id || '';
    const ownerId = contract?.ownerId || property?.ownerId || '';
    if (!propertyId || !ownerId) {
      show('No active lease found, so there is no owner to pay yet.', 'error');
      return;
    }
    if (!proofFile) { show('Attach proof of payment (screenshot, receipt or bank slip).', 'error'); return; }
    setSubmitting(true);
    try {
      const proofUrl = await uploadContent(proofFile, 'payments');
      await createRentPayment({
        propertyId,
        contractId: contract?.id ?? '',
        tenantId: userProfile.id,
        ownerId,
        month,
        amount: Number(amount),
        currency,
        proofUrl,
        notes,
        status: 'pending',
      });
      show('Payment submitted. Your owner will verify it.');
      setShowForm(false); setProofFile(null); setNotes('');
      await load();
    } catch (err: any) {
      show(err?.message || 'Failed to submit payment.', 'error');
    } finally { setSubmitting(false); }
  };

  if (loading) return <LoadingState label="Loading payments…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const pending = payments.filter(p => p.status === 'pending').length;
  const latest = payments[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <ToastContainer />
      <div className="tv-stat-grid">
        <StatCard
          label="Monthly rent"
          value={contract ? formatCurrency(contract.rentAmount, contract.currency) : '—'}
          hint={contract ? `Lease ends ${contract.endDate}` : 'No active contract on file'}
        />
        <StatCard
          label="Latest payment"
          value={latest ? formatCurrency(latest.amount, latest.currency) : '—'}
          hint={latest ? `${latest.month} · ${latest.status}` : 'Nothing submitted yet'}
        />
        <StatCard label="Awaiting verification" value={String(pending)} />
      </div>

      <div className="tv-actions">
        <button type="button" className="btn btn-primary" onClick={() => setShowForm(s => !s)}>
          {showForm ? 'Cancel' : 'Submit rent payment'}
        </button>
      </div>

      {showForm && (
        <form className="tv-card" onSubmit={submit} style={{ display: 'grid', gap: 16, maxWidth: 640 }}>
          <h2>Submit proof of payment</h2>
          <label>Month paying for
            <input className="form-input" type="month" required value={month} onChange={e => setMonth(e.target.value)} />
          </label>
          <label>Amount paid
            <input className="form-input" type="number" min="1" required value={amount} onChange={e => setAmount(e.target.value)} />
          </label>
          <label>Currency
            <select className="form-input" value={currency} onChange={e => setCurrency(e.target.value as Currency)}>
              <option value="RWF">RWF</option>
              <option value="USD">USD</option>
            </select>
          </label>
          <label>Notes (optional)
            <input className="form-input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Transfer ref, bank, etc." />
          </label>
          <label>Proof of payment *
            <input type="file" accept="image/*,.pdf" required onChange={e => setProofFile(e.target.files?.[0] ?? null)} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={submitting} style={{ minHeight: 44 }}>
            {submitting ? 'Uploading…' : 'Submit payment'}
          </button>
        </form>
      )}

      {payments.length === 0 ? (
        <EmptyState title="No payments yet" message="Submit your first rent payment proof above." />
      ) : (
        <div className="tv-card" style={{ overflowX: 'auto' }}>
          <h2 style={{ marginBottom: 12 }}>Payment history</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead><tr><th>Month</th><th>Amount</th><th>Status</th><th>Receipts</th></tr></thead>
            <tbody>
              {payments.map(pay => (
                <tr key={pay.id}>
                  <td style={{ padding: '12px 8px' }}><strong>{pay.month}</strong></td>
                  <td style={{ padding: '12px 8px' }}>{formatCurrency(pay.amount, pay.currency)}</td>
                  <td style={{ padding: '12px 8px', textTransform: 'capitalize' }}>{pay.status}</td>
                  <td style={{ padding: '12px 8px' }}>
                    {pay.proofUrl && <a href={pay.proofUrl} target="_blank" rel="noreferrer" style={{ marginRight: 12 }}>Proof</a>}
                    {pay.ebmUrl && <a href={pay.ebmUrl} target="_blank" rel="noreferrer">EBM receipt</a>}
                    {!pay.proofUrl && !pay.ebmUrl && '—'}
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
