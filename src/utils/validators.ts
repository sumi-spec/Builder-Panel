import { z } from 'zod';

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
export const INDIAN_PHONE_REGEX = /^(\+91)?[6-9]\d{9}$/;
export const PINCODE_REGEX = /^[1-9][0-9]{5}$/;

export const ALLOWED_UPLOAD_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/acad',
  'image/vnd.dwg',
  'application/octet-stream',
] as const;

export const MAX_UPLOAD_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_LOGO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_LOGO_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_KYC_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const;

const LOGO_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
const KYC_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png'];

export function validateLogoFile(file: File): { valid: boolean; error?: string; contentType?: string } {
  if (file.size <= 0) {
    return { valid: false, error: 'Selected logo file is empty.' };
  }
  if (file.size > MAX_LOGO_SIZE_BYTES) {
    return { valid: false, error: 'Company logo size exceeds 5 MB.' };
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const mime = file.type.toLowerCase();
  if (!LOGO_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      error: 'Unsupported file format. Allowed logo formats: JPG, JPEG, PNG, WEBP.',
    };
  }
  if (mime && !ALLOWED_LOGO_MIME_TYPES.includes(mime as (typeof ALLOWED_LOGO_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: 'Unsupported file format. Allowed logo formats: JPG, JPEG, PNG, WEBP.',
    };
  }
  const resolvedType =
    mime ||
    (ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
  return { valid: true, contentType: resolvedType };
}

export function validateKycFile(file: File): { valid: boolean; error?: string; contentType?: string } {
  if (file.size <= 0) {
    return { valid: false, error: 'Selected document is empty.' };
  }
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return { valid: false, error: 'File size exceeds 15 MB.' };
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const mime = file.type.toLowerCase();
  if (!KYC_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      error: 'Unsupported file format. Allowed KYC formats: PDF, JPG, JPEG, PNG.',
    };
  }
  if (mime && !ALLOWED_KYC_MIME_TYPES.includes(mime as (typeof ALLOWED_KYC_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: 'Unsupported file format. Allowed KYC formats: PDF, JPG, JPEG, PNG.',
    };
  }
  const resolvedType =
    mime ||
    (ext === 'pdf' ? 'application/pdf' : ext === 'png' ? 'image/png' : 'image/jpeg');
  return { valid: true, contentType: resolvedType };
}

export function validateUploadFile(file: File): { valid: boolean; error?: string } {
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return { valid: false, error: 'File size exceeds 15 MB limit.' };
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const allowedExts = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'dwg', 'dxf'];
  if (!allowedExts.includes(ext)) {
    return {
      valid: false,
      error: 'Unsupported file type. Allowed: JPG, PNG, WebP, PDF, DWG, DXF.',
    };
  }
  return { valid: true };
}

export const builderProfileSchema = z.object({
  companyName: z.string().min(2, 'Company name is required'),
  ownerName: z.string().min(2, 'Owner name is required'),
  businessAddress: z.string().min(5, 'Business address is required'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  pincode: z.string().regex(PINCODE_REGEX, 'Enter a valid 6-digit Indian pincode'),
  gstNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(GSTIN_REGEX, 'Enter a valid 15-character GSTIN'),
  panNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(PAN_REGEX, 'Enter a valid 10-character PAN'),
  phone: z.string().regex(INDIAN_PHONE_REGEX, 'Enter a valid 10-digit Indian mobile number'),
  email: z.string().email('Enter a valid business email'),
});

export const projectSchema = z.object({
  name: z.string().min(3, 'Project name must be at least 3 characters'),
  location: z.string().min(3, 'Location is required'),
  pincode: z.string().regex(PINCODE_REGEX, 'Enter a valid 6-digit pincode').optional().or(z.literal('')),
  projectType: z.enum(['residential', 'commercial', 'interior', 'renovation', 'industrial', 'infrastructure']),
  budgetAmount: z.coerce.number().min(0, 'Budget must be non-negative'),
  startDate: z.string().min(1, 'Start date is required'),
  expectedEndDate: z.string().min(1, 'Expected completion date is required'),
  status: z.enum(['planning', 'active', 'on_hold', 'completed', 'archived']),
  progressPercent: z.coerce.number().min(0).max(100),
  description: z.string().max(2000).optional(),
});

export const expenseSchema = z.object({
  projectId: z.string().min(1, 'Select a project'),
  category: z.enum(['material', 'labour', 'transportation', 'additional']),
  vendorName: z.string().min(2, 'Vendor or payee name is required'),
  description: z.string().min(2, 'Description is required'),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  expenseDate: z.string().min(1, 'Date is required'),
});
