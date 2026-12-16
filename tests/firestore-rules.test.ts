import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const emulatorAvailable = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const ownerUid = 'builder-owner-a';
const otherOwnerUid = 'builder-owner-b';
const builderId = 'builder-a';
const otherBuilderId = 'builder-b';
const projectId = 'project-a';
const otherProjectId = 'project-b';

describe.skipIf(!emulatorAvailable)('Firestore tenant and role rules', () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: process.env.GCLOUD_PROJECT || 'builder-panel',
      firestore: {
        rules: fs.readFileSync(path.resolve(__dirname, '../firebase/firestore.rules'), 'utf8'),
      },
    });
  }, 30000);

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const firestore = context.firestore();
      await Promise.all([
        setDoc(doc(firestore, 'builders', builderId), { ownerUid }),
        setDoc(doc(firestore, 'builders', otherBuilderId), { ownerUid: otherOwnerUid }),
        setDoc(doc(firestore, 'projects', projectId), { builderId }),
        setDoc(doc(firestore, 'projects', otherProjectId), { builderId: otherBuilderId }),
        setDoc(doc(firestore, 'quotations', 'approved-quote'), {
          builderId,
          projectId,
          status: 'approved',
        }),
        setDoc(doc(firestore, 'projectMembers', 'pending-member'), {
          projectId,
          builderId,
          email: 'member@example.test',
          displayName: 'Invited member',
          role: 'site_engineer',
          permissions: {
            canEditProject: false,
            canManageMaterials: false,
            canApproveQuotes: false,
            canPlaceOrders: false,
            canManageExpenses: false,
            canUploadDocs: false,
          },
          inviteStatus: 'invited',
          createdAt: new Date().toISOString(),
        }),
        setDoc(doc(firestore, 'teamInvitations', 'hashed-token'), {
          builderId,
          projectId,
          email: 'member@example.test',
          status: 'pending',
        }),
      ]);
    });
  }, 30000);

  afterAll(async () => {
    if (testEnv) await testEnv.cleanup();
  }, 30000);

  it('allows a builder owner to create, update, and delete BOQ requirements', async () => {
    const firestore = testEnv.authenticatedContext(ownerUid).firestore();
    const now = new Date().toISOString();
    const requirementRef = doc(firestore, 'productRequirements', 'requirement-a');

    await assertSucceeds(setDoc(requirementRef, {
      builderId,
      projectId,
      itemName: 'Ceramic tile',
      category: 'Tiles',
      unit: 'box',
      quantity: 10,
      estimatedUnitPrice: 100,
      status: 'draft',
      createdByUid: ownerUid,
      createdAt: now,
    }));
    await assertSucceeds(updateDoc(requirementRef, { status: 'quoted' }));
    await assertSucceeds(getDoc(requirementRef));
    await assertSucceeds(deleteDoc(requirementRef));
  });

  it('allows a builder owner to create, read, and delete expenses', async () => {
    const firestore = testEnv.authenticatedContext(ownerUid).firestore();
    const now = new Date().toISOString();
    const expenseRef = doc(firestore, 'expenses', 'expense-a');
    await assertSucceeds(setDoc(expenseRef, {
      builderId,
      projectId,
      category: 'material',
      vendorName: 'Local Tile Shop',
      description: 'Site material expense',
      amount: 1000,
      expenseDate: now.slice(0, 10),
      createdByUid: ownerUid,
      createdAt: now,
    }));
    await assertSucceeds(getDoc(expenseRef));
    await assertSucceeds(deleteDoc(expenseRef));
  });

  it('reserves quotation mutations for trusted Functions', async () => {
    const firestore = testEnv.authenticatedContext(ownerUid).firestore();
    const now = new Date().toISOString();
    const quotationRef = doc(firestore, 'quotations', 'quotation-a');
    await assertFails(setDoc(quotationRef, {
      builderId,
      projectId,
      quoteNumber: 'QT-TEST-1',
      status: 'submitted',
      createdByUid: ownerUid,
      createdAt: now,
      updatedAt: now,
    }));
    await assertFails(updateDoc(doc(firestore, 'quotations', 'approved-quote'), {
      status: 'converted_to_order',
      updatedAt: now,
    }));
  });

  it('reserves order mutations for trusted Functions', async () => {
    const firestore = testEnv.authenticatedContext(ownerUid).firestore();
    const now = new Date().toISOString();
    const orderRef = doc(firestore, 'orders', 'order-a');
    await assertFails(setDoc(orderRef, {
      builderId,
      projectId,
      orderNumber: 'ORD-TEST-1',
      status: 'placed',
      createdByUid: ownerUid,
      createdAt: now,
      updatedAt: now,
    }));
  });

  it('denies cross-builder reads and writes', async () => {
    const firestore = testEnv.authenticatedContext(ownerUid).firestore();
    const otherExpenseRef = doc(firestore, 'expenses', 'other-expense');
    const now = new Date().toISOString();

    await testEnv.withSecurityRulesDisabled(async (context) => {
      const adminFirestore = context.firestore();
      await setDoc(doc(adminFirestore, 'expenses', 'other-expense'), {
        builderId: otherBuilderId,
        projectId: otherProjectId,
        category: 'material',
        vendorName: 'Other builder vendor',
        description: 'Private expense',
        amount: 100,
        expenseDate: new Date().toISOString().slice(0, 10),
        createdByUid: otherOwnerUid,
        createdAt: new Date().toISOString(),
      });
    });

    await assertFails(getDoc(otherExpenseRef));
    await assertFails(getDoc(doc(firestore, 'projects', otherProjectId)));
    await assertFails(setDoc(doc(firestore, 'projects', 'unauthorized-project'), {
      builderId: otherBuilderId,
      name: 'Unauthorized project',
      location: 'Test site location',
      projectType: 'residential',
      budgetAmount: 10000,
      startDate: now,
      expectedEndDate: now,
      status: 'planning',
      progressPercent: 0,
      createdBy: ownerUid,
      createdAt: now,
      updatedAt: now,
    }));
  });

  it('reserves invitation and membership activation for trusted Functions', async () => {
    const firestore = testEnv.authenticatedContext(ownerUid).firestore();

    await assertFails(setDoc(doc(firestore, 'projectMembers', 'new-member'), {
      projectId,
      builderId,
      email: 'new-member@example.test',
      displayName: 'New Member',
      role: 'site_engineer',
      permissions: {
        canEditProject: false,
        canManageMaterials: false,
        canApproveQuotes: false,
        canPlaceOrders: false,
        canManageExpenses: false,
        canUploadDocs: false,
      },
      inviteStatus: 'active',
      userUid: ownerUid,
      createdAt: new Date().toISOString(),
    }));
    await assertFails(updateDoc(doc(firestore, 'projectMembers', 'pending-member'), {
      inviteStatus: 'active',
      userUid: ownerUid,
    }));
    await assertFails(getDoc(doc(firestore, 'teamInvitations', 'hashed-token')));
  });
});
