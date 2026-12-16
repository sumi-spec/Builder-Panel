import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  isFirebaseConfigured,
  persistenceReady,
} from '@/lib/firebase';
import type { BuilderProfile, UserProfile, UserRole } from '@/types/domain';

const ADMIN_ROLES: readonly UserRole[] = ['super_admin', 'buildmore_staff'];

export interface RegisterWithEmailInput {
  email: string;
  password: string;
  displayName: string;
  phone?: string;
}

export interface AuthContextValue {
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  builderProfile: BuilderProfile | null;
  role: UserRole;
  builderId: string | null;
  isAdmin: boolean;
  isConfigured: boolean;
  loading: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  registerWithEmail: (input: RegisterWithEmailInput) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshClaims: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function loadUserDoc(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return { ...(snap.data() as UserProfile), uid: snap.id };
}

async function loadBuilderDoc(
  builderId: string | null | undefined,
  ownerUid: string,
): Promise<BuilderProfile | null> {
  if (builderId) {
    const snap = await getDoc(doc(db, 'builders', builderId));
    if (snap.exists()) {
      return { ...(snap.data() as BuilderProfile), id: snap.id };
    }
  }
  const q = query(
    collection(db, 'builders'),
    where('ownerUid', '==', ownerUid),
    limit(1),
  );
  const qs = await getDocs(q);
  if (!qs.empty) {
    const first = qs.docs[0];
    return { ...(first.data() as BuilderProfile), id: first.id };
  }
  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [builderProfile, setBuilderProfile] = useState<BuilderProfile | null>(null);
  const [claimRole, setClaimRole] = useState<UserRole | null>(null);
  const [claimBuilderId, setClaimBuilderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const hydrateUser = useCallback(async (user: User | null) => {
    if (!user) {
      setUserProfile(null);
      setBuilderProfile(null);
      setClaimRole(null);
      setClaimBuilderId(null);
      setLoading(false);
      return;
    }

    try {
      const [tokenResult, profile] = await Promise.all([
        user.getIdTokenResult(),
        loadUserDoc(user.uid),
      ]);

      const claims = tokenResult.claims;
      const nextClaimRole =
        typeof claims.role === 'string' ? (claims.role as UserRole) : null;
      const nextClaimBuilderId =
        typeof claims.builderId === 'string'
          ? claims.builderId
          : typeof claims.builder_id === 'string'
            ? claims.builder_id
            : null;

      setClaimRole(nextClaimRole);
      setClaimBuilderId(nextClaimBuilderId);
      setUserProfile(profile);

      const resolvedBuilderId = nextClaimBuilderId ?? profile?.builderId ?? null;
      const builder = await loadBuilderDoc(resolvedBuilderId, user.uid);
      setBuilderProfile(builder);
    } catch (err) {
      console.error('Failed to hydrate auth context:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    persistenceReady.finally(() => {
      if (!active) return;
      unsubscribe = onAuthStateChanged(auth, (user) => {
        setFirebaseUser(user);
        setLoading(true);
        void hydrateUser(user);
      });
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [hydrateUser]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await persistenceReady;
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    await persistenceReady;
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    const user = cred.user;
    const existing = await loadUserDoc(user.uid);
    if (!existing) {
      const now = new Date().toISOString();
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'Builder',
        role: 'builder_owner',
        builderId: null,
        emailVerified: Boolean(user.emailVerified),
        createdAt: now,
        updatedAt: now,
      });
    }
  }, []);

  const registerWithEmail = useCallback(async (input: RegisterWithEmailInput) => {
    await persistenceReady;
    const cred = await createUserWithEmailAndPassword(
      auth,
      input.email.trim(),
      input.password,
    );
    const user = cred.user;
    await updateProfile(user, { displayName: input.displayName.trim() });

    const now = new Date().toISOString();
    const userPayload: UserProfile = {
      uid: user.uid,
      email: input.email.trim(),
      ...(input.phone ? { phone: input.phone.trim() } : {}),
      displayName: input.displayName.trim(),
      role: 'builder_owner',
      builderId: null,
      emailVerified: Boolean(user.emailVerified),
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(doc(db, 'users', user.uid), userPayload);
    setUserProfile(userPayload);

    sendEmailVerification(user).catch(() => {});
  }, []);

  const sendResetEmail = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) throw new Error('No signed-in user.');
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshClaims = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.getIdToken(true);
    await hydrateUser(auth.currentUser);
  }, [hydrateUser]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    setFirebaseUser(null);
    setUserProfile(null);
    setBuilderProfile(null);
    setClaimRole(null);
    setClaimBuilderId(null);
  }, []);

  const role: UserRole = claimRole ?? userProfile?.role ?? 'viewer';
  const builderId =
    claimBuilderId ?? userProfile?.builderId ?? builderProfile?.id ?? null;
  const isAdmin = ADMIN_ROLES.includes(claimRole ?? 'viewer');

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      userProfile,
      builderProfile,
      role,
      builderId,
      isAdmin,
      isConfigured: isFirebaseConfigured,
      loading,
      signInWithEmail,
      signInWithGoogle,
      registerWithEmail,
      sendResetEmail,
      resendVerification,
      refreshClaims,
      refreshProfile: refreshClaims,
      signOut,
    }),
    [
      firebaseUser,
      userProfile,
      builderProfile,
      role,
      builderId,
      isAdmin,
      loading,
      signInWithEmail,
      signInWithGoogle,
      registerWithEmail,
      sendResetEmail,
      resendVerification,
      refreshClaims,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
