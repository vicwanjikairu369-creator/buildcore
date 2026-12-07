# BuildCore Solutions — Technical Architecture

> **Your Vision. Our Expertise. One Solution.**
> *Connecting Expertise. Building Possibilities.*

| Field | Value |
|---|---|
| Document | `docs/ARCHITECTURE.md` |
| Version | 1.0 |
| Status | Design document. **Nothing described here has been built yet.** |
| Depends on | `docs/PROJECT_OVERVIEW.md` (v1.0) |
| Related (to be created) | `DATABASE.md`, `DESIGN_SYSTEM.md`, `API.md`, `SECURITY.md`, `DEVELOPMENT_LOG.md` |

---

## 0. How to Read This Document

### 0.1 Status Vocabulary

Same as `PROJECT_OVERVIEW.md`: **Planned**, **In development**, **Implemented**, **Pending**. Every component here is **Planned** until `DEVELOPMENT_LOG.md` says otherwise.

### 0.2 Verification Flags

Items marked **[VERIFY]** depend on third-party documentation that changes. Before implementing, read the provider's *current* official documentation. Do not rely on memory, older tutorials or this document for endpoint URLs, parameters, pricing, quotas, or version-specific behaviour. Section 17.2 lists every flagged item.

### 0.3 Alignment with `PROJECT_OVERVIEW.md`

| Overview requirement | Where it is addressed here |
|---|---|
| Eight divisions | Section 6 |
| Roles, one account with multiple roles | Section 5 |
| DISCOVER / CONNECT / SOLVE / GROW | Section 2.3 |
| BuildCore Intelligence on Meta Llama, never invents data | Section 7 |
| Multilingual, 6 initial languages, RTL, reviewed translations for critical content | Section 8 |
| Verification before "verified" badges | Section 9 |
| Verified payments, never simulated | Section 11 |
| Regulated work by qualified professionals | Sections 5.6, 9, 15.9 |
| Phases 0–11 | Section 20 |
| Strict palette, no purple/violet/lavender/lilac | Section 2.6 |

---

## 1. Architectural Principles

| # | Principle | Consequence |
|---|---|---|
| 1 | **Modular monolith first** | One deployable Next.js application, internally split into feature modules with clear boundaries. No microservices at the start. |
| 2 | **Server by default** | Server Components fetch data. Client Components only where browser interactivity is needed. |
| 3 | **Authorization at the data layer** | Every sensitive read/write is checked on the server **and** in PostgreSQL (Row Level Security). Hidden buttons are never security. |
| 4 | **Secrets stay server-side** | Service-role keys, payment credentials, AI keys and webhook secrets never reach the browser. |
| 5 | **Truthful system state** | No simulated payments, registrations, quotations or bookings. Unfinished features show an honest **Pending** state. |
| 6 | **Built for slow connections** | Small payloads, server rendering, streaming, image/video optimisation, pagination, forms that survive flaky networks. |
| 7 | **One account, many roles** | Roles are data (rows), not account types. Permissions derive from roles plus resource ownership. |
| 8 | **Money in exact units** | Amounts stored as integers in minor units with a currency code. Never floating point. |
| 9 | **Auditability** | Verification decisions, payments, role changes and admin actions are recorded in an append-only audit trail. |
| 10 | **Simple before sophisticated** | Folders and abstractions are introduced only when a feature needs them. |
| 11 | **Boundaries enable later extraction** | Modules talk through defined interfaces, so a module can be extracted later if evidence justifies it. |

---

## 2. Overall System Architecture

### 2.1 Context Diagram

```
                         ┌──────────────────────────────────────────┐
   Visitors, customers,  │              BROWSER / MOBILE WEB        │
   professionals,        │  Server-rendered HTML + small client JS  │
   suppliers, students,  └───────────────────┬──────────────────────┘
   admins                                    │ HTTPS
                                             ▼
                              ┌──────────────────────────────┐
                              │   Vercel (edge network/CDN)  │
                              └──────────────┬───────────────┘
                                             │
                    ┌────────────────────────▼────────────────────────┐
                    │          BUILDCORE NEXT.JS APPLICATION           │
                    │              (modular monolith)                  │
                    │                                                  │
                    │  Routes (app/)   Server Components   Actions     │
                    │  Route Handlers (webhooks only)                  │
                    │                                                  │
                    │  features/  business modules (domain logic)      │
                    │  lib/       adapters to external services        │
                    └───┬─────────┬─────────┬─────────┬─────────┬──────┘
                        │         │         │         │         │
              ┌─────────▼──┐ ┌────▼─────┐ ┌─▼──────┐ ┌▼───────┐ ┌▼─────────────┐
              │  Supabase  │ │Cloudinary│ │ Daraja │ │ Llama  │ │ Email / SMS /│
              │ PostgreSQL │ │ images & │ │ M-Pesa │ │hosted  │ │ WhatsApp     │
              │ Auth       │ │ video    │ │        │ │inference│ │ providers    │
              │ Storage    │ └──────────┘ └────────┘ └────────┘ └──────────────┘
              │ Realtime   │
              └────────────┘
                    ▲
        Sentry (errors) · Analytics · GitHub (code, CI) · Maps provider
```

### 2.2 Components and Responsibilities

| Component | Responsibility | Status |
|---|---|---|
| Next.js application (App Router) | Pages, server logic, server actions, webhooks | Planned |
| Supabase PostgreSQL | System of record, Row Level Security, full-text search, vector search (pgvector **[VERIFY]**) | Planned |
| Supabase Auth | Registration, login, sessions, email verification, password reset | Planned |
| Supabase Storage | **Private** files: credentials, contracts, invoices, supplier documents | Planned |
| Supabase Realtime | Selective: live messaging and notification counters only | Planned |
| Cloudinary | **Public** images and video delivery, transformations | Planned |
| Daraja (Safaricom) | M-Pesa payments | Planned **[VERIFY]** |
| Hosted Llama inference provider | Language model for BuildCore Intelligence | Planned **[VERIFY]** |
| Email / SMS / WhatsApp providers | Notification delivery | Planned **[VERIFY]** |
| Maps provider (Google Maps or Mapbox) | Location display and search | Planned **[VERIFY]** |
| Vercel | Hosting, preview deployments, scheduled jobs | Planned **[VERIFY]** |
| GitHub | Source control, pull requests, CI | Planned |
| Sentry | Error and performance monitoring | Planned |

### 2.3 DISCOVER / CONNECT / SOLVE / GROW → Technical Capabilities

| Experience | Primary technical capabilities |
|---|---|
| **DISCOVER** | Universal search (Postgres full-text + filters, later semantic), SEO-friendly server-rendered listings, localized routes, map views, Stories |
| **CONNECT** | Enquiries, conversations, notifications, professional profiles, connections |
| **SOLVE** | Quotations, projects, milestones, documents, payments, order/enquiry management |
| **GROW** | Academy (courses, progress, certificates), portfolios, mentorship, supplier/professional growth tools |

### 2.4 Request Lifecycle (Typical Page)

1. Browser requests a page.
2. Vercel edge serves cached content if allowed, else routes to the Next.js server.
3. A Server Component calls a feature module (e.g. `features/professionals`).
4. The module queries Supabase **as the signed-in user** (so Row Level Security applies).
5. HTML is streamed to the browser; slow sections show skeletons rather than blocking.
6. Only interactive islands (forms, filters, chat) ship client-side JavaScript.

### 2.5 Mutation Lifecycle (Typical Form Submit)

1. Client Component form calls a **Server Action**.
2. Server validates input (schema validation).
3. Server verifies the session and the user's **permission for this specific resource**.
4. Server calls a feature module, which writes to Supabase (RLS enforced again).
5. Module records an audit/event entry where required.
6. Action returns a typed result: success, validation errors, permission denied, or server error.
7. UI shows the matching success / error / permission-denied state.

### 2.6 Design Constraint (Applies to All Architecture Tooling)

The palette is strictly **#FFFFFF, #171717, #0866FF, #F2F4F7, #65676B, #16A36A, #E6A23C**. Purple, violet, lavender and lilac are prohibited everywhere, including:

- Application UI, charts, emails, PDFs (invoices, certificates), error pages
- **Third-party defaults**: component libraries, chart libraries, diagram tools, Sentry/analytics embeds, email templates and map styles often ship with purple-leaning default themes. Every such default must be overridden with the palette before use.
- Documentation diagrams (this document uses plain-text diagrams for that reason).

---

## 3. Frontend Architecture

### 3.1 Technology

| Concern | Choice | Notes |
|---|---|---|
| Framework | Next.js, **App Router** | Verify the current stable version and its breaking changes before installing **[VERIFY]**. Use mutually compatible versions of Next.js, React and Node. |
| Language | TypeScript, `strict: true` | No implicit `any`. |
| Styling | Tailwind CSS | Theme restricted to the approved palette via design tokens. |
| Data fetching | Server Components + feature modules | No client-side fetching by default. |
| Mutations | Server Actions | Route Handlers reserved for webhooks and external callers. |
| Forms | Native forms enhanced progressively | Must work with slow networks; show pending state. |

### 3.2 Server vs Client Components

| Use a **Server Component** (default) for | Use a **Client Component** only for |
|---|---|
| Pages, layouts, lists, detail views | Interactive filters, search-as-you-type |
| Reading data, SEO content | Chat UI, realtime subscriptions |
| Anything needing secrets or database access | Media players, maps, file-upload widgets |
| Static or cacheable content | Language/theme switchers, menus, dialogs |

Rule: a Client Component must never import server-only modules (database clients, secrets). Server-only modules are marked as such and guarded so an accidental client import fails at build time **[VERIFY: current mechanism]**.

### 3.3 Route Organisation

Route groups separate concerns without affecting URLs:

| Group | Purpose | Access |
|---|---|---|
| `(public)` | Marketing, directories, listings, courses, stories | Everyone |
| `(auth)` | Login, signup, forgot-password, verify | Visitors |
| `dashboard/` | Role-aware user area | Signed-in users |
| `admin/` | Platform management | Admin roles only |
| `api/` | Webhooks and select integration endpoints | Machine callers |

> **Decision D-1 (needs your approval):** Your master prompt's target structure shows routes without a language segment. For multilingual support, a locale segment (`app/[locale]/...`) is far cheaper to introduce on day one than to retrofit across hundreds of routes in Phase 9. This document **recommends nesting the groups under `[locale]` from the start** (see Sections 8 and 19). Content can ship in English only at first.

### 3.4 Layout Strategy

- **Root layout:** language/direction attributes, fonts, global styles, error boundary.
- **Public layout:** premium navigation, footer, language selector.
- **Dashboard layout:** role-aware sidebar, built from the user's roles.
- **Admin layout:** separate shell; every admin page re-checks permission server-side.

### 3.5 State Management

- Prefer **URL state** (search params) for filters, sorting and pagination, so pages are shareable, cacheable and work without JavaScript.
- Prefer **server state** over client stores.
- Local component state for UI-only concerns.
- No global client state library until a concrete need appears.

### 3.6 Performance for Slow Connections

| Technique | Detail |
|---|---|
| Server rendering and streaming | Meaningful HTML first; skeletons for slow parts |
| Minimal client JavaScript | Client islands only |
| Image optimisation | Responsive sizes, modern formats via Cloudinary, lazy loading, dimensions reserved to avoid layout shift |
| Video discipline | Background hero video is compressed, muted, looped, lazy-started, **with a static poster fallback**, reduced-motion support and a lighter mobile alternative. It must never block first paint. |
| Pagination | Cursor or page-based; never load unbounded lists |
| Caching | CDN caching for public pages; revalidation strategy per content type |
| Data-saver awareness | Respect the browser's data-saver preference where available **[VERIFY]**; allow a user-chosen "low data" mode that disables autoplay and reduces image quality |
| Resilient forms | Preserve entered values after failure; clear retry; idempotency keys for payments and submissions |
| Bundle budgets | Set and monitor JavaScript size budgets per route in CI |
| Fonts | Limited font files, `font-display` swapping, subset for scripts needed (including Arabic and others) |

### 3.7 Accessibility and Interaction

- Keyboard navigation and visible focus states
- Accessible labels, errors and live regions
- Reduced-motion support; animation only where purposeful
- Colour contrast checked against the approved palette (e.g. medium grey `#65676B` on white must be verified for text use)
- Loading, error, empty, success and permission-denied states for every data view

---

## 4. Backend Architecture

### 4.1 Layering

```
  Route / Page / Server Action        ← thin: parse, validate, call module, render
            │
            ▼
  features/<module>/                  ← business rules, workflows, permissions
     ├─ service      (use cases)
     ├─ repository   (data access via Supabase)
     ├─ schemas      (validation)
     └─ types
            │
            ▼
  lib/                                ← adapters: supabase, cloudinary, payments,
                                         email, ai, security, validation, utils
            │
            ▼
  External services / PostgreSQL
```

Rules:

- Pages and actions contain **no business logic**. They call feature modules.
- Feature modules never import from each other's internals. They use the other module's exported interface.
- `lib/` adapters hide vendor specifics so a provider (e.g. SMS, Llama host, card gateway) can be swapped.
- Dependencies point downward only. `lib/` never imports from `features/`.

### 4.2 Module Boundary Rules

| Rule | Reason |
|---|---|
| Each module exposes a small public API | Prevents tangled coupling |
| Cross-module needs go through exported functions or database views | Enables later extraction |
| Shared types live in `types/`; shared utilities in `lib/utils/` | Avoids duplication |
| No circular dependencies | Enforced by lint rules **[VERIFY tooling]** |

### 4.3 Supabase Clients: Three Distinct Roles

| Client | Runs where | Privilege | Use |
|---|---|---|---|
| Browser client | Browser | Anonymous key + user session, bound by RLS | Realtime subscriptions, limited reads |
| Server client | Server (per request) | User session, bound by RLS | Default for all user-initiated reads/writes |
| Admin (service-role) client | Server only, isolated module | **Bypasses RLS** | Narrow, audited operations only: webhooks, background jobs, verification processing |

The admin client:

- Lives in one isolated module, never imported by Client Components.
- Is used only where bypassing RLS is genuinely required.
- Always performs an explicit authorization check **before** use.
- Is never used "for convenience" to avoid writing a proper policy.

### 4.4 Background Work

Some tasks must not run inside a user request: sending notifications, processing webhooks, generating embeddings, sending reminders, reconciling payments, expiring credentials.

Approach (simple first):

1. **Outbox tables** record work to be done (e.g. `notification_outbox`, `embedding_jobs`).
2. **Scheduled jobs** (Vercel Cron or Supabase scheduled functions **[VERIFY]**) pick up pending rows in small batches.
3. Jobs are **idempotent** and record attempts, failures and next retry time.
4. A dedicated queue service is considered only if volume demands it.

### 4.5 Error Handling Conventions

- Expected failures (validation, permission, not found) return typed results, not thrown exceptions.
- Unexpected failures are logged to Sentry with context but without personal data or secrets.
- Users see a safe, translated message and a reference ID.
- `error.tsx` and `not-found.tsx` provide branded fallbacks.

---

## 5. Authentication and Multi-Role Authorization

### 5.1 Authentication

| Aspect | Design |
|---|---|
| Provider | Supabase Auth **[VERIFY current features and limits]** |
| Methods (initial) | Email + password with email verification; password reset |
| Methods (later, optional) | Phone/OTP, social login; decide per market after review |
| Sessions | Secure, HTTP-only cookies managed by the official Supabase SSR integration **[VERIFY current package and pattern]** |
| Session checks | Performed on the server for every protected request using the verified user lookup, not a client-supplied claim |
| Sensitive actions | Re-authentication or step-up for admin actions, payment-method changes and role escalations |
| Abuse protection | Rate limiting, lockouts and bot protection on login, signup and reset **[VERIFY provider features]** |

**Middleware is a convenience, not the security boundary.** It may redirect unauthenticated users for a better experience, but **every** page, action and policy performs its own check.

### 5.2 Roles (From `PROJECT_OVERVIEW.md`)

`visitor` (implicit, no row), `customer`, `professional`, `contractor`, `supplier`, `property_owner`, `agent`, `student`, `trainer`, `administrator` (subdivided, see 5.5).

### 5.3 Multi-Role Model

```
 auth.users ──1:1── profiles ──1:N── user_roles ──N:1── roles
                        │
                        ├──1:N── professional_profiles   (if professional/contractor)
                        ├──1:N── supplier_profiles       (if supplier)
                        ├──1:N── agent_profiles          (if agent)
                        └──1:N── student/trainer records (Academy)
```

| Table | Purpose | Key columns (indicative) |
|---|---|---|
| `profiles` | Public/basic user data | `id` (= auth user id), `display_name`, `preferred_language`, `country`, `created_at` |
| `roles` | Catalogue of roles | `key`, `description`, `requires_verification` |
| `user_roles` | Which user holds which role | `user_id`, `role_key`, `status` (pending / active / suspended / revoked), `granted_by`, `granted_at`, `verification_id` |

Key behaviours:

- Registering creates a `customer` role by default.
- Other roles are **requested**, then granted through the defined process (self-service for low-risk roles like `student`; **verification required** for `professional`, `contractor`, `supplier`, `agent`; admin-only for `trainer` and `administrator`).
- Holding a role row with status `pending` grants **no** privileges of that role.
- A user may hold any combination (e.g. customer + professional + trainer).

### 5.4 Authorization Model

Authorization combines **three checks**:

| Check | Question | Example |
|---|---|---|
| **Role** | Does the user hold an *active* role for this capability? | Must hold active `supplier` to manage products |
| **Ownership / membership** | Is this *their* resource or one they're a member of? | Only the supplier org's members edit that catalogue |
| **State** | Is the resource in a state where this action is allowed? | Cannot edit a quotation after acceptance |

### 5.5 Administrator Sub-Roles

Administration is not one all-powerful role. Granular admin roles (least privilege):

| Admin role | Scope |
|---|---|
| `admin_super` | Role management, system settings; very few people; step-up authentication |
| `admin_verifier` | Review credentials and supplier documents |
| `admin_content` | Stories, services, Academy content, media moderation |
| `admin_marketplace` | Suppliers, properties, listings moderation |
| `admin_finance` | Payments, reconciliation, refunds (view/approve) |
| `admin_support` | User assistance with restricted, logged access to user data |
| `admin_security` | Audit logs, security events |

### 5.6 Where Authorization Is Enforced

| Layer | Mechanism | Purpose |
|---|---|---|
| Database | Row Level Security policies using helper functions (e.g. "does this user hold active role X") | Authoritative control, last line of defence |
| Server | Permission functions in `lib/security/` and feature services | Business rules, friendly errors |
| Route | Layout/page-level check | Prevents rendering protected pages |
| UI | Hide/show controls | **Convenience only** |

Role information in session tokens (custom claims) may be used to speed up checks, but is treated as a **cache**: sensitive decisions confirm against the database **[VERIFY: current Supabase custom-claims mechanism]**.

### 5.7 Regulated Professional Rule

Professional-specific capabilities (e.g. appearing as a "verified structural engineer") require a verification record of the correct type. The platform checks **verification status and category**, not just the role label (see Section 9).

---

## 6. Architecture of the Eight Divisions

### 6.1 Shared Foundation (All Divisions)

Divisions are **feature modules on a shared platform**, not separate apps.

| Shared capability | Module |
|---|---|
| Accounts, roles, profiles | `features/auth` |
| Search | `features/search` (introduced when needed; initially inside each module) |
| Quotations / enquiries | `features/quotations` |
| Projects | `features/projects` |
| Messaging, notifications | `features/messaging`, `features/notifications` |
| Payments | `features/payments` |
| Media | `lib/cloudinary` + `features/stories` |
| Translations | `features/internationalization` |
| Intelligence | `features/intelligence` |

### 6.2 Division-by-Division

| # | Division | Module(s) | Key entities | Key flows | Notes |
|---|---|---|---|---|---|
| 1 | Engineering, Architecture and Consultancy | `features/engineering` | `services`, `service_categories`, `service_requests` | Browse services → enquiry → matched to verified professionals → quotation → project | Regulated work routed only to professionals with matching verified credentials |
| 2 | Construction and Project Management | `features/construction`, `features/projects` | `projects`, `milestones`, `project_documents`, `progress_reports`, `boq_documents` | Project creation → contractor selection → milestones → reporting → handover | BOQ initially as uploaded/structured documents; structured BOQ tooling later |
| 3 | BuildCore Supply | `features/suppliers` | `supplier_profiles`, `products`, `product_categories`, `quote_requests`, `delivery_enquiries`, `equipment_listings` | Browse/search → quote request → supplier response → comparison → order/enquiry management | **Enquiry-led first**; no shopping cart until payments (Phase 6) are proven |
| 4 | BuildCore Properties | `features/properties` | `properties`, `property_media`, `property_enquiries`, `agent_profiles`, `tenancies`, `maintenance_requests` | List → moderate → publish → enquire → (later) manage | Agency/conveyancing only via authorised professionals |
| 5 | Legal and Contract Consultancy | `features/legal` (introduced with Phase 2 service pages) | Uses `services`, `service_requests`; legal practitioners via `professional_profiles` | Enquiry → matched to qualified legal practitioner | Platform shows no AI-generated legal advice; only connects and coordinates |
| 6 | BuildCore Digital Solutions | `features/digital-solutions` | Uses `services`, `service_requests`, `projects` | Service enquiry → quotation → project delivery | BuildCore as direct provider; same quotation/project engine |
| 7 | BuildCore Academy | `features/academy` | `courses`, `modules`, `lessons`, `enrolments`, `progress`, `assessments`, `certificates` | Browse → enrol (pay if paid) → learn → assess → certificate | See Section 12 |
| 8 | EngiConnect | `features/professionals` | `professional_profiles`, `companies`, `credentials`, `portfolio_items`, `reviews`, `connections` | Profile → verification → discovery → client enquiry | See Section 9 |

### 6.3 One Engine, Many Uses

To keep the monolith simple, divisions **reuse** engines:

| Engine | Reused by |
|---|---|
| Enquiry/quotation engine | Divisions 1, 2, 3, 4, 5, 6 |
| Project engine | Divisions 1, 2, 5, 6 (and property maintenance) |
| Listing engine (create → moderate → publish → enquire) | Divisions 3, 4, 8 |
| Content/media engine | Stories, Academy, properties, portfolios |
| Verification engine | Professionals, suppliers, agents, trainers |

### 6.4 Cross-Division Linking

A single `project` can reference: a property, professionals, suppliers' quotes, legal documents and Academy resources — through foreign keys and link tables, so the ecosystem feels connected rather than siloed.

---

## 7. Database Architecture and Relationships

> Detailed schemas, constraints and policies belong in `DATABASE.md` and `supabase/migrations/`. This section defines the **shape**.

### 7.1 Conventions

| Convention | Rule |
|---|---|
| Primary keys | UUIDs |
| Timestamps | `created_at`, `updated_at` (UTC) on all tables |
| Soft delete | `deleted_at` where history must be retained (listings, profiles); hard delete only where law/retention rules require |
| Money | Integer minor units + ISO currency code |
| Status fields | Constrained enumerations with documented state machines |
| Ownership | Every owned row carries an owner/organisation reference to enable RLS |
| Naming | `snake_case`, plural table names |
| Migrations | Versioned SQL migrations in `supabase/migrations/`, reviewed in pull requests, never edited after being applied |
| Row Level Security | **Enabled on every table in exposed schemas**; default deny |

### 7.2 Domain Map

```
 IDENTITY            PEOPLE & ORGS          MARKETPLACES           WORK
 auth.users          professional_profiles  products               service_requests
 profiles            companies              suppliers              quotations
 roles               credentials            properties             projects
 user_roles          verifications          listings (shared)      milestones
 audit_logs          portfolio_items        enquiries              documents
                     agent_profiles
 LEARNING            COMMERCE               COMMUNICATION          CONTENT & AI
 courses             payments               conversations          stories
 modules/lessons     payment_events         messages               media_assets
 enrolments          invoices               notifications          translations
 assessments         refunds                notification_outbox    knowledge_documents
 certificates        ledger_entries         notification_prefs     knowledge_chunks
                                                                    ai_conversations
```

### 7.3 Core Relationships

```
 profiles 1──N user_roles N──1 roles
 profiles 1──N professional_profiles 1──N credentials 1──N verifications
 companies 1──N company_members N──1 profiles          (organisation membership)
 suppliers(companies) 1──N products N──1 product_categories
 properties N──1 profiles(owner)   properties N──1 agent_profiles (optional)
 service_requests 1──N quotations N──1 (professional | supplier | company)
 quotations 1──0..1 projects 1──N milestones 1──N payments
 conversations N──1 context(project | quotation | enquiry)  1──N messages
 courses 1──N modules 1──N lessons ;  profiles N──M courses via enrolments
 enrolments 1──N progress ;  enrolments 1──0..1 certificates
 stories N──M media_assets ;  any content N──M translations
```

### 7.4 Organisations (Companies)

Suppliers, contractors and firms are often **organisations with several staff**. A `companies` table and `company_members` (with a member role such as owner, manager, editor) allow staff to manage a catalogue or profile without sharing a password. RLS checks membership, not just individual ownership.

### 7.5 Key Table Groups (Indicative)

| Group | Tables | Notes |
|---|---|---|
| Identity | `profiles`, `roles`, `user_roles`, `audit_logs` | Section 5 |
| Professionals | `professional_profiles`, `credentials`, `verifications`, `portfolio_items`, `reviews`, `connections`, `service_areas` | Section 9 |
| Organisations | `companies`, `company_members`, `company_documents` | Suppliers, contractors, firms |
| Catalogue | `service_categories`, `services`, `product_categories`, `products`, `equipment_listings` | Public, moderated |
| Property | `properties`, `property_media`, `property_enquiries`, `tenancies`, `maintenance_requests` | Section 11 |
| Work | `service_requests`, `quotations`, `quotation_items`, `projects`, `milestones`, `project_members`, `project_documents`, `progress_reports` | Section 10 |
| Commerce | `payments`, `payment_events`, `invoices`, `refunds`, `ledger_entries` | Section 11 |
| Academy | `courses`, `modules`, `lessons`, `enrolments`, `lesson_progress`, `assessments`, `assessment_attempts`, `certificates`, `mentorships` | Section 12 |
| Comms | `conversations`, `conversation_members`, `messages`, `notifications`, `notification_outbox`, `notification_preferences` | Section 10 |
| Content | `stories`, `media_assets`, `content_translations` | Sections 8 and 13 |
| Intelligence | `knowledge_documents`, `knowledge_chunks`, `embedding_jobs`, `ai_conversations`, `ai_messages`, `ai_feedback` | Section 14 |
| Platform | `reports` (user-submitted), `moderation_actions`, `feature_flags`, `webhook_events` | Section 16 |

### 7.6 Row Level Security Patterns

| Pattern | Example application |
|---|---|
| **Public read, owner write** | Published professional profiles, products, stories |
| **Owner only** | Drafts, personal settings, saved items |
| **Participant only** | Conversations, quotations, projects (visible to members only) |
| **Role-gated** | Admin tables restricted to specific admin roles |
| **State-gated** | Public can read only `published` listings; edits blocked after certain states |
| **Server-only write** | Payments, verifications, audit logs: written by trusted server code, never directly by user sessions |

All policies are **tested** (Section 17).

### 7.7 Search

| Stage | Approach |
|---|---|
| Phase 2–5 | PostgreSQL full-text search with language configuration, trigram matching for typos **[VERIFY extensions available]**, structured filters |
| Later | Semantic search via embeddings for BuildCore Intelligence and "What can we help you achieve?" |
| Much later | Dedicated search service only if measured need appears |

Search always applies visibility rules (e.g. unverified/hidden/unpublished items are excluded by policy, not by the UI).

---

## 8. Multilingual Architecture

### 8.1 Goals

- Initial: English, Kiswahili, French, Arabic, Portuguese, Spanish.
- Over time: more than 15 languages, prioritising African languages, then those listed in `PROJECT_OVERVIEW.md` §9.2.
- Right-to-left support from the start.
- Reviewed translations for critical technical, legal and safety content.

### 8.2 Three Kinds of Translatable Content

| Type | Examples | Storage | Workflow |
|---|---|---|---|
| **Interface text** | Buttons, labels, errors, navigation | Translation dictionaries (files in repo, split by namespace) | Developers add keys; translators fill files; missing keys fall back |
| **Editorial/database content** | Service descriptions, Stories, course text, product categories | `content_translations` (entity, field, locale, text, status) | Admin workflow with translation status |
| **User-generated content** | Listings, profiles, reviews, messages | Stored in author's language; optional machine translation shown **clearly labelled** | Never silently altered |

### 8.3 Translation Status and Quality

| Status | Meaning | Allowed for |
|---|---|---|
| `draft` | Incomplete | Not shown publicly |
| `machine` | Machine-translated | Non-critical content only, labelled as machine-translated |
| `reviewed` | Checked by a competent human | All content |
| `approved_critical` | Reviewed by a qualified person (e.g. an engineer or lawyer) | Required for technical, legal and safety content |

Rule: **critical content is never published in a language without a `reviewed`/`approved_critical` translation.** If missing, the user sees the original-language version with a clear notice.

### 8.4 Routing and Detection

| Aspect | Design |
|---|---|
| URL structure | `/{locale}/...` (e.g. `/en/...`, `/sw/...`) using standard language codes **[VERIFY codes for each language]** |
| Detection order | Saved user preference → URL → browser `Accept-Language` → default (English) |
| Persistence | Stored in `profiles.preferred_language`; cookie for visitors |
| SEO | Language alternates per page and canonical URLs |
| Fallback chain | Requested locale → related locale (where sensible) → English |
| Locale-aware formatting | Dates, numbers, currency and units via standard internationalisation APIs |

Locale detection is implemented in Next.js request interception (formerly "middleware"); **[VERIFY current naming and behaviour in the chosen Next.js version]**.

### 8.5 Right-to-Left Support

- Set `dir` and `lang` on the root element per locale.
- Use **logical CSS properties** (start/end rather than left/right) in Tailwind from the first component, so RTL works without rewriting.
- Mirror directional icons; keep numbers, code and some brand elements correctly oriented.
- Test with Arabic early, not at the end.

### 8.6 Fonts and Scripts

Some planned languages use non-Latin scripts (Arabic, Amharic, Chinese, Japanese, Korean, Hindi, Russian and others). Plan per-script font stacks with subsetting to protect performance on slow connections. Fonts must be properly licensed.

### 8.7 Multilingual Search and AI

| Area | Approach |
|---|---|
| Search | Per-language full-text configuration where supported; fallback to trigram/simple matching; multilingual embeddings later |
| AI | Llama conversations in the user's language where model quality permits; quality evaluated per language; honest disclosure when quality is lower **[VERIFY model language support]** |

### 8.8 Engineering Rule from Day One

Even while English-only: **no user-visible text hard-coded inside components.** Text goes through the translation function. This is the only way multilingual support stays affordable.

---

## 9. Professional Verification and Supplier Onboarding

### 9.1 Principles

- "Verified" is a **claim BuildCore makes**; it must be earned and recorded.
- BuildCore shows **what** was verified and **when** (e.g. "Registration checked on [date]"), not a vague badge.
- Verification is category-specific (an engineer, a quantity surveyor, a supplier and an agent each have different evidence).
- Decisions are made by authorised admins and recorded in the audit log.

### 9.2 Verification State Machine

```
   draft ──submit──► submitted ──pickup──► in_review
                                              │
                    ┌────────────┬────────────┼─────────────┐
                    ▼            ▼            ▼             ▼
                verified   needs_info     rejected     (escalated)
                    │            │
                    │            └──resubmit──► submitted
                    ▼
            expired / suspended / revoked
```

| State | Meaning | Public effect |
|---|---|---|
| `draft` | User preparing | None |
| `submitted` | Awaiting review | "Verification pending" (no badge) |
| `in_review` | Reviewer working | Same |
| `needs_info` | Reviewer requests more evidence | Same |
| `verified` | Evidence confirmed | Verified badge **with scope and date** |
| `rejected` | Not accepted (reason recorded) | No badge |
| `expired` | Credential validity lapsed | Badge removed automatically |
| `suspended` / `revoked` | Admin action (e.g. complaint, fraud) | Badge removed, profile may be hidden |

### 9.3 Professional Verification

| Step | Detail |
|---|---|
| 1. Select category | Engineer, architect, quantity surveyor, surveyor, contractor, legal practitioner, technician, etc. |
| 2. Provide evidence | Registration/licence number and issuing body, ID, qualifications, company registration (if firm), insurance where relevant |
| 3. Secure upload | Files go to **private** Storage, not public URLs |
| 4. Review | `admin_verifier` checks documents against the relevant registry or body (manual at first; **no assumption that an automated registry API exists** **[VERIFY availability per body]**) |
| 5. Decision | Verified / needs info / rejected, with recorded reasoning |
| 6. Ongoing | Expiry dates tracked; reminders; automatic badge removal on expiry; re-verification workflow; complaint handling |

Exact registration bodies and requirements are determined with local counsel and the professional bodies themselves (see `PROJECT_OVERVIEW.md` §11.1). The architecture stores **issuer, number, scope, validity dates and evidence**, so it adapts to each jurisdiction.

### 9.4 Matching Rule for Regulated Work

When a service request is for regulated work, the system offers it **only** to providers with an active verification of an appropriate category and jurisdiction. This is enforced in server logic and database policy, not the interface.

### 9.5 Supplier Onboarding

| Stage | Detail |
|---|---|
| Account | User requests the `supplier` role |
| Business profile | Company details, contacts, service areas, categories |
| Documents | Business registration, tax and licence documents as required **[to confirm with counsel]** |
| Review | `admin_marketplace`/`admin_verifier` approves, rejects or requests more |
| Catalogue | Products added in `draft`; optionally moderated before `published` |
| Ongoing | Document expiry tracking, complaint handling, suspension controls |

Suppliers may publish **unverified** profiles only if the product decision allows it; if so, they carry no verified badge and may have restricted features. This is an open product decision.

### 9.6 Reviews and Reputation

- Reviews require a **genuine interaction** (e.g. a completed project or accepted quotation) recorded in the system.
- One review per interaction; edits tracked; professional replies allowed.
- Abuse reporting and moderation workflow.
- No fabricated reviews; no purchased placement disguised as ranking.

---

## 10. Quotations, Projects, Messaging and Notifications

### 10.1 Quotation Flow

```
 service_request ──► (targeted or open) ──► quotation(s) ──► comparison
      │                                         │
   draft/open                      draft→sent→viewed→accepted | declined | expired | withdrawn
                                                │
                                         accepted quotation ──► project (optional)
```

| Concept | Design |
|---|---|
| `service_requests` | Customer's need: category, description, location, budget range (optional), files, language |
| `quotations` | Provider's offer: items, amounts (minor units + currency), validity period, terms, attachments |
| `quotation_items` | Line items; sums validated server-side |
| Versioning | A sent quotation is immutable; revisions create a new version |
| Acceptance | Records who accepted, when, and the exact version accepted |
| Disclaimers | Platform wording must clarify who the contracting parties are and that BuildCore's role is as defined by the final business/legal model **[to confirm with counsel]** |

### 10.2 Supplier Quote Requests (Division 3)

Same engine, specialised: item list, quantities, delivery location, required date; multiple suppliers may respond; the buyer compares like-for-like. "Price comparison" shows **only real quotes** or catalogue prices that suppliers have actually entered.

### 10.3 Project Management

| Entity | Purpose |
|---|---|
| `projects` | Container: parties, scope, status, linked quotation/property |
| `project_members` | Who participates and in what capacity (client, lead professional, contractor, supplier, reviewer) |
| `milestones` | Stages with dates, amounts (if payment-linked), acceptance state |
| `project_documents` | Versioned files in **private** storage |
| `progress_reports` | Dated updates, photos, issues |
| `project_events` | Timeline of changes (audit-friendly) |

Project status: `planning → active → on_hold → completed | cancelled`, with transitions validated server-side.

Visibility: only members (plus authorised admin roles with logged access) can view a project.

### 10.4 Messaging

| Aspect | Design |
|---|---|
| Model | `conversations` linked to a **context** (enquiry, quotation, project, property enquiry, Academy mentorship) with `conversation_members` and `messages` |
| Delivery | Messages saved first (source of truth), then pushed via **Supabase Realtime** to subscribed participants **[VERIFY limits and authorisation model for Realtime]** |
| Offline/slow network | Messages load by pagination; realtime is an enhancement, not required |
| Attachments | Private storage with validated types and sizes |
| Safety | Report message/user; moderation tools; rate limits; link and file checks |
| Privacy | RLS: members only; admin access is exceptional, justified and logged |
| Retention | Defined retention policy; deletion according to law and policy |

Realtime is used **selectively** (conversations, notification counters), not for whole-app live data.

### 10.5 Notifications

| Channel | Provider (to be selected) | Use |
|---|---|---|
| In-app | Database + Realtime | All events; always available |
| Email | Email provider **[VERIFY]** | Account, quotation, project, payment, verification events |
| SMS | SMS provider **[VERIFY]** | Time-critical and OTP-style messages; cost-controlled |
| WhatsApp | WhatsApp Business Platform **[VERIFY policy, templates, opt-in and conversation-pricing rules]** | Opt-in only; template-based business messages |

Architecture (outbox pattern):

1. A domain event occurs (e.g. quotation accepted).
2. The module writes `notifications` (in-app) and rows in `notification_outbox` per channel the user allows.
3. A scheduled worker sends outbox rows, records provider message IDs, delivery status and failures, and retries safely.
4. Templates are localised per language and carry the approved palette (no purple).
5. `notification_preferences` lets users choose channels and categories; legally required notices are respected.

Rule: **no notification is claimed as "sent" unless the provider accepted it**, and delivery status is stored.

---

## 11. Payment Architecture (Including M-Pesa)

### 11.1 Principles

- Payment success is determined **only** by verified provider confirmation, **never** by the browser.
- Every payment attempt has a unique ID and an idempotency key.
- All provider events are stored raw and processed once.
- Ledger entries are append-only; corrections are new entries, not edits.
- Finance admin actions (refunds, adjustments) need elevated permission and are audited.
- BuildCore does **not** hold client funds or run escrow-style flows unless the legal and licensing position has been confirmed (see `PROJECT_OVERVIEW.md` §11.3).

### 11.2 Data Model (Indicative)

| Table | Purpose |
|---|---|
| `payments` | One row per payment intent: payer, payee/purpose, amount (minor units), currency, method, status, linked entity (order, milestone, enrolment, invoice), idempotency key |
| `payment_events` | Raw provider callbacks/queries, with receipt, hash and processing status |
| `ledger_entries` | Immutable accounting entries |
| `invoices` | Invoice numbers, line items, tax data **[to confirm with accountant/counsel]** |
| `refunds` | Requests, approvals, provider results |
| `webhook_events` | All inbound webhook payloads, with dedupe keys |

Payment status machine:

```
 created → pending → succeeded
              │  └──► failed | cancelled | timed_out
              └──► reconciling → succeeded | failed        (when result is unclear)
 succeeded → refund_pending → refunded | partially_refunded
```

### 11.3 M-Pesa via Safaricom Daraja

> **[VERIFY]** All details below describe the *intended pattern*. Endpoint URLs, authentication, required fields, callback behaviour, IP ranges, transaction types, account/shortcode requirements, go-live process, limits and fees must be confirmed in the **current official Daraja documentation** and with Safaricom before any code is written. Do not assume older endpoints or tutorials remain valid.

Intended customer-initiated payment pattern (STK-push-style prompt):

```
 1. Customer chooses to pay        → server creates `payments` row (status: created)
 2. Server calls Daraja            → request includes our unique reference
 3. Daraja prompts customer phone  → status: pending
 4. Customer approves/declines on phone
 5. Daraja calls our callback URL  → raw payload stored in `payment_events`
 6. Server validates + dedupes     → matches by provider reference
 7. Server confirms outcome        → (and, if unclear, queries transaction status)
 8. Payment → succeeded/failed     → ledger entry, receipt, notifications
 9. Browser polls our server only  → never trusts client-reported success
```

Safeguards:

| Risk | Control |
|---|---|
| Fake/forged callbacks | Hard-to-guess callback path, strict payload validation, source verification where the provider supports it **[VERIFY what Daraja offers]**, and **confirm via provider transaction-status query** before marking success |
| Duplicate callbacks | Dedupe on provider IDs; idempotent processing |
| Lost callbacks | Scheduled reconciliation job queries provider for payments stuck in `pending` |
| Amount mismatch | Compare callback amount with expected amount; mismatches flagged for finance review |
| Phone number errors | Normalise and validate; show masked number for confirmation |
| Timeouts | Honest "waiting for confirmation" UI; no false success |
| Secrets | Consumer key/secret, passkey and certificates only in server environment variables |
| Environments | Separate sandbox and production credentials; never mix |
| Reconciliation | Daily comparison of provider statements with `payments`/`ledger_entries` |

Other M-Pesa flows (business payouts to suppliers/professionals, reversals, statements) are **not assumed** and are separate decisions requiring documentation review and approvals.

### 11.4 Card and International Payments

- A card gateway is added when international customers require it (Phase 11 or earlier if needed).
- Gateway selection is an **open decision** (availability in target countries, fees, settlement, compliance).
- The payment adapter interface in `lib/payments/` is provider-neutral so Daraja and a card gateway share the same `payments` model.
- Card details never touch BuildCore servers; use the gateway's hosted fields/checkout to reduce compliance scope **[VERIFY chosen provider's model]**.

### 11.5 Payment-Linked Features

| Feature | Payment link |
|---|---|
| Academy course | `enrolments` activated only after verified payment |
| Project milestone | Optional payment per milestone |
| Supplier order | Later phase; only after enquiry flow is proven |
| Subscriptions / featured listings | Billing records plus entitlements, with clear "promoted" labelling |

---

## 12. BuildCore Academy Architecture

### 12.1 Content Model

```
 courses 1──N modules 1──N lessons 1──N lesson_resources
    │                         │
    │                         └── lesson_progress (per student)
    ├── assessments 1──N questions ;  assessment_attempts (per student)
    ├── cohorts / sessions (for physical and hybrid)
    └── certificates (per completed enrolment)
```

### 12.2 Delivery Modes

| Mode | Design |
|---|---|
| Online | Lessons (video, text, files), progress tracking, assessments |
| Physical | Sessions with venue, date, capacity, attendance |
| Hybrid | Combination of the above under one enrolment |

### 12.3 Roles and Dashboards

| Role | Key capabilities |
|---|---|
| Student | Browse, enrol, learn, take assessments, track progress, download certificates, message mentors |
| Trainer | Create/edit own courses (draft → review → published), view students, grade, issue feedback |
| Admin (`admin_content`) | Review and approve courses, manage catalogue |

### 12.4 Access Control

- Course content is visible to a student only with an **active enrolment** (policy-enforced).
- Video and files use **signed, expiring URLs**.
- Free preview lessons can be flagged public.
- Trainer edits only their own courses (or assigned co-trainers).

### 12.5 Video for Lessons

| Option | Use |
|---|---|
| Cloudinary video | Initial, for short lessons if limits and pricing are acceptable **[VERIFY]** |
| Mux | Considered when adaptive streaming, analytics and access control justify it, as stated in the master prompt **[VERIFY pricing/features]** |

Slow-connection design: adaptive bitrate where available, downloadable resources, text transcripts, low-data mode.

### 12.6 Assessments and Certificates

- Assessments graded automatically (objective) or by trainers (practical).
- Attempt records are immutable once submitted.
- **Certificates** include: certificate ID, student name, course, completion date, issuer and a **public verification page** (by certificate ID).
- Certificate text states the **real recognition status** (e.g. "Course completion certificate issued by BuildCore Academy"). It **must not** imply accreditation or professional registration that does not exist. Wording is managed centrally and approved before launch.
- Certificate PDFs use the approved palette only.

---

## 13. Media, Video and BuildCore Stories Architecture

### 13.1 Storage Split

| Content | Where | Why |
|---|---|---|
| Public images/videos (marketing, Stories, listings, portfolios) | **Cloudinary** | Optimisation, transformations, CDN |
| Private documents (credentials, contracts, invoices, project files, supplier documents) | **Supabase Storage (private buckets)** | Access control by RLS and signed URLs |
| Database | References only (`media_assets` stores provider ID, type, size, alt text, owner, status) | Single source of references |

### 13.2 Upload Flow (All User Uploads)

1. User requests upload → server checks permission and **intended purpose** (e.g. property photo, credential).
2. Server issues a **signed, time-limited upload authorisation** (public media to Cloudinary; private files to Supabase Storage) **[VERIFY current signing mechanisms]**.
3. Client uploads directly to the storage provider (keeps large files off the app server).
4. Server records the asset in `media_assets` with status `pending`.
5. Validation: file type (by content, not just extension), size limits, image dimensions, malware scanning where available **[VERIFY options]**.
6. Moderation where required (public listings, stories).
7. Status becomes `approved`; only then is it publicly displayed.

### 13.3 Image Strategy

- Responsive images with width variants, modern formats and lazy loading.
- Alt text required for public images (accessibility and SEO), translatable.
- Property and portfolio images: ordering, cover image, optional watermark.
- Image metadata (e.g. location EXIF) is stripped from user-uploaded public images unless the user opts in, protecting privacy.

### 13.4 Homepage Introductory Video

From `PROJECT_OVERVIEW.md`/master prompt requirements:

| Requirement | Architecture |
|---|---|
| Professionally selected, **properly licensed** footage showing architecture, engineering, infrastructure, construction and technology | Licence records stored with the asset |
| Compressed, smooth loop | Short loop, delivered via Cloudinary in efficient formats |
| Muted by default | `muted`, no autoplay audio |
| Static fallback | Poster image always present; shown while video loads or if it fails |
| Reduced motion | If the user prefers reduced motion, show the poster only |
| Mobile alternative | Smaller/lighter video or poster only on mobile and data-saver mode |
| No performance penalty | Video loads after critical content; never blocks first paint; measured in performance budgets |

### 13.5 BuildCore Stories

Stories are editorial content: project stories, professional spotlights, industry insight, Academy success stories.

| Aspect | Design |
|---|---|
| Model | `stories` (title, slug, body, status, author, published_at, category), linked to `media_assets`, translations via `content_translations` |
| Authoring | Admin (`admin_content`) editor in `admin/`; later, approved contributors |
| Workflow | draft → in_review → approved → published → archived |
| Truthfulness rule | A Story about a project, client, result or quote **requires documented permission and factual accuracy**. No invented projects, testimonials or statistics. |
| Rendering | Server-rendered, cached, with revalidation on publish |
| Linking | Stories can link to services, professionals, projects, courses (only to existing entities) |

---

## 14. BuildCore Intelligence Architecture (Meta Llama)

### 14.1 Purpose and Constraints

BuildCore Intelligence is an assistant for discovery, information and guidance across the ecosystem. It **must use Meta Llama models** via a configurable hosted inference provider. **OpenAI models are not used.**

Hard constraints (from `PROJECT_OVERVIEW.md` §8.4):

- Never invent professionals, qualifications, prices, properties, projects, availability or completed transactions.
- Never impersonate regulated professionals or give authoritative engineering, legal or financial decisions.
- Never expose private data to unauthorised users.
- Disclose that the user is talking to AI.

### 14.2 High-Level Architecture

```
  User question (any supported language)
        │
        ▼
 ┌─────────────────┐   1. Authenticate, identify roles, rate-limit
 │  Chat endpoint  │   2. Input safety checks (abuse, prompt-injection patterns)
 │ (server-side)   │
 └────────┬────────┘
          ▼
 ┌─────────────────┐   3. Intent routing: general info | search/discovery |
 │  Orchestrator   │      account-specific | out-of-scope/regulated
 └───┬─────────┬───┘
     │         │
     ▼         ▼
 ┌────────┐ ┌──────────────────────┐
 │Retrieval│ │ Structured lookups   │   4. Retrieve ONLY what this user may see
 │(vector +│ │ (read-only queries   │      (RLS-respecting queries as the user)
 │keyword) │ │ via feature modules) │
 └───┬────┘ └──────────┬───────────┘
     └────────┬────────┘
              ▼
 ┌──────────────────────┐   5. Build prompt: system rules + retrieved facts +
 │  Prompt assembly     │      conversation (trimmed) + language instruction
 └──────────┬───────────┘
            ▼
 ┌──────────────────────┐   6. Call Llama via provider adapter
 │ Llama inference      │      (lib/ai/provider interface)
 │ (hosted, configurable)│
 └──────────┬───────────┘
            ▼
 ┌──────────────────────┐   7. Output safety/grounding checks; add source
 │  Response guard      │      references; refuse/redirect when needed
 └──────────┬───────────┘
            ▼
  Stream to user · log (privacy-aware) · collect feedback
```

### 14.3 Provider Abstraction

`lib/ai/` defines a provider-neutral interface; adapters implement it for a chosen host. Reasons:

- The hosting provider can change (cost, region, availability) without rewriting features.
- Different Llama model sizes can be configured per task (small for classification, larger for answers).
- Configuration (model name, provider, limits) is environment/config driven.

Decisions to make **[VERIFY]**: provider selection, model versions and their **licence terms and acceptable-use conditions**, supported languages, context length, latency from Africa, streaming support, pricing, data-retention and privacy terms of the provider.

### 14.4 Retrieval-Augmented Generation (RAG)

**Knowledge sources**

| Source | Examples | Visibility |
|---|---|---|
| Verified BuildCore content | Services, FAQs, process guides, policies, Academy public info | Public |
| Public catalogue records | Published professionals, suppliers, properties, courses | Public (published only) |
| Authorised user records | The user's own projects, quotations, enrolments | That user only |
| Admin-approved knowledge | Curated technical explainers, reviewed translations | Public |

**Ingestion pipeline**

1. Source content marked as AI-eligible (explicit flag; default **off**).
2. Content normalised, split into chunks with metadata: source, language, visibility, owner, version, `valid_until`.
3. Embeddings generated by a chosen embedding model (see below) via `embedding_jobs`.
4. Stored in `knowledge_chunks` with a vector column (pgvector **[VERIFY]**).
5. Re-indexed when the source changes; unpublished or deleted source content is removed from the index.

**Embedding model:** must be selected deliberately (multilingual quality, hosting, licence). It is **not** assumed to be an OpenAI model. Open-weight multilingual embedding models available through the same or another provider are candidates **[VERIFY]**. Open decision.

**Retrieval**

- Hybrid: vector similarity + keyword search.
- **Permission filter applied in the database query**, not after retrieval. Private chunks are only returned when the query runs in the context of the owning user.
- Language-aware: prefer same-language content; fall back across languages with translation noted.
- Top-k with relevance thresholds; if nothing relevant is found, the assistant says it doesn't have verified information.

### 14.5 Grounding Rules in Prompts and Code

| Rule | Mechanism |
|---|---|
| Answer from retrieved facts only for BuildCore-specific claims | System prompt + response guard |
| Never fabricate entities | Entity names, prices and availability may appear only if present in retrieved records |
| Cite sources | Responses include links to the actual BuildCore pages/records used |
| Admit uncertainty | "I don't have verified information on that" is an acceptable answer |
| Prices/availability | Shown only from live records with their date/time; otherwise redirect to the quotation flow |
| Regulated topics | Provide general educational information with a clear note and direction to a verified professional; no definitive structural, legal, or financial determinations |

### 14.6 Tool Use (Read-Only First)

The assistant may call **read-only** tools implemented in feature modules (e.g. search published professionals, look up the user's own quotation status). Rules:

- Tools execute **as the signed-in user** (RLS applies).
- No tool performs payments, accepts quotations, changes roles, or deletes data at launch.
- Any future write-capable tool requires explicit user confirmation in the UI and an audit record.

### 14.7 Safety and Abuse Defences

| Threat | Control |
|---|---|
| Prompt injection via user input or retrieved content | Treat retrieved text as data, not instructions; delimiters; instruction hierarchy; ignore embedded instructions; output checks |
| Data leakage between users | DB-level filters, per-user retrieval context, no shared conversation memory across users, tests that try cross-user extraction |
| Cost abuse | Per-user and per-IP rate limits, token budgets, max conversation length |
| Harmful content | Moderation/safety classification **[VERIFY: Llama-based safety tooling availability]**, refusal templates |
| Over-reliance | Persistent AI disclosure; prompts steer users to professionals for regulated decisions |
| Privacy | Redact personal data in logs; retention limits; user can delete AI conversations |

### 14.8 Evaluation and Monitoring

- A **test set** of questions covering: normal use, each language, regulated-topic boundaries, fabricated-entity traps ("Tell me about engineer X" where X doesn't exist), permission traps, prompt-injection attempts.
- Run before each model/prompt change; failures block release.
- Monitor: refusal rates, "no verified information" rates, user feedback (`ai_feedback`), latency, cost.
- Human review loop for reported bad answers.

### 14.9 Rollout

Phase 10. Launch is staged: internal testing → limited beta → general availability. Until released, no UI implies the assistant exists (Section 1, principle 5).

---

## 15. Security, Privacy and Data Protection

> Detailed controls belong in `SECURITY.md`. This section defines the architecture-level requirements.

### 15.1 Threat Themes

| Theme | Primary mitigations |
|---|---|
| Broken access control | RLS on all tables, server checks, tests, least-privilege admin roles |
| Credential/session attacks | Secure cookies, rate limits, verification, step-up for sensitive actions |
| Injection (SQL/XSS/etc.) | Parameterised queries via the Supabase client, schema validation, output encoding, strict Content Security Policy |
| CSRF | Framework protections for actions, same-site cookies, origin checks on custom endpoints **[VERIFY]** |
| File upload abuse | Server-authorised signed uploads, type/size/content checks, private buckets, scanning |
| Webhook forgery | Verification, dedupe, source checks, provider confirmation for payments |
| Secret exposure | Server-only env vars, secret scanning in CI, no secrets in client bundles or repo |
| Payment fraud | Provider-confirmed success only, reconciliation, amount checks, audit |
| AI misuse and leakage | Section 14.7 |
| Insider risk | Granular admin roles, audit logs, logged data access, step-up auth |
| Supply chain | Pinned versions, dependency review, automated vulnerability alerts, minimal dependencies |

### 15.2 Data Classification

| Class | Examples | Handling |
|---|---|---|
| Public | Published profiles, listings, stories | Cacheable |
| Internal | Admin notes, moderation decisions | Admin roles only |
| Personal | Names, emails, phone numbers, addresses | RLS, minimised, access logged for admins |
| Sensitive | ID documents, credentials, payment records, private messages, contracts | Private storage, encrypted at rest (provider-managed), restricted access, short-lived signed URLs, audit |
| Secrets | API keys, service-role key, webhook secrets | Environment variables on server only; rotation plan |

### 15.3 Row Level Security Rules

1. RLS enabled on every table in exposed schemas; default deny.
2. Policies written per table, per operation (select / insert / update / delete).
3. Helper functions (e.g. "holds active role", "is project member", "is company member") keep policies readable and consistent **[VERIFY performance guidance for helper functions in policies]**.
4. Service-role access is isolated (Section 4.3).
5. Every policy has an automated test proving both **allowed** and **denied** cases (Section 17).
6. Policy changes go through migrations and review.

### 15.4 Application Security Controls

- **Validation:** schema-based validation on every action and route handler input; server is authoritative.
- **Output safety:** escape user content; sanitise any rich text; no raw HTML from users.
- **Headers:** Content Security Policy, HSTS, frame protections, referrer policy, permissions policy **[VERIFY configuration for Next.js/Vercel and third-party scripts]**.
- **Rate limiting:** login, signup, reset, enquiry forms, messaging, search, AI chat, uploads.
- **Spam and bot control:** challenge on public forms where needed.
- **Error hygiene:** no stack traces or internals returned to users.

### 15.5 Audit Logging

The current schema adds `admin_audit_events` through the admin dashboard
foundation migration. Administrator sessions may read these events; direct
authenticated-client writes are intentionally denied so users cannot forge
audit entries. The application does not yet have a trusted writer for this
table, so it must not be treated as a complete audit trail.

Professional credential decisions are separately recorded in
`credential_reviews` and are shown as platform activity. A trusted
server-side writer or database trigger is still required to record other
administrative operations before role changes, admin data access, payments,
moderation, or settings changes can be claimed as audited. Sensitive data and
secrets must not be copied into audit metadata.

### 15.6 Privacy by Design

| Principle | Implementation |
|---|---|
| Data minimisation | Collect only what each feature needs |
| Purpose limitation | Data used only for the stated purpose; AI knowledge ingestion is opt-in per content type |
| Consent | Consent records for marketing, WhatsApp opt-in, cookies/analytics where required |
| User rights | Self-service or supported processes for access, correction, export and deletion, as required by applicable law |
| Retention | Retention schedule per data class; automated deletion/anonymisation jobs |
| Transparency | Plain-language privacy notice and terms (reviewed by counsel) |
| Location of data | Hosting region choices documented (see Section 18) |

Compliance targets are **Kenyan data-protection law and the laws of markets served**; the specific obligations (registration, DPO, cross-border transfer rules, breach notification) are confirmed with qualified counsel **[VERIFY]**.

### 15.7 Backups and Recovery

See Section 17.6.

### 15.8 Incident Response

Documented process: detect (monitoring) → contain → assess → notify (users/regulators as required) → recover → review. Includes secret rotation procedure and contact roles. Owned in `SECURITY.md`.

### 15.9 Regulated Services Safeguards (Architecture-Level)

| Safeguard | Implementation |
|---|---|
| Qualified-professional routing | Section 9.4 |
| Clear responsibility labelling | Pages and quotations state who provides the regulated service |
| No AI substitution | Section 14.5 |
| Certificates and claims | Accurate, centrally managed wording |
| Record-keeping | Verification and project records retained per policy |

---

## 16. API Architecture and Third-Party Integrations

### 16.1 Internal API Approach

| Mechanism | Use |
|---|---|
| Server Components | Reads |
| Server Actions | User-initiated writes (forms, buttons) |
| Route Handlers (`app/api/`) | Webhooks, provider callbacks, signed-upload authorisation if needed, streaming AI responses, any endpoint called by external systems |

No public general-purpose REST/GraphQL API at the start. A **public API for partners** is a later, deliberate decision (versioned, authenticated, rate-limited).

### 16.2 Contract Conventions

| Aspect | Convention |
|---|---|
| Validation | Every input validated by a schema; shared with types |
| Result shape | Typed result: `ok` with data, or `error` with code, message key (translatable) and field errors |
| Idempotency | Required for payments, submissions that create records, and webhooks |
| Pagination | Consistent cursor/page parameters, maximum page size enforced |
| Errors | Stable error codes; user-facing text via translation keys |
| Versioning | Webhook endpoints versioned in path if provider contracts change |
| Documentation | Every route handler and action contract recorded in `API.md` |

### 16.3 Webhook Handling Standard

All inbound webhooks follow one pipeline:

1. Receive raw body; **verify authenticity** per provider method **[VERIFY]**.
2. Store the raw event in `webhook_events` (dedupe key, received time).
3. Respond quickly with success if accepted.
4. Process asynchronously and idempotently; record outcome and errors.
5. Alert on repeated failures.

### 16.4 Integration Register

| Integration | Purpose | Phase | Credentials location | Verification needed |
|---|---|---|---|---|
| Supabase | Database, auth, storage, realtime | 1 | Server env + public anon key | Current client libraries, SSR auth pattern, RLS/realtime guidance |
| Cloudinary | Media | 2 | Server env | Signed upload flow, video limits, pricing |
| Email provider | Transactional email | 1–4 | Server env | Provider choice, sender-domain authentication |
| Daraja (M-Pesa) | Payments | 6 | Server env | **Full current documentation**, go-live requirements |
| Card gateway | International payments | 6/11 | Server env | Provider choice, regional coverage |
| SMS provider | OTP/alerts | 4+ | Server env | Coverage, sender ID rules in each country |
| WhatsApp Business Platform | Messaging | 4+ | Server env | Account approval, templates, opt-in, pricing |
| Maps (Google Maps or Mapbox) | Location | 3/8 | Public key (restricted) + server key | Choice, pricing, key restrictions |
| Llama inference provider | AI | 10 | Server env | Provider, model licence, region, retention |
| Embedding model host | AI retrieval | 10 | Server env | Model choice, languages |
| Sentry | Monitoring | 0–1 | Server/public DSN | PII scrubbing configuration |
| Analytics | Usage insights | 2+ | Public key | Privacy-compliant tool, consent handling |
| Vercel | Hosting | 0 | Account | Cron, region, limits |
| GitHub | Code and CI | 0 | Account | Branch protection, secret scanning |

Each integration lives behind an adapter in `lib/`, is **off until implemented**, and is marked **Pending** in the interface when relevant.

### 16.5 Environment Variables

- Documented in `.env.example` with **names only**, never values.
- Public variables (exposed to the browser) are minimal and reviewed.
- Separate sets per environment: local, preview, production.
- Validated at startup so missing/invalid configuration fails fast and loudly.

---

## 17. Testing, Deployment, Backups and Monitoring

### 17.1 Testing Strategy

| Level | Tooling (proposed) | What it covers |
|---|---|---|
| Static | TypeScript strict mode, linting, formatting | Type errors, code quality |
| Unit | Vitest or similar **[VERIFY compatibility]** | Business rules, validators, permission functions, money calculations |
| Database / RLS | SQL-level tests in `supabase/tests/` (e.g. pgTAP **[VERIFY]**) | Every policy: allowed and denied cases, multi-role scenarios |
| Integration | Test database/local Supabase | Feature modules with real queries |
| End-to-end | Playwright or similar **[VERIFY]** | Registration, login, enquiry, quotation, payment (sandbox), role dashboards |
| Accessibility | Automated checks + manual keyboard/screen-reader review | Key pages |
| Performance | Lighthouse/web-vitals budgets, throttled-network tests | Slow-connection targets |
| Security | Dependency scanning, secret scanning, manual review before launch, later penetration test | Section 15 |
| AI evaluation | Test set in Section 14.8 | Grounding and safety |
| Visual/brand | Automated search for forbidden colours in styles and assets | No purple/violet/lavender/lilac |

Mandatory tests before any phase is "done": permission tests, validation tests, and loading/error/empty/permission-denied state checks.

### 17.2 Items Requiring Current-Documentation Verification

| # | Item | Why |
|---|---|---|
| 1 | Next.js version, App Router behaviours, request-interception file naming, server-only guards | Framework conventions change |
| 2 | Supabase SSR auth package and session pattern | Libraries and recommended patterns evolve |
| 3 | Supabase custom claims / auth hooks | Mechanism and limits |
| 4 | Supabase Realtime authorisation and limits | Quotas and security model |
| 5 | pgvector and other Postgres extensions availability | Plan and region dependent |
| 6 | Supabase backups, point-in-time recovery, regions, plan limits | Plan dependent |
| 7 | Daraja endpoints, authentication, callbacks, IP/source verification, go-live | **Highest risk of outdated assumptions** |
| 8 | Card gateway selection and API | Not yet chosen |
| 9 | Cloudinary signed uploads, video limits, pricing | Plan dependent |
| 10 | Mux features and pricing | Only if adopted |
| 11 | WhatsApp Business Platform rules, templates, pricing | Policy changes frequently |
| 12 | SMS provider coverage and sender ID rules (per country) | Regulatory |
| 13 | Llama model versions, licences, hosting providers, language support | Rapidly changing |
| 14 | Embedding model choice and licence | Not yet chosen |
| 15 | Vercel cron, regions, function limits | Plan dependent |
| 16 | CSP and security header setup with chosen scripts | Third-party script impacts |
| 17 | Maps provider terms and pricing | Plan dependent |
| 18 | Professional-body registries (any automated lookup) | May not exist |
| 19 | Kenyan and international legal requirements | Requires counsel |
| 20 | Locale codes for planned languages, especially less-common ones | Standards coverage varies |

### 17.3 Environments

| Environment | Purpose | Data |
|---|---|---|
| Local | Development | Local Supabase and seed data (`supabase/seed.sql`) with clearly fake sample data not shown to the public |
| Preview | Per pull request on Vercel | Separate Supabase project/branch, test data |
| Staging (optional) | Pre-release verification | Anonymised/test data; sandbox payments |
| Production | Live | Real data; production credentials only |

Production data is never copied into lower environments without anonymisation.

### 17.4 Source Control and CI/CD

| Practice | Detail |
|---|---|
| Branching | Short-lived feature branches, pull requests into `main` |
| Branch protection | Required checks, required review where applicable |
| CI (GitHub Actions) | Type check, lint, unit tests, RLS tests, build, dependency and secret scan, bundle-size check |
| Deploy | Vercel previews per PR; production deploy from `main` |
| Migrations | Applied through a controlled process (reviewed SQL migrations); rollback or forward-fix plan documented per migration |
| Feature flags | `feature_flags` table or config to ship incomplete modules hidden, with admin-only preview |
| Release notes | Recorded in `DEVELOPMENT_LOG.md` |

### 17.5 Deployment Considerations

- Choose Vercel and Supabase regions with user latency in mind (East Africa users); verify closest available regions **[VERIFY]**.
- Cache rules per route; revalidation on content publish.
- Zero-downtime migration practice: additive changes first, then code, then cleanup.

### 17.6 Backups and Recovery

| Aspect | Plan |
|---|---|
| Database backups | Use Supabase automated backups and point-in-time recovery if the plan supports it **[VERIFY]** |
| Additional exports | Scheduled logical exports to separate storage for critical tables |
| Files | Private storage and Cloudinary assets: backup/replication strategy decided based on provider features **[VERIFY]** |
| Restore drills | Documented procedure; **restore tested regularly**, not just assumed |
| Targets | Define RPO and RTO in `SECURITY.md` once volumes are known |
| Secrets | Recovery plan for secret rotation and key loss |

### 17.7 Monitoring and Observability

| Area | Tool/approach |
|---|---|
| Errors | Sentry (with personal-data scrubbing) |
| Performance | Core Web Vitals, route timings, slow-query review |
| Uptime | External uptime monitor on key pages and webhooks |
| Logs | Structured, free of secrets/personal data |
| Business-critical alerts | Failed payments spike, webhook failures, outbox backlog, verification queue age, AI error/refusal spikes |
| Database | Connection use, slow queries, storage growth, RLS-related errors |
| Cost | Monitoring of Cloudinary, AI inference, SMS and WhatsApp usage |
| Analytics | Privacy-respecting, consent-aware; no tracking beyond stated purposes |

---

## 18. Scalability and International Expansion

### 18.1 Scaling Path (Only When Evidence Demands)

| Stage | Trigger (examples) | Response |
|---|---|---|
| 1 | Baseline | Single Next.js app, one Supabase project, indexes, caching |
| 2 | Slow queries, heavy reads | Query tuning, indexes, materialised views, read optimisations, connection pooling |
| 3 | Large tables (messages, events, audit logs) | Partitioning, archival policies |
| 4 | Heavy background work | Dedicated queue/worker, separate job processing |
| 5 | AI or media load | Separate scaled services for inference gateway or media processing |
| 6 | Team/scale pressure on one module | Extract that module behind its existing interface |

Do not extract services "to look sophisticated". Use measurements.

### 18.2 Performance and Capacity Practices

- Index design per access pattern; review query plans.
- Cache public, rarely changing pages; revalidate on change.
- Avoid unbounded queries; enforce limits.
- Rate-limit expensive endpoints (search, AI, uploads).
- Track cost per active user for paid services.

### 18.3 International Design Considerations

| Concern | Architectural support |
|---|---|
| Multiple countries | `country` and `jurisdiction` fields on profiles, listings, services, verifications |
| Currencies | Currency code on all money; exchange-rate handling decided separately; no implicit conversions |
| Units | Metric/imperial display handled at presentation; store canonical units |
| Taxes and invoicing | Jurisdiction-specific tax rules decided with accountants; invoice model supports tax lines |
| Professional registration | Verification schema generic (issuer, number, scope, validity, jurisdiction) |
| Payments | Provider adapters per country/method |
| Legal documents | Terms and privacy notices per jurisdiction and language |
| Data residency | Region choice documented; ability to add regional projects later if law requires |
| Addresses and phone numbers | Flexible address model; international phone validation |
| Content | Locale-specific services/suppliers/listings filtered by country and language |
| Support | Time-zone aware scheduling and notifications |

### 18.4 Multi-Tenancy Stance

BuildCore is **one platform with multiple organisations**, not separate tenant databases. Organisation-scoped data uses organisation IDs and RLS. If a future market requires data residency isolation, regional deployments are evaluated then.

---

## 19. Recommended Project Folder Structure

This follows the master prompt's destination structure, with **one proposed change (D-1)**: routes nested under a `[locale]` segment. **Files are introduced only when needed**, not created in advance.

```
buildcore/
│
├── app/
│   ├── [locale]/                      ← D-1 (proposed)
│   │   ├── (public)/
│   │   │   ├── page.tsx
│   │   │   ├── services/  engineering/  construction/  professionals/
│   │   │   ├── suppliers/  properties/  digital-solutions/  academy/
│   │   │   ├── stories/  projects/  search/  about/  contact/
│   │   ├── (auth)/
│   │   │   └── login/  signup/  forgot-password/  verify/
│   │   ├── dashboard/
│   │   │   └── profile/  projects/  quotations/  messages/  settings/
│   │   └── admin/
│   │       └── users/  professionals/  services/  projects/  suppliers/
│   │           properties/  academy/  media/  payments/  analytics/
│   ├── api/
│   │   └── webhooks/  payments/  media/  notifications/
│   ├── layout.tsx   globals.css   not-found.tsx   error.tsx
│
├── components/        ui/  layout/  navigation/  forms/  home/  cards/  shared/
├── features/
│   ├── auth/  engineering/  construction/  professionals/  suppliers/
│   ├── properties/  digital-solutions/  academy/  stories/  projects/
│   ├── quotations/  payments/  messaging/  internationalization/
│   └── intelligence/   chat/  llama/  knowledge-base/  retrieval/  safety/
│
├── lib/               supabase/  security/  validation/  email/
│                      cloudinary/  payments/  ai/  utils/
├── hooks/   types/   config/   actions/   emails/
├── supabase/          migrations/  seed.sql  tests/
├── public/            images/  videos/  icons/  fonts/
├── tests/             unit/  integration/  e2e/
├── docs/              PROJECT_OVERVIEW.md  ARCHITECTURE.md  DATABASE.md
│                      DESIGN_SYSTEM.md  API.md  SECURITY.md  DEVELOPMENT_LOG.md
├── middleware.ts      (naming may differ by Next.js version) [VERIFY]
├── next.config.ts   tsconfig.json   package.json
├── .env.example   .gitignore   README.md
```

### 19.1 Folder Responsibilities

| Folder | Responsibility | May import from | Must not import from |
|---|---|---|---|
| `app/` | Routing, page composition, actions, webhook handlers | `components/`, `features/`, `lib/` | — |
| `components/` | Presentational UI (no business rules) | `hooks/`, `types/`, `lib/utils/` | `features/` internals, secrets |
| `features/<x>/` | Business logic and data access for one domain | `lib/`, `types/`, other features' public APIs | `app/`, `components/` |
| `lib/` | Adapters and utilities | `types/`, `config/` | `features/`, `app/` |
| `actions/` | Shared server actions (if not colocated) | `features/`, `lib/` | `components/` |
| `supabase/` | Migrations, seed, DB tests | — | — |
| `config/` | Constants, feature flags, site config | `types/` | — |

### 19.2 Additions Possibly Needed Later (Not Created Now)

`features/legal/`, `features/search/`, `features/notifications/`, `features/verification/`, `features/reviews/`, `features/admin/`. Introduce each when its first real file is needed.

---

## 20. Development Phases and Technical Dependencies

Aligned with `PROJECT_OVERVIEW.md` §12.2. Statuses: all **Planned**.

### 20.1 Phase Plan

| Phase | Name | Technical deliverables | Depends on |
|---|---|---|---|
| 0 | Foundation | Repo, Next.js + TypeScript strict + Tailwind, design tokens (palette only), base layouts, `[locale]` scaffold and translation function, lint/format, CI skeleton, Sentry, `.env.example`, remaining docs | Docs 1–2 |
| 1 | Identity and access | Supabase project, Auth, `profiles`/`roles`/`user_roles`, RLS foundations, permission helpers, audit log, role-aware dashboard shells, email delivery | Phase 0 |
| 2 | Public presence and services | Homepage, division pages, `services` catalogue, enquiry forms with real processing, Cloudinary media, hero video pipeline, basic search | Phase 1 |
| 3 | EngiConnect | Professional/company profiles, credentials upload (private storage), verification workflow, admin verifier tools, discovery search, client enquiries | Phases 1–2 |
| 4 | Quotations and projects | Service requests, quotations, projects, milestones, documents, messaging (Realtime), in-app/email notifications (outbox) | Phases 1–3 |
| 5 | BuildCore Supply | Supplier onboarding and verification, catalogues, filters, quote requests, supplier dashboards | Phases 3–4 |
| 6 | Payments | Payment model, M-Pesa integration (after documentation verification), webhooks, reconciliation, ledger, receipts; card gateway decision | Phases 1, 4 |
| 7 | BuildCore Academy | Courses, lessons, enrolments, assessments, trainers, certificates; paid enrolment via Phase 6 | Phases 1, 6 (for paid courses) |
| 8 | BuildCore Properties | Listings, owner/agent flows, moderation, maps, enquiries, management basics | Phases 3–4 |
| 9 | Multilingual platform | Full dictionaries for initial six languages, RTL polish, translation workflow, reviewed-content gating, locale SEO | Phase 0 scaffold, content from Phases 2–8 |
| 10 | BuildCore Intelligence | Provider adapter, knowledge ingestion, retrieval, safety layer, evaluation suite, staged rollout | Data from Phases 2–8; Phase 9 for multilingual |
| 11 | Scale and international | Additional languages, performance work, regional adaptation, additional payment methods, partner API (if decided) | All prior |

> Notes: (1) Supabase client and RLS patterns from Phase 1 underpin everything. (2) Realtime/notifications arrive with messaging in Phase 4, not earlier. (3) Phases may be reordered; the **dependency column** is what is binding. (4) Features are released behind flags until complete, and incomplete areas display an honest **Pending** state.

### 20.2 Dependency Graph (Simplified)

```
 Foundation(0) ─► Identity(1) ─┬─► Public(2) ─► EngiConnect(3) ─┬─► Quotations/Projects(4)
                               │                                 │          │
                               │                                 │          ├─► Supply(5)
                               │                                 │          └─► Payments(6) ─► Academy(7, paid)
                               │                                 └─► Properties(8)
                               └─► Multilingual scaffold ─► Multilingual(9) ─► Intelligence(10) ─► Scale(11)
```

### 20.3 Proposed Third-Party Packages (To Be Justified Individually Before Installing)

No package is installed by this document. When each file requires one, it will be explained first. Likely categories: Supabase client and SSR helper, schema validation library, test runner, end-to-end test framework, linting/formatting, internationalisation library (or a lightweight in-house approach), Sentry SDK, icon set restricted to approved colours. Versions chosen for compatibility **[VERIFY]**.

### 20.4 Definition of Done for Any File or Feature

Matches `PROJECT_OVERVIEW.md` §12.3: real function, all states handled, validation and server-side permissions, design/accessibility compliance (palette only), tested and logged.

---

## 21. Open Architecture Decisions

| ID | Decision | Needed by |
|---|---|---|
| D-1 | Adopt `app/[locale]/` routing from day one | **Phase 0** |
| D-2 | Embedding model and host for RAG (non-OpenAI, multilingual) | Phase 10 |
| D-3 | Llama inference provider and model sizes | Phase 10 |
| D-4 | Card payment gateway | Phase 6 |
| D-5 | Email, SMS and WhatsApp providers | Phases 1 and 4 |
| D-6 | Maps provider (Google Maps vs Mapbox) | Phase 3 or 8 |
| D-7 | Whether unverified suppliers may list (with restrictions) | Phase 5 |
| D-8 | Escrow/held-funds model (only after legal advice) | Phase 6 |
| D-9 | Cloudinary vs Mux for Academy video | Phase 7 |
| D-10 | Hosting regions and data-residency approach | Phase 0–1 |
| D-11 | i18n library vs lightweight in-house dictionaries | Phase 0 |
| D-12 | Supabase plan level (backups, PITR, limits) | Phase 1 |
| D-13 | Moderation policy and tooling for listings and uploads | Phase 2–3 |
| D-14 | Public partner API (yes/no, when) | Phase 11 |

---

## 22. Document Control

| Version | Date | Change |
|---|---|---|
| 1.0 | Project start | Initial architecture created, aligned with `PROJECT_OVERVIEW.md` v1.0 |

Update this document when an architectural decision changes (and record the reason). Routine progress belongs in `DEVELOPMENT_LOG.md`.
