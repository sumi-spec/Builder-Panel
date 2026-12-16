import { describe, expect, it } from 'vitest';
import {
  builderProfileSchema,
  expenseSchema,
  projectSchema,
  validateUploadFile,
} from '../src/utils/validators';

describe('Schema & File Upload Validation', () => {
  it('accepts valid Indian builder GSTIN, PAN, and pincode', () => {
    const res = builderProfileSchema.safeParse({
      companyName: 'Apex Civil Works',
      ownerName: 'Rajesh Sharma',
      businessAddress: '100 Feet Road, Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560038',
      gstNumber: '29abcde1234f1z5',
      panNumber: 'abcde1234f',
      phone: '9876543210',
      email: 'rajesh@apexcivil.in',
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.gstNumber).toBe('29ABCDE1234F1Z5');
      expect(res.data.panNumber).toBe('ABCDE1234F');
    }
  });

  it('rejects invalid project budget and missing name', () => {
    const res = projectSchema.safeParse({
      name: 'AB',
      location: 'Whitefield',
      projectType: 'residential',
      budgetAmount: -100,
      startDate: '2026-01-01',
      expectedEndDate: '2026-12-01',
      status: 'active',
      progressPercent: 10,
    });
    expect(res.success).toBe(false);
  });

  it('validates expense payload', () => {
    const ok = expenseSchema.safeParse({
      projectId: 'proj-1',
      category: 'material',
      vendorName: 'BuildMore',
      description: '50 bags UltraTech OPC 53',
      amount: 19100,
      expenseDate: '2026-12-15',
    });
    expect(ok.success).toBe(true);
  });

  it('rejects disallowed upload extensions and oversized files', () => {
    const badExt = new File(['hello'], 'malware.exe', { type: 'application/octet-stream' });
    expect(validateUploadFile(badExt).valid).toBe(false);

    const goodPdf = new File(['%PDF-1.4'], 'drawing.pdf', { type: 'application/pdf' });
    expect(validateUploadFile(goodPdf).valid).toBe(true);

    const oversized = new File([new Uint8Array(16 * 1024 * 1024)], 'huge.pdf', {
      type: 'application/pdf',
    });
    expect(validateUploadFile(oversized).valid).toBe(false);
  });
});
