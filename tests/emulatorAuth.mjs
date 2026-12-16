import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

const app = initializeApp({
  apiKey: 'demo-api-key',
  authDomain: 'demo-buildmore.firebaseapp.com',
  projectId: 'demo-buildmore',
});

const auth = getAuth(app);
const db = getFirestore(app);
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
connectFirestoreEmulator(db, '127.0.0.1', 8080);

const email = `builder_${Date.now()}@buildmore.test`;
const password = 'Password123!';

console.log('1. Testing Email/Password registration...');
const cred = await createUserWithEmailAndPassword(auth, email, password);
const uid = cred.user.uid;
assert.ok(uid, 'Expected UID after registration');

console.log('2. Testing users/{uid} creation under firestore.rules...');
await setDoc(doc(db, 'users', uid), {
  uid,
  email,
  phone: '9876543210',
  displayName: 'Test Builder',
  role: 'builder_owner',
  builderId: null,
  emailVerified: false,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

console.log('3. Testing builders/{builderId} creation under firestore.rules...');
const builderRef = doc(collection(db, 'builders'));
await setDoc(builderRef, {
  id: builderRef.id,
  ownerUid: uid,
  companyName: 'Apex BuildTech Pvt Ltd',
  ownerName: 'Test Builder',
  businessAddress: '12th Main, Indiranagar',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560038',
  gstNumber: '29ABCDE1234F1Z5',
  panNumber: 'ABCDE1234F',
  phone: '9876543210',
  email,
  documents: [],
  verificationStatus: 'pending',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

console.log('4. Verifying self-KYC verification is DENIED...');
let deniedVerify = false;
try {
  await updateDoc(builderRef, {
    verificationStatus: 'verified',
    updatedAt: serverTimestamp(),
  });
} catch {
  deniedVerify = true;
}
assert.equal(deniedVerify, true, 'Builder must NOT be able to self-verify KYC');

console.log('5. Testing project creation by builder owner...');
const projRef = doc(collection(db, 'projects'));
await setDoc(projRef, {
  id: projRef.id,
  builderId: builderRef.id,
  name: 'Skyline Residency',
  location: 'Whitefield, Bengaluru',
  pincode: '560066',
  projectType: 'residential',
  budgetAmount: 2500000,
  startDate: '2026-01-01',
  expectedEndDate: '2026-12-31',
  status: 'active',
  progressPercent: 10,
  createdBy: uid,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

console.log('6. Testing logout and re-login...');
await signOut(auth);
assert.equal(auth.currentUser, null);
await signInWithEmailAndPassword(auth, email, password);
assert.equal(auth.currentUser?.uid, uid);

const snap = await getDoc(builderRef);
assert.equal(snap.exists(), true);
assert.equal(snap.data().companyName, 'Apex BuildTech Pvt Ltd');

console.log('ALL EMULATOR AUTH & FIRESTORE RULES TESTS PASSED!');
