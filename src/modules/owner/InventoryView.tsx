import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getOwnerProperties, archiveProperty, updateProperty } from '../../services/propertyService';
import { getOwnerContracts } from '../../services/contractService';
import { loadRentRoll, currentMonthKey, type RentRollRow } from '../../services/rentRollService';
import { UnitService } from '../../features/properties/unitService';
import { getPropertyUnits, updateUnit } from '../../services/unitService';
import { PropertyForm } from '../../features/properties/PropertyForm';
import { UnitForm } from '../../features/properties/UnitForm';
import { HomeIcon, PlusIcon } from '../../components/Icons';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../hooks/useToast';
import { ErrorState } from '../../components/StateViews';
import { useLang, type TranslationKey } from '../../contexts/LanguageContext';
import type { Contract, Property } from '../../types';

/**
 * Owner inventory (2 Jan 2027 redesign): compact SaaS table on desktop,
 * cards on mobile. One row per property with units, occupancy, lease and
 * this-month rent status; expand a row for its units.
 *
 * Two unit stores exist (top-level `units`, read by rent roll / public
 * detail / analytics; and `properties/{id}/units`, written by the old
 * inventory). This view reads BOTH and dedupes by id so nothing an owner
 * created disappears; UnitForm now writes the canonical top-level store
 * (mirroring legacy subcollection units on edit), so the split heals.
 * Per-property unit fetches use allSettled: one denied/failed property
 * degrades to a warning, never a whole-page permission error.
 */

type AnyUnit = {
  id: string; propertyId: string; title?: string; unitNumber?: string;
  status?: string; price?: number; baseRent?: number; currency?: string;
  images?: string[]; currentTenantId?: string; source: 'top' | 'sub';
};
type OccFilter = 'all' | 'vacant' | 'partial' | 'full' | 'none';
type SortKey = 'newest' | 'name' | 'rent' | 'vacancy';

const OCCUPIED = new Set(['occupied', 'vacating']);
const VACANT = new Set(['available', 'reserved', 'draft', 'maintenance_hold']);
const unitRent = (u: AnyUnit) => u.baseRent ?? u.price ?? 0;
const isArchivedUnit = (u: AnyUnit) => u.status === 'archived' || u.status === 'cancelled';

function statusKey(status?: string): TranslationKey {
  switch (status) {
    case 'occupied': return 'occupied';
    case 'available': return 'available';
    case 'archived': return 'archived';
    case 'reserved': return 'invReserved';
    case 'draft': return 'invDraft';
    case 'maintenance_hold': return 'invMaintenanceHold';
    case 'vacating': return 'invVacating';
    default: return 'available';
  }
}
function pillClass(status?: string): string {
  if (status === 'occupied') return 'inv-pill inv-pill--ok';
  if (status === 'available') return 'inv-pill';
  if (status === 'archived' || status === 'cancelled') return 'inv-pill inv-pill--muted';
  return 'inv-pill inv-pill--warn';
}

export const InventoryView: React.FC = () => {
  const { t, formatCurrency, formatNumber } = useLang();
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const { show, ToastContainer } = useToast();
  const [properties, setProperties] = useState<Property[]>([]);
  const [unitsByProp, setUnitsByProp] = useState<Record<string, AnyUnit[]>>({});
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [rentRows, setRentRows] = useState<RentRollRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [unitsWarn, setUnitsWarn] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [occFilter, setOccFilter] = useState<OccFilter>('all');
  const [sort, setSort] = useState<SortKey>('newest');
  const [view, setView] = useState<'table' | 'cards'>('table');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [unitFormFor, setUnitFormFor] = useState<{ property: Property; unit?: AnyUnit } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!userProfile?.id) return;
    setLoading(true);
    setLoadError(null);
    try {
      const props = await getOwnerProperties(userProfile.id);
      setProperties(props);
      // Units (both stores) + contracts + rent roll degrade independently.
      const [unitResults, contractRes, rentRes] = await Promise.all([
        Promise.allSettled(props.map(async p => {
          const [top, sub] = await Promise.allSettled([
            getPropertyUnits(p.id), UnitService.getUnitsByProperty(p.id),
          ]);
          if (top.status === 'rejected' && sub.status === 'rejected') throw top.reason;
          const merged = new Map<string, AnyUnit>();
          if (sub.status === 'fulfilled') {
            for (const u of sub.value as any[]) merged.set(u.id, { ...u, propertyId: p.id, source: 'sub' });
          }
          if (top.status === 'fulfilled') {
            for (const u of top.value as any[]) merged.set(u.id, { ...merged.get(u.id), ...u, propertyId: p.id, source: 'top' });
          }
          return { id: p.id, units: [...merged.values()].filter(u => !isArchivedUnit(u)) };
        })),
        Promise.allSettled([getOwnerContracts(userProfile.id)]),
        Promise.allSettled([loadRentRoll(userProfile.id, currentMonthKey())]),
      ]);
      const map: Record<string, AnyUnit[]> = {};
      let warn = false;
      unitResults.forEach((r, i) => {
        if (r.status === 'fulfilled') map[r.value.id] = r.value.units;
        else { map[props[i].id] = []; warn = true; }
      });
      setUnitsByProp(map);
      setUnitsWarn(warn);
      if (contractRes[0].status === 'fulfilled') setContracts(contractRes[0].value);
      if (rentRes[0].status === 'fulfilled') setRentRows(rentRes[0].value.rows);
    } catch (err) {
      console.error(err);
      setLoadError(t('invLoadError'));
    }
    setLoading(false);
  }, [userProfile?.id, t]);

  useEffect(() => { load(); }, [load]);

  const derived = useMemo(() => properties.map(p => {
    const units = unitsByProp[p.id] ?? [];
    const occupied = units.filter(u => OCCUPIED.has(u.status ?? '') || u.currentTenantId).length;
    const vacant = units.filter(u => VACANT.has(u.status ?? '') && !u.currentTenantId).length;
    const rentByCurrency = new Map<string, number>();
    for (const u of units) {
      const cur = u.currency || p.currency || 'RWF';
      rentByCurrency.set(cur, (rentByCurrency.get(cur) ?? 0) + unitRent(u));
    }
    const activeContracts = contracts.filter(c => c.propertyId === p.id && (c.status === 'active' || c.status === 'on_notice'));
    const rows = rentRows.filter(r => r.propertyId === p.id && r.status !== 'vacant');
    const rentStatus = rows.some(r => r.status === 'overdue' || r.status === 'partial') ? 'overdue'
      : rows.some(r => r.status === 'pending-proof') ? 'pending'
      : rows.length && rows.every(r => r.status === 'paid') ? 'paid'
      : rows.length ? 'due' : null;
    const occ: OccFilter = units.length === 0 ? 'none'
      : occupied === 0 ? 'vacant' : occupied >= units.length ? 'full' : 'partial';
    return { p, units, occupied, vacant, rentByCurrency, activeContracts, rentStatus, occ };
  }), [properties, unitsByProp, contracts, rentRows]);

  const stats = useMemo(() => {
    const live = derived.filter(d => d.p.status !== 'archived');
    const units = live.reduce((s, d) => s + d.units.length, 0);
    const occupied = live.reduce((s, d) => s + d.occupied, 0);
    const rent = new Map<string, number>();
    for (const d of live) for (const [cur, v] of d.rentByCurrency) rent.set(cur, (rent.get(cur) ?? 0) + v);
    return {
      properties: live.length, units, occupied,
      vacant: live.reduce((s, d) => s + d.vacant, 0),
      pct: units ? Math.round((occupied / units) * 100) : 0,
      rent: [...rent.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]),
    };
  }, [derived]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = derived.filter(d => {
      if (statusFilter !== 'all' && d.p.status !== statusFilter) return false;
      if (occFilter !== 'all' && d.occ !== occFilter) return false;
      if (!q) return true;
      const hay = [d.p.title, d.p.location, d.p.type, d.p.category,
        ...d.units.map(u => `${u.title ?? ''} ${u.unitNumber ?? ''}`),
        ...d.activeContracts.map(c => c.tenantName ?? '')].join(' ').toLowerCase();
      return hay.includes(q);
    });
    const rentTotal = (d: typeof list[number]) => [...d.rentByCurrency.values()].reduce((a, b) => a + b, 0);
    switch (sort) {
      case 'name': list.sort((a, b) => a.p.title.localeCompare(b.p.title)); break;
      case 'rent': list.sort((a, b) => rentTotal(b) - rentTotal(a)); break;
      case 'vacancy': list.sort((a, b) => b.vacant - a.vacant); break;
      default: list.sort((a, b) => (b.p.createdAt || '').localeCompare(a.p.createdAt || ''));
    }
    return list;
  }, [derived, search, statusFilter, occFilter, sort]);

  const toggleSelect = (id: string) => setSelected(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const archiveOne = async (p: Property) => {
    if (!window.confirm(t('invArchiveConfirm', { name: p.title }))) return;
    setBusy(true);
    try {
      await archiveProperty(p.id, userProfile?.id);
      show(t('invArchivedToast'));
      setSelected(prev => { const n = new Set(prev); n.delete(p.id); return n; });
      await load();
    } catch { show(t('invArchiveFailed'), 'error'); }
    setBusy(false);
  };

  const restoreOne = async (p: Property) => {
    setBusy(true);
    try {
      await updateProperty(p.id, { status: 'available' });
      show(t('invRestoredToast'));
      await load();
    } catch { show(t('invArchiveFailed'), 'error'); }
    setBusy(false);
  };

  const bulkArchive = async () => {
    const targets = properties.filter(p => selected.has(p.id) && p.status !== 'archived');
    if (!targets.length || !window.confirm(t('invBulkArchiveConfirm', { count: targets.length }))) return;
    setBusy(true);
    let failed = 0;
    for (const p of targets) {
      try { await archiveProperty(p.id, userProfile?.id); } catch { failed += 1; }
    }
    show(failed ? t('invArchiveFailed') : t('invArchivedToast'), failed ? 'error' : undefined);
    setSelected(new Set());
    await load();
    setBusy(false);
  };

  const exportCsv = () => {
    const rows = [['Property', 'Location', 'Status', 'Units', 'Occupied', 'Vacant', 'Rent potential', 'Currency'],
      ...shown.map(d => [d.p.title, d.p.location ?? '', d.p.status, d.units.length, d.occupied, d.vacant,
        [...d.rentByCurrency.values()].reduce((a, b) => a + b, 0),
        [...d.rentByCurrency.keys()].join('/') || d.p.currency || ''])];
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'terraviser-inventory.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const archiveUnit = async (p: Property, u: AnyUnit) => {
    if (!window.confirm(`${t('invArchiveUnit')}: ${u.title || u.unitNumber || u.id}?`)) return;
    setBusy(true);
    try {
      // Archive in both stores: a mirrored legacy unit must not
      // reappear from the copy that was not archived.
      const results = await Promise.allSettled([
        updateUnit(u.id, { status: 'archived' }),
        UnitService.updateUnit(p.id, u.id, { status: 'archived' } as any),
      ]);
      if (results.every(r => r.status === 'rejected')) throw new Error('archive failed');
      show(t('invUnitArchived'));
      await load();
    } catch { show(t('invArchiveFailed'), 'error'); }
    setBusy(false);
  };

  if (loadError) return <ErrorState message={loadError} onRetry={load} />;

  const rentLabel = (d: typeof shown[number]) => {
    const entries = [...d.rentByCurrency.entries()].filter(([, v]) => v > 0);
    if (entries.length) return entries.map(([cur, v]) => formatCurrency(v, cur as any)).join(' + ');
    return d.p.price ? formatCurrency(d.p.price, d.p.currency) : '—';
  };
  const leaseLabel = (d: typeof shown[number]) => {
    if (!d.activeContracts.length) return <span className="inv-pill inv-pill--muted">{t('invNoLease')}</span>;
    const notice = d.activeContracts.some(c => c.status === 'on_notice');
    return (
      <>
        <span className={notice ? 'inv-pill inv-pill--warn' : 'inv-pill inv-pill--ok'}>
          {notice ? t('invLeaseNotice') : t('invLeaseActive')}
        </span>
        {d.rentStatus && (
          <span className={d.rentStatus === 'overdue' ? 'inv-pill inv-pill--bad'
            : d.rentStatus === 'paid' ? 'inv-pill inv-pill--ok' : 'inv-pill inv-pill--warn'} style={{ marginLeft: 6 }}>
            {t(d.rentStatus === 'overdue' ? 'invRentOverdue'
              : d.rentStatus === 'paid' ? 'invRentPaid'
              : d.rentStatus === 'pending' ? 'invRentPending' : 'invRentDue')}
          </span>
        )}
      </>
    );
  };
  const thumb = (images?: string[], alt = '') => (
    <span className="inv-thumb">{images?.[0] ? <img src={images[0]} alt={alt} loading="lazy" /> : <HomeIcon size={20} />}</span>
  );
  const actions = (d: typeof shown[number]) => (
    <div className="inv-actions">
      <button type="button" className="btn btn-ghost" aria-expanded={expanded === d.p.id}
        onClick={() => setExpanded(expanded === d.p.id ? null : d.p.id)}>{t('invManageUnits')}</button>
      <button type="button" className="btn btn-ghost" onClick={() => setUnitFormFor({ property: d.p })}>
        <PlusIcon size={15} /> {t('invAddUnit')}
      </button>
      <button type="button" className="btn btn-ghost" onClick={() => setEditingProperty(d.p)}>{t('edit')}</button>
      {d.p.status === 'archived'
        ? <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => restoreOne(d.p)}>{t('invRestoreProperty')}</button>
        : <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => archiveOne(d.p)}>{t('archive')}</button>}
    </div>
  );
  const unitList = (d: typeof shown[number]) => (
    <div className="inv-unitlist">
      {d.units.length === 0 ? (
        <div className="inv-unit">
          <span>{t('invNoUnits')}</span>
          <button type="button" className="btn btn-primary" onClick={() => setUnitFormFor({ property: d.p })}>{t('invAddFirstUnit')}</button>
        </div>
      ) : d.units.map(u => (
        <div key={u.id} className="inv-unit">
          {thumb(u.images, u.title)}
          <span style={{ flex: '1 1 160px', minWidth: 0 }}>
            <span className="inv-name">{u.unitNumber ? `${u.unitNumber} · ` : ''}{u.title || t('unit')}</span>
            <span className="inv-meta" style={{ display: 'block' }}>
              {unitRent(u) ? `${formatCurrency(unitRent(u), (u.currency || d.p.currency || 'RWF') as any)}${t('perMonth')}` : '—'}
            </span>
          </span>
          <span className={pillClass(u.currentTenantId ? 'occupied' : u.status)}>{t(statusKey(u.currentTenantId ? 'occupied' : u.status))}</span>
          <button type="button" className="btn btn-ghost" onClick={() => setUnitFormFor({ property: d.p, unit: u })}>{t('invEditUnit')}</button>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => archiveUnit(d.p, u)}>{t('invArchiveUnit')}</button>
        </div>
      ))}
    </div>
  );

  return (
    <div className="inv">
      <ToastContainer />
      <header className="inv-head">
        <div>
          <h1>{t('propertyPortfolio')}</h1>
          <p>{t('invSub')}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowAddForm(true)}>
          <PlusIcon size={16} /> {t('invAddProperty')}
        </button>
      </header>

      <section className="inv-stats" aria-label={t('invOccupancy')}>
        <div className="inv-stat"><b>{formatNumber(stats.properties)}</b><span>{t('invPropertiesStat')}</span></div>
        <div className="inv-stat"><b>{formatNumber(stats.units)}</b><span>{t('invUnits')}</span></div>
        <div className="inv-stat"><b>{formatNumber(stats.occupied)}</b><span>{t('occupied')}</span></div>
        <div className="inv-stat"><b>{formatNumber(stats.vacant)}</b><span>{t('invVacant')}</span></div>
        <div className="inv-stat">
          <b>{stats.units ? `${stats.pct}%` : '—'}</b>
          <span>{t('invOccupancy')}{stats.rent.length ? ` · ${stats.rent.map(([c, v]) => formatCurrency(v, c as any)).join(' + ')}` : ''}</span>
        </div>
      </section>

      {unitsWarn && <div className="inv-warn" role="status">{t('invUnitsLoadWarn')}</div>}

      <div className="inv-bar">
        <input className="form-input inv-search" type="search" value={search}
          onChange={e => setSearch(e.target.value)} placeholder={t('invSearchPh')} aria-label={t('search')} />
        <select className="form-input" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label={t('invStatusFilter')}>
          <option value="all">{t('invAllStatuses')}</option>
          <option value="available">{t('available')}</option>
          <option value="occupied">{t('occupied')}</option>
          <option value="archived">{t('archived')}</option>
        </select>
        <select className="form-input" value={occFilter} onChange={e => setOccFilter(e.target.value as OccFilter)} aria-label={t('invOccupancyFilter')}>
          <option value="all">{t('invAllOccupancy')}</option>
          <option value="vacant">{t('invVacant')}</option>
          <option value="partial">{t('invPartial')}</option>
          <option value="full">{t('invFull')}</option>
          <option value="none">{t('invNoUnits')}</option>
        </select>
        <select className="form-input" value={sort} onChange={e => setSort(e.target.value as SortKey)} aria-label={t('invSortBy')}>
          <option value="newest">{t('invSortNewest')}</option>
          <option value="name">{t('invSortName')}</option>
          <option value="rent">{t('invSortRent')}</option>
          <option value="vacancy">{t('invSortVacancy')}</option>
        </select>
        <span className="inv-seg" role="group" aria-label={t('invViewMode')}>
          <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>{t('invTableView')}</button>
          <button type="button" aria-pressed={view === 'cards'} onClick={() => setView('cards')}>{t('invCardsView')}</button>
        </span>
      </div>

      {selected.size > 0 && (
        <div className="inv-bulk">
          <span>{t('invSelected', { count: selected.size })}</span>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={bulkArchive}>{t('invBulkArchive')}</button>
          <button type="button" className="btn btn-ghost" onClick={exportCsv}>{t('invExportCsv')}</button>
          <button type="button" className="btn btn-ghost" onClick={() => setSelected(new Set())}>{t('invClearSelection')}</button>
        </div>
      )}

      {loading ? (
        <div className="inv-empty"><div className="spinner" /><p>{t('loadingPortfolio')}</p></div>
      ) : properties.length === 0 ? (
        <div className="inv-empty">
          <HomeIcon size={36} />
          <h2>{t('portfolioEmpty')}</h2>
          <p>{t('invEmptySub')}</p>
          <button type="button" className="btn btn-primary" onClick={() => setShowAddForm(true)}>{t('invAddProperty')}</button>
        </div>
      ) : shown.length === 0 ? (
        <div className="inv-empty">
          <h2>{t('invNoResults')}</h2>
          <button type="button" className="btn btn-primary"
            onClick={() => { setSearch(''); setStatusFilter('all'); setOccFilter('all'); }}>{t('invClearSearch')}</button>
        </div>
      ) : (
        <>
          {view === 'table' && (
            <div className="inv-tablewrap">
              <table className="inv-table">
                <thead>
                  <tr>
                    <th><input type="checkbox" className="inv-check" aria-label={t('invSelectAll')}
                      checked={shown.length > 0 && shown.every(d => selected.has(d.p.id))}
                      onChange={e => setSelected(e.target.checked ? new Set(shown.map(d => d.p.id)) : new Set())} /></th>
                    <th>{t('invPropertyCol')}</th>
                    <th>{t('status')}</th>
                    <th>{t('invUnits')} · {t('invOccupancy')}</th>
                    <th>{t('invRentCol')}</th>
                    <th>{t('invLeaseCol')}</th>
                    <th>{t('invActionsCol')}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(d => (
                    <React.Fragment key={d.p.id}>
                      <tr>
                        <td><input type="checkbox" className="inv-check" checked={selected.has(d.p.id)}
                          aria-label={t('invSelectProperty', { name: d.p.title })}
                          onChange={() => toggleSelect(d.p.id)} /></td>
                        <td>
                          <div className="inv-prop">
                            {thumb(d.p.images, d.p.title)}
                            <span style={{ minWidth: 0 }}>
                              <span className="inv-name">{d.p.title}</span>
                              <span className="inv-meta" style={{ display: 'block' }}>
                                {[d.p.location, d.p.type, d.p.isPublic ? t('invPublic') : t('invPrivate')].filter(Boolean).join(' · ')}
                              </span>
                            </span>
                          </div>
                        </td>
                        <td><span className={pillClass(d.p.status)}>{t(statusKey(d.p.status))}</span></td>
                        <td className="inv-occ">
                          {d.units.length ? t('invUnitCount', { occupied: d.occupied, total: d.units.length }) : t('invNoUnits')}
                          {d.units.length > 0 && (
                            <span className="inv-occbar"><i style={{ width: `${Math.round((d.occupied / d.units.length) * 100)}%` }} /></span>
                          )}
                        </td>
                        <td>{rentLabel(d)}</td>
                        <td>{leaseLabel(d)}</td>
                        <td>{actions(d)}</td>
                      </tr>
                      {expanded === d.p.id && (
                        <tr className="inv-units"><td colSpan={7}>{unitList(d)}</td></tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className={view === 'cards' ? 'inv-cards' : 'inv-cards inv-cards--auto'}>
            {shown.map(d => (
              <article key={d.p.id} className="inv-card">
                <div className="inv-card__img">
                  {d.p.images?.[0] ? <img src={d.p.images[0]} alt={d.p.title} loading="lazy" /> : <HomeIcon size={36} />}
                </div>
                <div className="inv-card__body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                    <span>
                      <span className="inv-name">{d.p.title}</span>
                      <span className="inv-meta" style={{ display: 'block' }}>{[d.p.location, d.p.type].filter(Boolean).join(' · ')}</span>
                    </span>
                    <input type="checkbox" className="inv-check" checked={selected.has(d.p.id)}
                      aria-label={t('invSelectProperty', { name: d.p.title })} onChange={() => toggleSelect(d.p.id)} />
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span className={pillClass(d.p.status)}>{t(statusKey(d.p.status))}</span>
                    {leaseLabel(d)}
                  </div>
                  <div className="inv-meta">
                    {d.units.length ? t('invUnitCount', { occupied: d.occupied, total: d.units.length }) : t('invNoUnits')}
                    {' · '}{rentLabel(d)}{t('perMonth')}
                  </div>
                  {d.units.length > 0 && (
                    <span className="inv-occbar"><i style={{ width: `${Math.round((d.occupied / d.units.length) * 100)}%` }} /></span>
                  )}
                  {actions(d)}
                  {expanded === d.p.id && unitList(d)}
                </div>
              </article>
            ))}
          </div>

          <p className="inv-foot">
            {t('invShowing', { shown: shown.length, total: properties.length })}
            {' · '}
            <button type="button" className="btn btn-ghost" onClick={exportCsv}>{t('invExportCsv')}</button>
            <button type="button" className="btn btn-ghost" onClick={() => navigate('/dashboard?view=finance')}>{t('invFinance')}</button>
          </p>
        </>
      )}

      {(showAddForm || editingProperty) && (
        <PropertyForm
          property={editingProperty || undefined}
          onClose={() => { setShowAddForm(false); setEditingProperty(null); }}
          onSuccess={() => { setShowAddForm(false); setEditingProperty(null); load(); }}
        />
      )}
      {unitFormFor && (
        <UnitForm
          propertyId={unitFormFor.property.id}
          unit={unitFormFor.unit as any}
          onClose={() => setUnitFormFor(null)}
          onSuccess={() => { setUnitFormFor(null); setExpanded(unitFormFor.property.id); load(); }}
        />
      )}
    </div>
  );
};
