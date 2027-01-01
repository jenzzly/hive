import { useCallback, useEffect, useState } from 'react';
import {
  collection, doc, limit, onSnapshot, query, updateDoc, where,
} from 'firebase/firestore';
import { db } from '../services/firebase';

export interface AdminNotification {
  id: string;
  type?: string;
  uid?: string;
  email?: string;
  fullName?: string;
  phone?: string;
  sellerType?: string;
  site?: string;
  read?: boolean;
}

/** Unread admin notifications (new registrations). Admin-only by rules. */
export function useAdminNotifications(enabled: boolean) {
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);

  useEffect(() => {
    if (!enabled) { setNotifications([]); return; }
    // Privileged-only by rules (hook is enabled only for admins). Bounded.
    const q = query(collection(db, 'adminNotifications'), where('read', '==', false), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => setNotifications(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminNotification, 'id'>) })),
      ),
      () => setNotifications([]),
    );
    return () => unsub();
  }, [enabled]);

  const markAllRead = useCallback(async () => {
    await Promise.allSettled(
      notifications.map((n) => updateDoc(doc(db, 'adminNotifications', n.id), { read: true })),
    );
  }, [notifications]);

  return { notifications, unreadCount: notifications.length, markAllRead };
}
