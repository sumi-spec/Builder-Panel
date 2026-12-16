import express, { type Request, type Response } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { Timestamp, type DocumentReference } from 'firebase-admin/firestore';
import { z } from 'zod';
import { adminAuth, adminDb } from '../utils/firebaseAdmin.js';
import { checkRateLimit } from '../utils/rateLimiter.js';
import { sendTransactionalEmail } from '../utils/email.js';
import { commerceRouter } from './commerceRoutes.js';
import {
  authenticateRequest,
  requireAdmin,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import {
  analyzeProjectDocumentContent,
  runBuilderAIChat,
} from '../ai/assistant.js';
import {
  calculateCementServer,
  calculatePaintServer,
  calculateSteelServer,
  calculateTilesServer,
} from '../ai/calculators.js';

export const apiRouter = express.Router();

apiRouter.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'buildmore-builder-api', timestamp: new Date().toISOString() });
});

apiRouter.use(authenticateRequest);
apiRouter.use(commerceRouter);

async function writeAuditLog(params: {
  actorUid: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
}) {
  await adminDb.collection('auditLogs').add({
    ...params,
    createdAt: new Date().toISOString(),
  });
}

// Sync Firebase custom claims from Firestore user document
apiRouter.post('/auth/sync-profile', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const userSnap = await adminDb.collection('users').doc(uid).get();
    const userData = userSnap.exists ? userSnap.data() : null;

    const role = (userData?.role as string | undefined) || 'viewer';
    let builderId = (userData?.builderId as string | null | undefined) ?? null;

    if (!builderId) {
      const owned = await adminDb
        .collection('builders')
        .where('ownerUid', '==', uid)
        .limit(1)
        .get();
      if (!owned.empty) {
        builderId = owned.docs[0].id;
        await adminDb.collection('users').doc(uid).set({ builderId }, { merge: true });
      }
    }

    await adminAuth.setCustomUserClaims(uid, {
      role,
      builder_id: builderId,
    });

    res.json({ synced: true, role, builderId });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Sync failed' });
  }
});

// Submit Builder KYC for review
const kycSchema = z.object({
  builderId: z.string().min(1),
  gstNumber: z.string().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/),
  panNumber: z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/),
});

apiRouter.post('/builders/kyc', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parsed = kycSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid GSTIN or PAN format.', details: parsed.error.flatten() });
      return;
    }

    const { builderId, gstNumber, panNumber } = parsed.data;
    const ref = adminDb.collection('builders').doc(builderId);
    const snap = await ref.get();
    if (!snap.exists || snap.data()?.ownerUid !== req.user!.uid) {
      res.status(403).json({ error: 'Not authorized to submit KYC for this builder.' });
      return;
    }

    await ref.update({
      gstNumber,
      panNumber,
      verificationStatus: 'under_review',
      updatedAt: new Date().toISOString(),
    });

    res.json({ status: 'under_review', builderId });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'KYC submission failed' });
  }
});

const inviteSchema = z.object({
  projectId: z.string().trim().min(1).max(128),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  displayName: z.string().trim().min(2).max(100),
  role: z.enum(['project_manager', 'site_engineer', 'accountant', 'viewer']),
  permissions: z.object({
    canEditProject: z.boolean(),
    canManageMaterials: z.boolean(),
    canApproveQuotes: z.boolean(),
    canPlaceOrders: z.boolean(),
    canManageExpenses: z.boolean(),
    canUploadDocs: z.boolean(),
  }).strict(),
}).strict();

const acceptInvitationSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{40,64}$/),
}).strict();

class InvitationRouteError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
  }
}

function hashInvitationToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]!);
}

function getInvitationUrl(token: string): string {
  const configuredBaseUrl = process.env.APP_BASE_URL;
  if (!configuredBaseUrl) {
    throw new InvitationRouteError('Invitation email URL is not configured.', 503);
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(configuredBaseUrl);
  } catch {
    throw new InvitationRouteError('Invitation email URL is not configured correctly.', 503);
  }
  if (baseUrl.protocol !== 'https:' && baseUrl.hostname !== 'localhost') {
    throw new InvitationRouteError('Invitation email URL must use HTTPS.', 503);
  }

  const invitationUrl = new URL('/accept-invite', baseUrl);
  invitationUrl.searchParams.set('token', token);
  return invitationUrl.toString();
}

const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

apiRouter.post('/team/invite', async (req: AuthenticatedRequest, res: Response) => {
  let invitationRef: DocumentReference | undefined;
  let memberRef: DocumentReference | undefined;

  try {
    const parsed = inviteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid team invitation payload.' });
      return;
    }

    const builderId = req.user!.builderId;
    const actorRole = req.user!.appRole;
    if (!builderId || !['builder_owner', 'project_manager'].includes(actorRole)) {
      res.status(403).json({ error: 'Insufficient permissions to invite team members.' });
      return;
    }

    const rate = await checkRateLimit({
      key: `team_invite_${req.user!.uid}`,
      maxRequests: 8,
      windowSeconds: 300,
    });
    if (!rate.allowed) {
      res.status(429).json({ error: 'Invitation rate limit exceeded. Try again later.' });
      return;
    }

    const { projectId, email, displayName, role, permissions } = parsed.data;
    const [builderSnap, projectSnap, memberSnap] = await Promise.all([
      adminDb.collection('builders').doc(builderId).get(),
      adminDb.collection('projects').doc(projectId).get(),
      adminDb.collection('projectMembers').where('projectId', '==', projectId).get(),
    ]);

    if (!builderSnap.exists || projectSnap.data()?.builderId !== builderId) {
      res.status(404).json({ error: 'The selected project was not found in this builder account.' });
      return;
    }
    if (
      actorRole === 'builder_owner' &&
      builderSnap.data()?.ownerUid !== req.user!.uid
    ) {
      res.status(403).json({ error: 'Only the builder owner can invite this team member.' });
      return;
    }
    if (actorRole === 'project_manager') {
      const managerRef = adminDb.collection('projectMembers').doc(`${projectId}_${req.user!.uid}`);
      const managerSnap = await managerRef.get();
      const managerPermissions = managerSnap.data()?.permissions as Record<string, unknown> | undefined;
      if (
        !managerSnap.exists ||
        managerSnap.data()?.inviteStatus !== 'active' ||
        managerSnap.data()?.role !== 'project_manager' ||
        role === 'project_manager' ||
        Object.entries(permissions).some(([key, enabled]) => enabled && managerPermissions?.[key] !== true)
      ) {
        res.status(403).json({ error: 'Your project permissions do not allow this invitation.' });
        return;
      }
    }
    if (memberSnap.docs.some((member) =>
      member.data().email === email && member.data().inviteStatus !== 'revoked',
    )) {
      res.status(409).json({ error: 'An active membership or invitation already exists for this email.' });
      return;
    }

    const invitationToken = randomBytes(32).toString('base64url');
    const tokenHash = hashInvitationToken(invitationToken);
    const expiresAt = new Date(Date.now() + INVITATION_LIFETIME_MS);
    invitationRef = adminDb.collection('teamInvitations').doc(tokenHash);
    memberRef = adminDb.collection('projectMembers').doc();
    const createdAt = new Date().toISOString();
    const inviteUrl = getInvitationUrl(invitationToken);

    const batch = adminDb.batch();
    batch.set(invitationRef, {
      builderId,
      projectId,
      memberId: memberRef.id,
      email,
      displayName,
      role,
      permissions,
      status: 'pending',
      createdByUid: req.user!.uid,
      createdAt,
      expiresAt: Timestamp.fromDate(expiresAt),
    });
    batch.set(memberRef, {
      projectId,
      builderId,
      email,
      displayName,
      role,
      permissions,
      inviteStatus: 'invited',
      createdAt,
    });
    await batch.commit();

    try {
      const delivery = await sendTransactionalEmail({
        to: email,
        subject: 'You have been invited to BuildMore Builder Panel',
        html: `<p>Hello ${escapeHtml(displayName)},</p><p>You have been invited as <strong>${escapeHtml(role)}</strong> to a project in BuildMore Builder Panel.</p><p><a href="${escapeHtml(inviteUrl)}">Accept invitation</a></p><p>This one-time invitation link expires in 7 days.</p>`,
      });
      if (!delivery.sent) throw new Error('Email provider did not confirm delivery.');
    } catch (err) {
      const cleanup = adminDb.batch();
      cleanup.update(invitationRef, { status: 'delivery_failed' });
      cleanup.update(memberRef, { inviteStatus: 'revoked' });
      await cleanup.commit();
      console.error('Team invitation email delivery failed.', err);
      if (err instanceof InvitationRouteError) {
        res.status(err.statusCode).json({ error: err.message });
      } else {
        res.status(502).json({ error: 'Invitation email could not be delivered. No invitation was saved.' });
      }
      return;
    }

    res.status(201).json({
      memberId: memberRef.id,
      inviteStatus: 'invited',
      expiresAt: expiresAt.toISOString(),
    });
  } catch (err) {
    if (err instanceof InvitationRouteError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    console.error('Team invitation request failed.', err);
    res.status(500).json({ error: 'Invitation could not be created.' });
  }
});

apiRouter.post('/team/accept-invite', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parsed = acceptInvitationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid invitation token.' });
      return;
    }

    const uid = req.user!.uid;
    const email = req.user!.email?.trim().toLowerCase();
    if (!email) {
      res.status(403).json({ error: 'Sign in with the email address that received this invitation.' });
      return;
    }

    const authUser = await adminAuth.getUser(uid);
    if (authUser.email?.trim().toLowerCase() !== email) {
      res.status(403).json({ error: 'Sign in with the email address that received this invitation.' });
      return;
    }

    const invitationRef = adminDb.collection('teamInvitations').doc(hashInvitationToken(parsed.data.token));
    const acceptance = await adminDb.runTransaction(async (transaction) => {
      const invitationSnap = await transaction.get(invitationRef);
      if (!invitationSnap.exists) {
        throw new InvitationRouteError('Invitation is invalid or expired.', 404);
      }

      const invitation = invitationSnap.data()!;
      if (invitation.email !== email) {
        throw new InvitationRouteError('Sign in with the email address that received this invitation.', 403);
      }
      if (invitation.status === 'accepted' && invitation.acceptedByUid === uid) {
        const userSnap = await transaction.get(adminDb.collection('users').doc(uid));
        return {
          builderId: String(invitation.builderId),
          role: String(userSnap.data()?.role ?? invitation.role),
          memberId: `${invitation.projectId}_${uid}`,
        };
      }
      if (
        invitation.status !== 'pending' ||
        !(invitation.expiresAt instanceof Timestamp) ||
        invitation.expiresAt.toMillis() <= Date.now()
      ) {
        throw new InvitationRouteError('Invitation is invalid or expired.', 410);
      }

      const builderId = String(invitation.builderId);
      const projectId = String(invitation.projectId);
      const projectRef = adminDb.collection('projects').doc(projectId);
      const pendingMemberRef = adminDb.collection('projectMembers').doc(String(invitation.memberId));
      const memberId = `${projectId}_${uid}`;
      const memberRef = adminDb.collection('projectMembers').doc(memberId);
      const userRef = adminDb.collection('users').doc(uid);
      const [projectSnap, pendingMemberSnap, activeMemberSnap, userSnap] = await Promise.all([
        transaction.get(projectRef),
        transaction.get(pendingMemberRef),
        transaction.get(memberRef),
        transaction.get(userRef),
      ]);

      if (!projectSnap.exists || projectSnap.data()?.builderId !== builderId) {
        throw new InvitationRouteError('The invited project is no longer available.', 410);
      }
      if (
        !pendingMemberSnap.exists ||
        pendingMemberSnap.data()?.inviteStatus !== 'invited' ||
        pendingMemberSnap.data()?.email !== email
      ) {
        throw new InvitationRouteError('Invitation is invalid or expired.', 410);
      }
      if (activeMemberSnap.exists) {
        throw new InvitationRouteError('You are already a member of this project.', 409);
      }

      const userData = userSnap.data();
      if (userData?.builderId && userData.builderId !== builderId) {
        throw new InvitationRouteError('This account is already linked to another builder.', 409);
      }

      const now = new Date().toISOString();
      const role = userData?.builderId
        ? String(userData.role ?? invitation.role)
        : String(invitation.role);
      const pendingMember = pendingMemberSnap.data()!;
      transaction.set(memberRef, {
        ...pendingMember,
        id: memberId,
        userUid: uid,
        inviteStatus: 'active',
      });
      transaction.delete(pendingMemberRef);
      transaction.update(invitationRef, {
        status: 'accepted',
        acceptedByUid: uid,
        acceptedAt: now,
      });
      transaction.set(
        userRef,
        {
          uid,
          email,
          displayName: String(userData?.displayName ?? authUser.displayName ?? invitation.displayName),
          role,
          builderId,
          emailVerified: authUser.emailVerified,
          createdAt: String(userData?.createdAt ?? now),
          updatedAt: now,
        },
        { merge: true },
      );
      return { builderId, role, memberId };
    });

    const currentClaims = authUser.customClaims ?? {};
    await adminAuth.setCustomUserClaims(uid, {
      ...currentClaims,
      role: acceptance.role,
      builder_id: acceptance.builderId,
    });

    res.json({
      accepted: true,
      builderId: acceptance.builderId,
      memberId: acceptance.memberId,
    });
  } catch (err) {
    if (err instanceof InvitationRouteError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    console.error('Team invitation acceptance failed.', err);
    res.status(500).json({ error: 'Invitation could not be accepted. You can retry the same link.' });
  }
});

// Server-side Quotation Totals calculation
const quoteCalcSchema = z.object({
  items: z.array(
    z.object({
      quantity: z.number().positive(),
      unitPrice: z.number().nonnegative(),
      gstRate: z.number().min(0).max(28),
    }),
  ),
  discountAmount: z.number().nonnegative().default(0),
  transportCharge: z.number().nonnegative().default(0),
});

apiRouter.post('/quotations/calculate', (req: AuthenticatedRequest, res: Response) => {
  const parsed = quoteCalcSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid quotation line items.' });
    return;
  }

  let subtotal = 0;
  let taxTotal = 0;
  for (const item of parsed.data.items) {
    const base = item.quantity * item.unitPrice;
    subtotal += base;
    taxTotal += base * (item.gstRate / 100);
  }
  const grandTotal = Math.max(
    0,
    subtotal + taxTotal + parsed.data.transportCharge - parsed.data.discountAmount,
  );

  res.json({
    subtotal: Number(subtotal.toFixed(2)),
    taxTotal: Number(taxTotal.toFixed(2)),
    discountAmount: Number(parsed.data.discountAmount.toFixed(2)),
    transportCharge: Number(parsed.data.transportCharge.toFixed(2)),
    grandTotal: Number(grandTotal.toFixed(2)),
  });
});

// AI Chat Endpoint (Rate-limited, server-side OpenAI)
const aiChatSchema = z.object({
  message: z.string().min(2).max(4000),
  projectId: z.string().optional(),
  threadId: z.string().optional(),
});

apiRouter.post('/ai/chat', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const rate = await checkRateLimit({
      key: `ai_chat_${req.user!.uid}`,
      maxRequests: 25,
      windowSeconds: 300,
    });
    if (!rate.allowed) {
      res.status(429).json({ error: 'Rate limit exceeded for AI Assistant. Please wait a few minutes.' });
      return;
    }

    const parsed = aiChatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Message must be between 2 and 4000 characters.' });
      return;
    }

    const result = await runBuilderAIChat({
      builderId: req.user!.builderId,
      projectId: parsed.data.projectId,
      threadId: parsed.data.threadId,
      userUid: req.user!.uid,
      message: parsed.data.message,
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'AI chat failed' });
  }
});

// Deterministic AI Material Quantity Calculators
apiRouter.post('/ai/calculate-materials', (req: AuthenticatedRequest, res: Response) => {
  const { type, input } = req.body as { type?: string; input?: Record<string, unknown> };
  try {
    if (type === 'tiles') {
      res.json(calculateTilesServer(input as Parameters<typeof calculateTilesServer>[0]));
      return;
    }
    if (type === 'paint') {
      res.json(calculatePaintServer(input as Parameters<typeof calculatePaintServer>[0]));
      return;
    }
    if (type === 'cement') {
      res.json(calculateCementServer(input as Parameters<typeof calculateCementServer>[0]));
      return;
    }
    if (type === 'steel') {
      res.json(calculateSteelServer(input as Parameters<typeof calculateSteelServer>[0]));
      return;
    }
    res.status(400).json({ error: 'Unsupported calculator type. Use tiles, paint, cement, or steel.' });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid calculator inputs.' });
  }
});

// AI Document Analyzer (permission-checked)
const docAnalyzeSchema = z.object({
  documentId: z.string().min(1),
  textContent: z.string().min(10).max(20000),
});

apiRouter.post('/ai/analyze-document', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const rate = await checkRateLimit({
      key: `ai_doc_${req.user!.uid}`,
      maxRequests: 15,
      windowSeconds: 300,
    });
    if (!rate.allowed) {
      res.status(429).json({ error: 'Rate limit exceeded for document analysis.' });
      return;
    }

    const parsed = docAnalyzeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide documentId and extracted textContent.' });
      return;
    }

    const docRef = adminDb.collection('documents').doc(parsed.data.documentId);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const docData = docSnap.data()!;
    if (
      docData.builderId !== req.user!.builderId &&
      !['super_admin', 'buildmore_staff'].includes(req.user!.appRole)
    ) {
      res.status(403).json({ error: 'Access denied to this project document.' });
      return;
    }

    const analysis = await analyzeProjectDocumentContent({
      fileName: String(docData.fileName || 'project-document'),
      rawText: parsed.data.textContent,
    });

    await docRef.update({ aiSummary: analysis.summary });
    res.json(analysis);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Document analysis failed' });
  }
});

// ---------------- ADMIN ENDPOINTS ----------------

const verifyBuilderSchema = z.object({
  status: z.enum(['verified', 'rejected', 'under_review']),
  rejectionReason: z.string().optional(),
});

apiRouter.post('/admin/builders/:id/verify', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parsed = verifyBuilderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid verification status.' });
      return;
    }

    const builderRef = adminDb.collection('builders').doc(String(req.params.id));
    const snap = await builderRef.get();
    if (!snap.exists) {
      res.status(404).json({ error: 'Builder not found.' });
      return;
    }

    const builderData = snap.data()!;
    const now = new Date().toISOString();
    await builderRef.update({
      verificationStatus: parsed.data.status,
      rejectionReason: parsed.data.rejectionReason ?? null,
      verifiedBy: req.user!.uid,
      verifiedAt: parsed.data.status === 'verified' ? now : null,
      updatedAt: now,
    });

    await adminDb.collection('notifications').add({
      recipientUid: builderData.ownerUid,
      builderId: snap.id,
      type: 'kyc',
      title: `Builder Account ${parsed.data.status.toUpperCase()}`,
      body:
        parsed.data.status === 'verified'
          ? 'Your business KYC has been verified by BuildMore. You now have full trade access.'
          : `KYC status updated to ${parsed.data.status}${parsed.data.rejectionReason ? `: ${parsed.data.rejectionReason}` : '.'}`,
      link: '/profile',
      isRead: false,
      createdAt: now,
    });

    await writeAuditLog({
      actorUid: req.user!.uid,
      action: `BUILDER_${parsed.data.status.toUpperCase()}`,
      targetType: 'builder',
      targetId: snap.id,
      details: { rejectionReason: parsed.data.rejectionReason ?? null },
    });

    res.json({ builderId: snap.id, verificationStatus: parsed.data.status });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Verification update failed' });
  }
});

apiRouter.post('/admin/catalog/import', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { items } = req.body as { items?: Array<Record<string, unknown>> };
    if (!Array.isArray(items) || items.length === 0 || items.length > 200) {
      res.status(400).json({ error: 'Provide between 1 and 200 catalog items.' });
      return;
    }

    const batch = adminDb.batch();
    const now = new Date().toISOString();
    for (const item of items) {
      const docRef = item.id
        ? adminDb.collection('materials').doc(String(item.id))
        : adminDb.collection('materials').doc();
      batch.set(
        docRef,
        {
          ...item,
          id: docRef.id,
          isActive: item.isActive ?? true,
          inStock: item.inStock ?? true,
          updatedAt: now,
        },
        { merge: true },
      );
    }
    await batch.commit();

    await writeAuditLog({
      actorUid: req.user!.uid,
      action: 'CATALOG_BULK_IMPORT',
      targetType: 'materials',
      targetId: 'batch',
      details: { count: items.length },
    });

    res.json({ importedCount: items.length });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Import failed' });
  }
});

