import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../contexts/LanguageContext';
import { formatCurrency } from '../utils/format';
import { Logo, LogoMark } from './Logo';
import {
  CheckCircleIcon, CopyIcon, FacebookIcon, HomeIcon, InstagramIcon,
  MailIcon, MessagesIcon, PhoneIcon, PinIcon, ShareIcon, StarIcon,
  TwitterIcon, WhatsAppIcon,
} from './Icons';
import {
  BUTTON_RADII, FONT_STACKS, phoneDigits, resolvePublicPage, safeAccent,
  safeUrl, themeById,
} from '../features/owner-public/presets';
import type { Property, PublicProfile } from '../types';

/**
 * Presentational owner public page (2 Jan 2027) — rendered by
 * /p/:slug with the sanitized publicProfiles mirror, and by
 * Settings as the live preview (preview=true: no share/QR, links
 * inert). All styling flows from ownerSettings.publicPage via CSS
 * variables; layouts/themes/fonts live in index.css (.op-*).
 * Reviews/response render ONLY when real platform-set data exists
 * on the profile — never invented.
 */
export default function OwnerPublicView({
  profile, properties, preview = false, pageUrl,
}: {
  profile: PublicProfile;
  properties: Property[];
  preview?: boolean;
  pageUrl?: string;
}) {
  const { t, language } = useLang();
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [copied, setCopied] = useState(false);

  const page = useMemo(() => resolvePublicPage({
    enabled: profile.enabled, slug: profile.slug,
    displayName: profile.displayName, bio: profile.bio ?? '',
    template: 'both', publicPage: {
      ...profile.publicPage,
      headline: profile.headline ?? profile.publicPage?.headline,
      location: profile.location ?? profile.publicPage?.location,
      coverImage: profile.coverImage ?? profile.publicPage?.coverImage,
      logoImage: profile.logoImage ?? profile.publicPage?.logoImage,
      services: profile.services ?? profile.publicPage?.services,
      areas: profile.areas ?? profile.publicPage?.areas,
      socialLinks: profile.socialLinks ?? profile.publicPage?.socialLinks,
    },
  }), [profile]);

  const theme = themeById(page.theme);
  const accent = safeAccent(page.accentColor, theme.accent);
  const fonts = FONT_STACKS[page.font];
  const url = pageUrl ?? (typeof window !== 'undefined' ? window.location.href : '');
  const phone = phoneDigits(profile.phone);
  const whatsapp = phoneDigits(profile.whatsapp);
  const email = profile.email?.trim() ?? '';
  const memberYear = profile.memberSince ? new Date(profile.memberSince).getFullYear() : NaN;
  const reviews = Array.isArray(profile.reviews) ? profile.reviews.filter(r => r?.text) : [];
  const avgRating = reviews.length
    ? (reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / reviews.length) : 0;

  const style = {
    '--op-accent': accent,
    '--op-accent2': theme.accent2,
    '--op-bg': theme.bg,
    '--op-surface': theme.surface,
    '--op-ink': theme.ink,
    '--op-muted': theme.muted,
    '--op-border': theme.border,
    '--op-cover': theme.cover,
    '--op-btn-radius': BUTTON_RADII[page.buttonRadius],
    '--op-font-body': fonts.body,
    '--op-font-display': fonts.display,
  } as CSSProperties;

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(url); } catch { /* clipboard unavailable */ }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };
  const share = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: profile.displayName, url }); return; } catch { /* dismissed */ }
    }
    void copyLink();
  };

  const ctas = (
    <div className="op-ctas">
      {whatsapp && (
        <a className="op-btn op-btn--primary" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">
          <WhatsAppIcon size={17} /> WhatsApp
        </a>
      )}
      {phone && (
        <a className="op-btn" href={`tel:+${phone}`}>
          <PhoneIcon size={16} /> {t('opCall')}
        </a>
      )}
      {email && (
        <a className="op-btn" href={`mailto:${email}`}>
          <MailIcon size={16} /> {t('opEmailOwner')}
        </a>
      )}
      <Link className="op-btn" to={preview ? '#' : `/messages?ownerId=${profile.ownerId}`}
        onClick={preview ? e => e.preventDefault() : undefined}>
        <MessagesIcon size={16} /> {t('sendMessage')}
      </Link>
    </div>
  );

  const socials = [
    { href: safeUrl(page.socialLinks?.facebook), label: 'Facebook', icon: <FacebookIcon size={18} /> },
    { href: safeUrl(page.socialLinks?.instagram), label: 'Instagram', icon: <InstagramIcon size={18} /> },
    { href: safeUrl(page.socialLinks?.twitter), label: 'X', icon: <TwitterIcon size={18} /> },
    { href: safeUrl(page.socialLinks?.website), label: 'Website', icon: <ShareIcon size={16} /> },
  ].filter(s => s.href);

  return (
    <article className={`op${preview ? ' op--preview' : ''}`} data-layout={page.layout} style={style}>
      <header className="op-hero">
        {page.coverImage
          ? <img className="op-cover" src={page.coverImage} alt="" />
          : <div className="op-cover op-cover--gradient" aria-hidden="true"><LogoMark variant="white" size={preview ? 40 : 64} /></div>}
        <div className="op-hero__inner">
          <div className="op-avatar">
            {page.logoImage
              ? <img src={page.logoImage} alt={profile.displayName} />
              : <span aria-hidden="true">{profile.displayName.trim().charAt(0).toUpperCase() || 'T'}</span>}
          </div>
          <div className="op-identity">
            <h1 className="op-name">
              {profile.displayName}
              {profile.verified && (
                <span className="op-verified" title={t('opVerified')}>
                  <CheckCircleIcon size={18} /><span className="op-sr">{t('opVerified')}</span>
                </span>
              )}
            </h1>
            {page.headline && <p className="op-headline">{page.headline}</p>}
            <p className="op-meta">
              {page.location && <span><PinIcon size={13} /> {page.location}</span>}
              {!Number.isNaN(memberYear) && <span>{t('opMemberSince', { year: memberYear })}</span>}
              {profile.verified && <span>{t('opVerified')}</span>}
            </p>
          </div>
          {!preview && (
            <button type="button" className="op-share-btn" onClick={share} aria-label={t('opSharePage')}>
              <ShareIcon size={16} />
            </button>
          )}
        </div>
      </header>

      <div className="op-body">
        {page.showStats && (
          <section className="op-stats" aria-label={t('opFeaturedListings')}>
            <div><strong>{properties.length}</strong><span>{t('opListings')}</span></div>
            {!!page.areas?.length && <div><strong>{page.areas.length}</strong><span>{t('opAreasServed')}</span></div>}
            {reviews.length > 0 && (
              <div><strong>{avgRating.toFixed(1)} <StarIcon size={14} /></strong><span>{t('opReviews')} ({reviews.length})</span></div>
            )}
            {profile.responseLabel && <div><strong>{profile.responseLabel}</strong><span>{t('opResponse')}</span></div>}
          </section>
        )}

        {ctas}

        {(profile.bio || page.services?.length || page.areas?.length || socials.length > 0) && (
          <section className="op-about">
            {profile.bio && (
              <>
                <h2>{t('about')}</h2>
                <p className="op-bio">{profile.bio}</p>
              </>
            )}
            {!!page.services?.length && (
              <>
                <h3>{t('opServices')}</h3>
                <ul className="op-chips">{page.services.map(s => <li key={s}>{s}</li>)}</ul>
              </>
            )}
            {!!page.areas?.length && (
              <>
                <h3>{t('opAreas')}</h3>
                <ul className="op-chips op-chips--soft">
                  {page.areas.map(a => <li key={a}><PinIcon size={12} /> {a}</li>)}
                </ul>
              </>
            )}
            {socials.length > 0 && (
              <div className="op-socials">
                {socials.map(s => (
                  <a key={s.label} href={s.href} target="_blank" rel="noreferrer" aria-label={s.label}>{s.icon}</a>
                ))}
              </div>
            )}
          </section>
        )}

        {page.showListings && (
          <section className="op-listings">
            <div className="op-listings__head">
              <h2>{t('opFeaturedListings')} <span className="op-count">{properties.length}</span></h2>
              <div className="op-viewtoggle" role="group" aria-label={t('opFeaturedListings')}>
                <button type="button" aria-pressed={view === 'grid'} aria-label={t('opGridView')}
                  className={view === 'grid' ? 'is-active' : ''} onClick={() => setView('grid')}>▦</button>
                <button type="button" aria-pressed={view === 'list'} aria-label={t('opListView')}
                  className={view === 'list' ? 'is-active' : ''} onClick={() => setView('list')}>☰</button>
              </div>
            </div>
            {properties.length === 0 ? (
              <div className="op-empty">
                <HomeIcon size={34} />
                <p>{t('opNoListings')}</p>
              </div>
            ) : (
              <div className={`op-grid${view === 'list' ? ' op-grid--list' : ''}`}>
                {properties.map(p => (
                  <Link key={p.id} className="op-card" to={preview ? '#' : `/property/${p.id}`}
                    onClick={preview ? e => e.preventDefault() : undefined}>
                    {p.images?.[0]
                      ? <img src={p.images[0]} alt={p.title} loading="lazy" />
                      : <span className="op-card__noimg" aria-hidden="true"><LogoMark size={36} /></span>}
                    <span className="op-card__body">
                      <strong className="op-card__price">
                        {formatCurrency(p.price, p.currency, language)}<small> / {t('perMonth')}</small>
                      </strong>
                      <span className="op-card__title">{p.title}</span>
                      <span className="op-card__loc"><PinIcon size={12} /> {p.location}</span>
                      <span className="op-card__tags">
                        {p.category && <em>{p.category}</em>}
                        {p.type && <em>{p.type}</em>}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        {reviews.length > 0 && (
          <section className="op-reviews">
            <h2>{t('opReviews')}</h2>
            {reviews.slice(0, 6).map((r, i) => (
              <blockquote key={i}>
                <span className="op-stars" aria-label={`${r.rating}/5`}>
                  {'★'.repeat(Math.max(0, Math.min(5, Math.round(r.rating))))}
                </span>
                <p>{r.text}</p>
                <footer>{r.author}</footer>
              </blockquote>
            ))}
          </section>
        )}

        {!preview && (
          <section className="op-share">
            <img
              className="op-qr" width={112} height={112} alt={t('opScanQr')}
              src={`https://api.qrserver.com/v1/create-qr-code/?size=224x224&margin=8&data=${encodeURIComponent(url)}`}
              loading="lazy"
            />
            <div>
              <strong>{t('opSharePage')}</strong>
              <span className="op-share__url">{url.replace(/^https?:\/\//, '')}</span>
              <button type="button" className="op-btn" onClick={copyLink}>
                <CopyIcon size={15} /> {copied ? t('opLinkCopied') : t('copyLink')}
              </button>
            </div>
          </section>
        )}
      </div>

      <footer className="op-footer">
        <Logo size={22} />
        <span>© {new Date().getFullYear()} {profile.displayName} · {t('opPoweredBy')}</span>
      </footer>
    </article>
  );
}
