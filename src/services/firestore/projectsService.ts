import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Project } from '@/types/domain';

function requireDb() {
  if (!db) throw new Error('Firestore is not configured.');
  return db;
}

export async function listProjectsByBuilder(builderId: string): Promise<Project[]> {
  const q = query(
    collection(requireDb(), 'projects'),
    where('builderId', '==', builderId),
    orderBy('createdAt', 'desc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as Project), id: d.id }));
}

export async function getProjectById(projectId: string): Promise<Project | null> {
  const snap = await getDoc(doc(requireDb(), 'projects', projectId));
  if (!snap.exists()) return null;
  return { ...(snap.data() as Project), id: snap.id };
}

export async function createProject(
  payload: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const now = new Date().toISOString();
  const docRef = await addDoc(collection(requireDb(), 'projects'), {
    ...payload,
    photos: payload.photos ?? [],
    createdAt: now,
    updatedAt: now,
  });
  return docRef.id;
}

export async function updateProject(
  projectId: string,
  updates: Partial<Omit<Project, 'id' | 'builderId' | 'createdBy' | 'createdAt'>>,
): Promise<void> {
  await updateDoc(doc(requireDb(), 'projects', projectId), {
    ...updates,
    updatedAt: new Date().toISOString(),
  });
}

export async function archiveProject(projectId: string): Promise<void> {
  await updateProject(projectId, { status: 'archived' });
}

export async function deleteProject(projectId: string): Promise<void> {
  await deleteDoc(doc(requireDb(), 'projects', projectId));
}

