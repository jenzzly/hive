import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PaymentMethod, RentPayment } from '../../types';
import {
  createManualRentPayment, rejectRentPayment, updatePayment, verifyRentPayment,
} from '../../services/paymentService';
import {
  currentMonthKey, loadRentRoll, type RentRollData, type RentRollRow,
  type RentRollStatus,
} from '../../services/rentRollService';
import { uploadContent } from '../../utils/contentsUpload';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/format';
import { LoadingState, ErrorState, EmptyState, StatCard } from '../../components/StateViews';
import { useToast } from '../../hooks/useToast';
import { useLang } from '../../contexts/LanguageContext';

const STATUS_LABEL: Record<RentRollStatus, string> = {
  paid: 'Paid', partial: 'Partial', overdue: 'Overdue',
  'pending-proof': 'Proof pending', due: 'Due', vacant: 'Vacant',
};
const FILTERS: Array<'all' | RentRollStatus> = [
  'all', 'overdue', 'pending-proof', 'partial', 'due', 'paid', 'vacant',
];

function errMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

/**
 * Money / Rent Roll (Dev choice 31 Dec 2026, research §3-4).
 * Month grid due/paid/balance per lease, proof-verify queue side-by-side,
 * 3-tap manual payment, EBM upload. Replaces the old Finance list;
 * route stays ?view=finance so existing links keep working.
 */
export const RentRollView: React.FC = () => {
  const { t } = useLang();
  const { userProfile } = useAuth();
  const { show, ToastContainer } = useToast();
  const [month, setMonth] = useState(currentMonthKey());
  const [data, setData] = useState<RentRollData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | RentRollStatus>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [manualRow, setManualRow] = useState<RentRollRow | null>(null);
  const [manualAmount, setManualAmount] = useState('');
  const [manualMethod, setManualMethod] = useState<PaymentMethod>('momo');
  const [manualDate, setManualDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [manualNotes, setManualNotes] = useState('');
  const ebmTarget = useRef<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!userProfile?.id) return;
    setLoading(true); setError(null);
    try { setData(await loadRentRoll(userProfile.id, month)); }
    catch (err) { console.error(err); setError('Rent roll could not be loaded.'); }
    finally { setLoading(false); }
  }, [userProfile?.id, month]);

  useEffect(() => { load(); }, [load]);

  const pendingProofs = useMemo(
    () => (data?.payments ?? []).filter((p) => p.status === 'pending'),
    [data],
  );
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.rows ?? []).filter((r) =>
      (filter === 'all' || r.status === filter)
      && (!q || `${r.propertyTitle} ${r.unitTitle ?? ''} ${r.tenantName}`.toLowerCase().includes(q)));
  }, [data, filter, search]);

  const expectedFor = (pay: RentPayment): RentRollRow | undefined =>
    data?.rows.find((r) => r.contractId && r.contractId === pay.contractId);

  /** Optimistic verify/reject with rollback on error. */
  const decide = async (pay: RentPayment, decision: 'verified' | 'rejected') => {
    if (!userProfile?.id || !data) return;
    const reason = (rejectReasons[pay.id] ?? '').trim();
    if (decision === 'rejected' && !reason) {
      show('Add a short reason so the renter knows what to fix.', 'error');
      return;
    }
    const before = data;
    setBusyId(pay.id);
    setData({
      ...data,
      payments: data.payments.map((p) => (p.id === pay.id
        ? { ...p, status: decision, rejectReason: reason || p.rejectReason } : p)),
    });
    try {
      if (decision === 'verified') await verifyRentPayment(pay.id, userProfile.id);
      else await rejectRentPayment(pay.id, userProfile.id, reason);
      show(decision === 'verified' ? 'Payment verified.' : 'Payment rejected, renter notified by status.');
      await load();
    } catch (err) {
      setData(before);
      show(errMessage(err, 'Could not update this payment.'), 'error');
    } finally { setBusyId(null); }
  };

  const submitManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile?.id || !manualRow) return;
    const amount = Number(manualAmount);
    if (!Number.isFinite(amount) || amount <= 0) { show('Enter an amount above zero.', 'error'); return; }
    setBusyId('manual');
    try {
      await createManualRentPayment({
        propertyId: manualRow.propertyId, contractId: manualRow.contractId,
        tenantId: manualRow.tenantId, ownerId: userProfile.id, month,
        tenantName: manualRow.tenantName, ownerName: userProfile.name,
        amount, currency: manualRow.currency, method: manualMethod,
        paidAt: manualDate, notes: manualNotes, unitId: manualRow.unitId,
      });
      show('Payment recorded and verified.');
      setManualRow(null); setManualNotes('');
      await load();
    } catch (err) {
      show(errMessage(err, 'Could not record this payment.'), 'error');
    } finally { setBusyId(null); }
  };

  const uploadEbm = async (file: File) => {
    const id = ebmTarget.current;
    if (!id) return;
    setBusyId(id);
    try {
      const ebmUrl = await uploadContent(file, 'receipts');
      await updatePayment(id, { ebmUrl });
      show('EBM receipt uploaded. Your renter can now download it.');
      await load();
    } catch (err) {
      show(errMessage(err, 'EBM upload failed.'), 'error');
    } finally { setBusyId(null); ebmTarget.current = null; }
  };

  if (loading && !data) return <LoadingState label={t('loadingRentRoll')} />;
  if (error && !data) return <ErrorState message={error} onRetry={load} />;

  const totals = data?.totals ?? [];
  const verifiedMissingEbm = (data?.payments ?? [])
    .filter((p) => p.month === month && p.status === 'verified' && !p.ebmUrl);

  return (
    <div className="rr">
      <ToastContainer />
      <input ref={fileRef} type="file" accept="image/*,.pdf" hidden
        onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadEbm(f); e.target.value = ''; }} />

      <div className="rr-toolbar">
        <label className="rr-field">Month
          <input className="form-input" type="month" value={month}
            onChange={(e) => setMonth(e.target.value || currentMonthKey())} />
        </label>
        <label className="rr-field rr-field--grow">Search property or renter
          <input className="form-input" type="search" value={search}
            onChange={(e) => setSearch(e.target.value)} placeholder="e.g. Kigali House" />
        </label>
      </div>

      <div className="tv-stat-grid">
        {totals.length === 0 ? (
          <StatCard label={t('expectedThisMonth')} value="—" hint="No active leases for this month" />
        ) : totals.map((t) => (
          <React.Fragment key={t.currency}>
            <StatCard label={`Collected (${t.currency})`}
              value={formatCurrency(t.collected, t.currency)}
              hint={`of ${formatCurrency(t.expected, t.currency)} expected`} />
            <StatCard label={`Overdue (${t.currency})`}
              value={formatCurrency(t.overdue, t.currency)}
              hint={t.pendingProof > 0
                ? `${formatCurrency(t.pendingProof, t.currency)} proof pending` : 'Nothing pending'} />
          </React.Fragment>
        ))}
        <StatCard label={t('proofsToVerify')} value={String(pendingProofs.length)} />
      </div>
      {data?.truncated && (
        <p className="rr-note" role="status">Showing the first 200 records per collection. Totals may be partial for large portfolios.</p>
      )}

      {pendingProofs.length > 0 && (
        <section className="tv-card" aria-label={t('proofVerificationQueue')}>
          <h2>{t('verifyPaymentProofs')} ({pendingProofs.length})</h2>
          <div className="rr-proof-list">
            {pendingProofs.map((pay) => {
              const row = expectedFor(pay);
              return (
                <article key={pay.id} className="rr-proof">
                  <div className="rr-proof__media">
                    {pay.proofUrl ? (
                      <a href={pay.proofUrl} target="_blank" rel="noreferrer">
                        <img src={pay.proofUrl} alt={`Payment proof for ${pay.month}`} loading="lazy" />
                      </a>
                    ) : <span>No proof image attached</span>}
                    {pay.ebmUrl && (
                      <a href={pay.ebmUrl} target="_blank" rel="noreferrer">EBM receipt</a>
                    )}
                  </div>
                  <div className="rr-proof__body">
                    <strong>{formatCurrency(pay.amount, pay.currency)}</strong>
                    <span>{pay.month} · {row ? `${row.propertyTitle} · ${row.tenantName}` : pay.tenantName || `Renter ${pay.tenantId.slice(0, 6)}`}</span>
                    {row && <span>Expected {formatCurrency(row.due, row.currency)} · balance {formatCurrency(row.balance, row.currency)}</span>}
                    {pay.notes && <span>Ref: {pay.notes}</span>}
                    <label className="rr-field">Reject reason (required to reject)
                      <input className="form-input" value={rejectReasons[pay.id] ?? ''}
                        onChange={(e) => setRejectReasons((s) => ({ ...s, [pay.id]: e.target.value }))}
                        placeholder="e.g. Amount does not match MoMo message" />
                    </label>
                    <div className="tv-actions">
                      <button type="button" className="btn btn-primary" disabled={busyId === pay.id}
                        onClick={() => decide(pay, 'verified')}>Verify</button>
                      <button type="button" className="btn btn-danger" disabled={busyId === pay.id}
                        onClick={() => decide(pay, 'rejected')}>Reject</button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <div className="tv-actions" role="group" aria-label={t('filterByStatus')}>
        {FILTERS.map((s) => (
          <button key={s} type="button" aria-pressed={filter === s}
            className={`btn ${filter === s ? 'btn-primary' : 'btn-ghost'} btn-sm`}
            onClick={() => setFilter(s)}>
            {s === 'all' ? 'All' : STATUS_LABEL[s]}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState title={t('noRentRollRows')}
          message="Active leases and vacant units for this month will appear here. Create a lease to start collecting." />
      ) : (
        <>
          <div className="tv-card rr-table-wrap">
            <table className="rr-table">
              <thead><tr>
                <th>Property / unit</th><th>Renter</th><th>Due</th><th>Paid</th>
                <th>Balance</th><th>Status</th><th>Action</th>
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key}>
                    <td><strong>{r.propertyTitle}</strong>{r.unitTitle ? <span> · {r.unitTitle}</span> : null}</td>
                    <td>{r.tenantName}</td>
                    <td>{formatCurrency(r.due, r.currency)}</td>
                    <td>{formatCurrency(r.paid, r.currency)}
                      {r.pending > 0 && <span className="rr-note"> +{formatCurrency(r.pending, r.currency)} pending</span>}</td>
                    <td>{r.status === 'vacant' ? '—' : formatCurrency(r.balance, r.currency)}</td>
                    <td><span className={`rr-pill rr-pill--${r.status}`}>{STATUS_LABEL[r.status]}</span></td>
                    <td>{r.contractId && r.balance > 0 && (
                      <button type="button" className="btn btn-secondary btn-sm"
                        onClick={() => { setManualRow(r); setManualAmount(String(r.balance)); }}>
                        Record payment
                      </button>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rr-cards">
            {rows.map((r) => (
              <article key={r.key} className="tv-card rr-card">
                <div className="rr-card__head">
                  <strong>{r.propertyTitle}{r.unitTitle ? ` · ${r.unitTitle}` : ''}</strong>
                  <span className={`rr-pill rr-pill--${r.status}`}>{STATUS_LABEL[r.status]}</span>
                </div>
                <span>{r.tenantName} · due {r.dueDate}</span>
                <span>Due {formatCurrency(r.due, r.currency)} · Paid {formatCurrency(r.paid, r.currency)}
                  {r.status !== 'vacant' && ` · Balance ${formatCurrency(r.balance, r.currency)}`}</span>
                {r.contractId && r.balance > 0 && (
                  <button type="button" className="btn btn-secondary"
                    onClick={() => { setManualRow(r); setManualAmount(String(r.balance)); }}>
                    Record payment
                  </button>
                )}
              </article>
            ))}
          </div>
        </>
      )}

      {manualRow && (
        <form className="tv-card rr-manual" onSubmit={submitManual}>
          <h2>{t('recordPayment')} — {manualRow.propertyTitle}</h2>
          <p className="rr-note">{manualRow.tenantName} · {month} · balance {formatCurrency(manualRow.balance, manualRow.currency)}</p>
          <label className="rr-field">Amount ({manualRow.currency})
            <input className="form-input" type="number" min="1" required value={manualAmount}
              onChange={(e) => setManualAmount(e.target.value)} />
          </label>
          <label className="rr-field">Method
            <select className="form-input" value={manualMethod}
              onChange={(e) => setManualMethod(e.target.value as PaymentMethod)}>
              <option value="momo">MoMo</option><option value="cash">Cash</option>
              <option value="bank">Bank</option><option value="other">Other</option>
            </select>
          </label>
          <label className="rr-field">Date received
            <input className="form-input" type="date" required value={manualDate}
              onChange={(e) => setManualDate(e.target.value)} />
          </label>
          <label className="rr-field">Reference / notes (optional)
            <input className="form-input" value={manualNotes}
              onChange={(e) => setManualNotes(e.target.value)} placeholder="MoMo transaction ref" />
          </label>
          <div className="tv-actions">
            <button type="submit" className="btn btn-primary" disabled={busyId === 'manual'}>
              {busyId === 'manual' ? 'Recording…' : 'Record verified payment'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setManualRow(null)}>Cancel</button>
          </div>
        </form>
      )}

      {verifiedMissingEbm.length > 0 && (
        <section className="tv-card" aria-label={t('ebmReceiptsMissing')}>
          <h2>{t('ebmReceiptsMissing')} ({verifiedMissingEbm.length})</h2>
          {verifiedMissingEbm.map((pay) => (
            <div key={pay.id} className="rr-ebm-row">
              <span>{pay.month} · {formatCurrency(pay.amount, pay.currency)}</span>
              <button type="button" className="btn btn-secondary btn-sm" disabled={busyId === pay.id}
                onClick={() => { ebmTarget.current = pay.id; fileRef.current?.click(); }}>
                Upload EBM
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
};
