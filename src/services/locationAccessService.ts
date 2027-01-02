import {
  collection, doc, getDoc, getDocs, query, setDoc, deleteDoc,
  where, limit, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import type { PrivateLocation, Property } from '../types';
import { normalizeUserRole } from '../types';

export type LocationEntitlement = 'owner' | 'systemAdmin' | 'activeTenant' | null;

/**
 * Strict anti-bypass entitlement (Dev, 2 Jan 2027): owner,
 * systemAdmin, or a renter whose contract for THIS property is
 * status 'active'. Approved bookings, on_notice, expired and
 * archived contracts do NOT unlock the exact location.
 * The contracts query is equality-only (tenantId+propertyId+status),
 * so no composite index is needed; rules allow a party to read own
 * contracts.
 */
export async function getLocationEntitlement(
  property: Pick<Property, 'id' | 'ownerId'>,
  uid: string | undefined,
  role: unknown,
): Promise<LocationEntitlement> {
  if (!uid) return null;
  if (property.ownerId === uid) return 'owner';
  if (normalizeUserRole(role) === 'systemAdmin'
      && (role === 'systemAdmin' || role === 'admin' || role === 'superAdmin')) {
    return 'systemAdmin';
  }
  try {
    const snap = await getDocs(query(
      collection(db, 'contracts'),
      where('tenantId', '==', uid),
      where('propertyId', '==', property.id),
      where('status', '==', 'active'),
      limit(1),
    ));
    return snap.empty ? null : 'activeTenant';
  } catch {
    return null; // fail closed
  }
}

/** Exact location subdoc; rules deny non-entitled readers. */
export async function getPrivateLocation(propertyId: string): Promise<PrivateLocation | null> {
  const snap = await getDoc(doc(db, 'properties', propertyId, 'private', 'location'));
  return snap.exists() ? (snap.data() as PrivateLocation) : null;
}

/** Owner/systemAdmin write of the exact location (never public doc). */
export async function savePrivateLocation(
  propertyId: string, data: PrivateLocation,
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.exactAddress?.trim()) clean.exactAddress = data.exactAddress.trim();
  if (typeof data.lat === 'number') clean.lat = data.lat;
  if (typeof data.lng === 'number') clean.lng = data.lng;
  if (data.directionsNote?.trim()) clean.directionsNote = data.directionsNote.trim();
  await setDoc(doc(db, 'properties', propertyId, 'private', 'location'), clean, { merge: true });
}

/**
 * Keep properties/{id}/access/{tenantId} in sync with a contract.
 * Rules validate the referenced contract (parties + property +
 * status active) on grant write and re-validate on every private
 * read, so a stale grant alone never unlocks anything.
 * Best-effort: contract writes must not fail because of the grant;
 * the migration script backfills missing grants.
 */
export async function syncLocationAccessGrant(contract: {
  id: string; propertyId: string; tenantId: string; status: string;
}): Promise<void> {
  const ref = doc(db, 'properties', contract.propertyId, 'access', contract.tenantId);
  try {
    if (contract.status === 'active') {
      await setDoc(ref, {
        contractId: contract.id,
        propertyId: contract.propertyId,
        tenantId: contract.tenantId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(ref).catch(() => undefined);
    }
  } catch (err) {
    console.error('Location access grant sync failed', err);
  }
}
