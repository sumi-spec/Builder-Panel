import { adminDb } from './firebaseAdmin.js';

/**
 * Firestore-backed sliding-window rate limiter per user/action.
 * Fails closed only on excessive requests; safe across cold starts.
 */
export async function checkRateLimit(params: {
  key: string;
  maxRequests: number;
  windowSeconds: number;
}): Promise<{ allowed: boolean; remaining: number }> {
  const ref = adminDb.collection('_rateLimits').doc(params.key.replace(/[^a-zA-Z0-9_-]/g, '_'));
  const now = Date.now();
  const windowMs = params.windowSeconds * 1000;

  return adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? (snap.data() as { timestamps?: number[] }) : {};
    const valid = (data.timestamps ?? []).filter((ts) => now - ts < windowMs);

    if (valid.length >= params.maxRequests) {
      return { allowed: false, remaining: 0 };
    }

    valid.push(now);
    tx.set(ref, { timestamps: valid, updatedAt: now });
    return { allowed: true, remaining: params.maxRequests - valid.length };
  });
}
