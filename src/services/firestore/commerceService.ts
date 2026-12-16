import {
  collection,
  getDocs,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { apiRequest } from '@/lib/apiClient';
import type {
  Order,
  OrderStatus,
  PaymentStatus,
  Quotation,
  QuotationStatus,
} from '@/types/domain';

function requireDb() {
  if (!db) throw new Error('Firestore is not configured.');
  return db;
}

function mapQuotation(id: string, data: Record<string, unknown>): Quotation {
  if (!Array.isArray(data.items)) {
    throw new Error(`Quotation ${id} has invalid line items.`);
  }
  return { ...data, id, items: data.items } as Quotation;
}

function mapOrder(id: string, data: Record<string, unknown>): Order {
  if (!Array.isArray(data.items)) {
    throw new Error(`Order ${id} has invalid line items.`);
  }
  return { ...data, id, items: data.items } as Order;
}

export async function listQuotations(builderId: string): Promise<Quotation[]> {
  const q = query(
    collection(requireDb(), 'quotations'),
    where('builderId', '==', builderId),
    orderBy('createdAt', 'desc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((quotation) =>
    mapQuotation(quotation.id, quotation.data() as Record<string, unknown>),
  );
}

export async function createQuotation(params: {
  firestoreProjectId: string;
  status?: QuotationStatus;
  discountAmount?: number;
  transportCharge?: number;
  validUntil?: string;
  notes?: string;
  items: Array<{
    itemName: string;
    sku?: string;
    materialId?: string | null;
    unit: string;
    quantity: number;
    unitPrice: number;
    gstRate: number;
  }>;
}): Promise<Quotation> {
  if (params.items.length === 0 || params.items.length > 10) {
    throw new Error('A quotation must contain between 1 and 10 line items.');
  }

  const { quotation } = await apiRequest<{ quotation: Quotation }>('/quotations', {
    method: 'POST',
    body: JSON.stringify({
      projectId: params.firestoreProjectId,
      status: params.status ?? 'submitted',
      discountAmount: params.discountAmount,
      transportCharge: params.transportCharge,
      validUntil: params.validUntil,
      notes: params.notes,
      items: params.items,
    }),
  });
  return quotation;
}

export async function updateQuotationStatus(
  quotationId: string,
  status: Extract<QuotationStatus, 'approved'>,
): Promise<void> {
  await apiRequest(`/quotations/${quotationId}/status`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  });
}

export async function convertQuotationToOrder(params: {
  quotationId: string;
  deliveryAddress: string;
  paymentMethod: Order['paymentMethod'];
}): Promise<Order> {
  const { order } = await apiRequest<{ order: Order }>(
    `/quotations/${params.quotationId}/convert-to-order`,
    {
      method: 'POST',
      body: JSON.stringify({
        deliveryAddress: params.deliveryAddress,
        paymentMethod: params.paymentMethod,
      }),
    },
  );
  return order;
}

export async function listOrders(builderId: string): Promise<Order[]> {
  const q = query(
    collection(requireDb(), 'orders'),
    where('builderId', '==', builderId),
    orderBy('createdAt', 'desc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((order) =>
    mapOrder(order.id, order.data() as Record<string, unknown>),
  );
}

export async function placeDirectOrder(params: {
  firestoreProjectId: string;
  deliveryAddress: string;
  paymentMethod: Order['paymentMethod'];
  items: Array<{
    itemName: string;
    unit: string;
    quantity: number;
    unitPrice: number;
    gstRate: number;
  }>;
}): Promise<Order> {
  if (!params.deliveryAddress.trim() || params.items.length !== 1) {
    throw new Error('Enter a delivery address and one material line item.');
  }
  const { order } = await apiRequest<{ order: Order }>('/orders/direct', {
    method: 'POST',
    body: JSON.stringify({
      projectId: params.firestoreProjectId,
      deliveryAddress: params.deliveryAddress,
      paymentMethod: params.paymentMethod,
      items: params.items,
    }),
  });
  return order;
}

export async function cancelOrder(orderId: string): Promise<void> {
  await apiRequest(`/orders/${orderId}/cancel`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function listAllQuotationsAdmin(): Promise<Quotation[]> {
  const q = query(collection(requireDb(), 'quotations'), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((quotation) =>
    mapQuotation(quotation.id, quotation.data() as Record<string, unknown>),
  );
}

export async function priceQuotationAdmin(
  quotationId: string,
  payload: {
    status: Extract<QuotationStatus, 'priced_by_admin' | 'approved'>;
    discountAmount?: number;
    transportCharge?: number;
    notes?: string;
  },
): Promise<void> {
  await apiRequest(`/admin/quotations/${quotationId}/price`, {
    method: 'PATCH',
    body: JSON.stringify({
      status: payload.status,
      discountAmount: payload.discountAmount,
      transportCharge: payload.transportCharge,
      notes: payload.notes,
    }),
  });
}

export async function listAllOrdersAdmin(): Promise<Order[]> {
  const q = query(collection(requireDb(), 'orders'), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((order) =>
    mapOrder(order.id, order.data() as Record<string, unknown>),
  );
}

export async function updateOrderAdmin(
  orderId: string,
  payload: {
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
    trackingNote?: string;
  },
): Promise<void> {
  await apiRequest(`/admin/orders/${orderId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
