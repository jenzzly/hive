import React, { useCallback, useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db, auth } from '../../services/firebase';
import { LoadingState, StatCard } from '../../components/StateViews';
import { useLang } from '../../contexts/LanguageContext';

/**
 * Honest system health: only checks that actually run are shown.
 * Replaces fabricated latencies/health scores ("Database Cluster 14ms",
 * "99.9% uptime") that were hardcoded and always green.
 * Storage/email/payment providers have no health endpoint in this app,
 * so they are labelled "Not monitored" instead of "Operational".
 */
export const SystemHealthView: React.FC = () => {
  const { t } = useLang();
  const [loading, setLoading] = useState(true);
  const [firestoreMs, setFirestoreMs] = useState<number | null>(null);
  const [firestoreOk, setFirestoreOk] = useState<boolean | null>(null);
  const [online, setOnline] = useState(navigator.onLine);

  const check = useCallback(async () => {
    setLoading(true);
    setOnline(navigator.onLine);
    const started = performance.now();
    try {
      await getDoc(doc(db, 'platform', 'settings'));
      setFirestoreMs(Math.round(performance.now() - started));
      setFirestoreOk(true);
    } catch (err) {
      console.error(err);
      setFirestoreMs(null);
      setFirestoreOk(false);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { check(); }, [check]);

  if (loading) return <LoadingState label={t('checkingFirestore')} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="tv-stat-grid">
        <StatCard
          label="Firestore"
          value={firestoreOk ? 'Reachable' : 'Unreachable'}
          hint={firestoreMs !== null ? `platform/settings read in ${firestoreMs} ms (this browser)` : 'Read failed — check rules/network'}
        />
        <StatCard label={t('yourConnection')} value={online ? 'Online' : 'Offline'} hint="Browser network status" />
        <StatCard
          label={t('signedInAs')}
          value={auth.currentUser?.email || '—'}
          hint="Firebase Auth session in this browser"
        />
        <StatCard label={t('fileStorage')} value="Not monitored" hint="No health endpoint; uploads are the only signal" />
        <StatCard label="Email (EmailJS)" value="Not monitored" hint="No health endpoint in this app" />
        <StatCard label={t('payments')} value="Manual proof" hint="Rent is verified from uploaded proof; no gateway" />
      </div>
      <div className="tv-actions">
        <button type="button" className="btn btn-primary" onClick={check}>Run check again</button>
      </div>
    </div>
  );
};
