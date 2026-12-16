import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfilePage } from '../src/features/profile/ProfilePage';

const { useAuthMock, getBuilderByIdMock, upsertBuilderProfileMock } = vi.hoisted(() => ({
  useAuthMock: vi.fn(),
  getBuilderByIdMock: vi.fn(),
  upsertBuilderProfileMock: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: useAuthMock }));
vi.mock('@/services/firestore/buildersService', () => ({
  getBuilderById: getBuilderByIdMock,
  upsertBuilderProfile: upsertBuilderProfileMock,
}));
vi.mock('@/lib/apiClient', () => ({ apiRequest: vi.fn() }));

const savedProfile = {
  id: 'builder-1',
  ownerUid: 'owner-1',
  companyName: 'Apex Civil & Interiors Pvt Ltd',
  ownerName: 'Rahul Sharma',
  businessAddress: '123, Industrial Area, Indiranagar',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560038',
  gstNumber: '29ABCDE1234F1Z5',
  panNumber: 'ABCDE1234F',
  phone: '9876543210',
  email: 'apex@example.com',
  documents: [],
  verificationStatus: 'pending' as const,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('ProfilePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthMock.mockReturnValue({
      firebaseUser: {
        uid: 'owner-1',
        email: 'apex@example.com',
        emailVerified: true,
      },
      userProfile: { displayName: 'Rahul Sharma', phone: '9876543210' },
      builderProfile: null,
      resendVerification: vi.fn(),
      refreshClaims: vi.fn().mockResolvedValue(undefined),
    });
    upsertBuilderProfileMock.mockResolvedValue('builder-1');
    getBuilderByIdMock.mockResolvedValue(savedProfile);
  });

  it('renders only Company & Statutory Details without Company Logo or Private KYC Documents', () => {
    const { container } = render(<ProfilePage />);

    expect(screen.getByText('Company & Statutory Details')).toBeInTheDocument();
    expect(screen.queryByText('Company Logo')).not.toBeInTheDocument();
    expect(screen.queryByText('Private KYC Documents')).not.toBeInTheDocument();
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(0);
  });

  it('saves the builder business profile successfully', async () => {
    render(<ProfilePage />);

    const fields = screen.getAllByRole('textbox');
    const values = [
      savedProfile.companyName,
      savedProfile.ownerName,
      savedProfile.businessAddress,
      savedProfile.city,
      savedProfile.state,
      savedProfile.pincode,
      savedProfile.phone,
      savedProfile.gstNumber,
      savedProfile.panNumber,
      savedProfile.email,
    ];
    fields.forEach((field, index) => fireEvent.change(field, { target: { value: values[index] } }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Business Profile' }));

    await waitFor(() => expect(upsertBuilderProfileMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(getBuilderByIdMock).toHaveBeenCalledWith('builder-1'));
    expect(screen.getByRole('button', { name: /Submit KYC for Verification/i })).toBeInTheDocument();
  });
});
