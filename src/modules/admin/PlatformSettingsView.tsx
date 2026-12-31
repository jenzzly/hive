import React, { useCallback, useEffect, useState } from 'react';
import { getPlatformConfig, updatePlatformConfig } from '../../services/settingsService';
import type { PlatformSettings } from '../../types';
import { LoadingState, ErrorState } from '../../components/StateViews';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../hooks/useToast';

/**
 * Ported from the stranded SuperAdminDashboard "Platform Global Settings"
 * tab. Firestore rules allow only the system admin to write platform/*.
 */
export const PlatformSettingsView: React.FC = () => {
  const { userProfile } = useAuth();
  const { show, ToastContainer } = useToast();
  const [config, setConfig] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setConfig(await getPlatformConfig()); }
    catch (err) { console.error(err); setError('Platform settings could not be loaded.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState label="Loading platform settings…" />;
  if (error || !config) return <ErrorState message={error || 'No settings found.'} onRetry={load} />;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePlatformConfig({ ...config, updatedBy: userProfile?.id || 'system' });
      show('Platform settings saved.');
    } catch (err: any) {
      show(err?.message || 'Save failed. Only the system admin can change these settings.', 'error');
    } finally { setSaving(false); }
  };

  const set = (patch: Partial<PlatformSettings>) => setConfig(c => (c ? { ...c, ...patch } : c));

  return (
    <form className="tv-card" onSubmit={save} style={{ maxWidth: 640 }}>
      <ToastContainer />
      <h2>Platform settings</h2>
      <p style={{ color: 'var(--text-secondary)', margin: '8px 0 20px' }}>
        Service fee and defaults applied across TerraViser.
        {config.updatedAt ? ` Last updated ${String(config.updatedAt).slice(0, 10)}.` : ''}
      </p>
      <div style={{ display: 'grid', gap: 16 }}>
        <label>
          Fee type
          <select className="form-input" value={config.serviceFeeType}
            onChange={e => set({ serviceFeeType: e.target.value as PlatformSettings['serviceFeeType'] })}>
            <option value="percent">Percent of rent</option>
            <option value="fixed">Fixed amount</option>
          </select>
        </label>
        <label>
          Fee percent (%)
          <input className="form-input" type="number" min="0" step="0.1" value={config.serviceFeePercent}
            onChange={e => set({ serviceFeePercent: Number(e.target.value) })} />
        </label>
        <label>
          Fixed fee
          <input className="form-input" type="number" min="0" step="1" value={config.serviceFeeFixed}
            onChange={e => set({ serviceFeeFixed: Number(e.target.value) })} />
        </label>
        <label>
          Default currency
          <select className="form-input" value={config.defaultCurrency}
            onChange={e => set({ defaultCurrency: e.target.value as PlatformSettings['defaultCurrency'] })}>
            <option value="RWF">RWF</option>
            <option value="USD">USD</option>
          </select>
        </label>
        <label>
          Default language
          <select className="form-input" value={config.defaultLanguage}
            onChange={e => set({ defaultLanguage: e.target.value as PlatformSettings['defaultLanguage'] })}>
            <option value="en">English</option>
            <option value="fr">Français</option>
            <option value="rw">Kinyarwanda</option>
          </select>
        </label>
        <button type="submit" className="btn btn-primary" disabled={saving} style={{ minHeight: 44 }}>
          {saving ? 'Saving…' : 'Save settings'}
        </button>
      </div>
    </form>
  );
};
