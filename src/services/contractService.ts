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

const COL = 'contracts';

export const createContract = async (
  data: Omit<Contract, 'id' | 'createdAt'>
): Promise<string> => {
  const ref = await addDoc(collection(db, COL), cleanData({
    ...data,
    createdAt: serverTimestamp(),
  }));
  return ref.id;
};

export const updateContract = async (
  id: string,
  data: Partial<Contract>
): Promise<void> => {
  await updateDoc(doc(db, COL, id), cleanData(data as any));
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