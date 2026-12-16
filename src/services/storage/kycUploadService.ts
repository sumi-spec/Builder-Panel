import { doc, updateDoc } from 'firebase/firestore';
import {
  getBlob,
  ref,
  uploadBytesResumable,
  type UploadTask,
} from 'firebase/storage';
import { auth, db, getStorageConfigurationIssue, storage } from '@/lib/firebase';
import type { BuilderDocument } from '@/types/domain';
import { validateKycFile } from '@/utils/validators';
import { parseFirebaseStorageError, StorageUploadError } from './storageErrors';

export interface KycUploadOptions {
  builderId: string;
  docType: BuilderDocument['type'];
  file: File;
  existingDocs: BuilderDocument[];
  onProgress?: (percent: number) => void;
  onTaskCreated?: (task: UploadTask) => void;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function requireAuthenticatedStorage() {
  const configIssue = getStorageConfigurationIssue();
  if (configIssue) {
    throw new StorageUploadError(configIssue, { code: 'storage/bucket-not-found' });
  }
  if (!storage || !db) {
    throw new StorageUploadError('Firebase Storage is not configured.', {
      code: 'storage/bucket-not-found',
    });
  }
  if (!auth?.currentUser) {
    throw new StorageUploadError('Please sign in again before uploading KYC documents.', {
      code: 'storage/unauthenticated',
    });
  }
  return { storage, db };
}

function runResumableUpload(
  task: UploadTask,
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress?.(pct);
        }
      },
      (error) => reject(parseFirebaseStorageError(error)),
      () => {
        onProgress?.(100);
        resolve();
      },
    );
  });
}

export async function uploadPrivateKycDocument(
  options: KycUploadOptions,
): Promise<BuilderDocument> {
  if (!options.builderId) {
    throw new StorageUploadError('Save Business Profile before uploading KYC documents.', {
      code: 'storage/precondition-failed',
    });
  }

  const check = validateKycFile(options.file);
  if (!check.valid || !check.contentType) {
    throw new StorageUploadError(check.error || 'Unsupported file format.', {
      code: 'storage/invalid-argument',
    });
  }

  const { storage: storageInstance, db: firestore } = requireAuthenticatedStorage();
  const documentId = crypto.randomUUID();
  const safeName = sanitizeFileName(options.file.name);
  const storagePath = `builders/${options.builderId}/kyc/${documentId}/${safeName}`;
  const storageRef = ref(storageInstance, storagePath);

  const task = uploadBytesResumable(storageRef, options.file, {
    contentType: check.contentType,
  });
  options.onTaskCreated?.(task);

  try {
    await runResumableUpload(task, options.onProgress);

    // Never call getDownloadURL for private KYC documents.
    const newDoc: BuilderDocument = {
      id: documentId,
      type: options.docType,
      name: options.file.name,
      storagePath,
      mimeType: check.contentType,
      sizeBytes: options.file.size,
      status: 'pending',
      uploadedAt: new Date().toISOString(),
    };

    const safeExistingDocs = options.existingDocs.map((existingDoc) => {
      const safeDoc = { ...existingDoc };
      delete safeDoc.downloadUrl;
      return safeDoc;
    });

    await updateDoc(doc(firestore, 'builders', options.builderId), {
      documents: [...safeExistingDocs, newDoc],
      updatedAt: new Date().toISOString(),
    });

    return newDoc;
  } catch (err) {
    throw parseFirebaseStorageError(err);
  }
}

export async function downloadPrivateKycDocument(storagePath: string): Promise<Blob> {
  const { storage: storageInstance } = requireAuthenticatedStorage();
  try {
    return await getBlob(ref(storageInstance, storagePath));
  } catch (err) {
    throw parseFirebaseStorageError(err);
  }
}
