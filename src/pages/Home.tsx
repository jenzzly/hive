import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getPublicProperties } from '../services/propertyService';
import { useLang } from '../contexts/LanguageContext';
import { getCategories, getTypes, getSubcategories } from '../utils/propertyTaxonomy';
import PropertyCard from '../components/PropertyCard';
import { useSettings } from '../contexts/SettingsContext';
import { useAuth } from '../contexts/AuthContext';
import { normalizeJourneyRole } from '../components/JourneyNav';
import { getCurrencySymbol } from '../utils/format';
import type { Property } from '../types';

interface Filters {
  location: string;
  category: string;
  type: string;
  subcategory: string;
  minPrice: number;
  maxPrice: number;
}

const EMPTY_FILTERS: Filters = {
  location: '', category: '', type: '', subcategory: '', minPrice: 0, maxPrice: 0,
};

/*
 * Quick type chips (House / Apartment / Villa).
 * Taxonomy evidence (staged phase2 types + main Home stats): category
 * "Residential" with types "House" and "Apartment" exist; "Villa" is NOT a
 * PropertyType and no staged file evidences it as a subcategory value.
 * So chips resolve at runtime against the live taxonomy:
 *   1. label is a Residential type        -> category + type filter
 *   2. label is a subcategory of some type -> category + type + subcategory
 *   3. otherwise (Villa today)             -> keyword search, which matches
 *      title / description / location, so homes listed as villas surface.
 * If Villa is added to the taxonomy later, the chip upgrades itself.
 */
const QUICK_TYPES = ['House', 'Apartment', 'Villa'] as const;

export default function Home() {
  const { t } = useLang();
  const { userProfile } = useAuth();
  const journeyRole = normalizeJourneyRole(userProfile?.role);
  // Route by role with graceful fallback: sending a signed-in system
  // admin to /register bounced them with a permission error.
  const listPropertyTo = !journeyRole ? '/register'
    : journeyRole === 'owner' ? '/dashboard?view=inventory'
    : journeyRole === 'renter' ? '/my-rent'
    : '/system-admin?view=moderation';
  const listPropertyLabel = !journeyRole ? t('listYourProperty')
    : journeyRole === 'owner' ? t('manageYourProperties')
    : journeyRole === 'renter' ? t('goToMyHome')
    : t('reviewListings');
  const { defaultCurrency } = useSettings();
  const [all, setAll] = useState<Property[]>([]);
  const [filtered, setFiltered] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>({ ...EMPTY_FILTERS });
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  useEffect(() => {
    getPublicProperties()
      .then(data => {
        const sorted = [...data].sort((a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setAll(sorted);
        setFiltered(sorted);
      })
      .catch((err) => {
        console.error(err);
        setLoadError(t('propertiesLoadError'));
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);

  useEffect(() => {
    let res = [...all];

    // Global Search (Location, Title, Description)
    if (filters.location) {
      const q = filters.location.toLowerCase();
      res = res.filter(p =>
        p.location.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    }

    if (filters.category)
      res = res.filter(p => (p as any).category === filters.category);

    if (filters.type)
      res = res.filter(p => (p as any).type === filters.type);

    if (filters.subcategory)
      res = res.filter(p => (p as any).subcategory === filters.subcategory);

    const priceRangeInvalid = filters.minPrice > 0 && filters.maxPrice > 0 && filters.minPrice > filters.maxPrice;
    if (!priceRangeInvalid && (filters.minPrice > 0 || filters.maxPrice > 0)) {
      res = res.filter(p => {
        // Convert property price to filter currency (defaultCurrency)
        let priceInFilterCurrency = p.price;
        if (p.currency !== defaultCurrency) {
          if (p.currency === 'USD' && defaultCurrency === 'RWF') {
            priceInFilterCurrency = p.price * 1300;
          } else if (p.currency === 'RWF' && defaultCurrency === 'USD') {
            priceInFilterCurrency = p.price / 1300;
          }
        }

        if (filters.minPrice > 0 && priceInFilterCurrency < filters.minPrice) return false;
        if (filters.maxPrice > 0 && priceInFilterCurrency > filters.maxPrice) return false;
        return true;
      });
    }

    setFiltered(res);
    setPage(1);
  }, [filters, all, defaultCurrency]);

  const resetFilters = () => {
    (document.activeElement as HTMLElement | null)?.blur();
    setFilters({ ...EMPTY_FILTERS });
    setFiltered(all);
    setPage(1);
  };

  const sf = (patch: Partial<Filters>) => setFilters(f => ({ ...f, ...patch }));
  const hasFilters = Object.values(filters).some(v => v !== '' && v !== 0);
  // Dot = panel filters only; location search alone must not leave a stale dot after clear.
  const hasPanelFilters = !!(filters.category || filters.type || filters.subcategory || filters.minPrice || filters.maxPrice);
  const priceRangeInvalid = filters.minPrice > 0 && filters.maxPrice > 0 && filters.minPrice > filters.maxPrice;

  const categories = getCategories();
  const types = getTypes(filters.category);
  const subcategories = getSubcategories(filters.category, filters.type);

  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);

  // ── Quick type chips ──────────────────────────────────────────────
  const residentialTypes = getTypes('Residential');
  const quickTypePatch = (label: string): Partial<Filters> => {
    if (residentialTypes.includes(label)) {
      return { category: 'Residential', type: label, subcategory: '' };
    }
    for (const type of residentialTypes) {
      if (getSubcategories('Residential', type).includes(label)) {
        return { category: 'Residential', type, subcategory: label };
      }
    }
    return { category: 'Residential', type: '', subcategory: '', location: label.toLowerCase() };
  };
  const isQuickTypeActive = (label: string) => {
    const patch = quickTypePatch(label);
    return filters.category === patch.category
      && filters.type === (patch.type ?? '')
      && filters.subcategory === (patch.subcategory ?? '')
      && (patch.location === undefined || filters.location === patch.location);
  };
  const toggleQuickType = (label: string) => {
    if (isQuickTypeActive(label)) {
      const patch = quickTypePatch(label);
      sf({
        category: '', type: '', subcategory: '',
        ...(patch.location !== undefined ? { location: '' } : {}),
      });
    } else {
      sf(quickTypePatch(label));
    }
  };
  const countFor = (label: string) =>
    all.filter(p => (p as any).type === label || (p as any).subcategory === label).length;

  return (
    <div style={{ background: 'var(--white)', minHeight: '100vh' }}>

      {/* ── Hero / Search: centred gradient panel (1 Jan 2027) ──────
          Segmented House/Apartment/Villa toggle, inline white search
          input (56px) + action, helper line. Filter logic unchanged. */}
      <section className="tv-hero">
        <div style={S.inner}>
          <div className="tv-hero-panel">
            <h1>{t('heroTitle')}</h1>
            <p className="tv-hero-sub">{t('heroSub')}</p>

            <div className="tv-segmented" role="group" aria-label={t('propertyType')} style={{ marginBottom: 16 }}>
              <button
                type="button"
                className={!QUICK_TYPES.some(l => isQuickTypeActive(l)) ? 'is-active' : ''}
                aria-pressed={!QUICK_TYPES.some(l => isQuickTypeActive(l))}
                onClick={() => {
                  const active = QUICK_TYPES.find(l => isQuickTypeActive(l));
                  if (active) toggleQuickType(active);
                }}
              >
                {t('allHomes')}
              </button>
              {QUICK_TYPES.map(label => {
                const active = isQuickTypeActive(label);
                const count = countFor(label);
                return (
                  <button
                    key={label}
                    type="button"
                    className={active ? 'is-active' : ''}
                    aria-pressed={active}
                    onClick={() => toggleQuickType(label)}
                  >
                    {t(label === 'House' ? 'house' : label === 'Apartment' ? 'apartment' : 'villa')}{count > 0 ? ` (${count})` : ''}
                  </button>
                );
              })}
            </div>

            <div className="tv-search">
              <div className="tv-search__row">
                <div className="tv-search__field">
                  <span style={S.searchIcon} aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--violet-700)" strokeWidth="2.5">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                  </span>
                  <input
                    type="search" enterKeyHint="search" autoComplete="off"
                    aria-label={t('searchByArea')}
                    placeholder={t('searchLocation')}
                    value={filters.location}
                    onChange={e => sf({ location: e.target.value })}
                    onKeyDown={e => e.key === 'Enter' && setShowFilters(false)}
                  />
                  {filters.location && (
                    <button onClick={() => sf({ location: '' })} style={S.clearX} aria-label={t('clearLocationSearch')}>✕</button>
                  )}
                </div>

                <button
                  onClick={() => setShowFilters(o => !o)}
                  aria-expanded={showFilters}
                  className="tv-search__filters"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <line x1="4" y1="6" x2="20" y2="6" /><line x1="8" y1="12" x2="16" y2="12" /><line x1="11" y1="18" x2="13" y2="18" />
                  </svg>
                  {t('filters')}
                  {hasPanelFilters && <span style={S.filterDot} aria-hidden="true" />}
                </button>

                <button onClick={() => setShowFilters(false)} className="tv-search__go">
                  {t('search')}
                </button>
              </div>

              {/* Expanded filters */}
              {showFilters && (
                <div className="tv-search__panel">
                  <div style={S.filterGrid}>
                    <div className="form-group">
                      <label className="form-label" htmlFor="tv-filter-category">{t('category')}</label>
                      <select id="tv-filter-category" className="form-input" value={filters.category}
                        onChange={e => sf({ category: e.target.value, type: '', subcategory: '' })}>
                        <option value="">{t('anyCategory')}</option>
                        {categories.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="tv-filter-type">{t('type')}</label>
                      <select id="tv-filter-type" className="form-input" value={filters.type} disabled={!filters.category}
                        onChange={e => sf({ type: e.target.value, subcategory: '' })}>
                        <option value="">{t('anyType')}</option>
                        {types.map(t2 => <option key={t2} value={t2}>{t2}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="tv-filter-subcategory">{t('subcategory')}</label>
                      <select id="tv-filter-subcategory" className="form-input" value={filters.subcategory} disabled={!filters.type}
                        onChange={e => sf({ subcategory: e.target.value })}>
                        <option value="">{t('anySubcategory')}</option>
                        {subcategories.map(s2 => <option key={s2} value={s2}>{s2}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="tv-filter-min">{t('minPrice')}</label>
                      <input id="tv-filter-min" type="number" inputMode="numeric" min="0" className="form-input" style={priceRangeInvalid ? S.inputError : undefined} aria-invalid={priceRangeInvalid} aria-describedby={priceRangeInvalid ? 'tv-price-error' : undefined} placeholder={`${getCurrencySymbol(defaultCurrency)}0`}
                        value={filters.minPrice || ''}
                        onChange={e => sf({ minPrice: Number(e.target.value) })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="tv-filter-max">{t('maxPrice')}</label>
                      <input id="tv-filter-max" type="number" inputMode="numeric" min="0" className="form-input" style={priceRangeInvalid ? S.inputError : undefined} aria-invalid={priceRangeInvalid} aria-describedby={priceRangeInvalid ? 'tv-price-error' : undefined} placeholder={t('any')}
                        value={filters.maxPrice || ''}
                        onChange={e => sf({ maxPrice: Number(e.target.value) })} />
                    </div>
                  </div>
                  {priceRangeInvalid && <p id="tv-price-error" role="alert" style={S.fieldError}>{t('priceRangeInvalid')}</p>}
                  <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
                    <button className="btn btn-primary" disabled={priceRangeInvalid} aria-describedby={priceRangeInvalid ? 'tv-price-error' : undefined} onClick={() => setShowFilters(false)}>{t('done')}</button>
                    <button className="btn btn-ghost" onClick={resetFilters}>{t('reset')}</button>
                  </div>
                </div>
              )}
            </div>

            <p className="tv-hero-helper">
              {loading
                ? t('loadingHomes')
                : all.length > 0
                  ? t(all.length === 1 ? 'homeListed' : 'homesListed', { count: all.length })
                  : t('searchHint')}
            </p>
          </div>
        </div>
      </section>

      {/* ── Listings ────────────────────────────────────────────────── */}
      <section className="container" aria-labelledby="available-properties-heading" style={{ paddingTop: 24, paddingBottom: 40 }}>
        <div style={S.listingHeader}>
          <div>
            <h2 id="available-properties-heading" style={S.listingTitle}>{t('availableProperties')}</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 4 }}>
              {loading
                ? t('loadingProperties')
                : loadError
                  ? t('propertiesUnavailable')
                  : `${filtered.length} ${filtered.length === 1 ? t('propertyFound') : t('propertiesFound')}`}
            </p>
          </div>
          {hasFilters && (
            <button className="btn btn-ghost btn-sm" style={S.panelBtn} onClick={resetFilters}>
              ✕ {t('clearFilters')}
            </button>
          )}
        </div>

        {hasFilters && (
          <div style={S.chips}>
            {/* One chip for a quick-type selection. Before, House showed
                Residential + House (+ Villa keyword) stacked — three
                chips for one choice. */}
            {QUICK_TYPES.filter(l => isQuickTypeActive(l)).map(l => (
              <Chip key={l} label={t(l === 'House' ? 'house' : l === 'Apartment' ? 'apartment' : 'villa')} onRemove={() => toggleQuickType(l)} />
            ))}
            {!QUICK_TYPES.some(l => isQuickTypeActive(l)) && filters.category && <Chip label={filters.category} onRemove={() => sf({ category: '', type: '', subcategory: '' })} />}
            {!QUICK_TYPES.some(l => isQuickTypeActive(l)) && filters.type && <Chip label={filters.type} onRemove={() => sf({ type: '', subcategory: '' })} />}
            {!QUICK_TYPES.some(l => isQuickTypeActive(l)) && filters.subcategory && <Chip label={filters.subcategory} onRemove={() => sf({ subcategory: '' })} />}
            {!QUICK_TYPES.some(l => isQuickTypeActive(l)) && filters.location && <Chip label={filters.location} onRemove={() => sf({ location: '' })} />}
            {filters.minPrice > 0 && <Chip label={t('minChip', { amount: `${getCurrencySymbol(defaultCurrency)}${filters.minPrice}` })} onRemove={() => sf({ minPrice: 0 })} />}
            {filters.maxPrice > 0 && <Chip label={t('maxChip', { amount: `${getCurrencySymbol(defaultCurrency)}${filters.maxPrice}` })} onRemove={() => sf({ maxPrice: 0 })} />}
          </div>
        )}

        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : loadError ? (
          <div className="empty-state">
            <h3>{loadError}</h3>
            <button className="btn btn-primary" style={{ ...S.panelBtn, marginTop: 16 }} onClick={() => window.location.reload()}>
              {t('retry')}
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <h3>{t('noProperties')}</h3>
            <p style={{ marginTop: 8, fontSize: '0.875rem' }}>{t('tryAdjustFilters')}</p>
            {hasFilters && (
              <button className="btn btn-primary" style={{ ...S.panelBtn, marginTop: 16 }} onClick={resetFilters}>
                {t('clearFilters')}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="tv-listing-grid" style={S.listingGrid}>
              {paginated.map(p => <PropertyCard key={p.id} property={p} />)}
            </div>

            {totalPages > 1 && (
              <nav style={S.paginationRow} aria-label={t('propertyPages')}>
                <button className="btn btn-ghost btn-sm" style={S.panelBtn} disabled={page === 1}
                  onClick={() => setPage(p => p - 1)}>
                  ‹ {t('prev')}
                </button>
                <div style={S.pageNumbers}>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(num => (
                    <button key={num} onClick={() => setPage(num)}
                      aria-label={t('pageNumber', { count: num })} aria-current={page === num ? 'page' : undefined}
                      style={{ ...S.pageNum, ...(page === num ? S.pageNumActive : {}) }}>
                      {num}
                    </button>
                  ))}
                </div>
                <button className="btn btn-ghost btn-sm" style={S.panelBtn} disabled={page === totalPages}
                  onClick={() => setPage(p => p + 1)}>
                  {t('next')} ›
                </button>
              </nav>
            )}
          </>
        )}
      </section>

      {/* ── How it works ────────────────────────────────────────────── */}
      <section className="tv-how" style={S.howSection} aria-labelledby="how-it-works-heading">
        <div style={S.inner}>
          <h2 id="how-it-works-heading" style={S.sectionTitle}>{t('howTitle')}</h2>
          <div style={S.howGrid}>
            <div style={S.howCard}>
              <h3 style={S.howCardTitle}>{t('forRenters')}</h3>
              <ol style={S.steps}>
                <Step n={1} title={t('stepSearchTitle')} text={t('stepSearchText')} />
                <Step n={2} title={t('stepReserveTitle')} text={t('stepReserveText')} />
                <Step n={3} title={t('stepPayTitle')} text={t('stepPayText')} />
              </ol>
            </div>
            <div style={S.howCard}>
              <h3 style={S.howCardTitle}>{t('forOwners')}</h3>
              <ol style={S.steps}>
                <Step n={1} title={t('stepListTitle')} text={t('stepListText')} />
                <Step n={2} title={t('stepManageTitle')} text={t('stepManageText')} />
                <Step n={3} title={t('stepVerifyTitle')} text={t('stepVerifyText')} />
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* ── Trust strip ─────────────────────────────────────────────── */}
      <section className="tv-trust" style={S.trustSection} aria-label={t('whyTerraviser')}>
        <div style={{ ...S.inner, ...S.trustGrid }}>
          <TrustItem title={t('verifiedListings')} text={t('verifiedListingsText')} />
          <TrustItem title={t('paymentProof')} text={t('paymentProofText')} />
          <TrustItem title={t('ebmReceipts')} text={t('ebmReceiptsText')} />
        </div>
      </section>

      {/* ── Owner CTA ───────────────────────────────────────────────── */}
      <section style={S.ctaSection} aria-labelledby="owner-cta-heading">
        <div style={{ ...S.inner, ...S.ctaCard }}>
          <div>
            <h2 id="owner-cta-heading" style={S.ctaTitle}>{t('ownerCtaTitle')}</h2>
            <p style={S.ctaText}>{t('ownerCtaText')}</p>
          </div>
          <Link to={listPropertyTo} style={S.ctaBtn}>{listPropertyLabel}</Link>
        </div>
      </section>
    </div>
  );
}

function Step({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <li style={S.step}>
      <span style={S.stepNum} aria-hidden="true">{n}</span>
      <span>
        <strong style={S.stepTitle}>{title}</strong>
        <span style={S.stepText}>{text}</span>
      </span>
    </li>
  );
}

function TrustItem({ title, text }: { title: string; text: string }) {
  return (
    <div style={S.trustItem}>
      <span style={S.trustMark} aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M20 6L9 17l-5-5" />
        </svg>
      </span>
      <span>
        <strong style={S.trustTitle}>{title}</strong>
        <span style={S.trustText}>{text}</span>
      </span>
    </div>
  );
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span style={S.chip}>
      {label}
      <button onClick={onRemove} style={S.chipX} aria-label={`Remove filter ${label}`}>✕</button>
    </span>
  );
}

const S: Record<string, React.CSSProperties> = {
  inner: { maxWidth: 1200, margin: '0 auto', padding: '0 clamp(16px, 4vw, 24px)' },

  /* ── Hero: white / light, friendly ────────────────────────────── */

  /* ── Search card ──────────────────────────────────────────────── */
  searchIcon: { display: 'flex', alignItems: 'center', flexShrink: 0 },
  clearX: {
    background: 'none', border: 'none', cursor: 'pointer',
    color: 'var(--text-muted)', fontSize: '0.8125rem', lineHeight: 1,
    width: 44, height: 44, flexShrink: 0,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  filterDot: {
    position: 'absolute', top: 8, right: 8,
    width: 8, height: 8, borderRadius: '50%', background: 'var(--green)',
  },
  filterGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: 16 },
  inputError: { borderColor: '#b91c1c', outline: '2px solid rgba(185,28,28,0.25)' },
  fieldError: { color: '#b91c1c', fontSize: '0.8125rem', marginTop: 12 },
  panelBtn: { minHeight: 44 },
  resetBtn: {
    background: 'transparent', color: 'var(--text-secondary)',
    border: '1px solid var(--border)', borderRadius: 'var(--radius)',
    padding: '8px 20px', minHeight: 44, cursor: 'pointer',
    fontSize: '0.875rem', fontFamily: 'var(--font-body)', fontWeight: 600,
  },

  /* ── Listings ─────────────────────────────────────────────────── */
  listingHeader: {
    display: 'flex', justifyContent: 'space-between',
    alignItems: 'flex-end', marginBottom: 16, flexWrap: 'wrap', gap: 8,
  },
  listingTitle: {
    fontSize: 'clamp(1.0625rem, 3vw, 1.25rem)',
    fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.3px',
  },
  listingGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
    gap: 24,
  },
  chips: { display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  chip: {
    display: 'inline-flex', alignItems: 'center', gap: 4,
    padding: '0 4px 0 16px', borderRadius: 999, minHeight: 44,
    background: 'var(--violet-50)', color: 'var(--violet-700)',
    fontSize: '0.8125rem', fontWeight: 600, border: '1px solid var(--violet-100)',
  },
  chipX: {
    background: 'none', border: 'none', cursor: 'pointer',
    color: 'var(--violet-700)', fontSize: '0.75rem', padding: 0, lineHeight: 1,
    width: 44, height: 44,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  paginationRow: {
    display: 'flex', justifyContent: 'center', alignItems: 'center',
    gap: 8, marginTop: 40, flexWrap: 'wrap',
  },
  pageNumbers: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  pageNum: {
    width: 44, height: 44, borderRadius: 'var(--radius)',
    border: '1px solid var(--border)', background: 'var(--white)',
    color: 'var(--text-secondary)', fontSize: '0.875rem',
    cursor: 'pointer', display: 'flex',
    alignItems: 'center', justifyContent: 'center',
    fontFamily: 'var(--font-body)', fontWeight: 600,
  },
  pageNumActive: {
    background: 'var(--violet-600)', color: 'var(--white)',
    borderColor: 'var(--violet-600)', fontWeight: 700,
  },

  /* ── How it works / trust / CTA ───────────────────────────────── */
  howSection: { background: 'var(--violet-50)', padding: 'clamp(28px, 5vw, 48px) 0' },
  sectionTitle: {
    fontSize: 'clamp(1.125rem, 3.5vw, 1.375rem)', fontWeight: 800,
    color: 'var(--text-primary)', letterSpacing: '-0.3px', marginBottom: 32,
  },
  howGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
    gap: 24,
  },
  howCard: {
    background: 'var(--white)', border: '1px solid var(--border)',
    borderRadius: 'var(--radius-lg)', padding: 24,
  },
  howCardTitle: { fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 16 },
  steps: { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 16 },
  step: { display: 'flex', gap: 16, alignItems: 'flex-start' },
  stepNum: {
    flexShrink: 0, width: 32, height: 32, borderRadius: '50%',
    background: 'var(--violet-50)', color: 'var(--violet-700)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 800, fontSize: '0.875rem',
  },
  stepTitle: { display: 'block', color: 'var(--text-primary)', fontSize: '0.875rem', marginBottom: 2 },
  stepText: { display: 'block', color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.55 },

  trustSection: { background: 'var(--white)', padding: 'clamp(24px, 4vw, 40px) 0' },
  trustGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
    gap: 24,
  },
  trustItem: { display: 'flex', gap: 16, alignItems: 'flex-start' },
  trustMark: {
    flexShrink: 0, width: 40, height: 40, borderRadius: '50%',
    background: 'var(--violet-50)', color: 'var(--violet-700)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  trustTitle: { display: 'block', color: 'var(--text-primary)', fontSize: '0.875rem', marginBottom: 2 },
  trustText: { display: 'block', color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.55 },

  ctaSection: { background: 'var(--white)', paddingBottom: 'clamp(28px, 5vw, 48px)' },
  ctaCard: {
    display: 'flex', flexWrap: 'wrap', gap: 24,
    alignItems: 'center', justifyContent: 'space-between',
    background: 'var(--gradient-hero)', border: 'none',
    borderRadius: 'var(--radius-lg)',
    padding: 'clamp(20px, 4vw, 28px)',
  },
  ctaTitle: {
    fontSize: 'clamp(1.0625rem, 3vw, 1.25rem)', fontWeight: 800,
    color: 'var(--white)', letterSpacing: '-0.3px', marginBottom: 8,
  },
  ctaText: { color: 'rgba(255,255,255,0.92)', fontSize: '0.875rem', lineHeight: 1.6, maxWidth: 560 },
  ctaBtn: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    minHeight: 48, padding: '10px 24px',
    borderRadius: 'var(--radius)',
    background: 'var(--white)', color: 'var(--violet-700)',
    fontSize: '0.875rem', fontWeight: 700, textDecoration: 'none',
    fontFamily: 'var(--font-body)', flexShrink: 0,
  },
};
