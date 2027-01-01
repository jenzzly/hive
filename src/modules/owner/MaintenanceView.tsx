import React, { useCallback, useEffect, useState } from 'react';
import type { MaintenanceRequest, MaintenanceStatus } from '../../types';
import { getOwnerRequests, updateMaintenanceRequest } from '../../services/maintenanceService';
import { getOwnerProperties } from '../../services/propertyService';
import { useAuth } from '../../contexts/AuthContext';
import { LoadingState, ErrorState, EmptyState, StatCard } from '../../components/StateViews';
import { useToast } from '../../hooks/useToast';
import { useLang } from '../../contexts/LanguageContext';

/**
 * Owner maintenance. Fixes two live bugs: requests were loaded with
 * getOwnerRequests([]) (always empty) and the summary cards were hardcoded
 * (3 urgent / 8 in progress / 12 resolved) for every owner.
 */
export const MaintenanceView: React.FC = () => {
  const { t } = useLang();
  const { userProfile } = useAuth();
  const { show, ToastContainer } = useToast();
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userProfile?.id) return;
    setLoading(true); setError(null);
    try {
      const properties = await getOwnerProperties(userProfile.id);
      const ids = properties.map(p => p.id);
      const chunks: string[][] = [];
      for (let i = 0; i < ids.length; i += 30) chunks.push(ids.slice(i, i + 30));
      const data = (await Promise.all(chunks.map(c => getOwnerRequests(c)))).flat();
      setRequests(data);
    } catch (err) {
      console.error(err);
      setError('Maintenance requests could not be loaded.');
    } finally { setLoading(false); }
  }, [userProfile?.id]);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (id: string, status: MaintenanceStatus) => {
    setBusyId(id);
    try {
      await updateMaintenanceRequest(id, { status });
      setRequests(prev => prev.map(r => (r.id === id ? { ...r, status } : r)));
      show('Request updated.');
    } catch (err: any) {
      show(err?.message || 'Could not update this request.', 'error');
    } finally { setBusyId(null); }
  };

  if (loading) return <LoadingState label={t('loadingMaintenance')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const urgent = requests.filter(r => r.priority === 'urgent' && r.status !== 'resolved' && r.status !== 'closed').length;
  const inProgress = requests.filter(r => r.status === 'in_progress').length;
  const resolved = requests.filter(r => r.status === 'resolved' || r.status === 'closed').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <ToastContainer />
      <div className="tv-stat-grid">
        <StatCard label={t('urgentRepairs')} value={String(urgent)} />
        <StatCard label={t('inProgress')} value={String(inProgress)} />
        <StatCard label={t('resolved')} value={String(resolved)} hint="All time" />
      </div>
      {requests.length === 0 ? (
        <EmptyState title={t('noMaintenanceRequests')} message="Requests from your renters will appear here." />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
          {requests.map(req => (
            <article key={req.id} className="tv-card">
              <p style={{ textTransform: 'uppercase', fontSize: '0.75rem', fontWeight: 800 }}>{req.priority} · {req.status.replace('_', ' ')}</p>
              <h3 style={{ margin: '8px 0' }}>{req.title}</h3>
              <p style={{ color: 'var(--text-secondary)' }}>{req.description}</p>
              {req.timeline && <p style={{ marginTop: 8 }}>{req.timeline}</p>}
              <label style={{ display: 'block', marginTop: 16 }}>
                Update status
                <select
                  className="form-input"
                  value={req.status}
                  disabled={busyId === req.id}
                  onChange={e => setStatus(req.id, e.target.value as MaintenanceStatus)}
                >
                  <option value="open">Open</option>
                  <option value="in_progress">{t('inProgress')}</option>
                  <option value="resolved">{t('resolved')}</option>
                  <option value="closed">Closed</option>
                </select>
              </label>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
