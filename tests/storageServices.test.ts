import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  docMock,
  updateDocMock,
  refMock,
  uploadBytesResumableMock,
  getDownloadURLMock,
  deleteObjectMock,
  getBlobMock,
  authState,
} = vi.hoisted(() => ({
  docMock: vi.fn(),
  updateDocMock: vi.fn(),
  refMock: vi.fn(),
  uploadBytesResumableMock: vi.fn(),
  getDownloadURLMock: vi.fn(),
  deleteObjectMock: vi.fn(),
  getBlobMock: vi.fn(),
  authState: { currentUser: { uid: 'owner-1' } as { uid: string } | null },
}));

vi.mock('firebase/firestore', () => ({
  doc: docMock,
  updateDoc: updateDocMock,
}));

vi.mock('firebase/storage', () => ({
  ref: refMock,
  uploadBytesResumable: uploadBytesResumableMock,
  getDownloadURL: getDownloadURLMock,
  deleteObject: deleteObjectMock,
  getBlob: getBlobMock,
}));

vi.mock('@/lib/firebase', () => ({
  auth: authState,
  db: { name: 'test-db' },
  storage: { name: 'test-storage' },
  getStorageConfigurationIssue: () => null,
}));

import { uploadCompanyLogo } from '../src/services/storage/logoUploadService';
import {
  downloadPrivateKycDocument,
  uploadPrivateKycDocument,
} from '../src/services/storage/kycUploadService';
import { validateKycFile, validateLogoFile } from '../src/utils/validators';

function mockSuccessfulTask(bytesTransferred = 100, totalBytes = 100) {
  return {
    cancel: vi.fn(),
    on: (
      _event: string,
      onProgress: (snap: { bytesTransferred: number; totalBytes: number }) => void,
      _onError: (err: unknown) => void,
      onComplete: () => void,
    ) => {
      onProgress({ bytesTransferred, totalBytes });
      onComplete();
    },
  };
}

describe('validators for logo and KYC', () => {
  it('validates logo file types and 5 MB limit', () => {
    const png = new File(['png'], 'logo.png', { type: 'image/png' });
    expect(validateLogoFile(png).valid).toBe(true);

    const pdf = new File(['pdf'], 'logo.pdf', { type: 'application/pdf' });
    expect(validateLogoFile(pdf).valid).toBe(false);

    const big = new File([new Uint8Array(6 * 1024 * 1024)], 'big.png', { type: 'image/png' });
    expect(validateLogoFile(big).valid).toBe(false);
  });

  it('validates KYC file types (PDF, JPG, JPEG, PNG) and 15 MB limit', () => {
    const pdf = new File(['pdf'], 'pan.pdf', { type: 'application/pdf' });
    expect(validateKycFile(pdf).valid).toBe(true);

    const webp = new File(['webp'], 'pan.webp', { type: 'image/webp' });
    expect(validateKycFile(webp).valid).toBe(false);

    const big = new File([new Uint8Array(16 * 1024 * 1024)], 'gst.pdf', {
      type: 'application/pdf',
    });
    expect(validateKycFile(big).error).toBe('File size exceeds 15 MB.');
  });
});

describe('logoUploadService & kycUploadService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.currentUser = { uid: 'owner-1' };
    docMock.mockImplementation((...args: unknown[]) => ({ path: args.slice(1).join('/') }));
    refMock.mockImplementation((_storage: unknown, path: string) => ({ fullPath: path }));
    updateDocMock.mockResolvedValue(undefined);
    deleteObjectMock.mockResolvedValue(undefined);
    getDownloadURLMock.mockResolvedValue('https://firebasestorage.googleapis.com/logo.png');
    uploadBytesResumableMock.mockImplementation(() => mockSuccessfulTask());
  });

  it('uploads company logo, reports progress, updates Firestore, and cleans up previous logo', async () => {
    const file = new File(['logo-bytes'], 'company.png', { type: 'image/png' });
    const progressValues: number[] = [];

    const res = await uploadCompanyLogo({
      builderId: 'builder-1',
      file,
      previousLogoPath: 'builders/builder-1/logo/old.png',
      onProgress: (p) => progressValues.push(p),
    });

    expect(res.logoUrl).toBe('https://firebasestorage.googleapis.com/logo.png');
    expect(res.logoStoragePath).toMatch(/^builders\/builder-1\/logo\/\d+_company\.png$/);
    expect(progressValues).toContain(100);
    expect(updateDocMock).toHaveBeenCalledWith(
      { path: 'builders/builder-1' },
      expect.objectContaining({
        logoUrl: res.logoUrl,
        logoStoragePath: res.logoStoragePath,
      }),
    );
    expect(deleteObjectMock).toHaveBeenCalledWith({
      fullPath: 'builders/builder-1/logo/old.png',
    });
  });

  it('uploads private KYC document without calling getDownloadURL and stores metadata only', async () => {
    const file = new File(['pan-bytes'], 'pan card.pdf', { type: 'application/pdf' });
    const uploaded = await uploadPrivateKycDocument({
      builderId: 'builder-1',
      docType: 'pan_card',
      file,
      existingDocs: [],
    });

    expect(getDownloadURLMock).not.toHaveBeenCalled();
    expect(uploaded.downloadUrl).toBeUndefined();
    expect(uploaded.storagePath).toMatch(
      /^builders\/builder-1\/kyc\/[0-9a-f-]+\/pan_card\.pdf$/,
    );
    expect(uploaded.mimeType).toBe('application/pdf');
    expect(uploaded.status).toBe('pending');
    expect(updateDocMock).toHaveBeenCalledWith(
      { path: 'builders/builder-1' },
      expect.objectContaining({
        documents: [uploaded],
      }),
    );
  });

  it('rejects uploads when user is unauthenticated', async () => {
    authState.currentUser = null;
    const file = new File(['pan-bytes'], 'pan.pdf', { type: 'application/pdf' });

    await expect(
      uploadPrivateKycDocument({
        builderId: 'builder-1',
        docType: 'pan_card',
        file,
        existingDocs: [],
      }),
    ).rejects.toThrow('Please sign in again');
  });

  it('downloads private KYC document via authenticated getBlob', async () => {
    const blob = new Blob(['secret-pdf'], { type: 'application/pdf' });
    getBlobMock.mockResolvedValue(blob);

    const res = await downloadPrivateKycDocument('builders/builder-1/kyc/doc-1/pan.pdf');
    expect(res).toBe(blob);
    expect(getBlobMock).toHaveBeenCalledWith({
      fullPath: 'builders/builder-1/kyc/doc-1/pan.pdf',
    });
  });
});
