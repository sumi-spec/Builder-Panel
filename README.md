# BuildMore Builder Panel

A React, TypeScript, Vite, and Firebase portal for construction builders and BuildMore administrators to manage projects, material BOQs, quotations, orders, expenses, team permissions, project documents, and AI-assisted quantity calculations.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Radix UI, React Router, TanStack Query, React Hook Form, Zod, Recharts, jsPDF
- **Backend & Auth:** Firebase Authentication, Cloud Firestore, Firebase Storage, Cloud Functions (Node.js / Express)
- **Testing & Quality:** Vitest, Testing Library, ESLint, `@firebase/rules-unit-testing`

## Project Structure

```text
├── src/
│   ├── components/       # Shared UI, layout shells, charts, and Radix primitives
│   ├── contexts/         # AuthContext (claims/profile hydration) and ThemeContext
│   ├── features/         # Builder & Admin pages (Dashboard, Projects, Quotations, Orders, Profile, etc.)
│   ├── lib/              # Firebase client init, API client, QueryClient
│   ├── routes/           # AppRouter, ProtectedRoute, RoleGuard
│   ├── services/         # Firestore, Storage, Auth, and AI service modules
│   ├── types/            # TypeScript domain models
│   └── utils/            # Calculators, formatters, PDF generator, validators
├── firebase/             # firestore.rules, storage.rules, firestore.indexes.json
├── functions/            # Firebase Cloud Functions API, AI assistant, and auth claim sync
├── supabase/             # SQL migrations and catalog seed files
├── docs/                 # Setup, architecture, and production readiness documentation
└── tests/                # Unit, UI, and Firebase Emulator rules tests
```

## Getting Started

### 1. Install Dependencies

```bash
npm install
npm --prefix functions install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your Firebase Web App credentials:

```bash
cp .env.example .env
```

Required variables in `.env`:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FUNCTIONS_BASE_URL`
- `VITE_USE_FIREBASE_EMULATOR` (`false` for live Firebase, `true` for local emulators)

See [docs/03-firebase-setup.md](docs/03-firebase-setup.md) for full Firebase Console, Cloud Functions, and App Check setup instructions.

### 3. Run Locally

```bash
npm run dev
```

The app runs at `http://localhost:5173` (or `http://127.0.0.1:5173` with `--host 127.0.0.1`).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run build` | Type-check and build production bundle to `dist/` |
| `npm run preview` | Preview production build locally |
| `npm run typecheck` | Run TypeScript type checking (`tsc -b --noEmit`) |
| `npm run lint` | Run ESLint across the repository |
| `npm test` | Run Vitest unit and UI test suite |
| `npm run test:firestore-rules` | Run Firestore security-rule tests (requires Firebase Emulator) |

## Firebase Emulators & Security Rules

To test Firestore and Storage security rules locally (requires JDK 21+ for `firebase-tools`):

```bash
firebase emulators:exec --only auth,firestore,storage "npx vitest run tests/firestore-rules.test.ts tests/storage-rules.test.ts"
```

To deploy security rules and indexes:

```bash
firebase deploy --only firestore:rules,firestore:indexes,storage
```
