import {
  collection, query, where, getCountFromServer, getAggregateFromServer, sum,
  type QueryConstraint,
} from 'firebase/firestore';
import { db } from './firebase';

/**
 * Real dashboard aggregates. Counts/sums run server-side
 * (getCountFromServer / getAggregateFromServer) instead of downloading
 * whole collections to count them in the browser. Every helper throws on
 * failure so callers can show an error state — never a fake number.
 */
export async function countDocs(col: string, ...constraints: QueryConstraint[]): Promise<number> {
  const snap = await getCountFromServer(query(collection(db, col), ...constraints));
  return snap.data().count;
}

export const countWhere = (col: string, field: string, value: string | boolean) =>
  countDocs(col, where(field, '==', value));

/** Verified rent total for one currency (amounts are never summed across currencies). */
export async function verifiedRentTotal(currency: 'RWF' | 'USD'): Promise<number> {
  const q = query(
    collection(db, 'rentPayments'),
    where('status', '==', 'verified'),
    where('currency', '==', currency),
  );
  const snap = await getAggregateFromServer(q, { total: sum('amount') });
  return snap.data().total ?? 0;
}
