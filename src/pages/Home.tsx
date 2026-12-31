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
  // Route by role with graceful fallback: sending a signed-in admin to
  // /register bounced them to /super-admin with a permission error.
  const listPropertyTo = !journeyRole ? '/register'
    : journeyRole === 'owner' ? '/dashboard?view=inventory'
    : journeyRole === 'renter' ? '/my-rent'
    : '/admin?view=moderation';
  const listPropertyLabel = !journeyRole ? 'List your property'
    : journeyRole === 'owner' ? 'Manage your properties'
    : journeyRole === 'renter' ? 'Go to my home'
    : 'Review listings';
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
        setLoadError('Properties could not be loaded right now. Please refresh the page.');
      })
      .finally(() => setLoading(false));
  }, []);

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

      {/* ── Hero / Search ───────────────────────────────────────────── */}
      <section className="tv-hero" style={S.hero}>
        <div style={S.inner}>
          <h1 style={S.heroTitle}>{t('heroTitle')}</h1>
          <p style={S.heroSub}>{t('heroSub')}</p>

          <div className="tv-search" style={S.searchCard}>
            <div style={S.searchRow}>
              <div style={S.searchField}>
                <span style={S.searchIcon} aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--blue-600)" strokeWidth="2.5">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </span>
                <input
                  type="search" enterKeyHint="search" autoComplete="off"
                  aria-label={t('searchLocation') || 'Search by location'}
                  style={S.searchInput}
                  placeholder={t('searchLocation') || 'Search by area, e.g. Kacyiru'}
                  value={filters.location}
                  onChange={e => sf({ location: e.target.value })}
                  onKeyDown={e => e.key === 'Enter' && setShowFilters(false)}
                />
                {filters.location && (
                  <button onClick={() => sf({ location: '' })} style={S.clearX} aria-label="Clear location search">✕</button>
                )}
              </div>

              <button
                onClick={() => setShowFilters(o => !o)}
                aria-expanded={showFilters}
                style={{ ...S.filtersBtn, ...(showFilters ? S.filtersBtnActive : {}) }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <line x1="4" y1="6" x2="20" y2="6" /><line x1="8" y1="12" x2="16" y2="12" /><line x1="11" y1="18" x2="13" y2="18" />
                </svg>
                {t('filters')}
                {hasPanelFilters && <span style={S.filterDot} aria-hidden="true" />}
              </button>

              <button onClick={() => setShowFilters(false)} style={S.searchBtn}>
                {t('search')}
              </button>
            </div>

            {/* Quick type chips */}
            <div className="tv-type-chips" style={S.typeChips} role="group" aria-label="Property type">
              {QUICK_TYPES.map(label => {
                const active = isQuickTypeActive(label);
                const count = countFor(label);
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleQuickType(label)}
                    style={{ ...S.typeChip, ...(active ? S.typeChipActive : {}) }}
                  >
                    {label}{count > 0 ? ` (${count})` : ''}
                  </button>
                );
              })}
            </div>

            {/* Expanded filters */}
            {showFilters && (
              <div style={S.filterPanel}>
                <div style={S.filterGrid}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="tv-filter-category">{t('category')}</label>
                    <select id="tv-filter-category" className="form-input" style={S.select} value={filters.category}
                      onChange={e => sf({ category: e.target.value, type: '', subcategory: '' })}>
                      <option value="">{t('anyCategory')}</option>
                      {categories.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="tv-filter-type">{t('type')}</label>
                    <select id="tv-filter-type" className="form-input" style={S.select} value={filters.type} disabled={!filters.category}
                      onChange={e => sf({ type: e.target.value, subcategory: '' })}>
                      <option value="">{t('anyType')}</option>
                      {types.map(t2 => <option key={t2} value={t2}>{t2}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="tv-filter-subcategory">{t('subcategory')}</label>
                    <select id="tv-filter-subcategory" className="form-input" style={S.select} value={filters.subcategory} disabled={!filters.type}
                      onChange={e => sf({ subcategory: e.target.value })}>
                      <option value="">{t('anySubcategory')}</option>
                      {subcategories.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="tv-filter-min">{t('minPrice')}</label>
                    <input id="tv-filter-min" type="number" inputMode="numeric" min="0" className="form-input" style={{ ...S.select, ...(priceRangeInvalid ? S.inputError : {}) }} aria-invalid={priceRangeInvalid} aria-describedby={priceRangeInvalid ? 'tv-price-error' : undefined} placeholder={`${getCurrencySymbol(defaultCurrency)}0`}
                      value={filters.minPrice || ''}
                      onChange={e => sf({ minPrice: Number(e.target.value) })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="tv-filter-max">{t('maxPrice')}</label>
                    <input id="tv-filter-max" type="number" inputMode="numeric" min="0" className="form-input" style={{ ...S.select, ...(priceRangeInvalid ? S.inputError : {}) }} aria-invalid={priceRangeInvalid} aria-describedby={priceRangeInvalid ? 'tv-price-error' : undefined} placeholder="Any"
                      value={filters.maxPrice || ''}
                      onChange={e => sf({ maxPrice: Number(e.target.value) })} />
                  </div>
                </div>
                {priceRangeInvalid && <p id="tv-price-error" role="alert" style={S.fieldError}>Minimum price is higher than maximum price. Lower the minimum or raise the maximum — price filtering is paused until this is fixed.</p>}
                <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
                  <button className="btn btn-secondary" style={S.panelBtn} disabled={priceRangeInvalid} aria-describedby={priceRangeInvalid ? 'tv-price-error' : undefined} onClick={() => setShowFilters(false)}>{t('done') || 'Done'}</button>
                  <button onClick={resetFilters} style={S.resetBtn}>{t('reset')}</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── Listings ────────────────────────────────────────────────── */}
      <section className="container" aria-labelledby="available-properties-heading" style={{ paddingTop: 32, paddingBottom: 64 }}>
        <div style={S.listingHeader}>
          <div>
            <h2 id="available-properties-heading" style={S.listingTitle}>{t('availableProperties')}</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: 4 }}>
              {loading
                ? 'Loading properties…'
                : loadError
                  ? 'Properties unavailable'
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
              <Chip key={l} label={l} onRemove={() => toggleQuickType(l)} />
            ))}
            {!QUICK_TYPES.some(l => isQuickTypeActive(l)) && filters.category && <Chip label={filters.category} onRemove={() => sf({ category: '', type: '', subcategory: '' })} />}
            {!QUICK_TYPES.some(l => isQuickTypeActive(l)) && filters.type && <Chip label={filters.type} onRemove={() => sf({ type: '', subcategory: '' })} />}
            {!QUICK_TYPES.some(l => isQuickTypeActive(l)) && filters.subcategory && <Chip label={filters.subcategory} onRemove={() => sf({ subcategory: '' })} />}
            {!QUICK_TYPES.some(l => isQuickTypeActive(l)) && filters.location && <Chip label={filters.location} onRemove={() => sf({ location: '' })} />}
            {filters.minPrice > 0 && <Chip label={`Min ${getCurrencySymbol(defaultCurrency)}${filters.minPrice}`} onRemove={() => sf({ minPrice: 0 })} />}
            {filters.maxPrice > 0 && <Chip label={`Max ${getCurrencySymbol(defaultCurrency)}${filters.maxPrice}`} onRemove={() => sf({ maxPrice: 0 })} />}
          </div>
        )}

        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : loadError ? (
          <div className="empty-state">
            <h3>{loadError}</h3>
            <button className="btn btn-primary" style={{ ...S.panelBtn, marginTop: 16 }} onClick={() => window.location.reload()}>
              Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <h3>{t('noProperties')}</h3>
            <p style={{ marginTop: 8, fontSize: '0.9rem' }}>Try adjusting or clearing your filters</p>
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
              <nav style={S.paginationRow} aria-label="Property pages">
                <button className="btn btn-ghost btn-sm" style={S.panelBtn} disabled={page === 1}
                  onClick={() => setPage(p => p - 1)}>
                  ‹ {t('prev') || 'Previous'}
                </button>
                <div style={S.pageNumbers}>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(num => (
                    <button key={num} onClick={() => setPage(num)}
                      aria-label={`Page ${num}`} aria-current={page === num ? 'page' : undefined}
                      style={{ ...S.pageNum, ...(page === num ? S.pageNumActive : {}) }}>
                      {num}
                    </button>
                  ))}
                </div>
                <button className="btn btn-ghost btn-sm" style={S.panelBtn} disabled={page === totalPages}
                  onClick={() => setPage(p => p + 1)}>
                  {t('next') || 'Next'} ›
                </button>
              </nav>
            )}
          </>
        )}
      </section>

      {/* ── How it works ────────────────────────────────────────────── */}
      <section className="tv-how" style={S.howSection} aria-labelledby="how-it-works-heading">
        <div style={S.inner}>
          <h2 id="how-it-works-heading" style={S.sectionTitle}>Renting, without the runaround</h2>
          <div style={S.howGrid}>
            <div style={S.howCard}>
              <h3 style={S.howCardTitle}>For renters</h3>
              <ol style={S.steps}>
                <Step n={1} title="Search by area" text="Filter houses, apartments and villas by location, type and price." />
                <Step n={2} title="Reserve your place" text="Open a listing, check the details and send your request to the owner." />
                <Step n={3} title="Pay and keep proof" text="Upload your payment proof and keep your EBM receipt with your record." />
              </ol>
            </div>
            <div style={S.howCard}>
              <h3 style={S.howCardTitle}>For owners</h3>
              <ol style={S.steps}>
                <Step n={1} title="List your property" text="Add photos, price and amenities, then publish it for renters to find." />
                <Step n={2} title="Manage requests and leases" text="Review booking requests and keep leases and maintenance in one place." />
                <Step n={3} title="Verify rent, share receipts" text="Check payment proof, confirm rent and attach the EBM receipt." />
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* ── Trust strip ─────────────────────────────────────────────── */}
      <section className="tv-trust" style={S.trustSection} aria-label="Why TerraViser">
        <div style={{ ...S.inner, ...S.trustGrid }}>
          <TrustItem title="Verified listings" text="Long-term homes listed by their owners, with clear prices per month." />
          <TrustItem title="Payment proof" text="Renters upload proof of payment; owners verify it before it counts." />
          <TrustItem title="EBM receipts" text="Receipts stay attached to the payment record, ready to download." />
        </div>
      </section>

      {/* ── Owner CTA ───────────────────────────────────────────────── */}
      <section style={S.ctaSection} aria-labelledby="owner-cta-heading">
        <div style={{ ...S.inner, ...S.ctaCard }}>
          <div>
            <h2 id="owner-cta-heading" style={S.ctaTitle}>Own a house, apartment or villa?</h2>
            <p style={S.ctaText}>
              List it where renters are looking, then manage requests, leases,
              maintenance and rent from one simple dashboard.
            </p>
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
  hero: {
    background: 'var(--blue-50)',
    borderBottom: '1px solid var(--border)',
    padding: 'clamp(40px, 7vw, 80px) 0 clamp(40px, 7vw, 72px)',
  },
  heroTitle: {
    color: 'var(--text-primary)',
    fontSize: 'clamp(1.9rem, 5vw, 3rem)',
    fontWeight: 800,
    lineHeight: 1.15,
    marginBottom: 12,
    letterSpacing: '-0.5px',
    maxWidth: 720,
  },
  heroSub: {
    color: 'var(--text-secondary)',
    fontSize: 'clamp(1rem, 2vw, 1.125rem)',
    marginBottom: 32,
    maxWidth: 600,
    lineHeight: 1.6,
  },

  /* ── Search card ──────────────────────────────────────────────── */
  searchCard: {
    background: 'var(--white)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-lg, 16px)',
    padding: 16,
    boxShadow: '0 8px 32px rgba(0,0,0,0.08)',
    maxWidth: 880,
  },
  searchRow: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'stretch', width: '100%' },
  searchField: {
    display: 'flex', alignItems: 'center', gap: 8,
    background: 'var(--white)', flex: '1 1 240px', minWidth: 0,
    padding: '0 8px 0 16px',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-lg, 16px)',
    minHeight: 52,
  },
  searchIcon: { display: 'flex', alignItems: 'center', flexShrink: 0 },
  searchInput: {
    border: 'none', outline: 'none', fontSize: '1rem',
    color: 'var(--text-primary)', width: '100%', minWidth: 0,
    background: 'transparent', fontFamily: 'var(--font-body)',
    minHeight: 44,
  },
  clearX: {
    background: 'none', border: 'none', cursor: 'pointer',
    color: 'var(--text-muted)', fontSize: '0.85rem', lineHeight: 1,
    width: 44, height: 44, flexShrink: 0,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  filtersBtn: {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
    minHeight: 52, padding: '0 20px',
    borderRadius: 'var(--radius-lg, 16px)',
    border: '1px solid var(--border)', background: 'var(--white)',
    color: 'var(--text-secondary)', cursor: 'pointer',
    fontSize: '0.95rem', fontFamily: 'var(--font-body)',
    fontWeight: 600, position: 'relative',
  },
  filtersBtnActive: { borderColor: 'var(--blue-600)', color: 'var(--blue-700)', background: 'var(--blue-50)' },
  filterDot: {
    position: 'absolute', top: 8, right: 8,
    width: 8, height: 8, borderRadius: '50%', background: 'var(--green)',
  },
  searchBtn: {
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    minHeight: 52, padding: '0 32px',
    borderRadius: 'var(--radius-lg, 16px)',
    background: 'var(--blue-600)', color: 'var(--white)',
    border: 'none', cursor: 'pointer',
    fontSize: '1rem', fontWeight: 700, fontFamily: 'var(--font-body)',
  },
  typeChips: { display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16, alignItems: 'center', alignSelf: 'flex-start', width: '100%' },
  typeChip: {
    height: 44, minHeight: 44, maxHeight: 44, flex: '0 0 auto', alignSelf: 'center',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1,
    padding: '0 20px', borderRadius: 999,
    border: '1px solid var(--border)', background: 'var(--white)',
    color: 'var(--text-secondary)', cursor: 'pointer',
    fontSize: '0.95rem', fontWeight: 600, fontFamily: 'var(--font-body)',
  },
  typeChipActive: {
    background: 'var(--blue-600)', borderColor: 'var(--blue-600)', color: 'var(--white)',
  },
  filterPanel: { borderTop: '1px solid var(--border)', marginTop: 16, paddingTop: 16 },
  filterGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: 16 },
  select: { minHeight: 44, borderRadius: 'var(--radius-lg, 16px)' },
  inputError: { borderColor: '#b91c1c', outline: '2px solid rgba(185,28,28,0.25)' },
  fieldError: { color: '#b91c1c', fontSize: '0.88rem', marginTop: 12 },
  panelBtn: { minHeight: 44, padding: '8px 20px', borderRadius: 'var(--radius-lg, 16px)' },
  resetBtn: {
    background: 'transparent', color: 'var(--text-secondary)',
    border: '1px solid var(--border)', borderRadius: 'var(--radius-lg, 16px)',
    padding: '8px 20px', minHeight: 44, cursor: 'pointer',
    fontSize: '0.95rem', fontFamily: 'var(--font-body)', fontWeight: 600,
  },

  /* ── Listings ─────────────────────────────────────────────────── */
  listingHeader: {
    display: 'flex', justifyContent: 'space-between',
    alignItems: 'flex-end', marginBottom: 16, flexWrap: 'wrap', gap: 8,
  },
  listingTitle: {
    fontSize: 'clamp(1.35rem, 3vw, 1.75rem)',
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
    background: 'var(--blue-50)', color: 'var(--blue-700)',
    fontSize: '0.85rem', fontWeight: 600, border: '1px solid var(--blue-100)',
  },
  chipX: {
    background: 'none', border: 'none', cursor: 'pointer',
    color: 'var(--blue-700)', fontSize: '0.75rem', padding: 0, lineHeight: 1,
    width: 44, height: 44,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  paginationRow: {
    display: 'flex', justifyContent: 'center', alignItems: 'center',
    gap: 8, marginTop: 40, flexWrap: 'wrap',
  },
  pageNumbers: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  pageNum: {
    width: 44, height: 44, borderRadius: 'var(--radius-lg, 16px)',
    border: '1px solid var(--border)', background: 'var(--white)',
    color: 'var(--text-secondary)', fontSize: '0.95rem',
    cursor: 'pointer', display: 'flex',
    alignItems: 'center', justifyContent: 'center',
    fontFamily: 'var(--font-body)', fontWeight: 600,
  },
  pageNumActive: {
    background: 'var(--blue-600)', color: 'var(--white)',
    borderColor: 'var(--blue-600)', fontWeight: 700,
  },

  /* ── How it works / trust / CTA ───────────────────────────────── */
  howSection: { background: 'var(--blue-50)', padding: 'clamp(48px, 8vw, 80px) 0' },
  sectionTitle: {
    fontSize: 'clamp(1.5rem, 3.5vw, 2rem)', fontWeight: 800,
    color: 'var(--text-primary)', letterSpacing: '-0.3px', marginBottom: 32,
  },
  howGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
    gap: 24,
  },
  howCard: {
    background: 'var(--white)', border: '1px solid var(--border)',
    borderRadius: 'var(--radius-lg, 16px)', padding: 24,
  },
  howCardTitle: { fontSize: '1.125rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 16 },
  steps: { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 16 },
  step: { display: 'flex', gap: 16, alignItems: 'flex-start' },
  stepNum: {
    flexShrink: 0, width: 32, height: 32, borderRadius: '50%',
    background: 'var(--blue-50)', color: 'var(--blue-700)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 800, fontSize: '0.9rem',
  },
  stepTitle: { display: 'block', color: 'var(--text-primary)', fontSize: '1rem', marginBottom: 2 },
  stepText: { display: 'block', color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: 1.55 },

  trustSection: { background: 'var(--white)', padding: 'clamp(40px, 6vw, 64px) 0' },
  trustGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
    gap: 24,
  },
  trustItem: { display: 'flex', gap: 16, alignItems: 'flex-start' },
  trustMark: {
    flexShrink: 0, width: 40, height: 40, borderRadius: '50%',
    background: 'var(--blue-50)', color: 'var(--blue-700)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  trustTitle: { display: 'block', color: 'var(--text-primary)', fontSize: '1rem', marginBottom: 2 },
  trustText: { display: 'block', color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: 1.55 },

  ctaSection: { background: 'var(--white)', paddingBottom: 'clamp(48px, 8vw, 80px)' },
  ctaCard: {
    display: 'flex', flexWrap: 'wrap', gap: 24,
    alignItems: 'center', justifyContent: 'space-between',
    background: 'var(--blue-50)', border: '1px solid var(--border)',
    borderRadius: 'var(--radius-lg, 16px)',
    padding: 'clamp(24px, 5vw, 40px)',
  },
  ctaTitle: {
    fontSize: 'clamp(1.35rem, 3vw, 1.75rem)', fontWeight: 800,
    color: 'var(--text-primary)', letterSpacing: '-0.3px', marginBottom: 8,
  },
  ctaText: { color: 'var(--text-secondary)', fontSize: '1rem', lineHeight: 1.6, maxWidth: 560 },
  ctaBtn: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    minHeight: 52, padding: '12px 32px',
    borderRadius: 'var(--radius-lg, 16px)',
    background: 'var(--blue-600)', color: 'var(--white)',
    fontSize: '1rem', fontWeight: 700, textDecoration: 'none',
    fontFamily: 'var(--font-body)', flexShrink: 0,
  },
};
