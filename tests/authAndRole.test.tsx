import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RoleGuard } from '@/routes/RoleGuard';
import { isAdminRole, isBuilderRole } from '@/services/authService';
import { calculateTiles } from '@/utils/calculators';
import { builderProfileSchema, projectSchema } from '@/utils/validators';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from '@/contexts/AuthContext';

describe('Role helpers', () => {
  it('identifies admin roles strictly', () => {
    expect(isAdminRole('super_admin')).toBe(true);
    expect(isAdminRole('buildmore_staff')).toBe(true);
    expect(isAdminRole('builder_owner')).toBe(false);
    expect(isAdminRole('viewer')).toBe(false);
    expect(isAdminRole(null)).toBe(false);
  });

  it('identifies builder roles', () => {
    expect(isBuilderRole('builder_owner')).toBe(true);
    expect(isBuilderRole('project_manager')).toBe(true);
    expect(isBuilderRole('site_engineer')).toBe(true);
    expect(isBuilderRole('super_admin')).toBe(false);
  });
});

describe('RoleGuard RBAC enforcement', () => {
  it('blocks builder_owner from admin routes even if requireAdminClaim is true', () => {
    vi.mocked(useAuth).mockReturnValue({
      firebaseUser: { uid: 'u1' } as never,
      userProfile: null,
      builderProfile: null,
      role: 'builder_owner',
      builderId: 'b1',
      isAdmin: false,
      isConfigured: true,
      loading: false,
      signInWithEmail: vi.fn(),
      signInWithGoogle: vi.fn(),
      registerWithEmail: vi.fn(),
      sendResetEmail: vi.fn(),
      resendVerification: vi.fn(),
      refreshClaims: vi.fn(),
      refreshProfile: vi.fn(),
      signOut: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/dashboard" element={<div>Builder Dashboard</div>} />
          <Route
            element={
              <RoleGuard
                allowedRoles={['super_admin', 'buildmore_staff']}
                requireAdminClaim
                fallbackPath="/dashboard"
              />
            }
          >
            <Route path="/admin" element={<div>Admin Console</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Builder Dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Admin Console')).not.toBeInTheDocument();
  });

  it('allows super_admin with admin claim into /admin', () => {
    vi.mocked(useAuth).mockReturnValue({
      firebaseUser: { uid: 'admin1' } as never,
      userProfile: null,
      builderProfile: null,
      role: 'super_admin',
      builderId: null,
      isAdmin: true,
      isConfigured: true,
      loading: false,
      signInWithEmail: vi.fn(),
      signInWithGoogle: vi.fn(),
      registerWithEmail: vi.fn(),
      sendResetEmail: vi.fn(),
      resendVerification: vi.fn(),
      refreshClaims: vi.fn(),
      refreshProfile: vi.fn(),
      signOut: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/dashboard" element={<div>Builder Dashboard</div>} />
          <Route
            element={
              <RoleGuard
                allowedRoles={['super_admin', 'buildmore_staff']}
                requireAdminClaim
                fallbackPath="/dashboard"
              />
            }
          >
            <Route path="/admin" element={<div>Admin Console</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Admin Console')).toBeInTheDocument();
  });
});

describe('Validators & Calculators', () => {
  it('validates GSTIN, PAN, pincode, and Indian mobile number', () => {
    const valid = builderProfileSchema.safeParse({
      companyName: 'Apex BuildTech Pvt Ltd',
      ownerName: 'Ramesh Kumar',
      businessAddress: '12th Main, Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560038',
      gstNumber: '29ABCDE1234F1Z5',
      panNumber: 'ABCDE1234F',
      phone: '9876543210',
      email: 'owner@apexbuildtech.in',
    });
    expect(valid.success).toBe(true);
  });

  it('validates project schema', () => {
    const valid = projectSchema.safeParse({
      name: 'Skyline Residency',
      location: 'Whitefield, Bengaluru',
      pincode: '560066',
      projectType: 'residential',
      budgetAmount: 2500000,
      startDate: '2026-01-01',
      expectedEndDate: '2026-12-31',
      status: 'active',
      progressPercent: 10,
    });
    expect(valid.success).toBe(true);
  });

  it('computes tile boxes deterministically', () => {
    const res = calculateTiles({
      areaSqFt: 500,
      tileWidthMm: 600,
      tileLengthMm: 1200,
      tilesPerBox: 2,
    });
    expect(res.boxesRequired).toBeGreaterThan(0);
    expect(res.adhesiveBags20Kg).toBeGreaterThan(0);
  });
});
