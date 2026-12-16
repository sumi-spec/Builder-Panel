# BuildMore Builder Panel — Production Readiness Report

## Summary

This phase completed the local commerce-write migration to authenticated Cloud
Functions, tightened the corresponding Firestore rules, added missing query
indexes, and configured the Firebase CLI target, Functions source, and SPA
Hosting. No Firebase resources or hosting were deployed. The project is **not
yet production ready** because dependency vulnerabilities remain, live service
workflows and email delivery are unverified, and the standalone validation
runner could not complete its dependency setup.

## Completed locally

- Quotation creation/approval, quotation-to-order conversion, direct orders,
  order cancellation, and admin quotation/order changes use authenticated
  Functions. Builder and creator identity is derived from the verified token,
  not the browser request.
- Commerce request fields and line items are validated server-side. Project
  membership and the relevant order/quotation permissions are checked before
  writes. Quote conversion reads the current quotation in a transaction.
- Client Firestore writes to quotations and orders are denied. Emulator tests
  cover the server-only write boundary, builder isolation, BOQ/expense
  permissions, and team membership restrictions.
- Added composite indexes for filtered builder lists, project documents, and
  material categories.
- Confirmed `builder-panel` as the default Firebase CLI project and aligned
  root/nested Firebase configs for Functions builds, SPA Hosting rewrites,
  security headers, and emulator ports.
- No runtime Supabase imports remain under `src/` or `functions/src/`.
  Historical SQL migrations are retained.
- Added focused Functions tests for server-derived quotation identity,
  calculated totals, and project-member order permissions.

## Validation results

| Check | Result |
|---|---|
| Frontend typecheck | Pass |
| Frontend production build | Pass; Vite reports a 517.62 kB Firebase vendor chunk |
| Frontend ESLint | Pass |
| Existing local Vite server | Read-only GET returned HTTP 200 on port 5173 |
| Root test suite | 21 passed; 6 Firestore tests skipped without an emulator |
| Firestore emulator rules suite | 6 passed |
| Cloud Functions TypeScript build | Pass |
| Cloud Functions tests | 2 passed |
| Firebase/index/runtime-plan JSON parsing | Pass |
| Standalone runtime validation | Blocked during setup: `npm ci` could not unlink `node_modules/@esbuild/win32-x64/esbuild.exe` (`EPERM`) while an existing Vite process held it. No plan assertions ran; the existing process was left untouched. |

The Functions tests use an in-memory Firestore stub and are unit tests, not
proof of production service behavior. The Firestore rules suite uses the local
emulator.

## Firebase and deployment status

- The local frontend `.env` has Firebase client configuration; its project ID
  is `builder-panel`. The configured Functions base URL is
  `asia-south1-builder-panel.cloudfunctions.net/api`.
- The default Firebase CLI project is now explicitly `builder-panel`.
- Functions and Hosting configuration, rules, and indexes exist locally.
- Firebase Authentication, deployed Functions, deployed rules/indexes,
  production Hosting, and live CRUD workflows were **not** exercised or
  deployed. Production deployment remains subject to explicit approval.
- `functions/.env` is absent. SMTP secret availability in Firebase Secret
  Manager and live invitation delivery could not be verified. Invitation code
  stores only a hashed, expiring token; delivery and acceptance were not run.
- A prior live Functions `/health` probe returned 404; this was not retested in
  this phase.
- No real orders, payments, or invitations were created.

## Remaining production blockers

1. `npm audit --omit=dev` reported 8 frontend production dependency
   vulnerabilities (7 high, 1 critical). The available fixes include breaking
   major-version upgrades; these were not applied blindly.
2. The Functions production dependency audit reported 12 vulnerabilities
   (9 moderate, 3 high), including Nodemailer advisories. Resolve and retest
   before production email delivery.
3. Configure and verify SMTP secrets, `APP_BASE_URL`, and `ALLOWED_ORIGINS`
   server-side. Do not place private credentials in frontend variables.
4. Run authenticated emulator or approved test-account flows for registration,
   login, project creation, BOQ/material management, quotations, orders,
   expenses, team invitations, admin actions, and role permissions.
5. Re-run standalone validation after the existing Vite process is stopped by
   its owner or after a safe dependency-install window is available.
6. Confirm the production project’s indexes and rules, verify the live
   Functions health route, and deploy only after explicit authorization.
