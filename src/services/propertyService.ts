import {
  collection, doc, addDoc, updateDoc, deleteDoc, deleteField,
  getDoc, getDocs, query, where, orderBy, limit, serverTimestamp,
} from 'firebase/firestore';
import { approxArea, derivePublicArea, EXACT_LOCATION_FIELDS } from '../features/properties/locationPrivacy';
import { savePrivateLocation } from './locationAccessService';
import type { PrivateLocation } from '../types';
import { db } from './firebase';
import type { Property } from '../types';
import { resolveFileUrl } from '../utils/contentsUpload';

const COL = 'properties';

// ─── helpers ────────────────────────────────────────────────────────
function normalize(snap: any): Property {
  const d = { ...snap.data() };
  // Anti-bypass defense in depth: exact-location/contact fields are
  // stripped from every client-side property object, even if a
  // legacy doc still carries them. (Rules + migration remove them
  // from storage; `location` legacy exact text is handled by
  // approxArea() at render and scrubbed by the migration.)
  for (const f of EXACT_LOCATION_FIELDS) delete d[f];
  return {
    ...d,
    publicArea: d.publicArea || derivePublicArea(d.location),
    id: snap.id,
    images: (d.images || []).map(resolveFileUrl),
    contractTemplate: d.contractTemplate ? resolveFileUrl(d.contractTemplate) : undefined,
    createdAt: d.createdAt?.toDate?.()?.toISOString?.() ?? d.createdAt ?? '',
  } as Property;
}

// ─── public read (no auth) ───────────────────────────────────────────
// We fetch ALL docs that match BOTH conditions separately in memory to
// avoid a composite-index requirement that can cause permission issues
// when the index isn't deployed yet.
export const getPublicProperties = async (max = 200): Promise<Property[]> => {
  // Rule allows read when isPublic==true && status=='available'; both
  // clauses must be in the query (rules are not filters). Composite
  // index isPublic+status is in firestore.indexes.json. Bounded.
  const q = query(
    collection(db, COL),
    where('isPublic', '==', true),
    where('status', '==', 'available'),
    limit(max),
  );
  const snap = await getDocs(q);
  return snap.docs.map(normalize);
};

// ─── single property (public or authed) ─────────────────────────────
export const getProperty = async (id: string): Promise<Property | null> => {
  const snap = await getDoc(doc(db, COL, id));
  if (!snap.exists()) return null;
  return normalize(snap);
};

// ─── owner ──────────────────────────────────────────────────────────
export const getOwnerProperties = async (ownerId: string, max = 200): Promise<Property[]> => {
  // ownerId == uid is provable under the read rule. Composite index
  // ownerId+createdAt is in firestore.indexes.json. Bounded.
  const q = query(
    collection(db, COL),
    where('ownerId', '==', ownerId),
    orderBy('createdAt', 'desc'),
    limit(max),
  );
  const snap = await getDocs(q);
  return snap.docs.map(normalize);
};

export const getOwnerPublicProperties = async (ownerId: string, max = 200): Promise<Property[]> => {
  // Must include isPublic and status in the query itself or Firestore will
  // reject it with 'Missing or insufficient permissions' for unauthenticated users.
  const q = query(
    collection(db, COL),
    where('ownerId', '==', ownerId),
    where('isPublic', '==', true),
    where('status', '==', 'available'),
    limit(max),
  );
  try {
    const snap = await getDocs(q);
    // Sort in memory to avoid needing a composite index
    const props = snap.docs.map(normalize);
    return props.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    console.error('[getOwnerPublicProperties] Error:', err);
    throw err;
  }
};

// ─── tenant ─────────────────────────────────────────────────────────
// tenantId == uid is provable under the read rule. This replaces the
// TenantDashboard/TenantAnalytics getAllProperties() whole-collection
// query, which denied for tenants. No orderBy (tenantId+createdAt would
// need a composite index); sort in memory. Bounded.
export const getTenantProperties = async (tenantId: string, max = 100): Promise<Property[]> => {
  const q = query(collection(db, COL), where('tenantId', '==', tenantId), limit(max));
  const snap = await getDocs(q);
  return snap.docs.map(normalize)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

export const getTenantProperty = async (tenantId: string): Promise<Property | null> => {
  const q = query(collection(db, COL), where('tenantId', '==', tenantId), limit(1));
  const snap = await getDocs(q);
  return snap.empty ? null : normalize(snap.docs[0]);
};

// ─── admin / superAdmin ─────────────────────────────────────────────
// PRIVILEGED ONLY: a whole-collection list denies for owner/tenant
// (only public+available / own docs are readable). Bounded.
export const getAllProperties = async (max = 500): Promise<Property[]> => {
  const snap = await getDocs(query(collection(db, COL), orderBy('createdAt', 'desc'), limit(max)));
  return snap.docs.map(normalize);
};

import { cleanData } from '../utils/db';

// ─── write ──────────────────────────────────────────────────────────
/** Write payload may carry the exact location; it is split into
 * properties/{id}/private/location and NEVER stored on the public
 * doc. Public doc gets publicArea, with `location` mirroring it
 * (backward compat for old clients/search). */
export type PropertyWrite = Partial<Property> & PrivateLocation & {
  exactAddress?: string;
};

function splitLocation(data: PropertyWrite): {
  publicData: Record<string, unknown>; exact: PrivateLocation | null;
} {
  const { exactAddress, lat, lng, directionsNote, ...rest } = data as any;
  const publicData: Record<string, unknown> = { ...rest };
  for (const f of EXACT_LOCATION_FIELDS) delete publicData[f];
  const area = (rest.publicArea?.trim())
    || derivePublicArea(exactAddress || rest.location);
  if (area) { publicData.publicArea = area; publicData.location = area; }
  const exact: PrivateLocation | null =
    (exactAddress?.trim() || typeof lat === 'number' || directionsNote?.trim())
      ? { exactAddress, lat, lng, directionsNote } : null;
  return { publicData, exact };
}

export const createProperty = async (
  data: Omit<Property, 'id' | 'createdAt'> & PrivateLocation,
): Promise<string> => {
  const { publicData, exact } = splitLocation(data);
  const ref = await addDoc(collection(db, COL), cleanData({
    ...publicData,
    createdAt: serverTimestamp(),
  }));
  if (exact) await savePrivateLocation(ref.id, exact);
  return ref.id;
};

export const updateProperty = async (id: string, data: PropertyWrite): Promise<void> => {
  const { publicData, exact } = splitLocation(data);
  // Scrub any legacy exact fields still on the public doc.
  for (const f of EXACT_LOCATION_FIELDS) publicData[f] = deleteField();
  await updateDoc(doc(db, COL, id), cleanData(publicData as any));
  if (exact) await savePrivateLocation(id, exact);
};

export { approxArea };

export const deleteProperty = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, COL, id));
};

/**
 * Archive a property and its related docs. Related queries must be
 * scoped to the caller or they deny for owners: contracts /
 * bookingRequests / rentPayments / reimbursementRequests are readable
 * only by their tenantId/ownerId party (or privileged), so an owner
 * passes ownerId and the query carries ownerId == uid alongside
 * propertyId (equality+equality, no composite index). units are
 * publicly readable; maintenanceRequests are readable by the parent
 * property's owner, and propertyId is constant in the query.
 * Privileged callers omit ownerId. Each sweep is bounded; a property
 * with more than `max` docs in one collection needs a repeat run.
 */
export const archiveProperty = async (
  propertyId: string,
  ownerId?: string,
  max = 500,
): Promise<void> => {
  await updateDoc(doc(db, COL, propertyId), { status: 'archived' });

  const partyCols = [
    'contracts',
    'bookingRequests',
    'rentPayments',
    'reimbursementRequests',
  ];
  for (const colName of partyCols) {
    const q = ownerId
      ? query(collection(db, colName), where('propertyId', '==', propertyId), where('ownerId', '==', ownerId), limit(max))
      : query(collection(db, colName), where('propertyId', '==', propertyId), limit(max));
    const snap = await getDocs(q);
    await Promise.all(snap.docs.map(d => updateDoc(doc(db, colName, d.id), { status: 'archived' })));
  }

  for (const colName of ['units', 'maintenanceRequests']) {
    const q = query(collection(db, colName), where('propertyId', '==', propertyId), limit(max));
    const snap = await getDocs(q);
    await Promise.all(snap.docs.map(d => updateDoc(doc(db, colName, d.id), { status: 'archived' })));
  }
};
