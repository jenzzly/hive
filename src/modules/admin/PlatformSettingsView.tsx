import React, { useCallback, useEffect, useState } from 'react';
import { getPlatformConfig, updatePlatformConfig } from '../../services/settingsService';
import type { PlatformSettings } from '../../types';
import { LoadingState, ErrorState } from '../../components/StateViews';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../hooks/useToast';
import { useLang } from '../../contexts/LanguageContext';

/**
 * Platform settings (system admin). Grouped fee/defaults sections
 * with dirty/saving/saved state, matching Settings (1 Jan 2027).
 * Firestore rules allow only the system admin to write platform/*.
 */
export const PlatformSettingsView: React.FC = () => {
  const { t } = useLang();
  const { userProfile } = useAuth();
  const { show, ToastContainer } = useToast();
  const [config, setConfig] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'dirty' | 'saved' | 'error'>('idle');

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setConfig(await getPlatformConfig()); }
    catch (err) { console.error(err); setError('Platform settings could not be loaded.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState label={t('loadingPlatformSettings')} />;
  if (error || !config) return <ErrorState message={error || 'No settings found.'} onRetry={load} />;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePlatformConfig({ ...config, updatedBy: userProfile?.id || 'system' });
      setSaveState('saved');
      show('Platform settings saved.');
    } catch (err: any) {
      setSaveState('error');
      show(err?.message || 'Save failed. Only the system admin can change these settings.', 'error');
    } finally { setSaving(false); }
  };

  const set = (patch: Partial<PlatformSettings>) => {
    setSaveState('dirty');
    setConfig(c => (c ? { ...c, ...patch } : c));
  };

  return (
    <form className="tv-settings__detail" onSubmit={save} style={{ maxWidth: 720 }}>
      <ToastContainer />
      <h3>{t('platformSettings')}</h3>
      <p className="tv-settings__detail-sub">
        Service fee and defaults applied across TerraViser.
        {config.updatedAt ? ` Last updated ${String(config.updatedAt).slice(0, 10)}.` : ''}
      </p>

      <div className="tv-settings__group">
        <h4 style={{ marginBottom: 16 }}>Service fee</h4>
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="form-group">
            <label className="form-label" htmlFor="platform-fee-type">Fee type</label>
            <select id="platform-fee-type" className="form-input" value={config.serviceFeeType}
              onChange={e => set({ serviceFeeType: e.target.value as PlatformSettings['serviceFeeType'] })}>
              <option value="percent">Percent of rent</option>
              <option value="fixed">Fixed amount</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="platform-fee-percent">Fee percent (%)</label>
            <input id="platform-fee-percent" className="form-input" type="number" min="0" step="0.1" value={config.serviceFeePercent}
              onChange={e => set({ serviceFeePercent: Number(e.target.value) })} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="platform-fee-fixed">Fixed fee</label>
            <input id="platform-fee-fixed" className="form-input" type="number" min="0" step="1" value={config.serviceFeeFixed}
              onChange={e => set({ serviceFeeFixed: Number(e.target.value) })} />
          </div>
        </div>
      </div>

      <div className="tv-settings__group">
        <h4 style={{ marginBottom: 16 }}>Defaults</h4>
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="form-group">
            <label className="form-label" htmlFor="platform-currency">Default currency</label>
            <select id="platform-currency" className="form-input" value={config.defaultCurrency}
              onChange={e => set({ defaultCurrency: e.target.value as PlatformSettings['defaultCurrency'] })}>
              <option value="RWF">RWF</option>
              <option value="USD">USD</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="platform-language">Default language</label>
            <select id="platform-language" className="form-input" value={config.defaultLanguage}
              onChange={e => set({ defaultLanguage: e.target.value as PlatformSettings['defaultLanguage'] })}>
              <option value="en">English</option>
              <option value="fr">Français</option>
              <option value="rw">Kinyarwanda</option>
            </select>
          </div>
        </div>
      </div>

      <div className="tv-settings__actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save settings'}
        </button>
        {saveState === 'dirty' && <span className="tv-save-state is-dirty" role="status">Unsaved changes</span>}
        {saveState === 'saved' && <span className="tv-save-state is-saved" role="status">✓ Saved</span>}
        {saveState === 'error' && <span className="tv-save-state" role="alert" style={{ color: 'var(--red)' }}>Could not save — try again</span>}
      </div>
    </form>
  );
};
