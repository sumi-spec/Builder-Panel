import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const storageEmulatorAvailable = Boolean(
  process.env.FIREBASE_STORAGE_EMULATOR_HOST && process.env.FIRESTORE_EMULATOR_HOST,
);

const ownerUid = 'builder-owner-a';
const otherOwnerUid = 'builder-owner-b';
const adminUid = 'buildmore-admin-1';
const builderId = 'builder-a';

describe.skipIf(!storageEmulatorAvailable)('Firebase Storage security rules', () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: process.env.GCLOUD_PROJECT || 'builder-panel',
      firestore: {
        rules: fs.readFileSync(path.resolve(__dirname, '../firebase/firestore.rules'), 'utf8'),
      },
      storage: {
        rules: fs.readFileSync(path.resolve(__dirname, '../firebase/storage.rules'), 'utf8'),
      },
    });
  }, 30000);

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.clearStorage();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'builders', builderId), {
        ownerUid,
      });
    });
  }, 30000);

  afterAll(async () => {
    if (testEnv) await testEnv.cleanup();
  }, 30000);

  it('allows builder owner to upload, read, and delete company logo, and blocks other builders', async () => {
    const ownerStorage = testEnv.authenticatedContext(ownerUid).storage();
    const otherStorage = testEnv.authenticatedContext(otherOwnerUid).storage();
    const logoBytes = new Uint8Array([137, 80, 78, 71]);
    const logoRef = ref(ownerStorage, `builders/${builderId}/logo/logo1.png`);

    await assertSucceeds(uploadBytes(logoRef, logoBytes, { contentType: 'image/png' }));
    await assertSucceeds(getBytes(logoRef));

    // Other builder cannot overwrite or delete builder-a logo
    const otherLogoRef = ref(otherStorage, `builders/${builderId}/logo/logo2.png`);
    await assertFails(uploadBytes(otherLogoRef, logoBytes, { contentType: 'image/png' }));
    await assertFails(deleteObject(ref(otherStorage, `builders/${builderId}/logo/logo1.png`)));

    // Owner can delete old logo on replacement
    await assertSucceeds(deleteObject(logoRef));
  });

  it('restricts private KYC documents to owner and verified admin only, and blocks updates/deletes', async () => {
    const ownerStorage = testEnv.authenticatedContext(ownerUid).storage();
    const otherStorage = testEnv.authenticatedContext(otherOwnerUid).storage();
    const adminStorage = testEnv
      .authenticatedContext(adminUid, { role: 'buildmore_staff' })
      .storage();
    const unauthStorage = testEnv.unauthenticatedContext().storage();

    const pdfBytes = new Uint8Array([37, 80, 68, 70]);
    const kycPath = `builders/${builderId}/kyc/doc-123/pan_card.pdf`;

    // Owner can upload valid PDF
    await assertSucceeds(
      uploadBytes(ref(ownerStorage, kycPath), pdfBytes, { contentType: 'application/pdf' }),
    );
    // Owner and admin can read
    await assertSucceeds(getBytes(ref(ownerStorage, kycPath)));
    await assertSucceeds(getBytes(ref(adminStorage, kycPath)));

    // Other builders and unauthenticated users cannot read or upload
    await assertFails(getBytes(ref(otherStorage, kycPath)));
    await assertFails(getBytes(ref(unauthStorage, kycPath)));
    await assertFails(
      uploadBytes(
        ref(otherStorage, `builders/${builderId}/kyc/doc-999/fake.pdf`),
        pdfBytes,
        { contentType: 'application/pdf' },
      ),
    );

    // Owner cannot overwrite or delete KYC documents directly
    await assertFails(deleteObject(ref(ownerStorage, kycPath)));
  });

  it('rejects invalid KYC MIME types', async () => {
    const ownerStorage = testEnv.authenticatedContext(ownerUid).storage();
    const exeBytes = new Uint8Array([77, 90]);
    await assertFails(
      uploadBytes(
        ref(ownerStorage, `builders/${builderId}/kyc/doc-bad/script.exe`),
        exeBytes,
        { contentType: 'application/x-msdownload' },
      ),
    );
  });
});
