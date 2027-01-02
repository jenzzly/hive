import React, { useCallback, useEffect, useState } from 'react';
import { getOwnerContracts, createContract } from '../../services/contractService';
import { getOwnerBookings, updateBookingStatus } from '../../services/bookingService';
import { getOwnerProperties, updateProperty } from '../../services/propertyService';
import { getPropertyUnits } from '../../services/unitService';
import type { BookingRequest, Contract, Property } from '../../types';
import { useToast } from '../../hooks/useToast';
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
  const { show, ToastContainer } = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');

  const load = useCallback(async () => {
    if (!userProfile?.id) return;
    setLoading(true); setError(null);
    try {
      const [contracts, ownerBookings, ownerProps] = await Promise.all([
        getOwnerContracts(userProfile.id),
        getOwnerBookings(userProfile.id).catch(() => [] as BookingRequest[]),
        getOwnerProperties(userProfile.id).catch(() => [] as Property[]),
      ]);
      setBookings(ownerBookings);
      setProperties(ownerProps);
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

  const decide = async (b: BookingRequest, approve: boolean) => {
    if (!userProfile?.id) return;
    setBusyId(b.id);
    try {
      if (approve) {
        // Reservation -> lease: rent from the unit if booked, else the
        // property; term from the requested move-in + duration.
        const prop = properties.find(x => x.id === b.propertyId);
        let rent = prop?.price ?? 0;
        let currency: Contract['currency'] = prop?.currency ?? 'RWF';
        if (b.unitId) {
          const units = await getPropertyUnits(b.propertyId).catch(() => []);
          const unit = units.find(u => u.id === b.unitId);
          if (unit) { rent = unit.price; currency = unit.currency; }
        }
        const start = b.moveInDate || new Date().toISOString().slice(0, 10);
        const endDate = new Date(start);
        endDate.setMonth(endDate.getMonth() + (b.durationMonths || 12));
        await createContract({
          propertyId: b.propertyId, tenantId: b.tenantId, ownerId: userProfile.id,
          tenantName: b.tenantName, ownerName: b.ownerName,
          rentAmount: rent, depositAmount: rent, currency,
          startDate: start, endDate: endDate.toISOString().slice(0, 10),
          status: 'active',
        } as Omit<Contract, 'id' | 'createdAt'>);
        await updateProperty(b.propertyId, { tenantId: b.tenantId, status: 'occupied' }).catch(() => {});
        await updateBookingStatus(b.id, 'approved');
        show('Booking approved — lease created');
      } else {
        await updateBookingStatus(b.id, 'rejected');
        show('Booking rejected');
      }
      await load();
    } catch (err) {
      console.error(err);
      show('Could not update this booking. Try again.', 'error');
    } finally { setBusyId(null); }
  };

  const pendingBookings = bookings.filter(b => b.status === 'pending');
  const filtered = filter === 'all' ? rows : rows.filter(r => r.status === filter);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <ToastContainer />
      {pendingBookings.length > 0 && (
        <section className="tv-card" aria-label="Booking requests">
          <h2 style={{ fontSize: 16, margin: '0 0 12px' }}>Booking requests ({pendingBookings.length})</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {pendingBookings.map(b => (
              <article key={b.id} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14 }}>
                <strong>{properties.find(x => x.id === b.propertyId)?.title ?? 'Property'}</strong>
                <div style={{ color: 'var(--text-secondary)', fontSize: 13, margin: '4px 0' }}>
                  {b.tenantName || 'Renter'}{b.moveInDate ? ` · move-in ${b.moveInDate}` : ''}
                  {b.durationMonths ? ` · ${b.durationMonths} months` : ''}{b.phone ? ` · ${b.phone}` : ''}
                </div>
                <p style={{ whiteSpace: 'pre-wrap', fontSize: 13, margin: '6px 0 12px' }}>{b.message}</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary" disabled={busyId === b.id}
                    onClick={() => decide(b, true)}>Approve &amp; create lease</button>
                  <button type="button" className="btn btn-ghost" disabled={busyId === b.id}
                    onClick={() => decide(b, false)}>Reject</button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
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
