import {
  collection, doc, addDoc, updateDoc, deleteDoc, increment,
  query, where, orderBy, onSnapshot, serverTimestamp,
  getDoc, setDoc, getDocs, limit
} from 'firebase/firestore';
import { db } from './firebase';
import type { Conversation, Message } from '../types';

const CONVS = 'conversations';
const MSGS = 'messages';

import { cleanData } from '../utils/db';
import { resolvePartyNames, realName } from './partyNames';
import type { PartyNames } from '../types';

/** Canonical party role; legacy 'tenant' input still accepted. */
export type PartyRole = 'owner' | 'renter';
function partyRole(role: PartyRole | 'tenant'): PartyRole {
  return role === 'owner' ? 'owner' : 'renter';
}

// ─── Get or create a conversation ───────────────────────────────────────
export const getOrCreateConversation = async (
  propertyId: string,
  propertyTitle: string,
  ownerId: string,
  tenantId: string,
  names: PartyNames = {},
): Promise<string> => {
  const convId = `${propertyId}_${tenantId}`;
  const ref = doc(db, CONVS, convId);
  const snap = await getDoc(ref);
  const resolved = await resolvePartyNames({ tenantId, ownerId, ...names });
  if (!snap.exists()) {
    await setDoc(ref, cleanData({
      propertyId,
      propertyTitle,
      ownerId,
      tenantId,
      tenantName: resolved.tenantName,
      ownerName: resolved.ownerName,
      lastMessage: '',
      lastMessageAt: null as any,
      unreadOwner: 0,
      unreadTenant: 0,
      archivedByOwner: false,
      archivedByTenant: false,
      createdAt: serverTimestamp(),
    }));
  } else {
    // Backfill names on legacy conversations when this caller knows /
    // may read them. Best-effort: never block opening the thread.
    const existing = snap.data();
    const patch: Record<string, string> = {}; // Record, not PartyNames: updateDoc needs an index signature (tsc)
    if (!realName(existing.tenantName) && resolved.tenantName) patch.tenantName = resolved.tenantName;
    if (!realName(existing.ownerName) && resolved.ownerName) patch.ownerName = resolved.ownerName;
    if (Object.keys(patch).length) {
      try { await updateDoc(ref, cleanData(patch)); } catch { /* display fallback covers it */ }
    }
  }
  return convId;
};

// ─── Send a message ──────────────────────────────────────────────────────
export const sendMessage = async (
  conversationId: string,
  senderId: string,
  senderName: string,
  text: string,
  recipientRole: PartyRole | 'tenant',
): Promise<void> => {
  await addDoc(collection(db, MSGS), cleanData({
    conversationId,
    senderId,
    senderName,
    recipientRole: partyRole(recipientRole),
    text,
    deleted: false,
    createdAt: serverTimestamp(),
  }));

  const unreadField = partyRole(recipientRole) === 'owner' ? 'unreadOwner' : 'unreadTenant';
  // Sending a message un-archives the conversation for both sides
  await updateDoc(doc(db, CONVS, conversationId), cleanData({
    lastMessage: text.length > 80 ? text.slice(0, 80) + '…' : text,
    lastMessageAt: serverTimestamp(),
    [unreadField]: increment(1),
    archivedByOwner: false,
    archivedByTenant: false,
  }));
};

// ─── Delete a single message (Hard delete) ───────────────────────────────
export const deleteMessage = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, MSGS, id));
};

// ─── Delete a conversation and all its messages ──────────────────────────
export const deleteConversation = async (convId: string): Promise<void> => {
  // Participant-scoped by conversationId (rule checks the parent
  // conversation). Bounded batches until empty, never one unbounded read.
  for (;;) {
    const q = query(collection(db, MSGS), where('conversationId', '==', convId), limit(500));
    const snap = await getDocs(q);
    if (snap.empty) break;
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
    if (snap.size < 500) break;
  }
  await deleteDoc(doc(db, CONVS, convId));
};

// ─── Archive / unarchive a conversation for one party ───────────────────
export const archiveConversation = async (
  conversationId: string,
  role: PartyRole | 'tenant',
): Promise<void> => {
  const field = partyRole(role) === 'owner' ? 'archivedByOwner' : 'archivedByTenant';
  await updateDoc(doc(db, CONVS, conversationId), { [field]: true });
};

export const unarchiveConversation = async (
  conversationId: string,
  role: PartyRole | 'tenant',
): Promise<void> => {
  const field = partyRole(role) === 'owner' ? 'archivedByOwner' : 'archivedByTenant';
  await updateDoc(doc(db, CONVS, conversationId), { [field]: false });
};

// ─── Mark conversation read ──────────────────────────────────────────────
export const markConversationRead = async (
  conversationId: string,
  role: PartyRole | 'tenant',
): Promise<void> => {
  const field = partyRole(role) === 'owner' ? 'unreadOwner' : 'unreadTenant';
  await updateDoc(doc(db, CONVS, conversationId), { [field]: 0 });
};

// ─── Real-time subscriptions ─────────────────────────────────────────────

/** Subscribe to all conversations for a user.
 *  showArchived = true to show the archived inbox. */
export const subscribeToConversations = (
  userId: string,
  role: PartyRole | 'tenant',
  callback: (convs: Conversation[]) => void,
  showArchived = false,
  onError?: (err: Error) => void,
): (() => void) => {
  const field = partyRole(role) === 'owner' ? 'ownerId' : 'tenantId';
  // Bounded: newest conversations first in UI sort; cap read cost.
  const q = query(collection(db, CONVS), where(field, '==', userId), limit(100));

  return onSnapshot(q, snap => {
    const archivedField = partyRole(role) === 'owner' ? 'archivedByOwner' : 'archivedByTenant';

    const convs = snap.docs
      .map(d => {
        const data = d.data();
        return {
          ...data,
          id: d.id,
          lastMessageAt: data.lastMessageAt?.toDate?.()?.toISOString?.() ?? data.lastMessageAt ?? '',
          createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? data.createdAt ?? '',
        } as Conversation & { archivedByOwner?: boolean; archivedByTenant?: boolean };
      })
      // Filter: show archived inbox or normal inbox
      .filter(c => showArchived ? !!(c as any)[archivedField] : !(c as any)[archivedField])
      .sort((a, b) =>
        new Date(b.lastMessageAt || b.createdAt).getTime() -
        new Date(a.lastMessageAt || a.createdAt).getTime()
      );

    callback(convs);
  }, err => {
    // Without an error handler a permission denial left the inbox on a
    // spinner forever. Surface it so callers can show a retry state.
    console.error('[subscribeToConversations]', err);
    onError?.(err);
  });
};

export const subscribeToMessages = (
  conversationId: string,
  callback: (msgs: Message[]) => void,
  onError?: (err: Error) => void,
): (() => void) => {
  const q = query(
    collection(db, MSGS),
    where('conversationId', '==', conversationId),
    // Newest 300 (asc+limit hid every message after #300, including
    // the one just sent); reversed below for chronological display.
    orderBy('createdAt', 'desc'),
    limit(300),
  );
  return onSnapshot(q, snap => {
    const msgs = snap.docs.map(d => {
      const data = d.data();
      return {
        ...data,
        id: d.id,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? data.createdAt ?? '',
      } as Message & { deleted?: boolean };
    }).reverse();
    callback(msgs);
  }, err => {
    console.error('[subscribeToMessages]', err);
    onError?.(err);
  });
};