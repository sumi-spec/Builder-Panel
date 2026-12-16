import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { deleteObject, getBlob, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '@/lib/firebase';
import type { DocumentFolder, ProjectDocument } from '@/types/domain';
import { validateUploadFile } from '@/utils/validators';

function requireDb() {
  if (!db) throw new Error('Firestore is not configured.');
  return db;
}

function requireStorage() {
  if (!storage) throw new Error('Firebase Storage is not configured.');
  return storage;
}

export async function listProjectDocuments(
  builderId: string,
  projectId?: string,
): Promise<ProjectDocument[]> {
  const col = collection(requireDb(), 'documents');
  const q = projectId
    ? query(
        col,
        where('builderId', '==', builderId),
        where('projectId', '==', projectId),
        orderBy('createdAt', 'desc'),
      )
    : query(col, where('builderId', '==', builderId), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as ProjectDocument), id: d.id }));
}

export async function uploadProjectDocument(params: {
  builderId: string;
  projectId: string;
  folder: DocumentFolder;
  visibility: ProjectDocument['visibility'];
  uploadedBy: string;
  uploadedByName: string;
  file: File;
}): Promise<ProjectDocument> {
  const check = validateUploadFile(params.file);
  if (!check.valid) throw new Error(check.error);

  const documentRef = doc(collection(requireDb(), 'documents'));
  const storagePath = `builders/${params.builderId}/projects/${params.projectId}/${params.folder}/${documentRef.id}`;
  const storageRef = ref(requireStorage(), storagePath);

  const now = new Date().toISOString();
  const payload: Omit<ProjectDocument, 'id'> = {
    builderId: params.builderId,
    projectId: params.projectId,
    folder: params.folder,
    fileName: params.file.name,
    mimeType: params.file.type || 'application/octet-stream',
    sizeBytes: params.file.size,
    storagePath,
    visibility: params.visibility,
    uploadedBy: params.uploadedBy,
    uploadedByName: params.uploadedByName,
    createdAt: now,
  };

  await setDoc(documentRef, { ...payload, id: documentRef.id });
  try {
    await uploadBytes(storageRef, params.file, {
      contentType: params.file.type || 'application/octet-stream',
    });
  } catch (uploadError) {
    try {
      await deleteDoc(documentRef);
    } catch (cleanupError) {
      throw new AggregateError(
        [uploadError, cleanupError],
        'The document upload failed and its Firestore metadata could not be cleaned up.',
      );
    }
    throw uploadError;
  }
  return { ...payload, id: documentRef.id };
}

export async function downloadProjectDocument(docItem: ProjectDocument): Promise<Blob> {
  return getBlob(ref(requireStorage(), docItem.storagePath));
}

export async function deleteProjectDocument(docItem: ProjectDocument): Promise<void> {
  if (docItem.storagePath) {
    try {
      await deleteObject(ref(requireStorage(), docItem.storagePath));
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !('code' in error) ||
        error.code !== 'storage/object-not-found'
      ) {
        throw error;
      }
    }
  }
  await deleteDoc(doc(requireDb(), 'documents', docItem.id));
}
