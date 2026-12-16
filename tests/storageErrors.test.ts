import { FirebaseError } from 'firebase/app';
import { describe, expect, it } from 'vitest';
import { parseFirebaseStorageError, StorageUploadError } from '../src/services/storage/storageErrors';

function makeStorageError(code: string, serverResponse?: string) {
  const err = new FirebaseError(code, `Firebase: (${code})`) as FirebaseError & {
    customData?: { serverResponse?: string };
  };
  if (serverResponse) {
    err.customData = { serverResponse };
  }
  return err;
}

describe('parseFirebaseStorageError', () => {
  it('maps storage/unknown with 404 server response to bucket/billing setup guidance', () => {
    const err = makeStorageError(
      'storage/unknown',
      JSON.stringify({ error: { code: 404, message: 'Not Found.' } }),
    );
    const parsed = parseFirebaseStorageError(err);
    expect(parsed).toBeInstanceOf(StorageUploadError);
    expect(parsed.code).toBe('storage/unknown');
    expect(parsed.httpStatus).toBe(404);
    expect(parsed.message).toContain('Storage bucket is not provisioned');
  });

  it('maps storage/unknown with billing response to billing message', () => {
    const err = makeStorageError(
      'storage/unknown',
      JSON.stringify({ error: { code: 403, message: 'Billing must be enabled on Blaze plan' } }),
    );
    const parsed = parseFirebaseStorageError(err);
    expect(parsed.message).toBe('Storage billing configuration is required.');
  });

  it('maps standard Firebase Storage error codes to user-friendly messages', () => {
    expect(parseFirebaseStorageError(makeStorageError('storage/unauthorized')).message).toContain(
      'not authorized',
    );
    expect(parseFirebaseStorageError(makeStorageError('storage/unauthenticated')).message).toContain(
      'sign in again',
    );
    expect(parseFirebaseStorageError(makeStorageError('storage/bucket-not-found')).message).toContain(
      'Storage bucket is not configured',
    );
    expect(parseFirebaseStorageError(makeStorageError('storage/project-not-found')).message).toContain(
      'Firebase project is not configured',
    );
    expect(parseFirebaseStorageError(makeStorageError('storage/quota-exceeded')).message).toContain(
      'quota exceeded',
    );
    expect(parseFirebaseStorageError(makeStorageError('storage/retry-limit-exceeded')).isRetryable).toBe(
      true,
    );
    expect(parseFirebaseStorageError(makeStorageError('storage/canceled')).isCanceled).toBe(true);
    expect(parseFirebaseStorageError(makeStorageError('storage/object-not-found')).message).toContain(
      'could not be found',
    );
  });
});
