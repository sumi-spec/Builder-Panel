import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { ActivityLog, ProjectMember, ProjectTask } from '@/types/domain';

function requireDb() {
  if (!db) throw new Error('Firestore is not configured.');
  return db;
}

export async function listProjectMembers(builderId: string, projectId?: string): Promise<ProjectMember[]> {
  const col = collection(requireDb(), 'projectMembers');
  const q = projectId
    ? query(col, where('builderId', '==', builderId), where('projectId', '==', projectId))
    : query(col, where('builderId', '==', builderId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as ProjectMember), id: d.id }));
}

export async function updateProjectMember(
  memberId: string,
  updates: Partial<Omit<ProjectMember, 'id' | 'builderId' | 'createdAt'>>,
): Promise<void> {
  await updateDoc(doc(requireDb(), 'projectMembers', memberId), updates);
}

export async function removeProjectMember(memberId: string): Promise<void> {
  await deleteDoc(doc(requireDb(), 'projectMembers', memberId));
}

export async function listTasks(builderId: string, projectId?: string): Promise<ProjectTask[]> {
  const col = collection(requireDb(), 'tasks');
  const q = projectId
    ? query(
        col,
        where('builderId', '==', builderId),
        where('projectId', '==', projectId),
        orderBy('createdAt', 'desc'),
      )
    : query(col, where('builderId', '==', builderId), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as ProjectTask), id: d.id }));
}

export async function createTask(
  payload: Omit<ProjectTask, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const now = new Date().toISOString();
  const ref = await addDoc(collection(requireDb(), 'tasks'), {
    ...payload,
    createdAt: now,
    updatedAt: now,
  });
  return ref.id;
}

export async function updateTask(
  taskId: string,
  updates: Partial<Omit<ProjectTask, 'id' | 'builderId' | 'createdAt'>>,
): Promise<void> {
  await updateDoc(doc(requireDb(), 'tasks', taskId), {
    ...updates,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteTask(taskId: string): Promise<void> {
  await deleteDoc(doc(requireDb(), 'tasks', taskId));
}

export async function recordActivityLog(
  payload: Omit<ActivityLog, 'id' | 'createdAt'>,
): Promise<void> {
  await addDoc(collection(requireDb(), 'activityLogs'), {
    ...payload,
    createdAt: new Date().toISOString(),
  });
}

export async function listActivityLogs(builderId: string, maxItems = 30): Promise<ActivityLog[]> {
  const q = query(
    collection(requireDb(), 'activityLogs'),
    where('builderId', '==', builderId),
    orderBy('createdAt', 'desc'),
    limit(maxItems),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as ActivityLog), id: d.id }));
}
