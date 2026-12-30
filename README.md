# Khatalaya

**Every hisab, under one roof.**

Khatalaya is a full-stack, multi-tenant business operating system for Nepal: POS and billing, inventory and recipes, accounting and VAT, khata, staff and payroll, bookings and reports across six trades: restaurant and cafe, retail and grocery, pharmacy and clinic, salon and spa, gym and fitness, and hotel and lodge.

It started from a teardown of [SajiloRMS](https://sajilorms.com/) and [RestroPasa](https://restropasa.com/) (see [`docs/REVERSE_ENGINEERING.md`](docs/REVERSE_ENGINEERING.md)) and extends their restaurant-only scope into one platform for Nepali businesses.

Brand identity, logo files and palette live in [`docs/brand/brand-kit.png`](docs/brand/brand-kit.png), `public/logo.svg`, `public/logo-mark.svg`, `public/favicon.svg` and `public/og.png`.

---

## Stack

| Layer | Technology |
|---|---|
| **Web app** | React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, Lucide icons |
| **API** | Hono 5, Zod 4, bcryptjs, Node 22+ `node:sqlite` (SQLite WAL mode) |
| **Auth** | httpOnly `SameSite=Lax` session cookies, hashed session tokens, bcrypt, RBAC, rate limits, password reset and expiring team invites |
| **Offline** | Cached workspace snapshot and queued offline cash/credit sales with idempotency keys, replayed through `/api/v1/sales/sync` |
| **Payments** | Single or split tenders (cash, cards, eSewa, Khalti, FonePay intent/QR, udhaaro), signed provider webhooks, demo settlement |
| **Tax** | 13% VAT, immutable invoice series, credit notes and returns, double-entry journal, trial balance, day book, VAT return, IRD CBMS sync (`demo` / `http` / `disabled`) |
| **HR** | Attendance, leave requests and approvals, Nepal FY 2082/83 payroll estimate with SSF (11% employee, 20% employer) and progressive income-tax slabs, saved payslips |
| **Platform admin** | `/admin` console for tenants, users, activity, demo cleanup, suspension and reactivation |
| **Design** | Newsreader display, Geist UI, Geist Mono metadata; self-hosted fonts; prussian blue, brick red, marigold on warm paper; premium dark workspace theme by default with light toggle; collapsible icon-only sidebar; animated counters and charts |

---

## Quick start

```bash
npm install
cp .env.example .env      # optional, defaults work locally
npm run dev -- --port 5174
```

- Web: `http://localhost:5174`
- API: `http://localhost:8787` (Vite proxies `/api` to it)
- SQLite database: `./data/khatalaya.db` (created on first boot)

Open the landing page and click **Try live demo**, or create an account at `/signup` and pick a trade template.

To open the platform admin console locally, put your email in `ADMIN_EMAILS` (for example `ADMIN_EMAILS=you@example.com`) before starting the server, create that account at `/signup`, then visit `/admin`.

### Production build and run

```bash
npm run build             # type-check web + server, build SPA and bundle server/dist/index.js
NODE_ENV=production \
APP_ORIGIN=https://your-domain.np \
COOKIE_SECURE=true \
PAYMENT_WEBHOOK_SECRET=<long-random-secret> \
ADMIN_EMAILS=ops@your-domain.np \
RESEND_API_KEY=<resend-key> \
EMAIL_FROM="Khatalaya <hello@your-domain.np>" \
ALLOW_DEMO=false \
DATABASE_PATH=/var/lib/khatalaya/khatalaya.db \
npm start                 # serves API + built SPA on PORT (default 8787)
```

Production checklist:
- Terminate TLS at a reverse proxy (Caddy, Nginx) and proxy to `PORT`; keep `COOKIE_SECURE=true`.
- Put `DATABASE_PATH` on a persistent volume and schedule `npm run backup` (uses `VACUUM INTO` into `backups/`).
- Set a strong `PAYMENT_WEBHOOK_SECRET`; use `CBMS_MODE=http` with `CBMS_URL` and `CBMS_API_KEY` when IRD credentials are available.
- Disable demo (`ALLOW_DEMO=false`) and simulated payments (`DEMO_PAYMENTS=false`) on public production.
- Configure `RESEND_API_KEY` for live password reset, invite and reminder emails; without it, production messages stay queued in `notifications` and users see no dev links.
- Health check: `GET /api/v1/health`. Server logs requests through Hono logger; `SIGTERM` triggers graceful shutdown.
- SQLite in WAL mode is production-grade for a single node; move the repository layer to Postgres for horizontal scaling.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Runs API (`tsx watch`) + Vite together. Pass Vite flags: `npm run dev -- --port 5174` |
| `npm run dev:web` / `npm run dev:server` | Run either half separately |
| `npm run build` | Type-checks web and API, builds SPA, bundles server |
| `npm start` | Production server (API + static `dist/`) |
| `npm test` | Vitest: client domain tests + API integration tests (in-memory SQLite) |
| `npm run typecheck` | `tsc -b` and server `tsconfig.server.json` |
| `npm run backup` | Point-in-time SQLite backup into `backups/` |

---

## What is included

### Marketing site (`/`)
Interactive, animated editorial landing: a tap-to-add live bill demo with VAT, offline toggle and Kathmandu clock; scroll reveals and count-ups; bento feature grid; interactive six-trade explorer; Nepal compliance section; steps; monthly/yearly NPR pricing; FAQ accordion; EN/नेपाली toggle. All CTAs are wired to real signup/login/demo APIs.

### Authentication and onboarding (`/signup`, `/login`, `/forgot-password`, `/reset-password`, `/invite`, `/start`)
- Email signup with password rules, bcrypt hashing, session cookie, login/logout, password change, session revocation.
- Single-use password reset links (30 minutes) and team invite links (7 days); Resend email delivery when configured, dev links when not.
- Demo login creates an isolated temporary tenant seeded with a chosen trade, cleaned up after 24 hours.
- Onboarding creates a real workspace and seeds about 300 bills, 30 days of history, catalogue, staff, guests, suppliers, tables, appointments, rooms, memberships and batches.

### Workspace (`/app`)
Shell: icon rail sidebar collapsed by default with expand toggle (remembered per browser), premium dark theme by default, smooth page transitions, count-up KPIs, animated bars, sparklines and donut charts, and skeleton loading states.

| Area | Capabilities |
|---|---|
| **Dashboard** | Today's sales/bills/avg ticket/VAT, 14-day chart, payment mix, top sellers, low stock, vertical-specific operations widget, recent bills. |
| **POS** | Catalogue grid, search by name/SKU/barcode with scanner Enter support, category chips, order types, tables, guests, notes, %/NPR discount, server-recomputed 13% VAT, six payment methods, **split payments** (cash, eSewa, Khalti, card, udhaaro and FonePay QR for its portion), printable receipt with tender breakdown, held orders, credit-limit enforcement, offline queue. |
| **Operations** | Restaurant: KDS lanes, floor map, order history. Salon: appointment book and new booking. Hotel: room board, stays, check-in/out, new booking. Gym: memberships with renewals and class board. Pharmacy: expiry radar with batch write-off. Retail: sales log and reorder cards. |
| **Catalogue** | Full item management: create/edit/archive, pricing and margin, kinds, stock tracking/reorder, batches and expiry, Rx flag, station/duration, supplier, recipe ingredient editor. |
| **Inventory** | Stock value, low stock, expiry tracking, adjustments and wastage, multi-line purchase/GRN with supplier payable, supplier payments, stock movements (including returns), supplier ledgers. |
| **Accounting** | Period switcher; P&L net of returns; sales invoices with receipts and **partial/full returns (credit notes)** that restock items/recipes, reverse VAT and adjust khata; VAT return net of credit notes; CBMS sync; expenses; **day book** of cash/wallet/bank movements; double-entry journal and trial balance derived from every sale, return, purchase and expense. |
| **Customers** | Search/filter, add customer, customer 360 modal with loyalty points, udhaaro khata, receive payment, reminder through the notification outbox (email if available, else SMS record), credit ledger, purchase history, membership renewal. |
| **Staff** | Attendance clock in/out, shift roster, **leave requests with approval workflow**, statutory payroll estimate for Nepal FY 2082/83 (SSF and income tax, optional attendance proration), and saved monthly payslips. |
| **Reports** | Date-period sales trend, payment mix, top items/customers, category mix, peak hours, branch comparison, CSV export; returns netted out of sales cards and included in CSV. |
| **Settings** | Business profile, branches, team and roles with **email invite links** (add/change/remove enforced by API), tax and invoice series, payment method toggles, theme/language, low-stock alerts, password change, JSON export, demo reset, audit trail. |
| **Admin console (`/admin`)** | Platform overview (tenants, users, invoices, billed volume, signup trend, trade mix), searchable/filterable tenant table, suspend/reactivate (revokes sessions and blocks access), delete demo tenants, people directory with roles, cross-tenant activity stream, expired demo cleanup. |

### Nepal-first and offline
- Bikram Sambat dates beside AD (Nepali months/digits in `ne` mode), NPR en-IN grouping.
- VAT 13% invoices, immutable numbering `PREFIX-<BS year>-0001`, credit notes `CN-<BS year>-0001`, input VAT on purchases, CBMS sync state.
- Offline mode: cash and credit sales calculate locally, queue in browser storage with idempotency keys, and sync when back online. Split payments need a connection.
- FonePay flow: server payment intent (amount and reference), dynamic QR, demo settlement or signed provider webhook (`x-kh-signature`, HMAC-SHA256 of raw body).
- Role-based access for 8 roles enforced server-side; UI hides inaccessible sections.

---

## Architecture at a glance

```
Browser (React SPA)
  │  /api/v1/* (same-origin in prod, Vite proxy in dev)
  ▼
Hono API  ── origin/CSRF guard ── rate limits ── secure headers ── body limit
  ├─ auth (bcrypt, sessions, password reset, invites)
  ├─ admin (platform stats, tenants, users, activity, cleanup)
  ├─ workspace / reports (tenant-scoped snapshot, server reports)
  ├─ sales (single/split tenders, returns, KDS, payment intents, held orders, webhooks)
  ├─ operations (inventory, GRN, catalogue, customers, staff, leave, payroll, bookings, rooms, expenses)
  ├─ team (members and role assignments, invite links)
  ├─ notify (notifications outbox, Resend email, dev logging)
  └─ SQLite (WAL, foreign keys, composite org-scoped keys, migrations)
```

- `server/src/` - API app, auth, domain rules, schema/migrations, seed importer, snapshot builder, validation, tests.
- `src/lib/` - API client, store (auth/workspace/offline queue), permissions, pure domain helpers, payroll calc, formatting/BS dates, vertical metadata.
- `src/pages/` and `src/components/` - landing, auth, onboarding, admin and workspace modules.
- `scripts/dev.mjs` - dual dev runner; `scripts/backup.mjs` - SQLite backup.

More detail in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

### Key API routes

```
POST /api/v1/auth/signup | login | demo | logout | change-password | forgot-password | verify-reset | reset-password | accept-invite
GET  /api/v1/auth/me
GET/POST /api/v1/workspace                 (snapshot / create or replace demo template)
POST /api/v1/workspace/reset               (demo workspaces only)
PATCH /api/v1/workspace/organization | settings
POST /api/v1/workspace/branches
GET  /api/v1/workspace/export | audit | reports/summary
POST /api/v1/workspace/cbms/sync
GET  /api/v1/admin/overview | organizations | users | activity
PATCH/DELETE /api/v1/admin/organizations/:id
POST /api/v1/admin/demo/cleanup
GET/POST/PATCH/DELETE /api/v1/team/:id?
POST /api/v1/sales | sales/sync            (idempotent clientUuid, single or split tenders)
POST /api/v1/invoices/:id/returns          (credit note)
PATCH /api/v1/invoices/:id/kds
POST/GET /api/v1/payment-intents/:id? | /:id/simulate
POST /api/v1/webhooks/payments/:provider   (HMAC-SHA256)
POST/DELETE /api/v1/held-orders/:id?
POST /api/v1/inventory/:refId/adjust | purchases | suppliers/:id/pay
POST/PATCH/DELETE /api/v1/items/:id?
POST /api/v1/customers | customers/:id/payments | reminders | membership/renew
POST /api/v1/staff | staff/:id/attendance/toggle | staff/leave | staff/payroll/run
PATCH /api/v1/staff/leave/:id
POST /api/v1/bookings | PATCH bookings/:id/status
PATCH /api/v1/tables/:id | rooms/:id
POST /api/v1/expenses
GET  /api/v1/health
```

---

## Testing and verification

- `npm test` - 49 tests: client/domain tests (VAT math, BS conversion, seed integrity across six verticals, stock/recipe deduction, credit limits, offline sync, purchases, khata, CBMS, payroll slabs, returns in reports) plus API integration tests (auth, duplicate email, password change and session revocation, tenant isolation, CSRF origin rejection, RBAC team management, sales idempotency, stock deduction, credit limits, FonePay intent and webhook signature, split tenders, sales returns and credit notes, batch sync, held orders, KDS, stock adjust, purchase/GRN, supplier pay, catalogue CRUD, expenses, CBMS, reports, settings/branches, bookings/stay room transitions, gym renewal, staff attendance, leave and payroll, password reset, invite acceptance, reminder outbox, platform admin moderation/suspension/demo cleanup, demo constraints).
- `npm run build` - strict TypeScript web + server and production bundles.
- `npm run typecheck` - web + server TypeScript.
- Browser-verified with Playwright against the running stack: landing interactions, signup to onboarding to workspace, POS single and split payments, receipts, sales returns/credit notes, leave request, payroll run and saved payslips, team invite link acceptance, forgot/reset password, platform admin console, demo junctions, mobile landing and app layouts.
- CI (`.github/workflows/ci.yml`): `npm ci`, `npm test`, `npm run build`.

---

## Honest scope notes

This is a complete single-node application, not a multi-region SaaS platform. Before handling real money and live IRD filings:
- FonePay/eSewa/Khalti provider-specific signature adapters on the initiation side and credentials must replace the generic HMAC webhook and demo intent settlement (`DEMO_PAYMENTS=false` disables simulation). Card/eSewa/Khalti are recorded as counter settlements or split tenders.
- CBMS `http` mode posts the invoice batch to a configured endpoint; map it to the exact IRD CBMS contract with your registered credentials.
- Email delivery uses Resend via `RESEND_API_KEY`; SMS/WhatsApp reminders are recorded in the notifications outbox as `queued` until an SMS/WhatsApp provider is connected.
- Payroll is a statutory estimate for one month using Nepal FY 2082/83 individual slabs (SSF enrolled); it does not file TDS/SSF returns or handle remote-area/couple rebates. Confirm with an accountant.
- SQLite runs on one node; use Postgres and object storage before horizontal scaling. Rate limiting is in-process.
- Thermal print uses the browser print dialog (80mm receipt CSS); hardware ESC/POS drivers, barcode scanners (keyboard-wedge scan works) and weighing scales are not bundled.
- UI localisation covers the shell, landing, auth and key actions; domain copy remains English.
- Modules from the original brief not built as dedicated surfaces: manufacturing/BOM, project management, logistics/fleet, marketing campaigns, IoT device management and branch-isolated stock transfers. Branch filters apply to sales/operations, inventory stock is shared across branches.

Original product brief: [`prompt.md`](prompt.md).
