import { useId, type CSSProperties } from 'react';

/**
 * TerraViser logo — Option 2 "Pin + Plot" (2 Jan 2027).
 *
 * A map-pin outline in the brand violet→magenta gradient containing a
 * house roof over a divided land plot (three parcels, centre parcel in
 * pale violet). Wordmark: "Terra" + gradient "V" + "iser", Inter 800,
 * SaaS-compact. Replaces the old navy-house BrandLogo (Icons.tsx) and
 * the teal hexagon favicon.
 *
 * Usage:
 *   <Logo />                        full lockup, colour (light surfaces)
 *   <Logo variant="white" />        full lockup, all-white (gradient /
 *                                   dark surfaces, e.g. auth panel)
 *   <LogoMark />                    icon only, colour
 *   <LogoMark variant="white" />    icon only, white
 *   <Logo showWordmark={false} />   same as LogoMark
 *
 * `size` is the mark's height in px; the wordmark scales with it
 * (28 → 18px wordmark, matching the SaaS nav scale). The mark is
 * decorative when the wordmark (or a parent aria-label) names it;
 * pass `title` on an icon-only use that stands alone.
 */

export type LogoVariant = 'color' | 'white';

interface LogoMarkProps {
  size?: number;
  variant?: LogoVariant;
  /** Accessible name for a standalone icon; omit when decorative. */
  title?: string;
  className?: string;
  style?: CSSProperties;
}

interface LogoProps extends LogoMarkProps {
  showWordmark?: boolean;
}

export function LogoMark({
  size = 28,
  variant = 'color',
  title,
  className,
  style,
}: LogoMarkProps) {
  // Unique gradient id per instance — several logos share a page
  // (header + footer, sidebar + 404) and ids must not collide.
  const gradientId = `tv-logo-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const white = variant === 'white';
  const pinStroke = white ? '#ffffff' : `url(#${gradientId})`;
  const innerStroke = white ? '#ffffff' : '#211a33'; // --ink
  const parcelFill = white ? 'rgba(255,255,255,0.28)' : '#ede9fe'; // --violet-100

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ flexShrink: 0, display: 'block', ...style }}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      {!white && (
        <defs>
          <linearGradient id={gradientId} x1="10" y1="4" x2="38" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#6d28d9" />
            <stop offset="1" stopColor="#a21caf" />
          </linearGradient>
        </defs>
      )}
      {/* Map pin outline */}
      <path
        d="M24 44.5S9.5 32 9.5 18.7C9.5 10.7 16 4.2 24 4.2s14.5 6.5 14.5 14.5C38.5 32 24 44.5 24 44.5Z"
        stroke={pinStroke}
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      {/* House roof */}
      <path
        d="M16.8 19.2 24 12.2l7.2 7"
        stroke={innerStroke}
        strokeWidth="2.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Divided land plot in perspective: three parcels, centre
          tinted. Sides flare outward so it reads as a field seen
          from above, not a basket or a building facade. */}
      <path d="M21.6 23h4.6l1.2 6.4h-4.6Z" fill={parcelFill} />
      <path
        d="M16.6 23h14.8l1.6 6.4H18.2L16.6 23Z"
        stroke={innerStroke}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M21.6 23l1.2 6.4M26.2 23l1.2 6.4"
        stroke={innerStroke}
        strokeWidth="1.9"
      />
    </svg>
  );
}

export function Logo({
  size = 28,
  variant = 'color',
  showWordmark = true,
  title,
  className,
  style,
}: LogoProps) {
  if (!showWordmark) {
    return <LogoMark size={size} variant={variant} title={title} className={className} style={style} />;
  }
  const white = variant === 'white';
  return (
    <span
      className={`tv-logo${white ? ' tv-logo--white' : ''}${className ? ` ${className}` : ''}`}
      style={{ fontSize: Math.round(size * 0.64), ...style }}
    >
      <LogoMark size={size} variant={variant} />
      <span className="tv-logo__word" aria-hidden="true">
        Terra<span className="tv-logo__v">V</span>iser
      </span>
      {/* Screen readers get the plain name; the styled split above is
          visual only (a gradient V must not split the word). */}
      <span className="sr-only">TerraViser</span>
    </span>
  );
}

export default Logo;
