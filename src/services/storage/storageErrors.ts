import { FirebaseError } from 'firebase/app';

export class StorageUploadError extends Error {
  readonly code: string;
  readonly httpStatus?: number;
  readonly isRetryable: boolean;
  readonly isCanceled: boolean;

  constructor(
    message: string,
    options: {
      code: string;
      httpStatus?: number;
      isRetryable?: boolean;
      isCanceled?: boolean;
    },
  ) {
    super(message);
    this.name = 'StorageUploadError';
    this.code = options.code;
    this.httpStatus = options.httpStatus;
    this.isRetryable = options.isRetryable ?? false;
    this.isCanceled = options.isCanceled ?? false;
  }
}

interface ParsedServerResponse {
  status?: number;
  message?: string;
}

function parseServerResponse(raw: unknown): ParsedServerResponse {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return {};
  }
  try {
    const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string } };
    return {
      status: typeof parsed.error?.code === 'number' ? parsed.error.code : undefined,
      message: typeof parsed.error?.message === 'string' ? parsed.error.message : undefined,
    };
  } catch {
    return { message: raw.slice(0, 200) };
  }
}

function extractFirebaseStorageMeta(error: unknown): {
  code?: string;
  httpStatus?: number;
  serverMessage?: string;
} {
  if (!error || typeof error !== 'object') return {};

  const maybeFirebase = error as Partial<FirebaseError> & {
    customData?: { serverResponse?: string; _baseMessage?: string };
  };
  const code = typeof maybeFirebase.code === 'string' ? maybeFirebase.code : undefined;
  const parsed = parseServerResponse(maybeFirebase.customData?.serverResponse);

  return {
    code,
    httpStatus: parsed.status,
    serverMessage: parsed.message,
  };
}

export function parseFirebaseStorageError(error: unknown): StorageUploadError {
  if (error instanceof StorageUploadError) {
    return error;
  }

  const { code, httpStatus, serverMessage } = extractFirebaseStorageMeta(error);
  const lowerServerMsg = (serverMessage ?? '').toLowerCase();

  switch (code) {
    case 'storage/canceled':
      return new StorageUploadError('Upload was canceled.', {
        code,
        httpStatus,
        isRetryable: true,
        isCanceled: true,
      });
    case 'storage/unauthenticated':
      return new StorageUploadError('Please sign in again to upload documents.', {
        code,
        httpStatus,
        isRetryable: false,
      });
    case 'storage/unauthorized':
      return new StorageUploadError(
        'You are not authorized to upload or access this document.',
        { code, httpStatus, isRetryable: false },
      );
    case 'storage/bucket-not-found':
      return new StorageUploadError(
        'Storage bucket is not configured. Please complete Firebase Storage setup.',
        { code, httpStatus, isRetryable: false },
      );
    case 'storage/project-not-found':
      return new StorageUploadError(
        'Firebase project is not configured for Storage.',
        { code, httpStatus, isRetryable: false },
      );
    case 'storage/quota-exceeded':
      return new StorageUploadError(
        'Storage quota exceeded or billing limit reached. Check Firebase billing.',
        { code, httpStatus, isRetryable: false },
      );
    case 'storage/retry-limit-exceeded':
      return new StorageUploadError(
        'Upload timed out due to a network error. Please try again.',
        { code, httpStatus, isRetryable: true },
      );
    case 'storage/object-not-found':
      return new StorageUploadError('The requested file could not be found in storage.', {
        code,
        httpStatus,
        isRetryable: false,
      });
    case 'storage/unknown': {
      if (
        lowerServerMsg.includes('billing') ||
        lowerServerMsg.includes('upgrade') ||
        lowerServerMsg.includes('blaze')
      ) {
        return new StorageUploadError('Storage billing configuration is required.', {
          code,
          httpStatus,
          isRetryable: false,
        });
      }
      if (httpStatus === 404 || lowerServerMsg.includes('not found')) {
        return new StorageUploadError(
          'Storage bucket is not provisioned or Storage billing configuration is required (Firebase Console -> Storage).',
          { code, httpStatus: httpStatus ?? 404, isRetryable: false },
        );
      }
      if (httpStatus === 403) {
        return new StorageUploadError(
          'You are not authorized to upload this document.',
          { code, httpStatus, isRetryable: false },
        );
      }
      if (httpStatus === 401) {
        return new StorageUploadError('Please sign in again to continue.', {
          code,
          httpStatus,
          isRetryable: false,
        });
      }
      return new StorageUploadError('Upload failed. Please try again.', {
        code,
        httpStatus,
        isRetryable: true,
      });
    }
    default: {
      if (error instanceof Error) {
        return new StorageUploadError(error.message || 'Upload failed. Please try again.', {
          code: code ?? 'storage/error',
          httpStatus,
          isRetryable: true,
        });
      }
      return new StorageUploadError('Upload failed. Please try again.', {
        code: code ?? 'storage/error',
        httpStatus,
        isRetryable: true,
      });
    }
  }
}
