import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { NotificationItem } from '@/types/domain';

export function subscribeNotifications(
  recipientUid: string,
  onData: (items: NotificationItem[]) => void,
): () => void {
  if (!db) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'notifications'),
    where('recipientUid', '==', recipientUid),
    orderBy('createdAt', 'desc'),
    limit(50),
  );
  return onSnapshot(q, (snap) => {
    onData(snap.docs.map((d) => ({ ...(d.data() as NotificationItem), id: d.id })));
  });
}

export async function markNotificationRead(id: string): Promise<void> {
  if (!db) return;
  await updateDoc(doc(db, 'notifications', id), { isRead: true });
}

export async function markAllNotificationsRead(items: NotificationItem[]): Promise<void> {
  if (!db) return;
  const unread = items.filter((i) => !i.isRead);
  if (unread.length === 0) return;
  const batch = writeBatch(db);
  for (const item of unread) {
    batch.update(doc(db, 'notifications', item.id), { isRead: true });
  }
  await batch.commit();
}
