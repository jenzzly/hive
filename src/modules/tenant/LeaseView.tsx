import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getTenantContracts, updateContract } from '../../services/contractService';
import type { BookingRequest, Contract } from '../../types';
import { getTenantBookings } from '../../services/bookingService';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/format';
import { LoadingState, ErrorState, EmptyState, StatCard } from '../../components/StateViews';
import { useToast } from '../../hooks/useToast';
import { useLang } from '../../contexts/LanguageContext';

/**
 * My lease from the canonical contracts collection. Legacy leases reads
 * removed 31 Dec 2026 (no live data, no rules match).
 */
export const LeaseView: React.FC = () => {
  const { t } = useLang();
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const { show, ToastContainer } = useToast();
  const [contract, setContract] = useState<Contract | null>(null);
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!userProfile?.id) return;
    setLoading(true); setError(null);
    try {
      const [contracts, myBookings] = await Promise.all([
        getTenantContracts(userProfile.id),
        getTenantBookings(userProfile.id).catch(() => [] as BookingRequest[]),
      ]);
      setBookings(myBookings);
      setContract(contracts.find(c => c.status === 'active' || c.status === 'on_notice') ?? null);
    } catch (err) {
      console.error(err);
      setError('Your lease could not be loaded.');
    } finally { setLoading(false); }
  }, [userProfile?.id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState label={t('loadingYourLease')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  const bookingList = bookings.length > 0 && (
    <section className="tv-card" aria-label="My booking requests" style={{ marginTop: 16 }}>
      <h2 style={{ fontSize: 16, margin: '0 0 10px' }}>My booking requests</h2>
      {bookings.map(b => (
        <p key={b.id} style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '6px 0' }}>
          {b.moveInDate ? `Move-in ${b.moveInDate} · ` : ''}<strong style={{ textTransform: 'capitalize' }}>{b.status}</strong>
        </p>
      ))}
    </section>
  );
  if (!contract) {
    return (
      <div>
        <EmptyState
          title={t('noActiveLease')}
          message="When an owner assigns you a home, your agreement will appear here."
          actionLabel="Browse properties"
          onAction={() => navigate('/')}
        />
        {bookingList}
      </div>
    );
  }

  const rent = contract.rentAmount;
  const currency = contract.currency;
  const deposit = contract.depositAmount;
  const start = contract.startDate;
  const end = contract.endDate;
  const status = contract.status;
  const noticeDays = contract.noticePeriodDays ?? 30;
  const documentUrl = contract.contractDocumentURL;

  const giveNotice = async () => {
    if (!window.confirm(`Give ${noticeDays} days notice to vacate? Your owner will see this immediately.`)) return;
    setBusy(true);
    try {
      await updateContract(contract.id, { status: 'on_notice', noticeDate: new Date().toISOString() });
      show('Notice sent. Your lease is now on notice.');
      await load();
    } catch (err: any) {
      show(err?.message || 'Could not send notice.', 'error');
    } finally { setBusy(false); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <ToastContainer />
      <div>
        <h2>{t('leaseAgreement')}</h2>
        <p style={{ color: 'var(--text-secondary)', textTransform: 'capitalize' }}>Status: {status.replace('_', ' ')}</p>
      </div>
      <div className="tv-stat-grid">
        <StatCard label={t('monthlyRent')} value={formatCurrency(rent, currency)} />
        <StatCard label={t('securityDeposit')} value={formatCurrency(deposit, currency)} />
        <StatCard label={t('startDate')} value={String(start)} />
        <StatCard label={t('endDate')} value={String(end)} hint={`${noticeDays} days notice required`} />
      </div>
      <div className="tv-actions">
        {documentUrl ? (
          <a className="btn btn-primary" href={documentUrl} target="_blank" rel="noreferrer">Download agreement</a>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => window.print()}>Print lease summary</button>
        )}
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/my-rent?view=payments')}>Submit payment proof</button>
        {status === 'active' && (
          <button type="button" className="btn btn-danger" disabled={busy} onClick={giveNotice}>
            {busy ? 'Sending…' : 'Give notice to vacate'}
          </button>
        )}
      </div>
      {!documentUrl && (
        <p style={{ color: 'var(--text-secondary)' }}>
          No signed agreement file is attached to this lease yet. Ask your owner to upload it.
        </p>
      )}
      {bookingList}
    </div>
  );
};
