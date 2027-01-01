import {
  collection, doc, addDoc, updateDoc, deleteDoc, getDocs,
  query, where, orderBy, limit as fsLimit, serverTimestamp,
  type DocumentSnapshot, type UpdateData,
} from 'firebase/firestore';
import { db } from './firebase';
import type { RentPayment, PaymentStatus, PaymentMethod } from '../types';
import { resolveFileUrl } from '../utils/contentsUpload';
import { cleanData } from '../utils/db';
import { resolvePartyNames } from './partyNames';

const COL = 'rentPayments';
export const PAYMENT_QUERY_LIMIT = 200;

function toIso(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'toDate' in value) {
    const fn = (value as { toDate?: unknown }).toDate;
    if (typeof fn === 'function') return (fn as () => Date).call(value).toISOString();
  }
  return '';
}

function normalize(snap: DocumentSnapshot): RentPayment {
  const d = snap.data() ?? {};
  return {
    ...d,
    id: snap.id,
    proofUrl: typeof d.proofUrl === 'string' && d.proofUrl ? resolveFileUrl(d.proofUrl) : '',
    ebmUrl: typeof d.ebmUrl === 'string' && d.ebmUrl ? resolveFileUrl(d.ebmUrl) : undefined,
    createdAt: toIso(d.createdAt),
    verifiedAt: toIso(d.verifiedAt) || undefined,
    rejectedAt: toIso(d.rejectedAt) || undefined,
  } as RentPayment;
}

export const createRentPayment = async (
  data: Omit<RentPayment, 'id' | 'createdAt' | 'verifiedAt'>
): Promise<string> => {
  const names = await resolvePartyNames(data);
  const ref = await addDoc(collection(db, COL), cleanData({
    ...data, tenantName: names.tenantName, ownerName: names.ownerName,
    status: 'pending', createdAt: serverTimestamp(),
  }));
  return ref.id;
};

/** Owner-recorded cash/MoMo/bank payment. Born verified: owner received
 *  the money directly (direct-to-landlord model). */
export const createManualRentPayment = async (input: {
  propertyId: string; contractId: string; tenantId: string; ownerId: string;
  month: string; amount: number; currency: RentPayment['currency'];
  method: PaymentMethod; paidAt: string; notes?: string; unitId?: string;
  tenantName?: string; ownerName?: string;
}): Promise<string> => {
  // Owner cannot read the renter user doc: caller passes tenantName
  // (rent-roll row); ownerName resolves from the owner's own doc.
  const names = await resolvePartyNames(input);
  const ref = await addDoc(collection(db, COL), cleanData({
    ...input, tenantName: names.tenantName, ownerName: names.ownerName,
    proofUrl: '', notes: input.notes ?? '', status: 'verified',
    recordedBy: input.ownerId, verifiedBy: input.ownerId,
    verifiedAt: serverTimestamp(), createdAt: serverTimestamp(),
  }));
  return ref.id;
};

export const updatePaymentStatus = async (id: string, status: PaymentStatus): Promise<void> => {
  const update: Record<string, unknown> = { status };
  if (status === 'verified') update.verifiedAt = serverTimestamp();
  await updateDoc(doc(db, COL, id), cleanData(update) as UpdateData<RentPayment>);
};

export const verifyRentPayment = async (id: string, verifiedBy: string): Promise<void> => {
  await updateDoc(doc(db, COL, id), cleanData({
    status: 'verified', verifiedBy, verifiedAt: serverTimestamp(),
    rejectReason: '', rejectedBy: '',
  }));
};

export const rejectRentPayment = async (
  id: string, rejectedBy: string, rejectReason: string,
): Promise<void> => {
  await updateDoc(doc(db, COL, id), cleanData({
    status: 'rejected', rejectedBy, rejectReason, rejectedAt: serverTimestamp(),
  }));
};

export const getTenantPayments = async (tenantId: string, max: number = PAYMENT_QUERY_LIMIT): Promise<RentPayment[]> => {
  const snap = await getDocs(query(collection(db, COL), where('tenantId', '==', tenantId), orderBy('createdAt', 'desc'), fsLimit(max)));
  return snap.docs.map(normalize);
};

/**
 * Party-scoped when `party` is given: propertyId alone denies for
 * owner/tenant (read rule is tenantId/ownerId == uid or privileged).
 * Omit `party` only from privileged code. Bounded. Composite index
 * propertyId+createdAt (and party+createdAt for the scoped form's
 * orderBy) — see firestore.indexes.json notes in README.
 */
export const getPropertyPayments = async (
  propertyId: string,
  max: number = PAYMENT_QUERY_LIMIT,
  party?: { field: 'ownerId' | 'tenantId'; id: string },
): Promise<RentPayment[]> => {
  const q = party
    ? query(collection(db, COL), where('propertyId', '==', propertyId), where(party.field, '==', party.id), fsLimit(max))
    : query(collection(db, COL), where('propertyId', '==', propertyId), orderBy('createdAt', 'desc'), fsLimit(max));
  const snap = await getDocs(q);
  const payments = snap.docs.map(normalize);
  // Scoped form drops orderBy to avoid a 3-field composite index.
  return party ? payments.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : payments;
};

export const getOwnerPayments = async (ownerId: string, max: number = PAYMENT_QUERY_LIMIT): Promise<RentPayment[]> => {
  const snap = await getDocs(query(collection(db, COL), where('ownerId', '==', ownerId), orderBy('createdAt', 'desc'), fsLimit(max)));
  return snap.docs.map(normalize);
};

/** PRIVILEGED ONLY (whole-collection list denies for owner/tenant). Bounded. */
export const getAllPayments = async (max: number = PAYMENT_QUERY_LIMIT): Promise<RentPayment[]> => {
  const snap = await getDocs(query(collection(db, COL), orderBy('createdAt', 'desc'), fsLimit(max)));
  return snap.docs.map(normalize);
};

export const updatePayment = async (id: string, data: Partial<RentPayment>): Promise<void> => {
  const names = (data.tenantId || data.ownerId)
    ? await resolvePartyNames(data)
    : { tenantName: data.tenantName, ownerName: data.ownerName };
  await updateDoc(doc(db, COL, id), cleanData({
    ...data, tenantName: names.tenantName, ownerName: names.ownerName,
  }) as UpdateData<RentPayment>);
};

export const deletePayment = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, COL, id));
};
