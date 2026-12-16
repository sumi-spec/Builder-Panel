export type UserRole =
  | 'super_admin'
  | 'buildmore_staff'
  | 'builder_owner'
  | 'project_manager'
  | 'site_engineer'
  | 'accountant'
  | 'viewer';

export type VerificationStatus = 'pending' | 'under_review' | 'verified' | 'rejected';

export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed' | 'archived';

export type ProjectType =
  | 'residential'
  | 'commercial'
  | 'interior'
  | 'renovation'
  | 'industrial'
  | 'infrastructure';

export type MaterialCategory =
  | 'Tiles'
  | 'Sanitaryware'
  | 'Bathroom Fittings'
  | 'Kitchen Products'
  | 'Electrical Products'
  | 'Plumbing Products'
  | 'Paints'
  | 'Cement'
  | 'Steel'
  | 'Doors'
  | 'Windows'
  | 'Other Construction Materials';

export const MATERIAL_CATEGORIES: MaterialCategory[] = [
  'Tiles',
  'Sanitaryware',
  'Bathroom Fittings',
  'Kitchen Products',
  'Electrical Products',
  'Plumbing Products',
  'Paints',
  'Cement',
  'Steel',
  'Doors',
  'Windows',
  'Other Construction Materials',
];

export interface UserProfile {
  uid: string;
  email: string;
  phone?: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  builderId: string | null;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BuilderDocument {
  id: string;
  type: 'gst_certificate' | 'pan_card' | 'incorporation' | 'trade_license' | 'other';
  name: string;
  storagePath: string;
  mimeType?: string;
  sizeBytes?: number;
  status?: VerificationStatus;
  downloadUrl?: string;
  uploadedAt: string;
}

export interface BuilderProfile {
  id: string;
  ownerUid: string;
  companyName: string;
  ownerName: string;
  businessAddress: string;
  city: string;
  state: string;
  pincode: string;
  gstNumber: string;
  panNumber: string;
  phone: string;
  email: string;
  logoUrl?: string;
  logoStoragePath?: string;
  documents: BuilderDocument[];
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  builderId: string;
  name: string;
  location: string;
  pincode?: string;
  projectType: ProjectType;
  budgetAmount: number;
  startDate: string;
  expectedEndDate: string;
  status: ProjectStatus;
  progressPercent: number;
  description?: string;
  coverImageUrl?: string;
  photos?: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeamPermissions {
  canEditProject: boolean;
  canManageMaterials: boolean;
  canApproveQuotes: boolean;
  canPlaceOrders: boolean;
  canManageExpenses: boolean;
  canUploadDocs: boolean;
}

export interface ProjectMember {
  id: string;
  projectId: string;
  builderId: string;
  userUid?: string;
  email: string;
  displayName: string;
  role: Exclude<UserRole, 'super_admin' | 'buildmore_staff'>;
  permissions: TeamPermissions;
  inviteStatus: 'invited' | 'active' | 'revoked';
  createdAt: string;
}

export interface MaterialItem {
  id: string;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  category: MaterialCategory;
  subcategory: string;
  unit: string;
  unitPrice: number;
  tradePrice: number;
  gstRate: number;
  moq: number;
  dimensions?: string;
  specs: Record<string, string>;
  imageUrl?: string;
  sourceUrl?: string;
  inStock: boolean;
  isActive: boolean;
  updatedAt: string;
}

export interface ProductRequirement {
  id: string;
  projectId: string;
  builderId: string;
  materialId?: string | null;
  itemName: string;
  category: MaterialCategory;
  unit: string;
  quantity: number;
  dimensions?: string;
  estimatedUnitPrice: number;
  notes?: string;
  status: 'draft' | 'quoted' | 'ordered';
  createdByUid: string;
  createdAt: string;
}

export type QuotationStatus =
  | 'draft'
  | 'submitted'
  | 'priced_by_admin'
  | 'approved'
  | 'converted_to_order'
  | 'rejected';

export interface QuotationItem {
  id: string;
  quotationId: string;
  materialId?: string | null;
  itemName: string;
  sku?: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  taxAmount: number;
  lineTotal: number;
}

export interface Quotation {
  id: string;
  builderId: string;
  projectId: string;
  projectName?: string;
  quoteNumber: string;
  status: QuotationStatus;
  subtotal: number;
  taxTotal: number;
  discountAmount: number;
  transportCharge: number;
  grandTotal: number;
  validUntil?: string;
  shareToken?: string;
  notes?: string;
  items: QuotationItem[];
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'dispatched'
  | 'in_transit'
  | 'delivered'
  | 'cancelled';

export type PaymentStatus = 'unpaid' | 'partial' | 'paid' | 'cod';

export interface OrderItem {
  id: string;
  orderId: string;
  materialId?: string | null;
  itemName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  builderId: string;
  projectId: string;
  projectName?: string;
  quotationId?: string | null;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: 'upi' | 'bank_transfer' | 'cod' | 'credit';
  deliveryAddress: string;
  expectedDeliveryAt?: string;
  deliveredAt?: string;
  trackingNote?: string;
  grandTotal: number;
  items: OrderItem[];
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export type ExpenseCategory = 'material' | 'labour' | 'transportation' | 'additional';

export interface Expense {
  id: string;
  builderId: string;
  projectId: string;
  projectName?: string;
  category: ExpenseCategory;
  vendorName: string;
  description: string;
  amount: number;
  expenseDate: string;
  receiptDocId?: string | null;
  createdByUid: string;
  createdAt: string;
}

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface ProjectTask {
  id: string;
  projectId: string;
  builderId: string;
  title: string;
  description?: string;
  assigneeUid?: string;
  assigneeName?: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type DocumentFolder =
  | 'drawings'
  | 'invoices'
  | 'estimates'
  | 'photos'
  | 'contracts'
  | 'other';

export interface ProjectDocument {
  id: string;
  projectId: string;
  builderId: string;
  folder: DocumentFolder;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  downloadUrl?: string;
  visibility: 'builder_team' | 'managers_only';
  uploadedBy: string;
  uploadedByName?: string;
  aiSummary?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  builderId?: string;
  type: 'quotation' | 'order' | 'delivery' | 'project' | 'kyc' | 'announcement';
  title: string;
  body: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  builderId: string;
  projectId?: string;
  actorUid: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface AIThread {
  id: string;
  builderId: string;
  projectId?: string;
  userUid: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}
