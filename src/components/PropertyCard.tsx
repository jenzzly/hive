import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLang, type TranslationKey } from '../contexts/LanguageContext';
import { formatCurrency } from '../utils/format';
import { WhatsAppIcon, FacebookIcon, CopyIcon, PinIcon } from './Icons';
import type { Property, Currency } from '../types';
import { approxArea } from '../features/properties/locationPrivacy';

/* Stored taxonomy values are English; map known ones to i18n keys so
 * listing badges follow the UI language. Unknown values (owner-entered)
 * render as stored. */
const TAXONOMY_KEYS: Record<string, TranslationKey> = {
  'detached house': 'detachedHouse',
  house: 'house', apartment: 'apartment', villa: 'villa', studio: 'studio',
  room: 'room', unit: 'unit', garage: 'garage',
  residential: 'residential', commercial: 'commercial',
};
const taxonomyLabel = (value: string, t: (k: TranslationKey) => string) => {
  const key = TAXONOMY_KEYS[value.trim().toLowerCase()];
  return key ? t(key) : value;
};

interface Props {
  property: Property;
  showActions?: boolean;
  onEdit?: (p: Property) => void;
  onDelete?: (id: string) => void;
  onTogglePublic?: (p: Property) => void;
}

/*
 * Friendly vertical listing card (marketplace grid).
 * Note: Property has no bedrooms / bathrooms / area fields in the staged
 * types and no staged file reads them, so none are invented here — the
 * amenities row carries that detail when owners provide it.
 */
export default function PropertyCard({ property, showActions, onEdit, onDelete, onTogglePublic }: Props) {
  const { t, language } = useLang();
  const image = property.images?.[0] ?? '';
  const displayType = (property as any).subcategory || (property as any).type || '';
  const displayCategory = (property as any).category || '';
  const isAvailable = property.status === 'available';
  const currency: Currency = (property as any).currency ?? 'USD';
  const [copied, setCopied] = useState(false);
  const [hovered, setHovered] = useState(false);

  const url = `${window.location.origin}/property/${property.id}`;
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(t('sharePropertyText', { title: property.title }));

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    try { await navigator.clipboard.writeText(url); } catch {
      const el = document.createElement('input');
      el.value = url; document.body.appendChild(el); el.select();
      document.execCommand('copy'); document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Description: truncate cleanly
  const desc = property.description?.trim() || '';
  const descShort = desc.length > 120 ? desc.slice(0, 118) + '…' : desc;

  return (
    <article
      className="tv-card"
      style={{
        background: 'var(--white)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg, 16px)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        boxShadow: hovered ? '0 12px 32px rgba(0,0,0,0.10)' : '0 2px 8px rgba(0,0,0,0.05)',
        transform: hovered ? 'translateY(-2px)' : 'none',
        transition: 'box-shadow 0.18s, transform 0.18s',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* ── Photo, 4/3 ── */}
      <Link
        to={`/property/${property.id}`}
        aria-label={property.title}
        style={{
          display: 'block',
          position: 'relative',
          aspectRatio: '4 / 3',
          background: 'var(--blue-50)',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        {image ? (
          <img
            src={image}
            alt={property.title}
            width={800}
            height={600}
            loading="lazy"
            decoding="async"
            style={{
              width: '100%', height: '100%',
              objectFit: 'cover', objectPosition: 'center',
              transition: 'transform 0.3s ease',
              transform: hovered ? 'scale(1.03)' : 'scale(1)',
            }}
          />
        ) : (
          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1" aria-hidden="true">
              <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z" />
              <path d="M9 21V13h6v8" />
            </svg>
          </div>
        )}

        {/* Available pill */}
        <span
          className={`status-pill ${isAvailable ? 'status-pill--available' : 'status-pill--occupied'}`}
          style={{ position: 'absolute', top: 12, left: 12 }}
        >
          {isAvailable ? t('available') : t('occupied')}
        </span>
      </Link>

      {/* ── Body ── */}
      <div style={{
        flex: 1, padding: 20,
        display: 'flex', flexDirection: 'column', gap: 8,
        minWidth: 0,
      }}>
        {/* Type / category pills */}
        {(displayType || displayCategory) && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {displayType && (
              <span style={{
                fontSize: '0.75rem', fontWeight: 700, padding: '4px 12px', borderRadius: 999,
                background: 'var(--blue-50)', color: 'var(--blue-700)',
              }}>
                {taxonomyLabel(displayType, t)}
              </span>
            )}
            {displayCategory && displayCategory !== displayType && (
              <span style={{
                fontSize: '0.75rem', fontWeight: 600, padding: '4px 12px', borderRadius: 999,
                background: 'var(--white)', color: 'var(--text-secondary)',
                border: '1px solid var(--border)',
              }}>
                {taxonomyLabel(displayCategory, t)}
              </span>
            )}
          </div>
        )}

        {/* Title */}
        <h3 style={{ margin: 0 }}>
          <Link
            to={`/property/${property.id}`}
            style={{
              fontSize: 'clamp(0.875rem, 2vw, 1rem)', fontWeight: 700,
              color: 'var(--text-primary)', lineHeight: 1.3, textDecoration: 'none',
              display: '-webkit-box',
              WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
              overflow: 'hidden', letterSpacing: '-0.2px',
            }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--blue-700)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-primary)')}
          >
            {property.title}
          </Link>
        </h3>

        {/* Approximate area only (anti-bypass): no exact address and
            no maps/directions link on cards for any viewer; the
            exact location unlocks on the detail page for the owner
            and active-contract tenants only. */}
        <p
          style={{
            display: 'flex', alignItems: 'center', gap: 6, minHeight: 44,
            margin: '-8px 0',
          }}
        >
          <PinIcon size={14} color="var(--blue-600)" />
          <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
            {approxArea(property)} · {t('approxAreaOnly')}
          </span>
        </p>

        {/* Price */}
        <p style={{ margin: 0, display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
          <span style={{
            fontSize: 'clamp(1.0625rem, 3vw, 1.125rem)', fontWeight: 800,
            color: 'var(--text-primary)', letterSpacing: '-0.4px', lineHeight: 1.15,
          }}>
            {formatCurrency(property.price, currency, language)}
          </span>
          <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)', fontWeight: 500 }}>
            {t('perMonth')}
          </span>
        </p>

        {/* Description */}
        {descShort && (
          <p style={{
            margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.55,
            display: '-webkit-box',
            WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}>
            {descShort}
          </p>
        )}

        {/* Amenities */}
        {property.amenities?.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {property.amenities.slice(0, 4).map(a => (
              <span key={a} style={{
                fontSize: '0.8125rem', color: 'var(--text-secondary)', fontWeight: 500,
                padding: '4px 12px', borderRadius: 999,
                background: 'var(--blue-50)',
              }}>
                {a}
              </span>
            ))}
            {property.amenities.length > 4 && (
              <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', padding: '4px 0' }}>
                {t('moreCount', { count: property.amenities.length - 4 })}
              </span>
            )}
          </div>
        )}

        {/* ── Footer: CTA + share / owner actions ── */}
        <div style={{ marginTop: 'auto', paddingTop: 16 }}>
          {!showActions && (
            <>
              <Link
                to={`/property/${property.id}`}
                aria-disabled={!isAvailable || undefined}
                tabIndex={isAvailable ? undefined : -1}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  minHeight: 48, padding: '12px 16px',
                  borderRadius: 'var(--radius-lg, 16px)',
                  fontSize: '0.875rem', fontWeight: 700,
                  fontFamily: 'var(--font-body)', textDecoration: 'none',
                  ...(isAvailable
                    ? { background: 'var(--blue-600)', color: 'var(--white)' }
                    : { background: 'var(--border)', color: 'var(--text-muted)', pointerEvents: 'none' }
                  ),
                }}
                onMouseEnter={e => { if (isAvailable) e.currentTarget.style.background = 'var(--blue-700)'; }}
                onMouseLeave={e => { if (isAvailable) e.currentTarget.style.background = 'var(--blue-600)'; }}
              >
                {isAvailable ? t('bookProperty') : t('occupied')}
              </Link>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', fontWeight: 500 }}>{t('share')}</span>
                <a
                  href={`https://wa.me/?text=${encodedText}%20${encodedUrl}`}
                  target="_blank" rel="noreferrer"
                  title={t('shareWhatsApp')} aria-label={t('shareWhatsApp')}
                  style={shareBtn}
                  onClick={e => e.stopPropagation()}
                  onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--brand-whatsapp)')}
                  onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border)')}
                >
                  <WhatsAppIcon size={16} />
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
                  target="_blank" rel="noreferrer"
                  title={t('shareFacebook')} aria-label={t('shareFacebook')}
                  style={shareBtn}
                  onClick={e => e.stopPropagation()}
                  onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--brand-facebook)')}
                  onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border)')}
                >
                  <FacebookIcon size={16} />
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  title={t('copyLink')} aria-label={t('copyLink')}
                  style={{
                    ...shareBtn, cursor: 'pointer',
                    background: copied ? 'var(--blue-50)' : 'var(--white)',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--blue-600)')}
                  onMouseLeave={e => (e.currentTarget.style.borderColor = copied ? 'var(--blue-600)' : 'var(--border)')}
                >
                  <CopyIcon size={14} color={copied ? 'var(--blue-700)' : 'var(--text-muted)'} />
                </button>
                {copied && (
                  <span role="status" style={{ fontSize: '0.8125rem', color: 'var(--blue-700)', fontWeight: 600 }}>{t('copied')}</span>
                )}
              </div>
            </>
          )}

          {showActions && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link to={`/property/${property.id}`} className="btn btn-ghost btn-sm" style={actionBtn}>{t('view')}</Link>
              <button type="button" className="btn btn-secondary btn-sm" style={actionBtn} onClick={() => onEdit?.(property)}>{t('edit')}</button>
              <button type="button" className="btn btn-ghost btn-sm" style={actionBtn} onClick={() => onTogglePublic?.(property)}>
                {property.isPublic ? 'Hide' : 'List'}
              </button>
              <button type="button" className="btn btn-danger btn-sm" style={actionBtn} onClick={() => onDelete?.(property.id)}>{t('delete')}</button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

const shareBtn: React.CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  width: 44, height: 44, borderRadius: '50%',
  border: '1px solid var(--border)', background: 'var(--white)',
};

const actionBtn: React.CSSProperties = {
  minHeight: 44, padding: '8px 16px',
  borderRadius: 'var(--radius-lg, 16px)',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
};
