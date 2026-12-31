import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LeaseService } from '../../features/contracts/leaseService';
import type { Lease } from '../../features/contracts/types';
import { getTenantContracts, updateContract } from '../../services/contractService';
import type { Contract } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/format';
import { LoadingState, ErrorState, EmptyState, StatCard } from '../../components/StateViews';
import { useToast } from '../../hooks/useToast';

/**
 * My lease across both data models (contracts + leases). Previously only
 * the leases collection was read — which has no Firestore rule for renters,
 * so this page was blank for real tenants — and all three buttons were dead.
 */
export const LeaseView: React.FC = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const { show, ToastContainer } = useToast();
  const [contract, setContract] = useState<Contract | null>(null);
  const [lease, setLease] = useState<Lease | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!userProfile?.id) return;
    setLoading(true); setError(null);
    try {
      const [contracts, leases] = await Promise.all([
        getTenantContracts(userProfile.id),
        LeaseService.getLeases('tenantId', userProfile.id).catch(() => [] as Lease[]),
      ]);
      setContract(contracts.find(c => c.status === 'active' || c.status === 'on_notice') ?? null);
      setLease(leases.find(l => String(l.status) === 'active' || String(l.status) === 'on_notice') ?? null);
    } catch (err) {
      console.error(err);
      setError('Your lease could not be loaded.');
    } finally { setLoading(false); }
  }, [userProfile?.id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState label="Loading your lease…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!contract && !lease) {
    return (
      <EmptyState
        title="No active lease"
        message="When an owner assigns you a home, your agreement will appear here."
        actionLabel="Browse properties"
        onAction={() => navigate('/')}
      />
    );
  }

  const rent = contract?.rentAmount ?? lease?.rentAmount ?? 0;
  const currency = contract?.currency ?? lease?.currency ?? 'RWF';
  const deposit = contract?.depositAmount ?? lease?.depositAmount ?? 0;
  const start = contract?.startDate ?? lease?.startDate ?? '—';
  const end = contract?.endDate ?? lease?.endDate ?? '—';
  const status = contract?.status ?? String(lease?.status);
  const noticeDays = contract?.noticePeriodDays ?? lease?.terms?.noticePeriodDays ?? 30;
  const documentUrl = contract?.contractDocumentURL || lease?.documents?.signedAgreementUrl || lease?.documents?.leaseAgreementUrl;

  const giveNotice = async () => {
    if (!contract) {
      show('Notice can only be sent on a contract record. Message your owner to agree notice in writing.', 'error');
      return;
    }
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
        <h2>Lease agreement</h2>
        <p style={{ color: 'var(--text-secondary)', textTransform: 'capitalize' }}>Status: {status.replace('_', ' ')}</p>
      </div>
      <div className="tv-stat-grid">
        <StatCard label="Monthly rent" value={formatCurrency(rent, currency)} />
        <StatCard label="Security deposit" value={formatCurrency(deposit, currency)} />
        <StatCard label="Start date" value={String(start)} />
        <StatCard label="End date" value={String(end)} hint={`${noticeDays} days notice required`} />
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
    </div>
  );
};
