import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { apiRequest } from '@/lib/apiClient';
import type { BuilderDocument, BuilderProfile } from '@/types/domain';
import { uploadCompanyLogo } from '@/services/storage/logoUploadService';
import {
  downloadPrivateKycDocument,
  uploadPrivateKycDocument,
} from '@/services/storage/kycUploadService';

function requireDb() {
  if (!db) throw new Error('Firestore is not configured.');
  return db;
}

export async function getBuilderById(builderId: string): Promise<BuilderProfile | null> {
  const snap = await getDoc(doc(requireDb(), 'builders', builderId));
  if (!snap.exists()) return null;
  return { ...(snap.data() as BuilderProfile), id: snap.id };
}

export async function upsertBuilderProfile(params: {
  ownerUid: string;
  existingBuilderId?: string | null;
  payload: Omit<
    BuilderProfile,
    'id' | 'ownerUid' | 'documents' | 'verificationStatus' | 'createdAt' | 'updatedAt'
  >;
}): Promise<string> {
  const firestore = requireDb();
  const now = new Date().toISOString();
  const ownedBuilders = params.existingBuilderId
    ? null
    : await getDocs(
        query(
          collection(firestore, 'builders'),
          where('ownerUid', '==', params.ownerUid),
          limit(1),
        ),
      );
  const existingBuilderId = params.existingBuilderId || ownedBuilders?.docs[0]?.id;
  const builderId = existingBuilderId || doc(collection(firestore, 'builders')).id;
  const builderRef = doc(firestore, 'builders', builderId);

  if (existingBuilderId) {
    await updateDoc(builderRef, {
      ...params.payload,
      updatedAt: now,
    });
  } else {
    await setDoc(builderRef, {
      ...params.payload,
      id: builderId,
      ownerUid: params.ownerUid,
      documents: [],
      verificationStatus: 'pending',
      createdAt: now,
      updatedAt: now,
    });
  }

  try {
    await apiRequest('/auth/sync-profile', { method: 'POST' });
  } catch (err) {
    console.warn('Builder profile saved, but custom claim sync failed:', err);
  }

  return builderId;
}

export async function uploadBuilderLogo(builderId: string, file: File): Promise<string> {
  const result = await uploadCompanyLogo({ builderId, file });
  return result.logoUrl;
}

export async function uploadBuilderKycDocument(params: {
  builderId: string;
  docType: BuilderDocument['type'];
  file: File;
  existingDocs: BuilderDocument[];
}): Promise<BuilderDocument> {
  return uploadPrivateKycDocument(params);
}

export async function downloadBuilderKycDocument(storagePath: string): Promise<Blob> {
  return downloadPrivateKycDocument(storagePath);
}

export async function listAllBuildersAdmin(statusFilter?: string): Promise<BuilderProfile[]> {
  const firestore = requireDb();
  const col = collection(firestore, 'builders');
  const q = statusFilter
    ? query(col, where('verificationStatus', '==', statusFilter), orderBy('createdAt', 'desc'))
    : query(col, orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as BuilderProfile), id: d.id }));
}
