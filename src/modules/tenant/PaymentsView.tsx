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
import { useLang } from '../../contexts/LanguageContext';
import { currentMonthKey } from '../../services/rentRollService';

/**
 * Rent payments with the submit-proof flow ported from the stranded
 * TenantDashboard (the live "Pay Rent" button previously did nothing and
 * the balance card always claimed "0 RWF / All paid").
 */
export const PaymentsView: React.FC = () => {
  const { userProfile } = useAuth();
  const { t, language, formatDate, formatNumber } = useLang();
  const { show, ToastContainer } = useToast();
  const [payments, setPayments] = useState<RentPayment[]>([]);
  const [contract, setContract] = useState<Contract | null>(null);
  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [month, setMonth] = useState(currentMonthKey());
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
      setError(t('paymentsLoadError'));
    } finally { setLoading(false); }
  }, [userProfile?.id, t]);

  useEffect(() => { load(); }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile || submitting) return;
    if (!amount || Number(amount) <= 0) { show(t('enterAmountPaid'), 'error'); return; }
    const propertyId = contract?.propertyId || property?.id || '';
    const ownerId = contract?.ownerId || property?.ownerId || '';
    if (!propertyId || !ownerId) {
      show(t('noLeaseToPay'), 'error');
      return;
    }
    if (!proofFile) { show(t('attachProof'), 'error'); return; }
    setSubmitting(true);
    try {
      const proofUrl = await uploadContent(proofFile, 'payments');
      await createRentPayment({
        propertyId,
        contractId: contract?.id ?? '',
        tenantId: userProfile.id,
        ownerId,
        tenantName: userProfile.name,
        ownerName: contract?.ownerName,
        month,
        amount: Number(amount),
        currency,
        proofUrl,
        notes,
        status: 'pending',
      });
      show(t('paymentSubmitted'));
      setShowForm(false); setProofFile(null); setNotes('');
      await load();
    } catch (err) {
      show(t('failedSubmitPayment'), 'error');
    } finally { setSubmitting(false); }
  };

  if (loading) return <LoadingState label={t('loadingPayments')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const pending = payments.filter(p => p.status === 'pending').length;
  const latest = payments[0];
  const thisMonth = currentMonthKey();
  const monthPays = payments.filter(p => p.month === thisMonth);
  // Balance is in the contract currency; payments in another
  // currency must not silently offset it.
  const paidThisMonth = monthPays.filter(p => p.status === 'verified' && (!contract || p.currency === contract.currency)).reduce((a, p) => a + p.amount, 0);
  const pendingThisMonth = monthPays.filter(p => p.status === 'pending' && (!contract || p.currency === contract.currency)).reduce((a, p) => a + p.amount, 0);
  const balance = contract ? Math.max(0, contract.rentAmount - paidThisMonth) : 0;
  const grace = contract && typeof contract.lateFeeGraceDays === 'number' ? contract.lateFeeGraceDays : 5;
  const dueLabel = contract ? `${thisMonth}-${String(Math.min(28, 1 + grace)).padStart(2, '0')}` : '—';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <ToastContainer />
      <div className="tv-stat-grid">
        <StatCard
          label={t('monthlyRent')}
          value={contract ? formatCurrency(contract.rentAmount, contract.currency, language) : '—'}
          hint={contract ? t('leaseEnds', { date: formatDate(contract.endDate) }) : t('noActiveContract')}
        />
        <StatCard
          label={t('latestPayment')}
          value={latest ? formatCurrency(latest.amount, latest.currency, language) : '—'}
          hint={latest ? `${latest.month} · ${latest.status}` : t('nothingSubmittedYet')}
        />
        <StatCard label={t('balanceThisMonth')}
          value={contract ? formatCurrency(balance, contract.currency, language) : '—'}
          hint={contract
            ? (pendingThisMonth > 0
              ? t('dueByPending', { date: dueLabel, amount: formatCurrency(pendingThisMonth, contract.currency, language) })
              : t('dueBy', { date: dueLabel }))
            : t('noActiveContract')} />
        <StatCard label={t('awaitingVerification')} value={formatNumber(pending)} />
      </div>

      <div className="tv-actions">
        <button type="button" className="btn btn-primary" onClick={() => setShowForm(s => !s)}>
          {showForm ? t('cancel') : t('submitRentPayment')}
        </button>
      </div>

      {showForm && (
        <form className="tv-card" onSubmit={submit} style={{ display: 'grid', gap: 16, maxWidth: 640 }}>
          <h2>{t('submitProofOfPayment')}</h2>
          <label>{t('monthPayingFor')}
            <input className="form-input" type="month" required value={month} onChange={e => setMonth(e.target.value)} />
          </label>
          <label>{t('amountPaid')}
            <input className="form-input" type="number" inputMode="decimal" min="1" step="any" required value={amount} onChange={e => setAmount(e.target.value)} />
          </label>
          <label>{t('currency')}
            <select className="form-input" value={currency} onChange={e => setCurrency(e.target.value as Currency)}>
              <option value="RWF">RWF</option>
              <option value="USD">USD</option>
            </select>
          </label>
          <label>{t('notesOptional')}
            <input className="form-input" value={notes} onChange={e => setNotes(e.target.value)} placeholder={t('notesPlaceholder')} />
          </label>
          <label>{t('proofOfPaymentRequired')}
            <input className="tv-file-input" type="file" accept="image/*,.pdf" required aria-describedby="proof-help" onChange={e => setProofFile(e.target.files?.[0] ?? null)} />
          </label>
          <p id="proof-help" style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{t('proofHelp')}{proofFile ? t('selectedFile', { name: proofFile.name }) : ''}</p>
          <button type="submit" className="btn btn-primary" disabled={submitting} style={{ minHeight: 44 }}>
            {submitting ? t('uploading') : t('submitPayment')}
          </button>
        </form>
      )}

      {payments.length === 0 ? (
        <EmptyState title={t('noPaymentsYetTitle')} message={t('submitFirstProof')} />
      ) : (
        <div className="tv-card tv-payments-history">
          <h2 style={{ marginBottom: 12 }}>{t('paymentHistory')}</h2>
          <table className="tv-payments-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead><tr><th>{t('month')}</th><th>{t('amount')}</th><th>{t('status')}</th><th>{t('receipts')}</th></tr></thead>
            <tbody>
              {payments.map(pay => (
                <tr key={pay.id}>
                  <td style={{ padding: '12px 8px' }}><strong>{pay.month}</strong></td>
                  <td style={{ padding: '12px 8px' }}>{formatCurrency(pay.amount, pay.currency, language)}</td>
                  <td style={{ padding: '12px 8px' }}>
                    <span className={`rr-pill rr-pill--${pay.status === 'verified' ? 'paid' : pay.status === 'pending' ? 'pending-proof' : 'overdue'}`}>
                      {pay.status === 'pending' ? t('proofPending') : pay.status === 'verified' ? t('verified') : pay.status === 'rejected' ? t('rejected') : pay.status}
                    </span>
                    {pay.status === 'rejected' && pay.rejectReason && (
                      <div className="rr-note">{t('reasonLabel', { reason: pay.rejectReason })}</div>
                    )}
                  </td>
                  <td style={{ padding: '12px 8px' }}>
                    {pay.proofUrl && <a href={pay.proofUrl} target="_blank" rel="noreferrer" style={{ marginRight: 12 }}>{t('proof')}</a>}
                    {pay.ebmUrl && <a href={pay.ebmUrl} target="_blank" rel="noreferrer">{t('ebmReceipt')}</a>}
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
