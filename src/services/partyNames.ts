import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase';
import type { PartyNames } from '../types';

/**
 * Denormalized tenantName / ownerName (backend item 2).
 *
 * Why: Firestore rules let a signed-in user read own + owner-role user
 * docs only, so an owner cannot read a renter's name from `users`
 * (that denial broke OwnerDashboard before scoped queries). Stamping
 * the display names onto bookingRequests / contracts / rentPayments /
 * maintenanceRequests / conversations at creation makes every party
 * able to render the other party's name from a doc they may already
 * read. No rules loosening.
 *
 * Resolution order: caller-supplied real name > users/{id} read
 * (self / owner-role / privileged succeed; renter doc read by an owner
 * denies and is swallowed) > omit the field. A write NEVER fails
 * because a name could not be resolved, and placeholder labels
 * ("Renter a1b2c3") are never persisted as if they were names.
 * Legacy docs are filled by scripts/backfill-party-names.mjs
 * (dry-run by default, not run yet).
 */

const PLACEHOLDER = /^(tenant|renter|owner) [0-9a-z]{6}$/i;

export function realName(name: unknown): string | undefined {
  if (typeof name !== 'string') return undefined;
  const trimmed = name.trim();
  if (!trimmed || PLACEHOLDER.test(trimmed)) return undefined;
  return trimmed;
}

async function userName(uid: string | undefined): Promise<string | undefined> {
  if (!uid) return undefined;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? realName(snap.data()?.name) : undefined;
  } catch {
    return undefined; // rules withhold this doc from the caller; omit
  }
}

export interface PartyNameInput extends PartyNames {
  tenantId?: string;
  ownerId?: string;
  /** maintenanceRequests carry no ownerId in legacy docs: resolve the
   *  owner from the parent property when ownerId is absent. */
  propertyId?: string;
}

export interface ResolvedPartyNames extends PartyNames {
  ownerId?: string;
}

export async function resolvePartyNames(
  input: PartyNameInput,
): Promise<ResolvedPartyNames> {
  let ownerId = input.ownerId || undefined;
  if (!ownerId && input.propertyId) {
    try {
      const snap = await getDoc(doc(db, 'properties', input.propertyId));
      const fromProperty = snap.exists() ? snap.data()?.ownerId : undefined;
      if (typeof fromProperty === 'string' && fromProperty) ownerId = fromProperty;
    } catch { /* property unreadable: leave ownerId unset */ }
  }
  const [tenantName, ownerName] = await Promise.all([
    realName(input.tenantName) ?? userName(input.tenantId),
    realName(input.ownerName) ?? userName(ownerId),
  ]);
  return { tenantName, ownerName, ownerId };
}

/** Display fallbacks for legacy docs without denormalized names. */
export function displayTenantName(
  docLike: PartyNames & { tenantId?: string },
  knownName?: string,
): string {
  return realName(docLike.tenantName) ?? realName(knownName)
    ?? (docLike.tenantId ? `Renter ${docLike.tenantId.slice(0, 6)}` : 'Renter');
}

export function displayOwnerName(
  docLike: PartyNames & { ownerId?: string },
  knownName?: string,
): string {
  return realName(docLike.ownerName) ?? realName(knownName)
    ?? (docLike.ownerId ? `Owner ${docLike.ownerId.slice(0, 6)}` : 'Owner');
}
