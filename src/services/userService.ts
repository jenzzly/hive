import {
  collection, doc, getDocs, updateDoc, deleteDoc,
  query, orderBy, getDoc, where, limit,
} from 'firebase/firestore';
import { db } from './firebase';
import { normalizeUserRole, type User, type UserRole, type Language } from '../types';
import { resolveFileUrl } from '../utils/contentsUpload';

const COL = 'users';

function normalizeUser(id: string, data: Record<string, any>): User {
  return {
    ...data,
    id,
    role: normalizeUserRole(data.role),
    photoURL: data.photoURL ? resolveFileUrl(data.photoURL) : undefined,
    idDocumentUrl: data.idDocumentUrl ? resolveFileUrl(data.idDocumentUrl) : undefined,
    createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? data.createdAt ?? '',
  } as unknown as User;
}

/**
 * PRIVILEGED ONLY (systemAdmin). Rules allow a users list only when
 * every doc is readable: self, privileged, or role == 'owner'. An owner or
 * renter calling this is denied for the whole query (rules are not
 * filters) — that was the OwnerDashboard load failure. Owner/tenant code
 * must use getUsersByIds / getOwnerUsers instead. Bounded.
 */
export const getAllUsers = async (max = 500): Promise<User[]> => {
  const q = query(collection(db, COL), orderBy('createdAt', 'desc'), limit(max));
  const snap = await getDocs(q);
  return snap.docs.map(d => normalizeUser(d.id, d.data()));
};

/**
 * Owner profiles are the one user slice any signed-in user may list
 * (rule: resource role == 'owner'), so the where clause makes the query
 * provable. No orderBy: role+createdAt would need a composite index;
 * sort in memory instead. Bounded.
 */
export const getOwnerUsers = async (max = 200): Promise<User[]> => {
  const q = query(collection(db, COL), where('role', '==', 'owner'), limit(max));
  const snap = await getDocs(q);
  return snap.docs.map(d => normalizeUser(d.id, d.data()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
};

/**
 * Read specific users by id, degrading per-doc: ids the caller may not
 * read (e.g. an owner reading tenant docs — rules allow only self /
 * privileged / owner-role) are simply omitted instead of failing the
 * whole load. Callers render a placeholder for omitted ids. Capped.
 */
export const getUsersByIds = async (ids: string[], max = 100): Promise<User[]> => {
  const unique = [...new Set(ids.filter(Boolean))].slice(0, max);
  const settled = await Promise.allSettled(unique.map(id => getDoc(doc(db, COL, id))));
  const users: User[] = [];
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled' && r.value.exists()) {
      users.push(normalizeUser(unique[i], r.value.data()));
    }
  });
  return users;
};

export const updateUserRole = async (userId: string, role: UserRole): Promise<void> => {
  await updateDoc(doc(db, COL, userId), { role: normalizeUserRole(role) });
};

import { cleanData } from '../utils/db';

export const updateUserProfile = async (
  userId: string,
  data: Partial<User>
): Promise<void> => {
  // id/createdAt are identity fields: full-object saves (admin edit form)
  // resubmit them (createdAt as ISO string vs stored Timestamp), which
  // rules treat as a change. Strip them; role/email/platformFee stay
  // rule-gated (self-edit denied, system admin allowed).
  const { id: _id, createdAt: _createdAt, ...rest } = data;
  if (rest.role) rest.role = normalizeUserRole(rest.role);
  await updateDoc(doc(db, COL, userId), cleanData(rest));
};

export const deleteUserDoc = async (userId: string): Promise<void> => {
  await deleteDoc(doc(db, COL, userId));
};

export const getUserById = async (userId: string): Promise<User | null> => {
  const snap = await getDoc(doc(db, COL, userId));
  if (!snap.exists()) return null;
  return normalizeUser(snap.id, snap.data());
};

export const getUserBySlug = async (slug: string): Promise<User | null> => {
  // Scoped to role == 'owner' so the query is provable under the users
  // read rule (self / privileged / owner-role). The previous slug-only
  // query plus whole-collection fallback denied for everyone except
  // privileged users. Note: rules still require sign-in, so a signed-out
  // visitor gets permission-denied here (caller shows an error state);
  // making owner pages truly public needs a rules/data decision, not a
  // wider query. Two equality clauses need no composite index.
  const q = query(
    collection(db, COL),
    where('role', '==', 'owner'),
    where('ownerSettings.slug', '==', slug),
    limit(1),
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return normalizeUser(snap.docs[0].id, snap.docs[0].data());
};
