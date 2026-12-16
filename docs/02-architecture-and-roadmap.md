# Phase 2: System Architecture, Database Schema & Implementation Roadmap

## 1. Recommended Firebase + Supabase Hybrid Architecture

To avoid blind duplication and enforce a clean separation of concerns, **Firebase** owns real-time operations, identity, and unstructured/file workflows, while **Supabase (PostgreSQL)** owns relational integrity, financial reporting, complex joins, and SQL analytics.

### 1.1 Responsibility Matrix

| Domain | Primary Source of Truth | Secondary / Sync Target | Rationale |
| :--- | :--- | :--- | :--- |
| **Authentication & Sessions** | **Firebase Authentication** | Supabase JWT Claims (Third-Party Auth) | Supports Email/Password, Google, Phone OTP, email verification, and custom role claims (`role`, `builderId`). |
| **User & Builder KYC Profiles** | **Firestore** (`users`, `builders`) | Synced to PostgreSQL `builders` | Fast profile reads; Storage handles private KYC PDFs/images; PostgreSQL holds `builder_id` FK for reporting. |
| **Catalog & Categories** | **Firestore** (`materials`, `categories`) | Synced to PostgreSQL `materials` | Real-time catalog browsing & admin updates; synced to PG for quote/order FK integrity & AI catalog lookup. |
| **Projects & Members** | **Firestore** (`projects`, `projectMembers`) | Synced to PostgreSQL `projects`, `project_members` | Live UI updates + RLS authorization context in PG via synced membership table. |
| **Operational Collaboration** | **Firestore** (`tasks`, `notifications`, `documents`, `activityLogs`) | — (Firebase only) | High-frequency real-time listeners (`onSnapshot`) and binary Storage metadata belong in Firestore. |
| **Relational & Financial Core** | **Supabase PostgreSQL** (`product_requirements`, `quotations`, `quotation_items`, `orders`, `order_items`, `expenses`, `invoices`, `reports`) | Optional summary counters mirrored to Firestore | Requires ACID transactions, line-item foreign keys, GST/discount math, multi-table aggregations, and audit-grade financial reporting. |
| **AI Conversations & Embeddings** | **Firestore** (`aiThreads`, `aiMessages`) + **Cloud Functions** | Queries PG & Firestore catalog | Keeps chat threads real-time while executing LLM calls, rate limits, and deterministic calculators server-side. |

---

## 2. Architecture & Flow Diagrams

### 2.1 System Architecture Diagram

```mermaid
flowchart LR
    U["Builder / Team / Admin Browser"] -->|"HTTPS (React + Vite + Shadcn UI)"| FE["Builder Panel SPA (builder.buildmore.in)"]
    FE -->|"Firebase SDK (Auth, Firestore, Storage)"| FA["Firebase Auth + App Check"]
    FE -->|"Real-time reads/writes"| FS["Cloud Firestore & Storage"]
    FE -->|"Firebase ID Token (JWT)"| SB["Supabase PostgREST (PostgreSQL + RLS)"]
    FE -->|"Authenticated HTTPS Calls"| CF["Firebase Cloud Functions v2 (REST API)"]

    FA -->|"JWT Issuer + Custom Claims"| SB
    FS -->|"Firestore Triggers (Event-Driven Sync)"| SYNC["Idempotent Sync Worker (Cloud Functions)"]
    SYNC -->|"Service Role (Server Only)"| SB

    CF -->|"Server-Side LLM + Rate Limiter"| AI["OpenAI API"]
    CF -->|"Read Catalog & Project Data"| FS
    CF -->|"Transactional Writes & Reports"| SB
    CF -->|"Email Notifications"| MAIL["Transactional Email (Resend / Nodemailer)"]

    EXT["www.buildmore.in (Untouched Storefront)"] -.->|"Public Sitemap / Admin CSV/JSON Feed"| CAT["Catalog Import Adapter"]
    CAT --> FS
```

### 2.2 Firebase Authentication and Authorization

Firebase Authentication provides identity. Firestore Security Rules and trusted
Cloud Functions enforce access by Firebase UID, builder ownership, custom
claims, and project membership. Invitation tokens are hashed and are consumed
only by authenticated Cloud Functions. This application has no Supabase token
exchange or Firestore-to-Supabase synchronization in its runtime.

The SQL files under `supabase/` are retained as historical migration
artifacts only. They are not required to run the application and must not be
applied as part of a Firebase deployment.

### 2.3 Firebase data and file access

Operational records are stored in Firestore. Files are stored in Firebase
Storage and accessed through authenticated downloads; new uploads use
Firestore-metadata-keyed paths. Do not rely on tokenized download URLs as an
authorization boundary. Existing production records containing legacy URLs
must be audited and migrated or revoked before release.

### 2.4 Database Relationship Diagram (PostgreSQL Core + Synced Entities)

```mermaid
erDiagram
    BUILDERS ||--o{ PROJECTS : owns
    BUILDERS ||--o{ QUOTATIONS : requests
    BUILDERS ||--o{ ORDERS : places
    BUILDERS ||--o{ REPORTS : exports
    PROJECTS ||--o{ PROJECT_MEMBERS : assigns
    PROJECTS ||--o{ PRODUCT_REQUIREMENTS : contains
    PROJECTS ||--o{ QUOTATIONS : scopes
    PROJECTS ||--o{ ORDERS : receives
    PROJECTS ||--o{ EXPENSES : tracks
    PROJECTS ||--o{ TASKS : schedules
    MATERIALS ||--o{ PRODUCT_REQUIREMENTS : specifies
    MATERIALS ||--o{ QUOTATION_ITEMS : prices
    MATERIALS ||--o{ ORDER_ITEMS : fulfills
    QUOTATIONS ||--o{ QUOTATION_ITEMS : includes
    QUOTATIONS ||--o| ORDERS : converts_to
    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--o| INVOICES : bills

    BUILDERS {
        uuid id PK
        text firebase_uid UK
        text company_name
        text owner_name
        text gst_number
        text verification_status
    }
    PROJECTS {
        uuid id PK
        uuid builder_id FK
        text firestore_id UK
        text name
        text status
        numeric budget_amount
    }
    QUOTATIONS {
        uuid id PK
        uuid builder_id FK
        uuid project_id FK
        text quote_number UK
        text status
        numeric subtotal
        numeric tax_total
        numeric discount_total
        numeric transport_charge
        numeric grand_total
    }
    ORDERS {
        uuid id PK
        uuid builder_id FK
        uuid project_id FK
        uuid quotation_id FK
        text order_number UK
        text status
        text payment_status
        numeric grand_total
    }
    EXPENSES {
        uuid id PK
        uuid builder_id FK
        uuid project_id FK
        text category
        numeric amount
        date expense_date
    }
```

### 2.5 Application Flow & User Journey

```mermaid
flowchart TD
    A["Landing / Login (builder.buildmore.in)"] --> B{"Authenticated?"}
    B -- No --> C["Register / Login / Forgot Password"]
    C --> D["Complete Builder Profile & Upload GST/PAN KYC"]
    D --> E["Pending Admin Verification (Limited Sandbox or View Mode)"]
    E -->|"Admin Approves KYC"| F["Verified Builder Workspace"]
    B -- Yes --> F

    F --> G["Dashboard KPIs & Spend Charts"]
    F --> H["Create Construction Project & Assign Team"]
    H --> I["Browse BuildMore Catalog / AI Quantity Calc"]
    I --> J["Build Material Requirement List (BOQ)"]
    J --> K["Generate / Request Quotation (Taxes, Discount, Transport)"]
    K -->|"Admin Prices / Builder Approves"| L["Convert Quotation to Order"]
    L --> M["Track Delivery Milestones & Download GST Invoice"]
    H --> N["Log Material / Labour / Transport Expenses"]
    N --> O["Budget vs Actual Analytics & Export Reports"]
    H --> P["Upload Drawings / Docs & Query AI Assistant"]
```

---

## 3. Database Schema Design

### 3.1 Firestore Collections (Operational, Real-Time & Storage Metadata)
1. `users/{uid}` — `uid`, `email`, `phone`, `displayName`, `photoURL`, `role` (`builder_owner` | `project_manager` | `site_engineer` | `accountant` | `viewer` | `buildmore_staff` | `super_admin`), `builderId`, `emailVerified`, `createdAt`, `updatedAt`.
2. `builders/{builderId}` — `ownerUid`, `companyName`, `ownerName`, `businessAddress`, `city`, `pincode`, `gstNumber`, `panNumber`, `phone`, `email`, `logoUrl`, `documents` (`[{ type, name, storagePath, uploadedAt }]`), `verificationStatus` (`pending` | `under_review` | `verified` | `rejected`), `rejectionReason`, `verifiedBy`, `verifiedAt`, `createdAt`, `updatedAt`.
3. `projects/{projectId}` — `builderId`, `name`, `location`, `pincode`, `projectType`, `budgetAmount`, `startDate`, `expectedEndDate`, `status` (`planning` | `active` | `on_hold` | `completed` | `archived`), `progressPercent`, `coverImageUrl`, `description`, `createdBy`, `createdAt`, `updatedAt`.
4. `projectMembers/{memberId}` — `projectId`, `builderId`, `userUid`, `email`, `displayName`, `role`, `permissions` (`canEditProject`, `canManageMaterials`, `canApproveQuotes`, `canPlaceOrders`, `canManageExpenses`, `canUploadDocs`), `inviteStatus` (`invited` | `active` | `revoked`), `createdAt`.
5. `materials/{materialId}` — `slug`, `sku`, `name`, `brand`, `category`, `subcategory`, `unit` (`bag`, `sqft`, `box`, `piece`, `litre`, `kg`, `sheet`, `meter`), `unitPrice`, `tradePrice`, `gstRate`, `moq`, `dimensions`, `specs` (map), `imageUrl`, `sourceUrl` (`buildmore.in/p/...`), `inStock`, `isActive`, `updatedAt`.
6. `tasks/{taskId}` — `projectId`, `builderId`, `title`, `description`, `assigneeUid`, `assigneeName`, `priority` (`low` | `medium` | `high` | `urgent`), `status` (`todo` | `in_progress` | `review` | `done`), `dueDate`, `createdBy`, `createdAt`, `updatedAt`.
7. `documents/{docId}` — `projectId`, `builderId`, `folder` (`drawings` | `invoices` | `estimates` | `photos` | `contracts` | `other`), `fileName`, `mimeType`, `sizeBytes`, `storagePath`, `visibility` (`builder_team` | `managers_only`), `uploadedBy`, `aiSummary`, `createdAt`.
8. `notifications/{notificationId}` — `recipientUid`, `builderId`, `type` (`quotation` | `order` | `delivery` | `project` | `kyc` | `announcement`), `title`, `body`, `link`, `isRead`, `createdAt`.
9. `activityLogs/{logId}` — `builderId`, `projectId`, `actorUid`, `actorName`, `action`, `entityType`, `entityId`, `metadata`, `createdAt` (append-only).
10. `aiThreads/{threadId}` & subcollection `messages/{messageId}` — `builderId`, `projectId`, `userUid`, `title`, `role` (`user` | `assistant`), `content`, `structuredPayload`, `createdAt`.

### 3.2 Historical SQL migration artifacts

The `supabase/migrations/` and `supabase/seed/` directories are retained for
historical reference and are not part of the current application runtime.
Current quotation, order, expense, and requirement records use Firestore.

---

## 4. Backend API Documentation (Firebase Cloud Functions v2)

Base URL: `https://<region>-<project-id>.cloudfunctions.net/api` (all endpoints require `Authorization: Bearer <Firebase_ID_Token>` unless noted, plus App Check token in production).

| Method & Path | Role Required | Purpose |
| :--- | :--- | :--- |
| `GET /health` | Public | Health check & version info |
| `POST /auth/sync-profile` | Authenticated | Creates/updates user profile & assigns custom JWT claims (`role`, `builder_id`) |
| `POST /builders/kyc` | `builder_owner` | Validates GSTIN/PAN format and submits KYC for admin review |
| `POST /team/invite` | `builder_owner`, `project_manager` | Invites team member, creates `projectMembers` record & emails invite |
| `POST /quotations/calculate` | Builder team | Server-side recalculation of quote taxes (CGST/SGST), discounts, transport, and totals |
| `POST /quotations/:id/convert-to-order` | `builder_owner`, `project_manager` | Transactional conversion of approved quote into PostgreSQL `orders` + `order_items` + `invoices` |
| `POST /ai/chat` | Verified Builder / Team | Rate-limited AI Builder Assistant grounded in live catalog + project context |
| `POST /ai/calculate-materials` | Authenticated | Deterministic quantity calculators (tiles, flooring, paint, cement, steel) + AI commentary |
| `POST /ai/analyze-document` | Project Member (`canUploadDocs` / read) | Extracts summary & BOQ items from permitted project document |
| `POST /admin/builders/:id/verify` | `buildmore_staff`, `super_admin` | Approves/rejects builder KYC, updates Firebase custom claims, sends notification & email |
| `POST /admin/catalog/import` | `buildmore_staff`, `super_admin` | Bulk imports/updates catalog SKUs in Firestore & syncs to Supabase |
| `PATCH /admin/orders/:id/status` | `buildmore_staff`, `super_admin` | Updates order/delivery/payment status & triggers builder notification |

---

## 5. Project Folder Structure

```text
builder-panel/
├── docs/                                # Architecture, setup, API, testing & deployment guides
├── firebase/                            # firestore.rules, storage.rules, firestore.indexes.json, firebase.json
├── functions/                           # Firebase Cloud Functions v2 (TypeScript)
│   └── src/
│       ├── api/                         # Express/Hono REST router + auth/rate-limit middleware
│       ├── ai/                          # OpenAI integration, catalog RAG, deterministic calculators
│       ├── triggers/                    # Auth & notification triggers
│       └── utils/                       # Validation, Firebase admin, PDF/email helpers
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── ui/                          # Shadcn UI primitives
│   │   ├── charts/                      # Recharts wrappers
│   │   ├── layout/                      # AppShell, Sidebar, Topbar, AdminSidebar
│   │   └── shared/                      # DataTable, EmptyState, FileUploader, StatusBadge
│   ├── contexts/                        # AuthContext, ThemeContext, NotificationContext
│   ├── features/
│   │   ├── auth/                        # Login, Register, ForgotPassword, VerifyEmail, Onboarding
│   │   ├── dashboard/                   # Builder KPIs, monthly spend & progress charts
│   │   ├── profile/                     # Builder Profile, GST/PAN KYC & document upload
│   │   ├── projects/                    # Project CRUD, site details, progress, photos
│   │   ├── materials/                   # Catalog browser, comparison, BOQ requirement lists
│   │   ├── quotations/                  # Quote builder, GST/discount/transport calc, PDF export
│   │   ├── orders/                      # Order placement, delivery tracking, invoices, cancellations
│   │   ├── expenses/                    # Budget vs actual, expense ledger, CSV/PDF export
│   │   ├── team/                        # Members, RBAC permissions, task board, activity logs
│   │   ├── documents/                   # Project Document Vault with folder & permission controls
│   │   ├── notifications/               # In-app notification center & preferences
│   │   ├── ai/                          # AI Chat, Quantity Calculator, Budget Estimator, Doc Analyzer
│   │   └── admin/                       # Separate Admin Panel (KYC, Catalog, Quotes, Orders, Audits)
│   ├── hooks/
│   ├── lib/                             # firebase.ts, queryClient.ts, apiClient.ts
│   ├── pages/
│   ├── routes/                          # ProtectedRoute, RoleGuard, AppRouter
│   ├── services/                        # Typed Firestore & Cloud Function service modules
│   ├── types/                           # Shared domain TypeScript interfaces & DB types
│   └── utils/                           # Deterministic calculators, currency/GST formatters, validators
├── tests/                               # Vitest unit/integration tests + security rule tests
├── .env.example
├── package.json
└── vite.config.ts
```

---

## 6. Development Milestones

1. **Milestone 1 (Phase 1–2):** Website analysis, requirements, architecture, schema & roadmap *(Current)*.
2. **Milestone 2 (Phase 3):** Vite + React + TypeScript + Tailwind + Shadcn UI scaffold, BuildMore design tokens (light/dark `#FF7518` + `Plus Jakarta Sans`), layout shell & navigation.
3. **Milestone 3 (Phase 4):** Firebase SDK setup, Auth flows, Firestore & Storage Security Rules, indexes, and Cloud Functions v2 skeleton.
4. **Milestone 4 (Phase 5):** Supabase PostgreSQL SQL migrations (14 tables), indexes, Third-Party Firebase JWT configuration, strict RLS policies, and event-driven sync functions.
5. **Milestone 5 (Phase 6):** AI Builder Assistant (Cloud Functions + OpenAI), deterministic material quantity calculators, catalog-grounded recommendations, budget estimator, and document analyzer.
6. **Milestone 6 (Phase 7):** End-to-end frontend + backend integration for all 11 Builder modules (Dashboard, Profile/KYC, Projects, Materials/Comparison, Quotations + PDF, Orders + Invoices, Budget & Expenses, Team & Tasks, Documents, Notifications, AI Assistant).
7. **Milestone 7 (Phase 8):** Separate Admin Panel (`/admin`) with backend-enforced admin authorization, KYC approval, catalog management, quote pricing, order dispatch, analytics, and audit logs.
8. **Milestone 8 (Phase 9–12):** Security hardening, performance optimization, unit/integration/security tests, deployment scripts & production readiness checklist.

---

## 7. Dependencies, Integrations & Technical Risks

| Risk / Dependency | Impact | Mitigation |
| :--- | :--- | :--- |
| **No direct write access to `buildmore.in` live DB (`buildmore-2aba3`)** | Cannot read/write live consumer orders directly | Isolated Firebase/Supabase projects + Catalog CSV/JSON importer & public catalog adapter; zero impact on `www.buildmore.in`. |
| **Firebase JWT ↔ Supabase RLS mismatch** | Unauthorized or failed PG queries if claims aren't configured | Explicit Supabase Third-Party Firebase Auth setup guide + `sync-profile` Cloud Function setting custom claims + automated integration test script. |
| **AI arithmetic hallucinations in quantity/budget math** | Wrong cement/tile/cost estimates erode builder trust | All numerical quantities and GST/totals use **deterministic TypeScript calculators**; AI only explains, formats, and recommends catalog items. |
| **Dual-database drift (Firestore vs PostgreSQL)** | Stale `builder` or `project` references | Clear source-of-truth boundary + idempotent Cloud Function sync with `sync_events` ledger and retry handling. |
| **Sensitive KYC documents (PAN/GST/invoices)** | Data leakage across builders | Private Firebase Storage paths scoped by `builderId` + strict Firestore/Storage Rules + Supabase RLS `EXISTS` checks. |
