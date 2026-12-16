import express from 'express';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  collection: vi.fn(),
  runTransaction: vi.fn(),
}));

vi.mock('../src/utils/firebaseAdmin.js', () => ({
  adminDb: {
    collection: mocks.collection,
    runTransaction: mocks.runTransaction,
  },
  adminAuth: {},
}));

import { commerceRouter } from '../src/api/commerceRoutes.js';

const documents = new Map<string, Record<string, unknown>>();
let activeUser = {
  uid: 'builder-owner-a',
  builderId: 'builder-a' as string | null,
  appRole: 'builder_owner',
};
let server: ReturnType<express.Application['listen']>;

function documentReference(collectionName: string, documentId: string) {
  const key = `${collectionName}/${documentId}`;
  return {
    id: documentId,
    get: async () => {
      const value = documents.get(key);
      return { exists: value !== undefined, data: () => value };
    },
    create: async (value: Record<string, unknown>) => {
      documents.set(key, value);
    },
    update: async (value: Record<string, unknown>) => {
      documents.set(key, { ...documents.get(key), ...value });
    },
  };
}

describe('commerce Functions routes', () => {
  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      Object.assign(req, { user: activeUser });
      next();
    });
    app.use(commerceRouter);

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
  });

  beforeEach(() => {
    documents.clear();
    activeUser = {
      uid: 'builder-owner-a',
      builderId: 'builder-a',
      appRole: 'builder_owner',
    };
    documents.set('builders/builder-a', { ownerUid: 'builder-owner-a' });
    documents.set('projects/project-a', { builderId: 'builder-a', name: 'Test site' });
    mocks.collection.mockImplementation((collectionName: string) => ({
      doc: (documentId?: string) =>
        documentReference(collectionName, documentId ?? `generated-${collectionName}`),
      where: (field: string, _operator: string, value: string) => ({
        get: async () => ({
          docs: Array.from(documents.entries())
            .filter(([key, data]) => key.startsWith(`${collectionName}/`) && data[field] === value)
            .map(([, data]) => ({ data: () => data })),
        }),
      }),
    }));
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  async function post(path: string, payload: Record<string, unknown>) {
    const address = server.address() as AddressInfo;
    return fetch(`http://127.0.0.1:${address.port}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  }

  it('derives quotation ownership from the authenticated user and calculates totals', async () => {
    const forgedRequest = await post('/quotations', {
      projectId: 'project-a',
      builderId: 'another-builder',
      createdByUid: 'another-user',
      items: [{ itemName: 'Cement', unit: 'bag', quantity: 2, unitPrice: 100, gstRate: 18 }],
    });
    expect(forgedRequest.status).toBe(400);

    const response = await post('/quotations', {
      projectId: 'project-a',
      items: [{ itemName: 'Cement', unit: 'bag', quantity: 2, unitPrice: 100, gstRate: 18 }],
    });
    const body = await response.json() as { quotation: Record<string, unknown> };
    expect(response.status).toBe(201);
    expect(body.quotation.builderId).toBe('builder-a');
    expect(body.quotation.createdByUid).toBe('builder-owner-a');
    expect(body.quotation.grandTotal).toBe(236);
  });

  it('allows a project member to place an order only with the explicit permission', async () => {
    activeUser = {
      uid: 'project-manager-a',
      builderId: 'builder-a',
      appRole: 'project_manager',
    };
    documents.set('projectMembers/project-member-a', {
      userUid: activeUser.uid,
      builderId: 'builder-a',
      projectId: 'project-a',
      inviteStatus: 'active',
      role: 'site_engineer',
      permissions: { canPlaceOrders: false },
    });

    const denied = await post('/orders/direct', {
      projectId: 'project-a',
      deliveryAddress: 'Test construction site',
      paymentMethod: 'upi',
      items: [{ itemName: 'Cement', unit: 'bag', quantity: 1, unitPrice: 100, gstRate: 18 }],
    });
    expect(denied.status).toBe(403);

    documents.set('projectMembers/project-member-a', {
      userUid: activeUser.uid,
      builderId: 'builder-a',
      projectId: 'project-a',
      inviteStatus: 'active',
      role: 'site_engineer',
      permissions: { canPlaceOrders: true },
    });
    const allowed = await post('/orders/direct', {
      projectId: 'project-a',
      deliveryAddress: 'Test construction site',
      paymentMethod: 'upi',
      items: [{ itemName: 'Cement', unit: 'bag', quantity: 1, unitPrice: 100, gstRate: 18 }],
    });
    const body = await allowed.json() as { order: Record<string, unknown> };
    expect(allowed.status).toBe(201);
    expect(body.order.builderId).toBe('builder-a');
    expect(body.order.createdByUid).toBe('project-manager-a');
    expect(body.order.grandTotal).toBe(118);
  });
});
