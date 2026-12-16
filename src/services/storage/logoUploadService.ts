import { doc, updateDoc } from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
  type UploadTask,
} from 'firebase/storage';
import { auth, db, getStorageConfigurationIssue, storage } from '@/lib/firebase';
import { validateLogoFile } from '@/utils/validators';
import { parseFirebaseStorageError, StorageUploadError } from './storageErrors';

export interface LogoUploadOptions {
  builderId: string;
  file: File;
  previousLogoPath?: string | null;
  onProgress?: (percent: number) => void;
  onTaskCreated?: (task: UploadTask) => void;
}

export interface LogoUploadResult {
  logoUrl: string;
  logoStoragePath: string;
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
    throw new StorageUploadError('Please sign in again before uploading a logo.', {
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

export async function uploadCompanyLogo(
  options: LogoUploadOptions,
): Promise<LogoUploadResult> {
  if (!options.builderId) {
    throw new StorageUploadError('Save Business Profile before uploading a company logo.', {
      code: 'storage/precondition-failed',
    });
  }

  const check = validateLogoFile(options.file);
  if (!check.valid || !check.contentType) {
    throw new StorageUploadError(check.error || 'Unsupported file format.', {
      code: 'storage/invalid-argument',
    });
  }

  const { storage: storageInstance, db: firestore } = requireAuthenticatedStorage();
  const safeName = `${Date.now()}_${sanitizeFileName(options.file.name)}`;
  const storagePath = `builders/${options.builderId}/logo/${safeName}`;
  const storageRef = ref(storageInstance, storagePath);

  const task = uploadBytesResumable(storageRef, options.file, {
    contentType: check.contentType,
    cacheControl: 'public, max-age=3600',
  });
  options.onTaskCreated?.(task);

  try {
    await runResumableUpload(task, options.onProgress);
    const logoUrl = await getDownloadURL(storageRef);

    await updateDoc(doc(firestore, 'builders', options.builderId), {
      logoUrl,
      logoStoragePath: storagePath,
      updatedAt: new Date().toISOString(),
    });

    if (options.previousLogoPath && options.previousLogoPath !== storagePath) {
      await deleteObject(ref(storageInstance, options.previousLogoPath)).catch(() => undefined);
    }

    return { logoUrl, logoStoragePath: storagePath };
  } catch (err) {
    throw parseFirebaseStorageError(err);
  }
}
