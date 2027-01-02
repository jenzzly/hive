import type {
  OwnerPrivateContact, OwnerPublicPageSettings, OwnerPublicSettings,
} from '../../types';
import { stripUndefined } from '../../utils/db';
import {
  BUTTON_RADII, FONTS, LAYOUTS, THEMES, cleanList, cleanSlug,
  safeAccent, safeUrl,
} from './presets';

/**
 * Pure Firestore payload builders for the owner public-page save
 * (2 Jan 2027, invalid-argument fix; live main 6d1e574).
 *
 * Why this module exists: Settings save for a legacy owner on
 * defaults (slug `janvier`, accent `#255db6` from legacy
 * primaryColor, no headline/cover/logo/socials) failed twice with
 * Firestore `invalid-argument` and no publicProfiles mirror was
 * created. The first write of the save — users/{uid} ownerSettings
 * + publicSlug via updateUserProfile — carried explicitly-undefined
 * optional fields nested inside ownerSettings / publicPage /
 * socialLinks, and cleanData only stripped the top level. Firestore
 * rejects undefined at any depth, so the whole updateDoc (claim
 * included) threw before private contact or the mirror were reached.
 *
 * Rules for every builder here:
 *  - No undefined anywhere, at any depth (conditional keys, then a
 *    recursive stripUndefined pass as belt-and-braces).
 *  - deleteField() is never emitted on a create, and never nested
 *    inside a map value: clearing a nested field on update uses a
 *    dotted field path (`publicPage.accentColor`), the documented
 *    position for the sentinel.
 *  - Mirror payloads are validated against firestore.rules
 *    publicPageValid(): top-level key whitelist, slug pattern,
 *    displayName <= 80, bio <= 1200, services/areas lists <= 12,
 *    theme/layout/font enums, showPhone/showWhatsApp/showEmail
 *    forced false, no contact/social keys. The rules do not check
 *    the accent, so the hex check lives here: only #rrggbb
 *    (normalized lowercase, e.g. legacy `#255db6`) is written;
 *    anything else is omitted on create / deleted on update.
 *  - Platform fields (verified/reviews/responseLabel) are never
 *    written by the owner payload: absent on create (rules require
 *    it), untouched on update (rules require immutable).
 *
 * No Firebase imports: the deleteField/serverTimestamp sentinels are
 * injected by publicProfileService, so these builders unit-test in
 * plain Node (scripts/test-owner-payloads.mjs).
 */

export interface PayloadSentinels {
  /** deleteField() in production; a marker in tests. */
  deleteFieldValue: unknown;
  /** serverTimestamp() in production; a marker in tests. */
  updatedAtValue: unknown;
}

const MAX_URL = 2048;

function cappedString(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function cappedUrl(value: unknown): string {
  const url = safeUrl(value);
  return url.length <= MAX_URL ? url : '';
}

function validTheme(value: unknown): OwnerPublicPageSettings['theme'] {
  return THEMES.some(t => t.id === value)
    ? value as OwnerPublicPageSettings['theme'] : 'violet';
}
function validLayout(value: unknown): OwnerPublicPageSettings['layout'] {
  return LAYOUTS.includes(value as OwnerPublicPageSettings['layout'])
    ? value as OwnerPublicPageSettings['layout'] : 'classic';
}
function validFont(value: unknown): OwnerPublicPageSettings['font'] {
  return FONTS.includes(value as OwnerPublicPageSettings['font'])
    ? value as OwnerPublicPageSettings['font'] : 'inter';
}
function validButtonRadius(
  value: unknown,
): OwnerPublicPageSettings['buttonRadius'] {
  return typeof value === 'string' && value in BUTTON_RADII
    ? value as OwnerPublicPageSettings['buttonRadius'] : 'pill';
}

/** Only defined, safe social links; {} when none (explicit clear). */
function cleanSocialLinks(
  links: OwnerPublicPageSettings['socialLinks'],
): NonNullable<OwnerPublicPageSettings['socialLinks']> {
  const out: NonNullable<OwnerPublicPageSettings['socialLinks']> = {};
  for (const key of ['facebook', 'instagram', 'twitter', 'website'] as const) {
    const url = cappedUrl(links?.[key]);
    if (url) out[key] = url;
  }
  return out;
}

/**
 * Sanitized canonical publicPage for the users doc. Optional fields
 * are omitted when absent/invalid — never undefined. Note the users
 * write replaces the whole ownerSettings map (updateDoc), so an
 * omitted key also clears any previously stored value.
 */
export function buildPublicPageSettings(
  page: OwnerPublicPageSettings,
): OwnerPublicPageSettings {
  const accent = safeAccent(page?.accentColor, '');
  const headline = cappedString(page?.headline, 120);
  const location = cappedString(page?.location, 80);
  const coverImage = cappedUrl(page?.coverImage);
  const logoImage = cappedUrl(page?.logoImage);
  return stripUndefined({
    theme: validTheme(page?.theme),
    layout: validLayout(page?.layout),
    ...(accent ? { accentColor: accent } : {}),
    font: validFont(page?.font),
    buttonRadius: validButtonRadius(page?.buttonRadius),
    ...(headline ? { headline } : {}),
    ...(location ? { location } : {}),
    ...(coverImage ? { coverImage } : {}),
    ...(logoImage ? { logoImage } : {}),
    services: cleanList(page?.services),
    areas: cleanList(page?.areas),
    socialLinks: cleanSocialLinks(page?.socialLinks),
    showPhone: page?.showPhone === true,
    showWhatsApp: page?.showWhatsApp === true,
    showEmail: page?.showEmail === true,
    showStats: page?.showStats !== false,
    showListings: page?.showListings !== false,
  });
}

export interface OwnerSettingsWriteInput {
  /** Stored ownerSettings (legacy fields preserved, sanitized). */
  existing?: OwnerPublicSettings | null;
  enabled: boolean;
  slug: string;
  displayName: string;
  bio: string;
  page: OwnerPublicPageSettings;
}

/**
 * The users/{uid} write of Settings save: publicSlug claim (when a
 * slug exists) + the canonical ownerSettings map. Legacy
 * headerImage/profileImage/primaryColor mirror the publicPage
 * cover/logo/accent and are omitted when absent (map-replace clears
 * the stored copies). socialLinks carries only defined safe links —
 * the legacy whatsapp entry is deliberately dropped here; Settings
 * seeds it into users/{uid}/private/contact before this write.
 */
export function buildOwnerSettingsWrite(
  input: OwnerSettingsWriteInput,
): { publicSlug?: string; ownerSettings: OwnerPublicSettings } {
  const slug = cleanSlug(input.slug ?? '');
  const page = buildPublicPageSettings(input.page);
  const existing = (input.existing ?? {}) as Record<string, unknown>;
  const template = ['commercial', 'residential', 'both']
    .includes(existing.template as string)
    ? existing.template as OwnerPublicSettings['template']
    : 'residential';
  const fontFamily = cappedString(existing.fontFamily, 80);
  const ownerSettings = stripUndefined({
    // Preserve unknown legacy keys (sanitized); known keys below win.
    ...existing,
    enabled: input.enabled === true,
    slug,
    displayName: cappedString(input.displayName, 80) || 'Owner',
    bio: cappedString(input.bio, 1200),
    template,
    ...(fontFamily ? { fontFamily } : {}),
    ...(page.coverImage ? { headerImage: page.coverImage } : {}),
    ...(page.logoImage ? { profileImage: page.logoImage } : {}),
    ...(page.accentColor ? { primaryColor: page.accentColor } : {}),
    socialLinks: cleanSocialLinks(page.socialLinks),
    publicPage: page,
  }) as OwnerPublicSettings;
  // Map-replace semantics need these GONE, not inherited from the
  // legacy spread, when the owner cleared them.
  if (!page.coverImage) delete ownerSettings.headerImage;
  if (!page.logoImage) delete ownerSettings.profileImage;
  if (!page.accentColor) delete ownerSettings.primaryColor;
  if (!fontFamily) delete ownerSettings.fontFamily;
  return stripUndefined({
    ...(slug ? { publicSlug: slug } : {}),
    ownerSettings,
  });
}

/**
 * users/{uid}/private/contact payload. Empty values are omitted on
 * create (no deleteField on a doc that may not exist) and deleted
 * on update so clearing a field actually clears it.
 */
export function buildPrivateContactPayload(
  contact: OwnerPrivateContact,
  exists: boolean,
  sentinels: Pick<PayloadSentinels, 'deleteFieldValue'>,
): Record<string, unknown> {
  const fields: [keyof OwnerPrivateContact, number][] = [
    ['phone', 32], ['whatsapp', 32], ['email', 254],
  ];
  const payload: Record<string, unknown> = {};
  for (const [key, max] of fields) {
    const value = cappedString(contact?.[key], max);
    if (value) payload[key] = value;
    else if (exists) payload[key] = sentinels.deleteFieldValue;
  }
  return stripUndefined(payload);
}

export interface PublicProfilePublishInput {
  uid: string;
  slug: string;
  previousSlug?: string;
  enabled: boolean;
  displayName: string;
  bio?: string;
  memberSince?: string;
  accountEmail?: string;
  contact: OwnerPrivateContact;
  page: OwnerPublicPageSettings;
}

/** Top-level keys firestore.rules publicPageValid() whitelists. */
export const PUBLIC_PROFILE_KEYS = [
  'slug', 'ownerId', 'enabled', 'displayName', 'headline', 'bio',
  'location', 'coverImage', 'logoImage', 'memberSince', 'services',
  'areas', 'publicPage', 'verified', 'responseLabel', 'reviews',
  'updatedAt',
] as const;

/** Nested publicPage keys this client writes to the mirror. */
export const PUBLIC_PAGE_MIRROR_KEYS = [
  'theme', 'layout', 'accentColor', 'font', 'buttonRadius',
  'showPhone', 'showWhatsApp', 'showEmail', 'showStats',
  'showListings',
] as const;

const PLATFORM_KEYS = ['verified', 'reviews', 'responseLabel'];
const SAFE_FIELD_KEY = /^[A-Za-z0-9_]+$/;

export interface PublicProfilePayloadOptions {
  isCreate: boolean;
  /** Keys of the existing mirror doc (update only): unknown legacy
   * keys are deleted so the post-write doc passes the rules
   * whitelist; platform keys are preserved untouched. */
  existingKeys?: string[];
  existingPublicPageKeys?: string[];
  sentinels: PayloadSentinels;
}

/**
 * publicProfiles/{slug} payload.
 *  - Create: plain nested map, optional fields omitted, no
 *    deleteField anywhere. Write with setDoc(..., { merge: true }).
 *  - Update: flat dotted paths for publicPage.*, optional fields
 *    cleared with top-level/dotted deleteField, legacy contact /
 *    social / unknown keys deleted. Write with updateDoc().
 * Either way the resulting doc satisfies publicPageValid().
 */
export function buildPublicProfilePayload(
  input: PublicProfilePublishInput,
  options: PublicProfilePayloadOptions,
): Record<string, unknown> {
  const { isCreate, sentinels } = options;
  const slug = cleanSlug(input.slug ?? '');
  const page = buildPublicPageSettings(input.page);
  const optional: Record<string, string> = {};
  const headline = cappedString(page.headline, 120);
  const bio = cappedString(input.bio, 1200);
  const location = cappedString(page.location, 80);
  const memberSince = cappedString(input.memberSince, 40);
  if (headline) optional.headline = headline;
  if (bio) optional.bio = bio;
  if (location) optional.location = location;
  if (page.coverImage) optional.coverImage = page.coverImage;
  if (page.logoImage) optional.logoImage = page.logoImage;
  if (memberSince) optional.memberSince = memberSince;

  const base: Record<string, unknown> = {
    slug,
    ownerId: input.uid,
    enabled: input.enabled === true,
    displayName: cappedString(input.displayName, 80) || 'Owner',
    services: cleanList(page.services),
    areas: cleanList(page.areas),
    updatedAt: sentinels.updatedAtValue,
  };

  if (isCreate) {
    return stripUndefined({
      ...base,
      ...optional,
      publicPage: {
        theme: page.theme,
        layout: page.layout,
        ...(page.accentColor ? { accentColor: page.accentColor } : {}),
        font: page.font,
        buttonRadius: page.buttonRadius,
        // Anti-bypass: contact is never published, whatever the
        // canonical toggles say (rules require exactly false).
        showPhone: false,
        showWhatsApp: false,
        showEmail: false,
        showStats: page.showStats,
        showListings: page.showListings,
      },
    });
  }

  const payload: Record<string, unknown> = {
    ...base,
    'publicPage.theme': page.theme,
    'publicPage.layout': page.layout,
    'publicPage.accentColor':
      page.accentColor ?? sentinels.deleteFieldValue,
    'publicPage.font': page.font,
    'publicPage.buttonRadius': page.buttonRadius,
    'publicPage.showPhone': false,
    'publicPage.showWhatsApp': false,
    'publicPage.showEmail': false,
    'publicPage.showStats': page.showStats,
    'publicPage.showListings': page.showListings,
    // Legacy anti-bypass scrub: contact/socials must be absent.
    socialLinks: sentinels.deleteFieldValue,
    phone: sentinels.deleteFieldValue,
    whatsapp: sentinels.deleteFieldValue,
    email: sentinels.deleteFieldValue,
  };
  for (const key of [
    'headline', 'bio', 'location', 'coverImage', 'logoImage',
    'memberSince',
  ]) {
    payload[key] = optional[key] ?? sentinels.deleteFieldValue;
  }
  // Unknown legacy keys would fail the rules whitelist on the
  // post-write doc; delete them (platform keys preserved). Keys
  // that are not plain identifiers are skipped: as updateDoc keys
  // they would be parsed as field paths.
  for (const key of options.existingKeys ?? []) {
    if (!(PUBLIC_PROFILE_KEYS as readonly string[]).includes(key)
      && !PLATFORM_KEYS.includes(key) && SAFE_FIELD_KEY.test(key)) {
      payload[key] = sentinels.deleteFieldValue;
    }
  }
  for (const key of options.existingPublicPageKeys ?? []) {
    if (!(PUBLIC_PAGE_MIRROR_KEYS as readonly string[]).includes(key)
      && SAFE_FIELD_KEY.test(key)) {
      payload[`publicPage.${key}`] = sentinels.deleteFieldValue;
    }
  }
  return stripUndefined(payload);
}
