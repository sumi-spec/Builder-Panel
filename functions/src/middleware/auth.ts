import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth, adminDb } from '../utils/firebaseAdmin.js';

export interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken & {
    appRole: string;
    builderId: string | null;
  };
}

export async function authenticateRequest(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Bearer authorization token.' });
      return;
    }

    const token = authHeader.slice(7).trim();
    const decoded = await adminAuth.verifyIdToken(token);

    let appRole = (decoded.role as string | undefined) || '';
    let builderId = (decoded.builder_id as string | undefined) || null;

    if (!appRole) {
      const userSnap = await adminDb.collection('users').doc(decoded.uid).get();
      if (userSnap.exists) {
        const data = userSnap.data() as { role?: string; builderId?: string | null };
        appRole = data.role || 'viewer';
        builderId = data.builderId ?? null;
      } else {
        appRole = 'viewer';
      }
    }

    req.user = {
      ...decoded,
      appRole,
      builderId,
    };

    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? `Invalid auth token: ${err.message}` : 'Unauthorized',
    });
  }
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user || !['super_admin', 'buildmore_staff'].includes(req.user.appRole)) {
    res.status(403).json({ error: 'Admin privileges required.' });
    return;
  }
  next();
}
