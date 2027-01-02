import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import type { MaintenanceRequest } from '../types';

const COL = 'maintenanceRequests';

import { cleanData } from '../utils/db';
import { resolvePartyNames } from './partyNames';

export const createMaintenanceRequest = async (
  data: Omit<MaintenanceRequest, 'id' | 'createdAt' | 'resolvedAt' | 'status'>
): Promise<string> => {
  // Legacy shape has no ownerId: resolve it (and both names) from the
  // parent property + party user docs, best-effort.
  const names = await resolvePartyNames(data);
  const ref = await addDoc(collection(db, COL), cleanData({
    ...data,
    ownerId: names.ownerId,
    tenantName: names.tenantName,
    ownerName: names.ownerName,
    status: 'open',
    createdAt: serverTimestamp(),
  }));
  return ref.id;
};

export const updateMaintenanceRequest = async (
  id: string,
  data: Partial<MaintenanceRequest>
): Promise<void> => {
  const { id: _id, ...rest } = data as any;
  const update: any = { ...rest };
  if (data.tenantId || data.ownerId || data.propertyId) {
    const names = await resolvePartyNames(data);
    if (names.ownerId) update.ownerId = names.ownerId;
    if (names.tenantName) update.tenantName = names.tenantName;
    if (names.ownerName) update.ownerName = names.ownerName;
  }
  if (data.status === 'resolved') {
    update.resolvedAt = serverTimestamp();
  }
  await updateDoc(doc(db, COL, id), cleanData(update));
};

export const deleteMaintenanceRequest = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, COL, id));
};

export const getTenantRequests = async (tenantId: string, max = 200): Promise<MaintenanceRequest[]> => {
  const q = query(
    collection(db, COL),
    where('tenantId', '==', tenantId),
    orderBy('createdAt', 'desc'),
    limit(max)
  );
  const snap = await getDocs(q);
  return snap.docs.map(normalize);
};

/**
 * Owner-of-property or privileged: read rule is tenant-own or
 * parent-property owner, with propertyId constant in the query.
 * A tenant must pass tenantId so the query is party-scoped.
 * Bounded; propertyId+createdAt index exists in firestore.indexes.json.
 */
export const getPropertyRequests = async (
  propertyId: string,
  tenantId?: string,
  max = 200,
): Promise<MaintenanceRequest[]> => {
  const q = tenantId
    ? query(collection(db, COL), where('propertyId', '==', propertyId), where('tenantId', '==', tenantId), limit(max))
    : query(collection(db, COL), where('propertyId', '==', propertyId), orderBy('createdAt', 'desc'), limit(max));
  const snap = await getDocs(q);
  const requests = snap.docs.map(normalize);
  return tenantId ? requests.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : requests;
};

/**
 * Owner requests across own properties. Firestore 'in' takes at most 30
 * values — chunk here so callers passing every property id (OwnerDashboard
 * did, unchunked) cannot fail outright. Each chunk bounded, merged and
 * re-sorted. propertyId+createdAt composite index in firestore.indexes.json.
 */
export const getOwnerRequests = async (propertyIds: string[], maxPerChunk = 200): Promise<MaintenanceRequest[]> => {
  const unique = [...new Set(propertyIds.filter(Boolean))];
  if (!unique.length) return [];
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += 30) chunks.push(unique.slice(i, i + 30));
  const snaps = await Promise.all(chunks.map(chunk => getDocs(query(
    collection(db, COL),
    where('propertyId', 'in', chunk),
    orderBy('createdAt', 'desc'),
    limit(maxPerChunk),
  ))));
  return snaps.flatMap(s => s.docs.map(normalize))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

import { resolveFileUrl } from '../utils/contentsUpload';

function normalize(snap: any): MaintenanceRequest {
  const data = snap.data();
  return {
    ...data,
    id: snap.id,
    images: (data.images || []).map(resolveFileUrl),
    createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? data.createdAt ?? '',
    resolvedAt: data.resolvedAt?.toDate?.()?.toISOString?.() ?? data.resolvedAt,
  } as MaintenanceRequest;
}

/** Privileged only (systemAdmin): whole-collection list denies for
 *  owner/renter. Bounded, newest first. */
export const getAllRequests = async (max = 500): Promise<MaintenanceRequest[]> => {
  const snap = await getDocs(query(collection(db, COL), orderBy('createdAt', 'desc'), limit(max)));
  return snap.docs.map(normalize);
};
