import {
  collection, deleteDoc, deleteField, doc, getDoc, getDocs, limit,
  query, serverTimestamp, setDoc, updateDoc, where,
  type UpdateData,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  cleanSlug, deriveOwnerSlug, resolvePublicPage,
} from '../features/owner-public/presets';
import {
  buildPrivateContactPayload, buildPublicProfilePayload,
  type PublicProfilePublishInput,
} from '../features/owner-public/payloads';
import type {
  OwnerPrivateContact, PublicProfile, User,
} from '../types';

/**
 * Truly-public owner pages (2 Jan 2027).
 *
 * Settings publishes a SANITIZED mirror to publicProfiles/{slug} —
 * public-readable only while enabled. Anti-bypass: direct contact
 * values and social links are NEVER published; renters contact the
 * owner via platform messages/booking only (rules reject those
 * fields too). Contact values live in users/{uid}/private/contact.
 *
 * Save-fail fix (2 Jan 2027, live main 32af6e4): deployed rules only
 * allow publicProfiles/{slug} create/update when
 * slug == users/{uid}.publicSlug, but legacy owners have no
 * publicSlug and the client never wrote one — every customizer save
 * failed at the mirror step and /p/janvier stayed unpublished, on
 * retry too. publishPublicProfile now CLAIMS the slug first
 * (users/{uid}.publicSlug, allowed by the self-edit rule), then
 * publishes the mirror. Uniqueness stays structural: the mirror doc
 * id is the slug and rules only let its ownerId write it, so a
 * second owner claiming the same string still cannot publish —
 * they get slug-taken and the claim is rolled back.
 *
 * Slug-taken false positive (2 Jan 2027, live main 2101920): the
 * deployed read rule dereferenced resource.data, which errors for
 * a NONEXISTENT mirror — so getDoc on a free slug was denied, and
 * assertSlugAvailable mapped that denial to slug-taken. Owner with
 * no mirror + no publicSlug saving 'janvier' could never proceed.
 * Fixed both layers: rules now `allow get: if resource == null ||
 * ...` (list unchanged), and the client no longer treats a denied
 * read as taken on its own — see assertSlugAvailable. Either layer
 * alone unblocks the save; together the error stays accurate
 * before and after the rules publish.
 *
 * Invalid-argument (2 Jan 2027, live main 6d1e574, rules deployed):
 * saving slug 'janvier' on defaults (accent #255db6) failed twice
 * with invalid-argument and no mirror. That is a client payload
 * rejection, not rules: the Settings users-doc write carried
 * nested undefined optionals (ownerSettings.headerImage,
 * publicPage.headline/socialLinks.*, ...) and cleanData stripped
 * only the top level, so updateDoc threw before the claim, private
 * contact or mirror. Fixes: cleanData/stripUndefined recurses
 * (utils/db), and every write of the save is built by the pure,
 * unit-tested builders in features/owner-public/payloads — no
 * undefined at any depth, no deleteField on create or nested in a
 * map (dotted-path deletes on update), accent hex-validated,
 * payload checked against the rules whitelist/size caps.
 */

const PUBLIC_COL = 'publicProfiles';

/** Machine-readable save failures; UI maps code -> localized text and
 * appends the code so a "Failed" toast is diagnosable, not opaque. */
export type PublicProfileErrorCode =
  | 'slug-empty' | 'slug-taken' | 'slug-claim-denied'
  | 'publish-denied' | 'publish-failed';

export class PublicProfileError extends Error {
  code: PublicProfileErrorCode;
  /** Underlying Firestore code, e.g. 'permission-denied'. */
  causeCode?: string;
  constructor(code: PublicProfileErrorCode, causeCode?: string) {
    super(causeCode ? `${code} (${causeCode})` : code);
    this.name = 'PublicProfileError';
    this.code = code;
    this.causeCode = causeCode;
  }
}

function firestoreCode(err: unknown): string | undefined {
  const c = (err as { code?: unknown })?.code;
  return typeof c === 'string' ? c : undefined;
}

export async function getPublicProfile(slug: string): Promise<PublicProfile | null> {
  const clean = cleanSlug(slug);
  if (!clean) return null;
  let snap;
  try {
    snap = await getDoc(doc(db, PUBLIC_COL, clean));
  } catch (err) {
    // Rules deny reading a disabled mirror signed-out: that is
    // "not published", indistinguishable from missing — not an error.
    if (firestoreCode(err) === 'permission-denied') return null;
    throw err;
  }
  if (!snap.exists()) return null;
  const data = snap.data() as PublicProfile;
  return data.enabled ? { ...data, slug: snap.id } : null;
}

/**
 * Legacy fallback (mirror absent): build the sanitized profile from
 * the owner user doc IF the caller may read it and the requested
 * slug matches that owner's slug fields / derived slug. Signed-out
 * (and other signed-in users) cannot read users docs under
 * anti-bypass rules, so this resolves only for the owner themself /
 * systemAdmin until the mirror is published by a Settings save or
 * scripts/backfill-public-profiles.mjs — widening users read to make
 * it work signed-out would re-expose owner email/contact, so it is
 * deliberately not done. Contact/socials are never carried over.
 */
export async function getLegacyPublicProfile(slug: string): Promise<PublicProfile | null> {
  const clean = cleanSlug(slug);
  if (!clean) return null;
  for (const field of ['publicSlug', 'ownerSlug', 'ownerSettings.slug']) {
    let snap;
    try {
      snap = await getDocs(query(
        collection(db, 'users'), where(field, '==', clean), limit(1),
      ));
    } catch {
      continue; // denied query = cannot see legacy page
    }
    if (snap.empty) continue;
    const user = { ...snap.docs[0].data(), id: snap.docs[0].id } as User;
    if (deriveOwnerSlug(user) !== clean
      && cleanSlug(user.ownerSettings?.slug ?? '') !== clean) continue;
    if (!user.ownerSettings?.enabled) return null; // exists, private
    const page = resolvePublicPage(user.ownerSettings, user);
    const created = user.createdAt as unknown as
      { toDate?: () => Date } | string | undefined;
    return {
      slug: clean,
      ownerId: user.id,
      enabled: true,
      displayName: user.ownerSettings.displayName || user.name,
      headline: page.headline,
      bio: user.ownerSettings.bio || undefined,
      location: page.location,
      coverImage: page.coverImage,
      logoImage: page.logoImage,
      memberSince: typeof created === 'string'
        ? created : created?.toDate?.()?.toISOString(),
      services: page.services,
      areas: page.areas,
      publicPage: { ...page, showPhone: false, showWhatsApp: false, showEmail: false },
    };
  }
  return null;
}

export async function getOwnerPrivateContact(uid: string): Promise<OwnerPrivateContact> {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'contact'));
    return snap.exists() ? (snap.data() as OwnerPrivateContact) : {};
  } catch {
    return {};
  }
}

export async function saveOwnerPrivateContact(
  uid: string, contact: OwnerPrivateContact,
): Promise<void> {
  const ref = doc(db, 'users', uid, 'private', 'contact');
  // Existence decides deleteField: empty fields are omitted on
  // create (no delete sentinel on a doc that may not exist) and
  // deleted on update so clearing a field actually clears it.
  const existing = await getDoc(ref);
  const payload = buildPrivateContactPayload(contact, existing.exists(), {
    deleteFieldValue: deleteField(),
  });
  if (Object.keys(payload).length === 0) return; // nothing to create
  await setDoc(ref, payload, { merge: true });
}

/**
 * Can this caller read a mirror doc that certainly does not exist?
 * The probe id contains underscores, which validSlug() in rules
 * rejects on create — no client can ever create it, so it is
 * guaranteed missing. Under current rules (`allow get: if
 * resource == null || ...`) the probe succeeds with exists=false;
 * under the previous rules it is denied, exactly like a get on any
 * other missing mirror. That distinguishes the two meanings of a
 * denied read on a real slug:
 *   probe readable -> denial means the mirror EXISTS but is
 *                     disabled and owned by someone else = taken.
 *   probe denied   -> old rules; missing and disabled-other are
 *                     indistinguishable, so availability is unknown
 *                     and the claim + create must arbitrate.
 */
async function missingMirrorReadable(): Promise<boolean> {
  try {
    await getDoc(doc(db, PUBLIC_COL, '__missing_probe__'));
    return true;
  } catch {
    return false;
  }
}

/** True only when another owner demonstrably holds the mirror:
 * readable doc with a different ownerId, or (current rules) a
 * denied read, which then proves a disabled other-owned mirror.
 * Unknown (old rules, denied read) returns false — proceed and let
 * the mirror write decide; rules deny overwriting another owner. */
async function mirrorHeldByOther(uid: string, slug: string): Promise<boolean> {
  try {
    const existing = await getDoc(doc(db, PUBLIC_COL, slug));
    return existing.exists() && existing.data().ownerId !== uid;
  } catch (err) {
    if (firestoreCode(err) === 'permission-denied') {
      return missingMirrorReadable();
    }
    return false;
  }
}

/** Friendly pre-check: throws slug-taken only when another owner
 * demonstrably holds the mirror (ownerId mismatch on a readable
 * doc, or a denied read under rules that allow reading missing
 * docs). A denied read under the old rules is NOT taken — it is
 * also what a free slug returns — so proceed: claimPublicSlug
 * writes the claim, then the mirror create is the atomic arbiter
 * (doc id = slug; a racer or disabled other-owner makes it an
 * update, which rules deny on ownerId mismatch). */
export async function assertSlugAvailable(uid: string, slug: string): Promise<void> {
  const clean = cleanSlug(slug);
  if (!clean) throw new PublicProfileError('slug-empty');
  let existing;
  try {
    existing = await getDoc(doc(db, PUBLIC_COL, clean));
  } catch (err) {
    if (firestoreCode(err) === 'permission-denied') {
      if (await missingMirrorReadable()) {
        throw new PublicProfileError('slug-taken', 'permission-denied');
      }
      return; // unknown under old rules — claim + create decides
    }
    throw new PublicProfileError('publish-failed', firestoreCode(err));
  }
  if (existing.exists() && existing.data().ownerId !== uid) {
    throw new PublicProfileError('slug-taken');
  }
}

/**
 * Claim users/{uid}.publicSlug = slug, BEFORE publishing: live rules
 * compare the mirror slug against this field. Self-edit rules allow
 * it (only role/email/id/createdAt/platformFee are immutable).
 * Returns the previous claim ('' if none) for rollback. Idempotent.
 */
export async function claimPublicSlug(uid: string, slug: string): Promise<string> {
  const clean = cleanSlug(slug);
  if (!clean) throw new PublicProfileError('slug-empty');
  await assertSlugAvailable(uid, clean);
  let previous = '';
  try {
    const me = await getDoc(doc(db, 'users', uid));
    previous = cleanSlug((me.data()?.publicSlug as string) ?? '');
    if (previous !== clean) {
      await updateDoc(doc(db, 'users', uid), { publicSlug: clean });
    }
  } catch (err) {
    if (err instanceof PublicProfileError) throw err;
    throw new PublicProfileError(
      firestoreCode(err) === 'permission-denied' ? 'slug-claim-denied' : 'publish-failed',
      firestoreCode(err),
    );
  }
  return previous;
}

export type PublishInput = PublicProfilePublishInput;

/**
 * Publish (or unpublish) the sanitized mirror. Order matters:
 * 1) claim users/{uid}.publicSlug (rules require slug == publicSlug
 *    on mirror create/update; legacy owners lack it),
 * 2) merge-write the mirror (platform-set verified/reviews/
 *    responseLabel survive; legacy contact/social fields deleted on
 *    update, omitted on create),
 * 3) delete the previous slug's mirror after a rename succeeds.
 * If step 2 fails, the claim is rolled back best-effort so the user
 * doc never points at a slug this owner could not publish.
 */
export async function publishPublicProfile(input: PublishInput): Promise<string> {
  const slug = cleanSlug(input.slug);
  if (!slug) throw new PublicProfileError('slug-empty');
  const ref = doc(db, PUBLIC_COL, slug);
  const previousClaim = await claimPublicSlug(input.uid, slug);
  const existing = await getDoc(ref).catch(() => null);
  const isCreate = !existing?.exists();
  const existingData = existing?.exists() ? existing.data() : undefined;
  const sentinels = {
    deleteFieldValue: deleteField(),
    updatedAtValue: serverTimestamp(),
  };
  // Builder guarantees: no undefined at any depth, no deleteField
  // on create or nested in a map, accent #rrggbb only, keys/sizes
  // inside the firestore.rules whitelist (see payloads.ts).
  const payload = buildPublicProfilePayload(input, {
    isCreate,
    existingKeys: existingData ? Object.keys(existingData) : [],
    existingPublicPageKeys: existingData?.publicPage
      && typeof existingData.publicPage === 'object'
      ? Object.keys(existingData.publicPage as Record<string, unknown>)
      : [],
    sentinels,
  });

  try {
    if (isCreate) {
      await setDoc(ref, payload, { merge: true });
    } else {
      try {
        // Dotted publicPage.* paths: clearing the nested accent is
        // 'publicPage.accentColor': deleteField(), never a
        // deleteField() nested inside a map value.
        await updateDoc(ref, payload as UpdateData<Record<string, unknown>>);
      } catch (err) {
        // Mirror deleted between the existence read and the update:
        // recreate it instead of failing the save.
        if (firestoreCode(err) !== 'not-found') throw err;
        await setDoc(ref, buildPublicProfilePayload(input, {
          isCreate: true, sentinels,
        }), { merge: true });
      }
    }
  } catch (err) {
    if (previousClaim !== slug) {
      await updateDoc(doc(db, 'users', input.uid), {
        publicSlug: previousClaim || deleteField(),
      }).catch(() => undefined);
    }
    const code = firestoreCode(err);
    // A denied mirror write is slug-taken only if another owner
    // demonstrably holds the doc (readable ownerId mismatch, or a
    // disabled other-owned mirror under current rules — e.g. lost
    // a create race after the pre-check). Otherwise it is a real
    // publish problem (claim/payload/role), reported as such —
    // never relabelled taken, which was the 2 Jan false positive.
    if (code === 'permission-denied' && await mirrorHeldByOther(input.uid, slug)) {
      throw new PublicProfileError('slug-taken', code);
    }
    throw new PublicProfileError(
      code === 'permission-denied' ? 'publish-denied' : 'publish-failed', code,
    );
  }

  const prev = input.previousSlug ? cleanSlug(input.previousSlug) : '';
  if (prev && prev !== slug) {
    await deleteDoc(doc(db, PUBLIC_COL, prev)).catch(() => undefined);
  }
  return slug;
}
