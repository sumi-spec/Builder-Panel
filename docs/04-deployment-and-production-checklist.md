# Local Development and Production Readiness

## Local development

### Prerequisites

- Node.js 22+ and npm 10+
- Firebase CLI
- A Firebase project configured for this application, or the Firebase
  emulators for local-only testing

### Install and configure

```powershell
npm install
npm --prefix functions install
Copy-Item .env.example .env
Copy-Item functions/.env.example functions/.env
```

Set the `VITE_FIREBASE_*` configuration and `VITE_FUNCTIONS_BASE_URL` for the
selected environment. Do not put SMTP or other server credentials in frontend
variables.

### Run locally

```powershell
npm run dev
firebase emulators:start --only auth,firestore,storage,functions
```

Set `VITE_USE_FIREBASE_EMULATOR=true` when testing against emulators. Never use
production Firebase as a test database or send real invitations while
verifying workflows.

## Production deployment (approval required)

No rules, indexes, functions, hosting, DNS, or production data should be
deployed or modified without explicit authorization. Before deployment:

1. Confirm the Firebase project ID and all frontend environment variables.
2. Configure Functions secrets in Firebase Secret Manager, including SMTP
   credentials; set `APP_BASE_URL` and `ALLOWED_ORIGINS` to the approved
   production origins.
3. Review Firestore and Storage rules and validate them with emulator tests.
4. Validate Firestore indexes against the queries used by the application.
5. Build and verify the frontend and Functions.
6. Deploy only the approved Firebase resources from `firebase/`.
7. Deploy the frontend to the approved hosting target. Do not change DNS or
   hosting for `www.buildmore.in`; use the separately approved Builder Panel
   domain if applicable.
8. Perform post-deployment smoke tests with approved test accounts and
   non-destructive workflows. Do not create real orders, payments, or
   invitations without approval.

Example deployment commands (do not run without the authorization above):

```powershell
firebase deploy --project builder-panel --only firestore:rules,firestore:indexes,storage
firebase deploy --project builder-panel --only functions
firebase deploy --project builder-panel --only hosting
```

## Production readiness checklist

- [ ] Full frontend tests and production build pass.
- [ ] Functions build and tests pass.
- [ ] Firebase Authentication registration, login, and verification are tested.
- [ ] Firestore CRUD and cross-builder access denial are verified in emulators.
- [ ] Project, BOQ, quotation, order, expense, and member workflows are
      verified without production writes.
- [ ] Role permissions and invitation expiry, email matching, and single-use
      behavior are verified.
- [ ] Firestore and Storage rules and indexes are reviewed and emulator-tested.
- [ ] SMTP secrets and production origins are configured server-side.
- [ ] Legacy records containing tokenized download URLs have been safely
      migrated or revoked.
- [ ] Production deployment and hosting are explicitly approved and verified.
