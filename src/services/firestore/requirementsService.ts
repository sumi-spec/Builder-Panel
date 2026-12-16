import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { MaterialCategory, ProductRequirement } from '@/types/domain';

function requireDb() {
  if (!db) throw new Error('Firestore is not configured.');
  return db;
}

export async function listRequirements(
  builderId: string,
  projectId?: string,
): Promise<ProductRequirement[]> {
  const filters = [where('builderId', '==', builderId)];
  if (projectId) filters.push(where('projectId', '==', projectId));
  const q = query(
    collection(requireDb(), 'productRequirements'),
    ...filters,
    orderBy('createdAt', 'desc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((requirement) => ({
    ...(requirement.data() as ProductRequirement),
    id: requirement.id,
  }));
}

export async function createRequirement(params: {
  firestoreBuilderId: string;
  firestoreProjectId: string;
  materialFirestoreId?: string;
  itemName: string;
  category: MaterialCategory;
  unit: string;
  quantity: number;
  dimensions?: string;
  estimatedUnitPrice: number;
  notes?: string;
  createdByUid: string;
}): Promise<ProductRequirement> {
  const firestore = requireDb();
  const projectRef = doc(firestore, 'projects', params.firestoreProjectId);
  const projectSnap = await getDoc(projectRef);
  if (!projectSnap.exists() || projectSnap.data().builderId !== params.firestoreBuilderId) {
    throw new Error('The selected project was not found in this builder account.');
  }

  const requirementRef = doc(collection(firestore, 'productRequirements'));
  const data: Omit<ProductRequirement, 'id'> = {
    builderId: params.firestoreBuilderId,
    projectId: params.firestoreProjectId,
    ...(params.materialFirestoreId ? { materialId: params.materialFirestoreId } : {}),
    itemName: params.itemName.trim(),
    category: params.category,
    unit: params.unit.trim(),
    quantity: params.quantity,
    ...(params.dimensions ? { dimensions: params.dimensions.trim() } : {}),
    estimatedUnitPrice: params.estimatedUnitPrice,
    ...(params.notes?.trim() ? { notes: params.notes.trim() } : {}),
    status: 'draft',
    createdByUid: params.createdByUid,
    createdAt: new Date().toISOString(),
  };
  await setDoc(requirementRef, data);
  return { ...data, id: requirementRef.id };
}

export async function deleteRequirement(requirementId: string): Promise<void> {
  await deleteDoc(doc(requireDb(), 'productRequirements', requirementId));
}
