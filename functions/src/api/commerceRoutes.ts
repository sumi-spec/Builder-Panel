import express, { type Response } from 'express';
import { z } from 'zod';
import { adminDb } from '../utils/firebaseAdmin.js';
import {
  requireAdmin,
  type AuthenticatedRequest,
} from '../middleware/auth.js';

export const commerceRouter = express.Router();

const lineItemSchema = z.object({
  itemName: z.string().trim().min(1).max(200),
  sku: z.string().trim().max(64).optional(),
  materialId: z.string().trim().min(1).max(128).nullable().optional(),
  unit: z.string().trim().min(1).max(30),
  quantity: z.number().finite().positive().max(1_000_000_000),
  unitPrice: z.number().finite().nonnegative().max(100_000_000),
  gstRate: z.number().finite().min(0).max(28),
}).strict();

const createQuotationSchema = z.object({
  projectId: z.string().trim().min(1).max(128),
  status: z.enum(['draft', 'submitted']).optional(),
  discountAmount: z.number().finite().nonnegative().max(100_000_000_000).optional(),
  transportCharge: z.number().finite().nonnegative().max(100_000_000_000).optional(),
  validUntil: z.string().trim().min(1).max(32).optional(),
  notes: z.string().trim().max(2000).optional(),
  items: z.array(lineItemSchema).min(1).max(10),
}).strict();

const orderInputSchema = z.object({
  projectId: z.string().trim().min(1).max(128),
  deliveryAddress: z.string().trim().min(5).max(500),
  paymentMethod: z.enum(['upi', 'bank_transfer', 'cod', 'credit']),
  items: z.array(lineItemSchema).length(1),
}).strict();

const convertOrderSchema = z.object({
  deliveryAddress: z.string().trim().min(5).max(500),
  paymentMethod: z.enum(['upi', 'bank_transfer', 'cod', 'credit']),
}).strict();

const updateQuotationStatusSchema = z.object({
  status: z.literal('approved'),
}).strict();

const priceQuotationSchema = z.object({
  status: z.enum(['priced_by_admin', 'approved']),
  discountAmount: z.number().finite().nonnegative().max(100_000_000_000).optional(),
  transportCharge: z.number().finite().nonnegative().max(100_000_000_000).optional(),
  notes: z.string().trim().max(2000).optional(),
}).strict();

const updateOrderSchema = z.object({
  status: z.enum(['placed', 'confirmed', 'dispatched', 'in_transit', 'delivered', 'cancelled']).optional(),
  paymentStatus: z.enum(['unpaid', 'partial', 'paid', 'cod']).optional(),
  trackingNote: z.string().max(500).optional(),
}).strict().refine(
  (value) => value.status !== undefined || value.paymentStatus !== undefined || value.trackingNote !== undefined,
  'At least one order update is required.',
);

const storedQuoteItemSchema = lineItemSchema.extend({
  id: z.string().min(1).max(128),
  quotationId: z.string().min(1).max(128),
  taxAmount: z.number().finite().nonnegative().max(100_000_000_000),
  lineTotal: z.number().finite().nonnegative().max(100_000_000_000),
}).strict();

class CommerceRouteError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
  }
}

type LineItemInput = z.infer<typeof lineItemSchema>;
type QuoteItem = z.infer<typeof storedQuoteItemSchema>;
type Permission = 'canApproveQuotes' | 'canPlaceOrders';

function calculateTotals(
  items: Array<Pick<QuoteItem, 'quantity' | 'unitPrice' | 'gstRate'>>,
  discountAmount = 0,
  transportCharge = 0,
) {
  let subtotal = 0;
  let taxTotal = 0;
  for (const item of items) {
    const base = item.quantity * item.unitPrice;
    subtotal += base;
    taxTotal += base * (item.gstRate / 100);
  }
  const discount = Number(discountAmount.toFixed(2));
  const transport = Number(transportCharge.toFixed(2));

  return {
    subtotal: Number(subtotal.toFixed(2)),
    taxTotal: Number(taxTotal.toFixed(2)),
    discountAmount: discount,
    transportCharge: transport,
    grandTotal: Number(Math.max(0, subtotal + taxTotal + transport - discount).toFixed(2)),
  };
}

function buildQuoteItems(quotationId: string, inputs: LineItemInput[]): QuoteItem[] {
  return inputs.map((input, index) => {
    const base = input.quantity * input.unitPrice;
    const taxAmount = Number((base * (input.gstRate / 100)).toFixed(2));
    return {
      id: `${quotationId}_${index}`,
      quotationId,
      ...(input.materialId ? { materialId: input.materialId } : {}),
      ...(input.sku ? { sku: input.sku } : {}),
      itemName: input.itemName,
      unit: input.unit,
      quantity: input.quantity,
      unitPrice: input.unitPrice,
      gstRate: input.gstRate,
      taxAmount,
      lineTotal: Number((base + taxAmount).toFixed(2)),
    };
  });
}

function buildOrderItems(orderId: string, items: QuoteItem[]) {
  return items.map((item, index) => ({
    id: `${orderId}_${index}`,
    orderId,
    ...(item.materialId ? { materialId: item.materialId } : {}),
    itemName: item.itemName,
    unit: item.unit,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    gstRate: item.gstRate,
    lineTotal: item.lineTotal,
  }));
}

function getOrderNumber(orderId: string): string {
  return `ORD-${Date.now().toString().slice(-7)}-${orderId.slice(0, 4).toUpperCase()}`;
}

async function assertProjectAccess(
  uid: string,
  builderId: string,
  projectId: string,
  permission?: Permission,
): Promise<{ projectName: string; ownerUid: string }> {
  const [builderSnap, projectSnap] = await Promise.all([
    adminDb.collection('builders').doc(builderId).get(),
    adminDb.collection('projects').doc(projectId).get(),
  ]);
  if (!builderSnap.exists || projectSnap.data()?.builderId !== builderId) {
    throw new CommerceRouteError('The selected project was not found in this builder account.', 404);
  }

  const builder = builderSnap.data()!;
  const project = projectSnap.data()!;
  if (builder.ownerUid === uid) {
    return { projectName: String(project.name ?? ''), ownerUid: String(builder.ownerUid) };
  }

  const memberSnapshot = await adminDb.collection('projectMembers')
    .where('projectId', '==', projectId)
    .get();
  const member = memberSnapshot.docs
    .map((document) => document.data())
    .find((data) =>
      data.userUid === uid &&
      data.builderId === builderId &&
      data.inviteStatus === 'active',
    );
  if (!member || (permission ? member.permissions?.[permission] !== true : member.role !== 'project_manager')) {
    throw new CommerceRouteError('You do not have permission to perform this project action.', 403);
  }

  return { projectName: String(project.name ?? ''), ownerUid: String(builder.ownerUid) };
}

function respondWithCommerceError(
  res: Response,
  error: unknown,
  genericMessage: string,
): void {
  if (error instanceof CommerceRouteError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  console.error(genericMessage, error);
  res.status(500).json({ error: genericMessage });
}

commerceRouter.post('/quotations', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parsed = createQuotationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid quotation details or line items.' });
      return;
    }

    const builderId = req.user!.builderId;
    if (!builderId) {
      res.status(403).json({ error: 'A builder account is required to create a quotation.' });
      return;
    }
    const { projectName } = await assertProjectAccess(
      req.user!.uid,
      builderId,
      parsed.data.projectId,
    );

    const quotationRef = adminDb.collection('quotations').doc();
    const now = new Date().toISOString();
    const items = buildQuoteItems(quotationRef.id, parsed.data.items);
    const quotation = {
      id: quotationRef.id,
      builderId,
      projectId: parsed.data.projectId,
      projectName,
      quoteNumber: `QT-${Date.now().toString().slice(-7)}-${quotationRef.id.slice(0, 4).toUpperCase()}`,
      status: parsed.data.status ?? 'submitted',
      ...calculateTotals(
        items,
        parsed.data.discountAmount ?? 0,
        parsed.data.transportCharge ?? 0,
      ),
      ...(parsed.data.validUntil ? { validUntil: parsed.data.validUntil } : {}),
      ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
      items,
      createdByUid: req.user!.uid,
      createdAt: now,
      updatedAt: now,
    };

    await quotationRef.create(quotation);
    res.status(201).json({ quotation });
  } catch (error) {
    respondWithCommerceError(res, error, 'Quotation could not be created.');
  }
});

commerceRouter.post('/quotations/:id/status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parsed = updateQuotationStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid quotation status.' });
      return;
    }

    const quotationRef = adminDb.collection('quotations').doc(String(req.params.id));
    const quotationSnap = await quotationRef.get();
    if (!quotationSnap.exists) {
      res.status(404).json({ error: 'Quotation not found.' });
      return;
    }

    const quotation = quotationSnap.data()!;
    if (quotation.builderId !== req.user!.builderId || quotation.status !== 'priced_by_admin') {
      res.status(403).json({ error: 'This quotation cannot be approved by your account.' });
      return;
    }
    await assertProjectAccess(
      req.user!.uid,
      String(quotation.builderId),
      String(quotation.projectId),
      'canApproveQuotes',
    );

    await quotationRef.update({
      status: parsed.data.status,
      updatedAt: new Date().toISOString(),
    });
    res.json({ updated: true });
  } catch (error) {
    respondWithCommerceError(res, error, 'Quotation could not be approved.');
  }
});

commerceRouter.post('/quotations/:id/convert-to-order', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parsed = convertOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid delivery address and payment method are required.' });
      return;
    }

    const quotationRef = adminDb.collection('quotations').doc(String(req.params.id));
    const initialQuotation = await quotationRef.get();
    if (!initialQuotation.exists) {
      res.status(404).json({ error: 'Quotation not found.' });
      return;
    }
    const quote = initialQuotation.data()!;
    const builderId = req.user!.builderId;
    if (!builderId || quote.builderId !== builderId) {
      res.status(403).json({ error: 'Not authorized to convert this quotation.' });
      return;
    }
    const { projectName } = await assertProjectAccess(
      req.user!.uid,
      builderId,
      String(quote.projectId),
      'canPlaceOrders',
    );

    const orderRef = adminDb.collection('orders').doc();
    const now = new Date().toISOString();
    const result = await adminDb.runTransaction(async (transaction) => {
      const currentQuoteSnap = await transaction.get(quotationRef);
      if (!currentQuoteSnap.exists) {
        throw new CommerceRouteError('Quotation not found.', 404);
      }
      const currentQuote = currentQuoteSnap.data()!;
      if (
        currentQuote.builderId !== builderId ||
        currentQuote.projectId !== quote.projectId ||
        currentQuote.status !== 'approved'
      ) {
        throw new CommerceRouteError('Only an approved quotation can be converted to an order.', 409);
      }

      const quoteItems = z.array(storedQuoteItemSchema).min(1).max(10).safeParse(currentQuote.items);
      if (!quoteItems.success || typeof currentQuote.grandTotal !== 'number' || !Number.isFinite(currentQuote.grandTotal)) {
        throw new CommerceRouteError('The quotation contains invalid pricing or line items.', 409);
      }

      const items = quoteItems.data;
      const order = {
        id: orderRef.id,
        builderId,
        projectId: String(currentQuote.projectId),
        projectName,
        quotationId: quotationRef.id,
        orderNumber: getOrderNumber(orderRef.id),
        status: 'placed',
        paymentStatus: parsed.data.paymentMethod === 'cod' ? 'cod' : 'unpaid',
        paymentMethod: parsed.data.paymentMethod,
        deliveryAddress: parsed.data.deliveryAddress,
        discountAmount: Number(currentQuote.discountAmount ?? 0),
        transportCharge: Number(currentQuote.transportCharge ?? 0),
        grandTotal: Number(currentQuote.grandTotal),
        items: buildOrderItems(orderRef.id, items),
        createdByUid: req.user!.uid,
        createdAt: now,
        updatedAt: now,
      };

      transaction.create(orderRef, order);
      transaction.update(quotationRef, {
        status: 'converted_to_order',
        updatedAt: now,
      });
      return order;
    });

    res.status(201).json({ order: result });
  } catch (error) {
    respondWithCommerceError(res, error, 'Quotation could not be converted to an order.');
  }
});

commerceRouter.post('/orders/direct', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parsed = orderInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order details or line items.' });
      return;
    }
    const builderId = req.user!.builderId;
    if (!builderId) {
      res.status(403).json({ error: 'A builder account is required to place an order.' });
      return;
    }
    const { projectName } = await assertProjectAccess(
      req.user!.uid,
      builderId,
      parsed.data.projectId,
      'canPlaceOrders',
    );

    const orderRef = adminDb.collection('orders').doc();
    const now = new Date().toISOString();
    const quoteItems = buildQuoteItems(orderRef.id, parsed.data.items);
    const totals = calculateTotals(quoteItems);
    const order = {
      id: orderRef.id,
      builderId,
      projectId: parsed.data.projectId,
      projectName,
      quotationId: null,
      orderNumber: getOrderNumber(orderRef.id),
      status: 'placed',
      paymentStatus: parsed.data.paymentMethod === 'cod' ? 'cod' : 'unpaid',
      paymentMethod: parsed.data.paymentMethod,
      deliveryAddress: parsed.data.deliveryAddress,
      discountAmount: totals.discountAmount,
      transportCharge: totals.transportCharge,
      grandTotal: totals.grandTotal,
      items: buildOrderItems(orderRef.id, quoteItems),
      createdByUid: req.user!.uid,
      createdAt: now,
      updatedAt: now,
    };
    await orderRef.create(order);
    res.status(201).json({ order });
  } catch (error) {
    respondWithCommerceError(res, error, 'Order could not be placed.');
  }
});

commerceRouter.post('/orders/:id/cancel', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const orderRef = adminDb.collection('orders').doc(String(req.params.id));
    const orderSnap = await orderRef.get();
    if (!orderSnap.exists) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const order = orderSnap.data()!;
    if (
      order.builderId !== req.user!.builderId ||
      order.createdByUid !== req.user!.uid ||
      !['placed', 'confirmed'].includes(String(order.status))
    ) {
      res.status(403).json({ error: 'This order cannot be cancelled by your account.' });
      return;
    }
    await assertProjectAccess(
      req.user!.uid,
      String(order.builderId),
      String(order.projectId),
      'canPlaceOrders',
    );
    await orderRef.update({
      status: 'cancelled',
      updatedAt: new Date().toISOString(),
    });
    res.json({ updated: true });
  } catch (error) {
    respondWithCommerceError(res, error, 'Order could not be cancelled.');
  }
});

commerceRouter.patch(
  '/admin/quotations/:id/price',
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = priceQuotationSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid quotation pricing details.' });
        return;
      }

      const quotationRef = adminDb.collection('quotations').doc(String(req.params.id));
      const quotationSnap = await quotationRef.get();
      if (!quotationSnap.exists) {
        res.status(404).json({ error: 'Quotation not found.' });
        return;
      }
      const quotation = quotationSnap.data()!;
      const items = z.array(storedQuoteItemSchema).min(1).max(10).safeParse(quotation.items);
      if (!items.success) {
        res.status(409).json({ error: 'The quotation contains invalid line items and cannot be priced.' });
        return;
      }

      const now = new Date().toISOString();
      const totals = calculateTotals(
        items.data,
        parsed.data.discountAmount ?? Number(quotation.discountAmount ?? 0),
        parsed.data.transportCharge ?? Number(quotation.transportCharge ?? 0),
      );
      await quotationRef.update({
        status: parsed.data.status,
        ...totals,
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
        updatedAt: now,
      });

      const builderSnap = await adminDb.collection('builders').doc(String(quotation.builderId)).get();
      const ownerUid = builderSnap.data()?.ownerUid;
      if (typeof ownerUid === 'string') {
        await adminDb.collection('notifications').add({
          recipientUid: ownerUid,
          builderId: quotation.builderId,
          type: 'quotation',
          title: `Quotation ${quotation.quoteNumber} Updated`,
          body: `Status updated to "${parsed.data.status}". Grand total: INR ${totals.grandTotal}.`,
          link: '/quotations',
          isRead: false,
          createdAt: now,
        });
      }
      res.json({ quotation: { ...quotation, ...totals, status: parsed.data.status, updatedAt: now } });
    } catch (error) {
      respondWithCommerceError(res, error, 'Quotation pricing could not be updated.');
    }
  },
);

commerceRouter.patch(
  '/admin/orders/:id/status',
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = updateOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid order status update.' });
        return;
      }

      const orderRef = adminDb.collection('orders').doc(String(req.params.id));
      const orderSnap = await orderRef.get();
      if (!orderSnap.exists) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      const order = orderSnap.data()!;
      const now = new Date().toISOString();
      const updates = {
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.paymentStatus ? { paymentStatus: parsed.data.paymentStatus } : {}),
        ...(parsed.data.trackingNote !== undefined ? { trackingNote: parsed.data.trackingNote } : {}),
        ...(parsed.data.status === 'delivered' ? { deliveredAt: now } : {}),
        updatedAt: now,
      };
      await orderRef.update(updates);

      const builderSnap = await adminDb.collection('builders').doc(String(order.builderId)).get();
      const ownerUid = builderSnap.data()?.ownerUid;
      if (typeof ownerUid === 'string') {
        await adminDb.collection('notifications').add({
          recipientUid: ownerUid,
          builderId: order.builderId,
          type: 'delivery',
          title: `Order ${order.orderNumber} Updated`,
          body: `Order status is now "${updates.status ?? order.status}" (${updates.paymentStatus ?? order.paymentStatus}).`,
          link: '/orders',
          isRead: false,
          createdAt: now,
        });
      }
      res.json({ order: { ...order, ...updates } });
    } catch (error) {
      respondWithCommerceError(res, error, 'Order status could not be updated.');
    }
  },
);
