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
import type { MaterialCategory, MaterialItem } from '@/types/domain';

function requireDb() {
  if (!db) throw new Error('Firestore is not configured.');
  return db;
}

export async function listMaterials(options?: {
  category?: MaterialCategory | 'All';
  maxItems?: number;
}): Promise<MaterialItem[]> {
  const firestore = requireDb();
  const col = collection(firestore, 'materials');
  const max = options?.maxItems ?? 250;

  const q =
    options?.category && options.category !== 'All'
      ? query(col, where('category', '==', options.category), orderBy('name', 'asc'), limit(max))
      : query(col, orderBy('name', 'asc'), limit(max));

  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as MaterialItem), id: d.id }));
}

export async function createMaterialAdmin(
  payload: Omit<MaterialItem, 'id' | 'updatedAt'>,
): Promise<string> {
  const ref = await addDoc(collection(requireDb(), 'materials'), {
    ...payload,
    updatedAt: new Date().toISOString(),
  });
  return ref.id;
}

export async function updateMaterialAdmin(
  id: string,
  updates: Partial<Omit<MaterialItem, 'id'>>,
): Promise<void> {
  await updateDoc(doc(requireDb(), 'materials', id), {
    ...updates,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteMaterialAdmin(id: string): Promise<void> {
  await deleteDoc(doc(requireDb(), 'materials', id));
}
