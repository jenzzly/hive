import type {
  OwnerPublicPageSettings, OwnerPublicSettings, PublicPageFont,
  PublicPageLayout, PublicPageTheme, User,
} from '../../types';

/**
 * Owner public page presets + resolution (2 Jan 2027).
 * One source of truth for themes/layouts/fonts, used by the public
 * page, the Settings customizer and its live preview. Legacy
 * ownerSettings fields (primaryColor, headerImage, profileImage,
 * socialLinks.whatsapp) are folded in so pages saved before this
 * redesign (e.g. /p/janvier) render beautifully with zero re-save.
 */

export interface ThemePreset {
  id: PublicPageTheme;
  accent: string;
  accent2: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  border: string;
  cover: string; // gradient when no cover image
}

export const THEMES: ThemePreset[] = [
  { id: 'violet', accent: '#6d28d9', accent2: '#a21caf', bg: '#f7f5fc', surface: '#ffffff', ink: '#211a33', muted: '#5f5875', border: '#e6e0f2', cover: 'linear-gradient(120deg,#4c1d95,#6d28d9 55%,#a21caf)' },
  { id: 'emerald', accent: '#047857', accent2: '#0d9488', bg: '#f2f8f5', surface: '#ffffff', ink: '#12291f', muted: '#52705f', border: '#d9eae0', cover: 'linear-gradient(120deg,#064e3b,#047857 55%,#0d9488)' },
  { id: 'navy', accent: '#1d4ed8', accent2: '#0ea5e9', bg: '#f3f6fc', surface: '#ffffff', ink: '#14213d', muted: '#55627d', border: '#dce5f3', cover: 'linear-gradient(120deg,#0f2447,#1d4ed8 55%,#0ea5e9)' },
  { id: 'sunset', accent: '#c2410c', accent2: '#db2777', bg: '#fdf6f1', surface: '#ffffff', ink: '#331d12', muted: '#7a5c4d', border: '#f3e0d2', cover: 'linear-gradient(120deg,#7c2d12,#c2410c 50%,#db2777)' },
  { id: 'mono', accent: '#111827', accent2: '#4b5563', bg: '#f7f7f8', surface: '#ffffff', ink: '#111827', muted: '#5b6472', border: '#e3e5e8', cover: 'linear-gradient(120deg,#030712,#111827 55%,#4b5563)' },
  { id: 'sand', accent: '#92400e', accent2: '#b45309', bg: '#faf6ee', surface: '#fffdf8', ink: '#2e2114', muted: '#77644c', border: '#ecdfc8', cover: 'linear-gradient(120deg,#78350f,#92400e 55%,#d97706)' },
];

export const LAYOUTS: PublicPageLayout[] = ['classic', 'gallery', 'minimal', 'bold'];
export const FONTS: PublicPageFont[] = ['inter', 'serif', 'rounded'];

export const FONT_STACKS: Record<PublicPageFont, { body: string; display: string }> = {
  inter: { body: "'Inter',system-ui,-apple-system,'Segoe UI',sans-serif", display: "'Inter',system-ui,-apple-system,'Segoe UI',sans-serif" },
  serif: { body: "'Inter',system-ui,-apple-system,'Segoe UI',sans-serif", display: "Georgia,'Iowan Old Style','Times New Roman',serif" },
  rounded: { body: "ui-rounded,'SF Pro Rounded','Inter',system-ui,sans-serif", display: "ui-rounded,'SF Pro Rounded','Inter',system-ui,sans-serif" },
};

export const BUTTON_RADII = { pill: '999px', rounded: '12px', square: '4px' } as const;

export const DEFAULT_PUBLIC_PAGE: OwnerPublicPageSettings = {
  theme: 'violet',
  layout: 'classic',
  font: 'inter',
  buttonRadius: 'pill',
  services: [],
  areas: [],
  socialLinks: {},
  showPhone: false,
  showWhatsApp: false,
  showEmail: false,
  showStats: true,
  showListings: true,
};

export function themeById(id: unknown): ThemePreset {
  return THEMES.find(t => t.id === id) ?? THEMES[0];
}

const HEX = /^#[0-9a-fA-F]{6}$/;
export function safeAccent(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX.test(value.trim()) ? value.trim().toLowerCase() : fallback;
}

/** Only https (or root-relative) URLs may reach href/src on a public
 * page — blocks javascript:/data: pasted into Settings fields. */
export function safeUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const v = value.trim();
  if (!v) return '';
  if (v.startsWith('/') && !v.startsWith('//')) return v;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' ? u.toString() : '';
  } catch { return ''; }
}

export function cleanSlug(value: string): string {
  // Slice last, then re-trim: slicing at 40 can leave a trailing '-',
  // which the rules slug pattern rejects.
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/g, '');
}

/**
 * The owner's public slug, derived in priority order (2 Jan 2027
 * save-fail fix): the claimed top-level `publicSlug` (what live
 * firestore.rules compare publicProfiles/{slug} against), then the
 * legacy top-level `ownerSlug`, then `ownerSettings.slug`, then the
 * first name token ("Janvier Byiringiro" -> "janvier", matching the
 * already-shared /p/janvier). Legacy owners have none of the slug
 * fields, so Settings rendered defaults with an unpublishable page;
 * derivation gives them a claimable slug with zero re-typing.
 */
export function deriveOwnerSlug(user?: {
  publicSlug?: string; ownerSlug?: string; name?: string;
  ownerSettings?: { slug?: string } | null;
} | null): string {
  if (!user) return '';
  return cleanSlug(user.publicSlug ?? '')
    || cleanSlug(user.ownerSlug ?? '')
    || cleanSlug(user.ownerSettings?.slug ?? '')
    || cleanSlug((user.name ?? '').trim().split(/\s+/)[0] ?? '');
}

export function cleanList(value: unknown, max = 12): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string')
    .map(v => v.trim().slice(0, 60)).filter(Boolean).slice(0, max);
}

/** Digits only, for tel:/wa.me. Rwanda numbers typed as 078… become
 * 25078… so wa.me works; already-international numbers pass through. */
export function phoneDigits(value: unknown): string {
  if (typeof value !== 'string') return '';
  let d = value.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 10 && d.startsWith('0')) d = `250${d.slice(1)}`;
  return d.length >= 9 && d.length <= 15 ? d : '';
}

/** Merge stored publicPage over defaults + legacy fields. */
export function resolvePublicPage(
  settings?: OwnerPublicSettings | null,
  user?: Pick<User, 'location' | 'photoURL' | 'services'> | null,
): OwnerPublicPageSettings {
  const stored = settings?.publicPage;
  const legacySocial = settings?.socialLinks ?? {};
  return {
    ...DEFAULT_PUBLIC_PAGE,
    ...(stored ?? {}),
    theme: THEMES.some(t => t.id === stored?.theme) ? stored!.theme : DEFAULT_PUBLIC_PAGE.theme,
    layout: LAYOUTS.includes(stored?.layout as PublicPageLayout) ? stored!.layout : DEFAULT_PUBLIC_PAGE.layout,
    font: FONTS.includes(stored?.font as PublicPageFont) ? stored!.font : DEFAULT_PUBLIC_PAGE.font,
    buttonRadius: stored?.buttonRadius && stored.buttonRadius in BUTTON_RADII
      ? stored.buttonRadius : DEFAULT_PUBLIC_PAGE.buttonRadius,
    accentColor: safeAccent(stored?.accentColor ?? settings?.primaryColor, '') || undefined,
    coverImage: safeUrl(stored?.coverImage ?? settings?.headerImage) || undefined,
    logoImage: safeUrl(stored?.logoImage ?? settings?.profileImage ?? user?.photoURL) || undefined,
    location: stored?.location?.trim() || user?.location || undefined,
    services: cleanList(stored?.services ?? user?.services),
    areas: cleanList(stored?.areas),
    socialLinks: {
      facebook: safeUrl(stored?.socialLinks?.facebook ?? legacySocial.facebook) || undefined,
      instagram: safeUrl(stored?.socialLinks?.instagram ?? legacySocial.instagram) || undefined,
      twitter: safeUrl(stored?.socialLinks?.twitter ?? legacySocial.twitter) || undefined,
      website: safeUrl(stored?.socialLinks?.website ?? legacySocial.website) || undefined,
    },
    showPhone: stored?.showPhone ?? false,
    // A WhatsApp link the owner already published stays visible.
    showWhatsApp: stored?.showWhatsApp ?? !!legacySocial.whatsapp,
    showEmail: stored?.showEmail ?? false,
    showStats: stored?.showStats ?? true,
    showListings: stored?.showListings ?? true,
  };
}
