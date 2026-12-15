# Phase 1: Existing Website Analysis & Requirements — BuildMore (`https://www.buildmore.in/`)

> **Inspection Method:** Read-only inspection of publicly served assets (`index.html`, `robots.txt`, `sitemap.xml`, `site.webmanifest`, public CSS stylesheet, and public SPA route definitions) on `https://www.buildmore.in/`. No production systems were modified, and no authenticated or private endpoints were accessed.

---

## 1. Executive Summary & Current Business Model

**BuildMore** (`https://www.buildmore.in/`) is a hyperlocal B2C/trade construction, civil, and interior material supply platform operating in **Bengaluru, Karnataka, India** (`geo.region: IN-KA`, `12.9716, 77.5946`).

- **Value Proposition:** Direct-to-site construction material delivery across Bengaluru with trade pricing, bulk discounts, and pay-on-delivery options (UPI / Cash on Delivery). The web manifest states *"Construction materials delivered across Bangalore in 60 minutes"* (rapid & standard site delivery backed by local fulfillment hubs/dark stores).
- **Target Audience:** Individual homeowners building or renovating properties, contractors, builders, interior professionals, and local masons (*mestris*).
- **Contact & Support Channels:** Email (`hellobuildmore@gmail.com`) and WhatsApp (`wa.me/`).

---

## 2. Existing Website Structure, Navigation & Pages

### 2.1 Public Storefront Routes (Observed in SPA & `sitemap.xml`)
| Route | Purpose |
| :--- | :--- |
| `/`, `/home` | Homepage with category shortcuts, featured products, and promotional banners |
| `/categories` | Category directory across 6 primary verticals and 23 category/subcategory paths |
| `/brands`, `/b/:brandSlug` | Brand & series directory (~64 brand/collection pages) |
| `/c/:categorySlug`, `/c/:categorySlug/:subcategorySlug` | Filtered category & subcategory product listings |
| `/p/:slug` (aliases `/product/:slug`, `/products/:slug`) | Product Detail Page (PDP) with pricing, specs, and add-to-cart |
| `/search` | Product search (`SearchAction` schema `/search?q={search_term_string}`) |
| `/calculator`, `/calculator?tab=tiles` | Built-in construction material & tile estimator |
| `/paint-quotes/track` | Paint quote tracking page |
| `/account`, `/account#wallet`, `/account?tab=wishlist`, `/wishlist` | Customer profile, wallet, order history, and saved wishlist |
| `/price-lists`, `/knowledge-hub` | Reference price lists and construction guides |
| `/about`, `/contact`, `/faq` | Company info, contact form, and FAQs |
| `/refund-policy`, `/privacy-policy`, `/terms`, `/shipping-policy` | Legal and delivery policy pages |

> `robots.txt` disallows crawling of `/search`, `/cart`, `/checkout`, `/account`, and `/admin`.

### 2.2 Product Catalog Scope (Observed in `sitemap.xml`)
The live catalog contains **1,230 product URLs** (`/p/:slug`) organized across **6 top-level categories** and **17 subcategories**:

1. **Plumbing** (`/c/Plumbing`)
   - `cpvc-pipes-overhead-tanks`
2. **Civil & Interiors** (`/c/civil & interiors`)
   - `plywood`, `cement`, `adhesive`, `hardware-door-locks`, `aac-blocks`
3. **Electrical** (`/c/electrical`)
   - `lights & Wires`
4. **Paints** (`/c/paints-0361`)
   - `paints`
5. **Sanitary Ware** (`/c/sanitary ware`)
   - `western-commode`, `smart-kitchen-sink-and-faucet`, `shower-panels`, `diverters`, `table-top-and-wash-basin`, `shower-drains`
6. **Tiles** (`/c/tiles`)
   - `moroccan`, `2-4-600mm-1200mm`, `4-6-1200-1800mm`

**Major Brands Listed (`/b/:brandSlug`):** UltraTech, Adani ACC, Birla / Birla White, Dalmia, Ramco, JSW, Asian Paints, Ashirvad, Finolex, Polycab, Havells, Legrand, Anchor, GM, Great White, Philips, Wipro, CenturyPly, Greenply, Virgo, Saket, Pidilite / Fevicol, Dr. Fixit, Roff, Hettich, Hafele, Blum, Ebco, Ruhe, Magicrete, Khidki, Kyzen.

---

## 3. Branding, Typography & Design System (Observed in CSS & HTML)

To ensure seamless brand continuity between `www.buildmore.in` and `builder.buildmore.in`, the Builder Panel will adopt BuildMore's exact visual tokens while upgrading layout density for B2B SaaS workflows:

- **Typography:** `'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (weights `400`, `600`, `700`).
- **Primary Brand Accent (Construction Orange):**
  - `--brand`: `#FF7518`
  - `--brand-dark`: `#CC5A10` (dark mode `#E56209`)
  - `--brand-hover`: `#FF8533`
  - `--brand-soft`: `#FFF3E8` (dark mode `rgba(255, 117, 24, 0.16)`)
  - `--brand-line`: `#FFD0A8` (dark mode `rgba(255, 117, 24, 0.32)`)
  - `--brand-ink`: `#B3500E` (dark mode `#FF9A4A`)
- **Light Mode Surfaces & Text:**
  - `--surface`: `#FFFFFF`, `--surface-2`: `#F7F8FA`, `--ink`: `#10151C`, `--text`: `#1C232C`, `--muted`: `#6B7684`, `--line`: `#E6E9EE`, `--danger`: `#E23744`
- **Dark Mode Surfaces & Text (`data-theme="dark"`):**
  - `--surface`: `#0F141A`, `--surface-2`: `#161D26`, `--elevated`: `#1A222C`, `--inverse-bg`: `#080C11`, `--ink`: `#F3F6FA`, `--text`: `#E4EAF2`, `--muted`: `#8E9BAB`, `--line`: `#232B36`, `--danger`: `#FF5C68`
- **Logo & Radius:** `B_orange.png` mark paired with `--logo-bg: #101418`; radii `8px` (`--radius-sm`), `14px` (`--radius`), `20px` (`--radius-lg`).

---

## 4. Current Technology Stack & Integration Boundary

### Observed Storefront Stack
- **Frontend:** React + Vite SPA, CSS custom properties with light/dark theme toggle (`buildmore.theme` in `localStorage`).
- **Hosting / CDN:** Hostinger (`hpanel` / `hcdn`).
- **Backend Services:** Firebase (`firebase-core`, `firebase-firestore`, `firebase-storage`, `identitytoolkit.googleapis.com` for Email/Password, Phone OTP, and Google Sign-In) + custom analytics tracker (`tracking-crm-li4b.vercel.app`).

### Verification of Integration Assumptions
> **Important Constraint:** The live storefront's Firestore project (`buildmore-2aba3`) and Hostinger backend have no publicly documented B2B REST APIs or write permissions. We **must not** assume direct database access to the live consumer storefront or alter `www.buildmore.in`.

**Integration Strategy:**
1. **Isolated Production Backend:** Deploy the Builder Panel (`builder.buildmore.in`) on its own dedicated Firebase project + Supabase PostgreSQL instance so zero risk is introduced to `www.buildmore.in`.
2. **Catalog Adapter & Sync Pipeline:**
   - Seed and sync the Builder Panel catalog using BuildMore's real product categories, brands, and SKUs via an Admin Catalog Importer (CSV/JSON bulk import) and a Read-Only Public Sitemap/Product Feed Adapter (`CatalogSyncService`).
   - Provide a clean REST/Webhook integration interface so BuildMore's internal engineering team can optionally bridge orders, inventory, or SSO tokens with `www.buildmore.in` later without code rewrites.

---

## 5. Gap Analysis: Missing Functionality for Builders

| Area | Existing Consumer Storefront (`buildmore.in`) | Missing B2B Builder Panel Capability |
| :--- | :--- | :--- |
| **Account & KYC** | Basic consumer account, wallet, wishlist | Business registration, GSTIN/PAN verification, trade tiering, company documents, approval workflow |
| **Multi-Project Management** | Single cart / address book | Multiple concurrent construction sites, timelines, budgets, progress %, site photos, drawings |
| **Material Requirements (BOQ)** | Flat shopping cart | Project-wise BOQ / material requirement lists, dimensions, specs, product comparison, bulk RFQ |
| **Quotation Engine** | Paint quote tracking only | Multi-item itemized quotes with GST/taxes, trade discounts, transport charges, PDF generation & sharing |
| **Orders & Logistics** | Consumer checkout & order history | Project-linked bulk orders, site delivery tracking, partial deliveries, GST invoices, cancellations |
| **Budget & Expense Control** | Not available | Material + Labour + Transport + Misc expenses, estimated vs. actual variance, CSV/PDF reports |
| **Team & Site Collaboration** | Single-user account | Role-based team invites (Project Manager, Site Engineer, Accountant, Viewer), task assignment, activity logs |
| **Document Vault** | Not available | Foldered CAD/PDF drawings, structural plans, invoices, estimates with project-level permissions |
| **AI Construction Assistant** | Static calculator only | Catalog-grounded AI advisor, deterministic quantity calculators, document extraction/summarization, chat |
| **Admin Operations** | Internal/disallowed `/admin` | Dedicated BuildMore Admin Console for builder KYC approval, catalog CRUD, quote pricing, order fulfillment & audits |

---

## 6. Functional, Technical & Integration Requirements

### 6.1 Functional Requirements (FR)
- **FR-01 Auth & Onboarding:** Email/Password, Google OAuth, Phone OTP (optional/configurable), forgot password, email verification, and multi-step Builder Profile & KYC submission (GSTIN, PAN, business docs, logo).
- **FR-02 Role-Based Access Control (RBAC):** Distinct roles — `super_admin`, `buildmore_staff`, `builder_owner`, `project_manager`, `site_engineer`, `accountant`, `viewer`.
- **FR-03 Dashboard & Analytics:** KPI cards (projects by status, requirements, orders, pending quotes, total spend), monthly spending bar/area charts, project progress gauges, and real-time activity feed powered by Supabase SQL aggregations.
- **FR-04 Project Management:** Full CRUD + archiving, site location, project type (Residential, Commercial, Interior, Renovation, Industrial), budget, start/target dates, progress tracking, team assignment, photos, and documents.
- **FR-05 Material Catalog & Requirements:** Browse/search/filter all BuildMore categories + extended builder categories (Tiles, Sanitaryware, Bathroom Fittings, Kitchen Products, Electrical, Plumbing, Paints, Cement, Steel, Doors, Windows, Other), side-by-side product comparison (up to 4 items), quantity & dimension entry, saved material lists, and 1-click "Convert to Quotation Request".
- **FR-06 Quotation Management:** Build multi-item quotations, compute line totals, GST (e.g. 5%/12%/18%/28%), trade discounts, transport charges, generate/download branded PDF quotes, share links, and track status (`draft` → `submitted` → `priced_by_admin` → `approved` → `converted_to_order` / `rejected`).
- **FR-07 Order & Invoice Management:** Convert approved quotes or material lists into orders, track delivery milestones (`placed` → `confirmed` → `dispatched` → `in_transit` → `delivered` / `cancelled`), view GST invoices, track payment status (`unpaid`, `partial`, `paid`, `cod`).
- **FR-08 Budget & Expense Tracker:** Record expenses across Material, Labour, Transportation, and Other; visualize Estimated vs. Actual spend and budget utilization %; export CSV/PDF reports.
- **FR-09 Team & Task Management:** Invite team members by email/role, assign to specific projects, create & track tasks (`todo`, `in_progress`, `review`, `done`), and record immutable activity logs.
- **FR-10 Document Vault:** Upload images, PDFs, drawings, invoices, and estimates (validated MIME types & max file size) with project-scoped permissions.
- **FR-11 Notifications:** Real-time in-app notification center + transactional email triggers for quote updates, order/delivery milestones, KYC status, and admin announcements.
- **FR-12 AI Builder Assistant:** Project-aware chatbot with conversation history, catalog-grounded material recommender, deterministic quantity calculators (tiles, flooring, paint, cement, steel), approximate budget estimator with explicit assumption prompts, and permission-checked document summarizer/BOQ extractor.
- **FR-13 BuildMore Admin Panel:** Separate `/admin` portal for builder KYC verification/approval, catalog & category CRUD, cross-builder quotation pricing, order dispatch/payment updates, platform analytics, permission management, and audit logs.

### 6.2 Technical & Non-Functional Requirements (NFR)
- **Frontend:** React 19 + TypeScript (strict mode), Vite, Tailwind CSS + Shadcn UI primitives, TanStack Query v5, React Router v7, React Hook Form + Zod, Recharts, `jspdf` / `@react-pdf/renderer` (or HTML print-to-PDF) for PDF quotations/reports.
- **Backend:** Firebase (Auth, Firestore, Storage, Cloud Functions v2 TypeScript, App Check) + Supabase (PostgreSQL, Row Level Security, Third-Party Firebase JWT Auth).
- **AI:** Server-side only via Cloud Functions calling OpenAI API (`gpt-4o-mini` / `gpt-4o`) or configurable LLM adapter, with rate limiting, prompt grounding, and zero client-side API key exposure.
- **Security:** Strict Firestore & Storage Security Rules, Supabase RLS on every table, Zod validation on client & server, MIME/size checks on uploads, audit logging, CORS allowlisting.
- **Performance:** Route-based `React.lazy()` code splitting, paginated queries, indexed Firestore & PostgreSQL tables, TanStack Query caching, responsive mobile-first layouts.
