import {
  doc, getDoc, setDoc, collection, getDocs,
  query, where, limit, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { normalizeUserRole, type PlatformSettings, type Contract, type Property } from '../types';

// ─── Platform Settings ───────────────────────────────────────────────
export const getPlatformSettings = async (): Promise<PlatformSettings | null> => {
  try {
    const snap = await getDoc(doc(db, 'platform', 'settings'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      ...d,
      updatedAt: d.updatedAt?.toDate?.()?.toISOString?.() ?? d.updatedAt ?? '',
    } as PlatformSettings;
  } catch {
    return null;
  }
};

export const savePlatformSettings = async (
  settings: Omit<PlatformSettings, 'updatedAt'> & { updatedBy: string },
): Promise<void> => {
  await setDoc(doc(db, 'platform', 'settings'), {
    ...settings,
    updatedAt: serverTimestamp(),
  });
};

// ─── Helpers ─────────────────────────────────────────────────────────
export const calcFee = (price: number, s: PlatformSettings | null, customPercent?: number): number => {
  if (customPercent !== undefined) {
    return Math.round(price * customPercent / 100 * 100) / 100;
  }
  if (!s) return 0;
  if (s.serviceFeeType === 'percent')
    return Math.round(price * s.serviceFeePercent / 100 * 100) / 100;
  return s.serviceFeeFixed;
};

export const calcNet = (price: number, s: PlatformSettings | null, customPercent?: number): number =>
  Math.max(0, price - calcFee(price, s, customPercent));

function normProp(d: any): Property {
  const data = d.data();
  return { ...data, id: d.id, createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? '' } as Property;
}

function normContract(d: any): Contract {
  const data = d.data();
  return { ...data, id: d.id, createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? '' } as Contract;
}

// ─── Owner Analytics ─────────────────────────────────────────────────
export interface OwnerAnalytics {
  properties: Property[];
  contracts: Contract[];
  units: any[];
  payments: any[];
  serviceFee: PlatformSettings | null;
}

export const getOwnerAnalytics = async (ownerId: string, max = 500): Promise<OwnerAnalytics> => {
  // Scoped ownerId == uid on every collection. NO orderBy — avoids a
  // composite-index requirement; sort in memory. Bounded.
  const [propSnap, contractSnap, unitSnap, paySnap, fee] = await Promise.all([
    getDocs(query(collection(db, 'properties'), where('ownerId', '==', ownerId), limit(max))),
    getDocs(query(collection(db, 'contracts'), where('ownerId', '==', ownerId), limit(max))),
    getDocs(query(collection(db, 'units'), where('ownerId', '==', ownerId), limit(max))),
    getDocs(query(collection(db, 'rentPayments'), where('ownerId', '==', ownerId), limit(max))),
    getPlatformSettings(),
  ]);

  // Sort client-side
  const properties = propSnap.docs.map(normProp)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const contracts = contractSnap.docs.map(normContract)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const units = unitSnap.docs.map(d => ({ ...d.data(), id: d.id }));
  const payments = paySnap.docs.map(d => ({ ...d.data(), id: d.id }));

  return { properties, contracts, units, payments, serviceFee: fee };
};

// ─── Platform Analytics (systemAdmin) ────────────────────────────────
export interface PlatformAnalytics {
  properties: Property[];
  contracts: Contract[];
  units: any[];
  payments: any[];
  users: any[];
  totalUsers: number;
  serviceFee: PlatformSettings | null;
  /** True when any collection hit the read cap — totals are then partial. */
  truncated: boolean;
}

/** PRIVILEGED ONLY (whole-collection lists deny for owner/renter). Bounded. */
export const getPlatformAnalytics = async (max = 1000): Promise<PlatformAnalytics> => {
  const [propSnap, contractSnap, unitSnap, paySnap, userSnap, fee] = await Promise.all([
    getDocs(query(collection(db, 'properties'), limit(max))),
    getDocs(query(collection(db, 'contracts'), limit(max))),
    getDocs(query(collection(db, 'units'), limit(max))),
    getDocs(query(collection(db, 'rentPayments'), limit(max))),
    getDocs(query(collection(db, 'users'), limit(max))),
    getPlatformSettings(),
  ]);

  const properties = propSnap.docs.map(normProp);
  const contracts = contractSnap.docs.map(normContract);
  const units = unitSnap.docs.map(d => ({ ...d.data(), id: d.id }));
  const payments = paySnap.docs.map(d => ({ ...d.data(), id: d.id }));
  const users = userSnap.docs.map(d => ({ ...d.data(), id: d.id, role: normalizeUserRole(d.data().role) }));

  const truncated = [propSnap, contractSnap, unitSnap, paySnap, userSnap].some(s => s.size >= max);
  return { properties, contracts, units, payments, users, totalUsers: userSnap.size, serviceFee: fee, truncated };
};