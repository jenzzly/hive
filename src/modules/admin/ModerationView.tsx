import React, { useCallback, useEffect, useState } from 'react';
import { collection, query, where, limit, getDocs, updateDoc, doc } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateViews';
import { useToast } from '../../hooks/useToast';
import { useLang } from '../../contexts/LanguageContext';

interface PendingProperty {
  id: string; title: string; location: string; ownerId: string;
  type?: string; propertyType?: string; verified?: boolean; status: string;
}

/**
 * Listing moderation. There is no pending_moderation status in the data
 * model, so the queue is "available listings not yet verified" — previously
 * every available listing (including approved ones) showed as Pending and
 * Reject did nothing. Approve sets verified=true; Reject archives the
 * listing (reversible from the property grid). Bounded to 100.
 */
export const ModerationView: React.FC = () => {
  const { t } = useLang();
  const { show, ToastContainer } = useToast();
  const [items, setItems] = useState<PendingProperty[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const q = query(collection(db, 'properties'), where('status', '==', 'available'), limit(100));
      const snap = await getDocs(q);
      const all = snap.docs.map(d => ({ id: d.id, ...d.data() } as PendingProperty));
      setItems(all.filter(p => p.verified !== true));
    } catch (err) {
      console.error(err);
      setError('The moderation queue could not be loaded.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (id: string, kind: 'approve' | 'reject') => {
    if (kind === 'reject' && !window.confirm('Reject and archive this listing? The owner can be asked to fix and resubmit.')) return;
    setBusyId(id);
    try {
      await updateDoc(doc(db, 'properties', id),
        kind === 'approve' ? { verified: true } : { verified: false, status: 'archived' });
      setItems(prev => prev.filter(p => p.id !== id));
      show(kind === 'approve' ? 'Listing approved.' : 'Listing rejected and archived.');
    } catch (err: any) {
      show(err?.message || 'Could not update this listing.', 'error');
    } finally { setBusyId(null); }
  };

  if (loading) return <LoadingState label={t('loadingModeration')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (items.length === 0) {
    return <EmptyState title={t('queueClear')} message="No available listings are waiting for verification." />;
  }

  return (
    <div className="tv-card" style={{ overflowX: 'auto' }}>
      <ToastContainer />
      <h2>{t('listingsAwaitingVerification')}</h2>
      <p style={{ color: 'var(--text-secondary)', margin: '8px 0 16px' }}>
        Available listings that have not been verified yet.
      </p>
      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
        <thead><tr><th>Property</th><th>Location</th><th>Owner</th><th>Actions</th></tr></thead>
        <tbody>
          {items.map(p => (
            <tr key={p.id}>
              <td style={{ padding: '12px 8px' }}><strong>{p.title}</strong><br /><small>{p.type || p.propertyType || ''}</small></td>
              <td style={{ padding: '12px 8px' }}>{p.location}</td>
              <td style={{ padding: '12px 8px' }}>{p.ownerId}</td>
              <td style={{ padding: '12px 8px' }}>
                <div className="tv-actions">
                  <button type="button" className="btn btn-primary btn-sm" disabled={busyId === p.id} onClick={() => act(p.id, 'approve')}>Approve</button>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={busyId === p.id} onClick={() => act(p.id, 'reject')}>Reject</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
