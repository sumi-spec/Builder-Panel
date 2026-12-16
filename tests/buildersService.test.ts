import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  collectionMock,
  docMock,
  getDocsMock,
  limitMock,
  queryMock,
  setDocMock,
  updateDocMock,
  whereMock,
  apiRequestMock,
} = vi.hoisted(() => ({
  collectionMock: vi.fn(),
  docMock: vi.fn(),
  getDocsMock: vi.fn(),
  limitMock: vi.fn(),
  queryMock: vi.fn(),
  setDocMock: vi.fn(),
  updateDocMock: vi.fn(),
  whereMock: vi.fn(),
  apiRequestMock: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: collectionMock,
  doc: docMock,
  getDoc: vi.fn(),
  getDocs: getDocsMock,
  limit: limitMock,
  orderBy: vi.fn(),
  query: queryMock,
  setDoc: setDocMock,
  updateDoc: updateDocMock,
  where: whereMock,
}));
vi.mock('firebase/storage', () => ({
  getBlob: vi.fn(),
  getDownloadURL: vi.fn(),
  ref: vi.fn(),
  uploadBytes: vi.fn(),
}));
vi.mock('@/lib/firebase', () => ({ db: { name: 'test-db' }, storage: {} }));
vi.mock('@/lib/apiClient', () => ({ apiRequest: apiRequestMock }));

import { upsertBuilderProfile } from '../src/services/firestore/buildersService';

const profilePayload = {
  companyName: 'Apex Civil & Interiors Pvt Ltd',
  ownerName: 'Rahul Sharma',
  businessAddress: '123, Industrial Area, Indiranagar',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560038',
  gstNumber: '29ABCDE1234F1Z5',
  panNumber: 'ABCDE1234F',
  phone: '9999999999',
  email: 'apex.demo@example.com',
};

describe('upsertBuilderProfile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    collectionMock.mockReturnValue({ path: 'builders' });
    docMock.mockImplementation((...args: unknown[]) =>
      args.length === 1
        ? { id: 'new-builder-id', path: 'builders/new-builder-id' }
        : { path: args.slice(1).join('/') },
    );
    queryMock.mockReturnValue({ type: 'query' });
    limitMock.mockReturnValue({ type: 'limit' });
    whereMock.mockReturnValue({ type: 'where' });
    getDocsMock.mockResolvedValue({ docs: [] });
    setDocMock.mockResolvedValue(undefined);
    updateDocMock.mockResolvedValue(undefined);
    apiRequestMock.mockResolvedValue(undefined);
  });

  it('creates a profile without trying to update the protected user document', async () => {
    await expect(
      upsertBuilderProfile({ ownerUid: 'owner-1', payload: profilePayload }),
    ).resolves.toBe('new-builder-id');

    expect(setDocMock).toHaveBeenCalledWith(
      { path: 'builders/new-builder-id' },
      expect.objectContaining({ ownerUid: 'owner-1' }),
    );
    expect(updateDocMock).not.toHaveBeenCalled();
    expect(apiRequestMock).toHaveBeenCalledWith('/auth/sync-profile', { method: 'POST' });
  });

  it('updates an existing owned profile instead of creating a duplicate', async () => {
    getDocsMock.mockResolvedValue({ docs: [{ id: 'existing-builder-id' }] });

    await expect(
      upsertBuilderProfile({ ownerUid: 'owner-1', payload: profilePayload }),
    ).resolves.toBe('existing-builder-id');

    expect(setDocMock).not.toHaveBeenCalled();
    expect(updateDocMock).toHaveBeenCalledWith(
      { path: 'builders/existing-builder-id' },
      expect.objectContaining(profilePayload),
    );
  });

  it('keeps the profile save successful if optional claim sync is unavailable', async () => {
    apiRequestMock.mockRejectedValue(new Error('Functions API unavailable'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(
      upsertBuilderProfile({ ownerUid: 'owner-1', payload: profilePayload }),
    ).resolves.toBe('new-builder-id');

    expect(warn).toHaveBeenCalledWith(
      'Builder profile saved, but custom claim sync failed:',
      expect.any(Error),
    );
    warn.mockRestore();
  });
});
