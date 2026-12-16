# Firebase Setup Guide

This project uses Firebase Authentication, Cloud Firestore, Cloud Storage, and
Cloud Functions. Supabase is not part of the application runtime.

## Configure a Firebase project

1. In the Firebase Console, create or select the project authorized for this
   application. Do not select another production project without approval.
2. Register a Web App and place its configuration in the root `.env` file:
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`,
   `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`,
   `VITE_FIREBASE_MESSAGING_SENDER_ID`, and `VITE_FIREBASE_APP_ID`.
3. Configure `VITE_FUNCTIONS_BASE_URL` to the deployed `api` function URL for
   the selected project.
4. Enable Email/Password authentication. Enable any additional providers only
   when the application is configured to support them.
5. Provision Firestore and Storage in the intended region. Deploy rules and
   indexes only after reviewing them and receiving explicit deployment
   authorization:

   ```powershell
   cd firebase
   firebase deploy --project builder-panel --only firestore:rules,firestore:indexes,storage
   ```

6. Configure App Check for production and set
   `VITE_FIREBASE_APPCHECK_SITE_KEY`.

## Cloud Functions and invitations

Install the Functions dependencies with `npm install` in `functions/`.
`functions/.env.example` contains non-secret local settings. For production,
configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM`
using Firebase Secret Manager and set `APP_BASE_URL` and `ALLOWED_ORIGINS` to
the production frontend origin. Never put SMTP credentials in frontend
variables or commit them.

The invitation endpoint creates a hashed, single-use token with a seven-day
expiry. The acceptance endpoint requires Firebase Authentication and verifies
that the signed-in email matches the invitation. Exercise this flow against
the Firebase emulators before deployment. An invitation email is not
configured or delivered until the SMTP secrets are explicitly provisioned.

Cloud Functions deployment also requires explicit authorization:

```powershell
cd firebase
firebase deploy --project builder-panel --only functions
```

## Local emulator development

From the repository root, start the configured Firebase emulators:

```powershell
firebase emulators:start --only auth,firestore,storage,functions
```

Set `VITE_USE_FIREBASE_EMULATOR=true` in the local frontend environment. Use
only emulator data for tests; do not create production orders, payments, or
invitations during verification.

## Initial administrator

Promote an administrator only through the approved administrative process.
Do not grant admin roles by editing client-controlled data. Server-side
authorization relies on Firebase custom claims and Firestore membership
records; sign out and back in after an approved claim change so the ID token is
refreshed.
