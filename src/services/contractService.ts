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
import type { Contract } from '../types';

import { cleanData } from '../utils/db';
import { resolvePartyNames } from './partyNames';
import { syncLocationAccessGrant } from './locationAccessService';

const COL = 'contracts';

export const createContract = async (
  data: Omit<Contract, 'id' | 'createdAt'>
): Promise<string> => {
  const names = await resolvePartyNames(data);
  const ref = await addDoc(collection(db, COL), cleanData({
    ...data,
    tenantName: names.tenantName,
    ownerName: names.ownerName,
    createdAt: serverTimestamp(),
  }));
  // Anti-bypass: active contract grants exact-location access.
  await syncLocationAccessGrant({ id: ref.id, ...data });
  return ref.id;
};

export const updateContract = async (
  id: string,
  data: Partial<Contract>
): Promise<void> => {
  // Backfill names on edit when the party ids are in the payload and
  // no real name was supplied (legacy contracts created before
  // denormalization). Parties themselves stay rule-immutable.
  const names = (data.tenantId || data.ownerId)
    ? await resolvePartyNames(data)
    : { tenantName: data.tenantName, ownerName: data.ownerName };
  await updateDoc(doc(db, COL, id), cleanData({
    ...data, tenantName: names.tenantName, ownerName: names.ownerName,
  } as any));
  // Status/parties in payload: keep the location grant in sync
  // (activation grants, on_notice/expired/archived revokes).
  if (data.propertyId && data.tenantId && data.status) {
    await syncLocationAccessGrant({
      id, propertyId: data.propertyId, tenantId: data.tenantId, status: data.status,
    });
  }
};

export const deleteContract = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, COL, id));
};

export const getTenantContracts = async (tenantId: string, max = 200): Promise<Contract[]> => {
  const q = query(
    collection(db, COL),
    where('tenantId', '==', tenantId),
    orderBy('createdAt', 'desc'),
    limit(max)
  );
  const snap = await getDocs(q);
  return snap.docs.map(normalize);
};

export const getOwnerContracts = async (ownerId: string, max = 200): Promise<Contract[]> => {
  const q = query(
    collection(db, COL),
    where('ownerId', '==', ownerId),
    orderBy('createdAt', 'desc'),
    limit(max)
  );
  const snap = await getDocs(q);
  return snap.docs.map(normalize);
};

/**
 * Party-scoped: propertyId alone denies for owner/tenant (read rule is
 * tenantId/ownerId == uid or privileged), so the caller must name its
 * party field. Equality+equality needs no composite index. Bounded.
 */
export const getPropertyContracts = async (
  propertyId: string,
  party: { field: 'ownerId' | 'tenantId'; id: string },
  max = 200,
): Promise<Contract[]> => {
  const q = query(
    collection(db, COL),
    where('propertyId', '==', propertyId),
    where(party.field, '==', party.id),
    limit(max),
  );
  const snap = await getDocs(q);
  return snap.docs.map(normalize);
};

/** PRIVILEGED ONLY (whole-collection list denies for owner/tenant). Bounded. */
export const getAllContracts = async (max = 500): Promise<Contract[]> => {
  const q = query(collection(db, COL), orderBy('createdAt', 'desc'), limit(max));
  const snap = await getDocs(q);
  return snap.docs.map(normalize);
};

import { resolveFileUrl } from '../utils/contentsUpload';

function normalize(snap: any): Contract {
  const data = snap.data();
  return {
    ...data,
    id: snap.id,
    documentUrl: data.documentUrl ? resolveFileUrl(data.documentUrl) : undefined,
    createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? data.createdAt ?? '',
  } as Contract;
}