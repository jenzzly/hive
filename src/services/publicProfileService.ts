import {
  deleteDoc, deleteField, doc, getDoc, serverTimestamp, setDoc,
} from 'firebase/firestore';
import { db } from './firebase';
import { cleanList, cleanSlug, phoneDigits, safeUrl } from '../features/owner-public/presets';
import type {
  OwnerPrivateContact, OwnerPublicPageSettings, PublicProfile,
} from '../types';

/**
 * Truly-public owner pages (2 Jan 2027).
 *
 * Problem: /p/:slug read users/{uid}, which rules only allow when
 * signed in (and then expose the whole owner doc, email included).
 * Fix: Settings publishes a SANITIZED mirror to
 * publicProfiles/{slug} — public-readable only while enabled,
 * contact values present only when the owner toggled them on
 * (firestore.rules enforces the same). The users doc is never read
 * by signed-out visitors. Contact values themselves live in
 * users/{uid}/private/contact (owner-only), not in ownerSettings.
 */

const PUBLIC_COL = 'publicProfiles';

export async function getPublicProfile(slug: string): Promise<PublicProfile | null> {
  const snap = await getDoc(doc(db, PUBLIC_COL, cleanSlug(slug)));
  if (!snap.exists()) return null;
  const data = snap.data() as PublicProfile;
  return data.enabled ? { ...data, slug: snap.id } : null;
}

export async function getOwnerPrivateContact(uid: string): Promise<OwnerPrivateContact> {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'contact'));
    return snap.exists() ? (snap.data() as OwnerPrivateContact) : {};
  } catch {
    return {}; // pre-rules-deploy or missing doc: treat as unset
  }
}

export async function saveOwnerPrivateContact(
  uid: string, contact: OwnerPrivateContact,
): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'private', 'contact'), {
    phone: contact.phone?.trim() || deleteField(),
    whatsapp: contact.whatsapp?.trim() || deleteField(),
    email: contact.email?.trim() || deleteField(),
  }, { merge: true });
}

export interface PublishInput {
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

/**
 * Publish (or unpublish) the sanitized mirror. Merge-write so
 * platform-set fields (verified, reviews, responseLabel) survive;
 * hidden contact fields are explicitly deleted so toggling off
 * really removes the value from the public doc. Throws
 * Error('slug-taken') when another owner holds the slug (rules
 * deny the write too — this is the friendly pre-check).
 */
export async function publishPublicProfile(input: PublishInput): Promise<string> {
  const slug = cleanSlug(input.slug);
  if (!slug) throw new Error('slug-empty');
  const ref = doc(db, PUBLIC_COL, slug);
  const existing = await getDoc(ref).catch(() => null);
  if (existing?.exists() && existing.data().ownerId !== input.uid) {
    throw new Error('slug-taken');
  }
  const p = input.page;
  const phone = p.showPhone ? phoneDigits(input.contact.phone) : '';
  const whatsapp = p.showWhatsApp
    ? phoneDigits(input.contact.whatsapp || input.contact.phone) : '';
  const email = p.showEmail
    ? (input.contact.email?.trim() || input.accountEmail?.trim() || '') : '';

  await setDoc(ref, {
    slug,
    ownerId: input.uid,
    enabled: input.enabled,
    displayName: input.displayName.trim().slice(0, 80),
    headline: p.headline?.trim().slice(0, 120) || deleteField(),
    bio: input.bio?.trim().slice(0, 1200) || deleteField(),
    location: p.location?.trim().slice(0, 80) || deleteField(),
    coverImage: safeUrl(p.coverImage) || deleteField(),
    logoImage: safeUrl(p.logoImage) || deleteField(),
    memberSince: input.memberSince || deleteField(),
    services: cleanList(p.services),
    areas: cleanList(p.areas),
    socialLinks: {
      facebook: safeUrl(p.socialLinks?.facebook) || deleteField(),
      instagram: safeUrl(p.socialLinks?.instagram) || deleteField(),
      twitter: safeUrl(p.socialLinks?.twitter) || deleteField(),
      website: safeUrl(p.socialLinks?.website) || deleteField(),
    },
    phone: phone || deleteField(),
    whatsapp: whatsapp || deleteField(),
    email: email || deleteField(),
    publicPage: {
      theme: p.theme,
      layout: p.layout,
      accentColor: p.accentColor || deleteField(),
      font: p.font,
      buttonRadius: p.buttonRadius,
      showPhone: p.showPhone,
      showWhatsApp: p.showWhatsApp,
      showEmail: p.showEmail,
      showStats: p.showStats,
      showListings: p.showListings,
    },
    updatedAt: serverTimestamp(),
  }, { merge: true });

  const prev = input.previousSlug ? cleanSlug(input.previousSlug) : '';
  if (prev && prev !== slug) {
    // Best-effort: rules only let the owner delete their own doc.
    await deleteDoc(doc(db, PUBLIC_COL, prev)).catch(() => undefined);
  }
  return slug;
}
