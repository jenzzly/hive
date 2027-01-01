import {
  collection, doc, getDoc, getDocs, query, where, orderBy,
  limit as fsLimit, type DocumentSnapshot,
} from 'firebase/firestore';
import { db } from './firebase';
import type { Contract, Currency, Property, RentPayment, Unit } from '../types';
import { getOwnerPayments } from './paymentService';

/** Rent Roll read model. Canonical collections only: contracts, properties,
 *  units, rentPayments. Every query bounded. Contracts carry no unitId in
 *  the current model, so occupied rows are property/lease level; vacant
 *  rows come from available units (or available properties with no lease). */

export const RENTROLL_LIMIT = 200;
export type RentRollStatus = 'paid' | 'partial' | 'overdue' | 'pending-proof' | 'due' | 'vacant';

export interface RentRollRow {
  key: string;
  propertyId: string;
  propertyTitle: string;
  unitId?: string;
  unitTitle?: string;
  contractId: string;
  tenantId: string;
  tenantName: string;
  currency: Currency;
  due: number;
  paid: number;
  pending: number;
  balance: number;
  status: RentRollStatus;
  dueDate: string; // ISO date, 1st of month + contract grace days
}

export interface CurrencyTotals {
  currency: Currency; expected: number; collected: number;
  overdue: number; pendingProof: number;
}

export interface RentRollData {
  rows: RentRollRow[];
  payments: RentPayment[];
  totals: CurrencyTotals[];
  truncated: boolean;
}

export function currentMonthKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function monthOverlaps(c: Contract, month: string): boolean {
  const start = `${month}-01`;
  const end = `${month}-31`;
  return c.startDate.slice(0, 10) <= end && c.endDate.slice(0, 10) >= start;
}

function dueDateFor(c: Contract, month: string): Date {
  const grace = typeof c.lateFeeGraceDays === 'number' ? c.lateFeeGraceDays : 5;
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1 + grace);
}

export function buildRentRoll(
  contracts: Contract[], properties: Property[], units: Unit[],
  payments: RentPayment[], tenantNames: Map<string, string>,
  month: string, now: Date = new Date(),
): RentRollRow[] {
  const propTitle = new Map(properties.map((p) => [p.id, p.title]));
  const monthPays = payments.filter((p) => p.month === month);
  const rows: RentRollRow[] = [];
  const leasedPropertyIds = new Set<string>();

  for (const c of contracts) {
    if ((c.status !== 'active' && c.status !== 'on_notice') || !monthOverlaps(c, month)) continue;
    leasedPropertyIds.add(c.propertyId);
    const mine = monthPays.filter((p) => p.contractId === c.id
      || (p.propertyId === c.propertyId && p.tenantId === c.tenantId));
    const paid = mine.filter((p) => p.status === 'verified').reduce((a, p) => a + p.amount, 0);
    const pending = mine.filter((p) => p.status === 'pending').reduce((a, p) => a + p.amount, 0);
    const balance = Math.max(0, c.rentAmount - paid);
    const dueDate = dueDateFor(c, month);
    let status: RentRollStatus;
    if (balance <= 0) status = 'paid';
    else if (pending > 0 && paid + pending >= c.rentAmount) status = 'pending-proof';
    else if (now > dueDate) status = paid > 0 ? 'partial' : 'overdue';
    else status = paid > 0 ? 'partial' : 'due';
    if (status === 'partial' && now > dueDate && pending === 0) status = 'overdue';
    rows.push({
      key: `contract-${c.id}`, propertyId: c.propertyId,
      propertyTitle: propTitle.get(c.propertyId) ?? 'Property',
      contractId: c.id, tenantId: c.tenantId,
      tenantName: tenantNames.get(c.tenantId) ?? c.tenantName ?? `Renter ${c.tenantId.slice(0, 6)}`,
      currency: c.currency, due: c.rentAmount, paid, pending, balance,
      status, dueDate: dueDate.toISOString().slice(0, 10),
    });
  }

  for (const u of units) {
    if (u.status !== 'available') continue;
    rows.push({
      key: `unit-${u.id}`, propertyId: u.propertyId,
      propertyTitle: propTitle.get(u.propertyId) ?? 'Property',
      unitId: u.id, unitTitle: u.title, contractId: '', tenantId: '',
      tenantName: 'Vacant', currency: u.currency, due: u.price, paid: 0,
      pending: 0, balance: 0, status: 'vacant', dueDate: `${month}-01`,
    });
  }
  for (const p of properties) {
    if (p.status !== 'available' || leasedPropertyIds.has(p.id)) continue;
    if (units.some((u) => u.propertyId === p.id)) continue;
    rows.push({
      key: `property-${p.id}`, propertyId: p.id, propertyTitle: p.title,
      contractId: '', tenantId: '', tenantName: 'Vacant',
      currency: p.currency, due: p.price, paid: 0, pending: 0, balance: 0,
      status: 'vacant', dueDate: `${month}-01`,
    });
  }
  const rank: Record<RentRollStatus, number> = {
    overdue: 0, 'pending-proof': 1, partial: 2, due: 3, paid: 4, vacant: 5,
  };
  return rows.sort((a, b) => rank[a.status] - rank[b.status]
    || a.propertyTitle.localeCompare(b.propertyTitle));
}

export function totalsByCurrency(rows: RentRollRow[]): CurrencyTotals[] {
  const map = new Map<Currency, CurrencyTotals>();
  for (const r of rows) {
    if (r.status === 'vacant') continue;
    const t = map.get(r.currency) ?? {
      currency: r.currency, expected: 0, collected: 0, overdue: 0, pendingProof: 0,
    };
    t.expected += r.due; t.collected += r.paid; t.pendingProof += r.pending;
    if (r.status === 'overdue' || r.status === 'partial') t.overdue += r.balance;
    map.set(r.currency, t);
  }
  return [...map.values()].sort((a, b) => a.currency.localeCompare(b.currency));
}

function rowsOf<T>(docs: DocumentSnapshot[]): T[] {
  return docs.map((d) => ({ ...(d.data() ?? {}), id: d.id }) as T);
}

export async function loadRentRoll(ownerId: string, month: string): Promise<RentRollData> {
  const [contractsSnap, propsSnap, unitsSnap, payments] = await Promise.all([
    getDocs(query(collection(db, 'contracts'), where('ownerId', '==', ownerId),
      orderBy('createdAt', 'desc'), fsLimit(RENTROLL_LIMIT))),
    getDocs(query(collection(db, 'properties'), where('ownerId', '==', ownerId),
      orderBy('createdAt', 'desc'), fsLimit(RENTROLL_LIMIT))),
    getDocs(query(collection(db, 'units'), where('ownerId', '==', ownerId),
      fsLimit(RENTROLL_LIMIT))),
    getOwnerPayments(ownerId, RENTROLL_LIMIT),
  ]);
  const contracts = rowsOf<Contract>(contractsSnap.docs);
  const properties = rowsOf<Property>(propsSnap.docs);
  const units = rowsOf<Unit>(unitsSnap.docs);

  // Tenant names: users rule may deny owner reads of renter docs; degrade
  // to a short id label rather than failing the whole screen.
  const tenantIds = [...new Set(contracts.map((c) => c.tenantId))].slice(0, 50);
  const names = new Map<string, string>();
  // Denormalized names first: owner cannot read renter user docs, so
  // the user-doc read below only fills legacy gaps.
  for (const d of [...contracts, ...payments]) {
    if (d.tenantId && d.tenantName && !names.has(d.tenantId)) names.set(d.tenantId, d.tenantName);
  }
  await Promise.all(tenantIds.map(async (id) => {
    try {
      const snap = await getDoc(doc(db, 'users', id));
      const name = snap.data()?.name;
      if (typeof name === 'string' && name) names.set(id, name);
    } catch { /* name unavailable under current rules */ }
  }));

  const rows = buildRentRoll(contracts, properties, units, payments, names, month);
  return {
    rows, payments, totals: totalsByCurrency(rows),
    truncated: contractsSnap.size >= RENTROLL_LIMIT || propsSnap.size >= RENTROLL_LIMIT
      || unitsSnap.size >= RENTROLL_LIMIT || payments.length >= RENTROLL_LIMIT,
  };
}
