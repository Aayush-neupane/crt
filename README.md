# NepalBiz OS

**One ledger for every Nepali business.**

A full-stack, multi-tenant business operating system for Nepal: POS & billing, inventory & recipes, accounting & VAT, khata, staff, bookings and reports across six trades — restaurant & cafe, retail & grocery, pharmacy & clinic, salon & spa, gym & fitness, and hotel & lodge.

Built after reverse-engineering [SajiloRMS](https://sajilorms.com/) and [RestroPasa](https://restropasa.com/) (see [`docs/REVERSE_ENGINEERING.md`](docs/REVERSE_ENGINEERING.md)) and extending their restaurant-only context into one shared platform for Nepali businesses.

---

## Stack

| Layer | Technology |
|---|---|
| **Web app** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide icons |
| **API** | Hono 5, Zod 4, bcryptjs, Node 22+ `node:sqlite` (SQLite WAL mode) |
| **Auth** | httpOnly `SameSite=Lax` session cookies, hashed session tokens, role-based access control |
| **Offline** | Cached workspace snapshot + queued offline sales with idempotency keys → `/api/v1/sales/sync` |
| **Payments** | Server-side payment intents + dynamic QR payload; simulated settlement in demo mode, HMAC-SHA256 webhooks in production |
| **Tax** | 13% VAT, immutable invoice series, double-entry journal, VAT return, IRD CBMS sync (`demo` / `http` / `disabled`) |
| **Design** | Editorial serif display (Instrument Serif) + Geist UI + Geist Mono metadata; self-hosted fonts; light/dark themes |

---

## Quick start

```bash
npm install
cp .env.example .env      # optional — defaults work locally
npm run dev -- --port 5174
```

- Web: `http://localhost:5174`
- API: `http://localhost:8787` (Vite proxies `/api` to it)
- SQLite database: `./data/nepalbiz.db` (created on first boot)

Open the landing page and click **Explore live demo**, or create an account at `/signup` and pick a trade template.

### Production build & run

```bash
npm run build             # type-check web + server, build SPA and bundle server/dist/index.js
NODE_ENV=production \
APP_ORIGIN=https://your-domain.np \
COOKIE_SECURE=true \
PAYMENT_WEBHOOK_SECRET=<long-random-secret> \
ALLOW_DEMO=false \
DATABASE_PATH=/var/lib/nepalbiz/nepalbiz.db \
npm start                 # serves API + built SPA on PORT (default 8787)
```

Production checklist:
- Terminate TLS at a reverse proxy (Caddy, Nginx) and proxy to `PORT`; set `APP_ORIGIN` to the public HTTPS URL and keep `COOKIE_SECURE=true`.
- Put `DATABASE_PATH` on a persistent volume and schedule `npm run backup` (uses `VACUUM INTO` into `backups/`).
- Set a strong `PAYMENT_WEBHOOK_SECRET`; use `CBMS_MODE=http` with `CBMS_URL` + `CBMS_API_KEY` when IRD credentials are available.
- Disable demo (`ALLOW_DEMO=false`) and simulated payments (`DEMO_PAYMENTS=false`) on public production.
- Health check: `GET /api/v1/health`. Server logs are structured by request via Hono logger; container/systemd should supervise the process (`SIGTERM` triggers graceful shutdown).
- SQLite in WAL mode is production-grade for a single node; for horizontal scaling move the repository layer to Postgres (schema reference in `server/src/schema.ts`).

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
Editorial product site: live workspace preview in the hero, platform modules, six-trade interactive explorer, Nepal-first compliance band, onboarding steps, clear NPR pricing, FAQ and footer. Sign in / Create account / live demo are all wired to the real API. EN/नेपाली toggle.

### Authentication & onboarding (`/signup`, `/login`, `/start`)
- Email signup with password rules, bcrypt hashing, session cookie, login/logout, password change, session revocation.
- Demo login creates an isolated temporary tenant seeded with a chosen trade, cleaned up after 24 hours.
- Onboarding creates a real workspace and seeds ~300 bills, 30 days of history, catalogue, staff, guests, suppliers, tables/appointments/rooms/memberships/batches.

### Workspace (`/app`)
| Area | Capabilities |
|---|---|
| **Dashboard** | Today's sales/bills/avg ticket/VAT, 14-day chart, payment mix, top sellers, low stock, vertical-specific operations widget (KDS/floor, reorder list, expiry radar, appointments, memberships, room board), recent bills. |
| **POS** | Catalogue grid, search/category, order types, tables, guests, notes, %/NPR discount, server-recomputed 13% VAT, six payment methods, FonePay dynamic-QR intent + settlement, printable receipt, held orders, credit-limit enforcement, offline queue. |
| **Operations** | Restaurant: KDS lanes + floor map + order history. Salon: appointment book + new booking. Hotel: room board, stays, check-in/out, new booking. Gym: memberships with renewals + class board. Pharmacy: expiry radar with batch write-off. Retail: sales log + reorder cards. |
| **Catalogue** | Full item management: create/edit/archive, pricing & margin, kinds, stock tracking/reorder, batches & expiry, Rx flag, station/duration, supplier, recipe ingredient editor for restaurants. |
| **Inventory** | Stock value, low stock, expiry tracking, adjustments & wastage, multi-line purchase/GRN with supplier payable, supplier payments, stock movements, supplier ledgers. |
| **Accounting** | Period switcher; P&L overview; sales invoices with receipts; VAT return; CBMS sync; expenses; double-entry journal and trial balance derived from every sale, purchase and expense. |
| **Customers** | Search/filter, add customer, customer 360 modal with loyalty points, udhaaro khata, receive payment, reminder, credit ledger, purchase history, membership renewal. |
| **Staff** | Attendance clock in/out, shift roster, payroll preview, add staff. |
| **Reports** | Sales trend, payment mix, top items/customers, category mix, peak hours, branch comparison, CSV export. |
| **Settings** | Business profile, branches, team & roles (add/change/remove, enforced by API), tax & invoice series, payment method toggles, theme/language, low-stock alerts, password change, JSON export, demo reset, audit trail. |

### Nepal-first & offline
- Bikram Sambat dates beside AD (Nepali months/digits in `ne` mode), NPR en-IN grouping.
- VAT 13% invoices, immutable numbering `PREFIX-<BS year>-0001`, input VAT on purchases, CBMS sync state.
- Offline mode: cash and credit sales calculate locally, queue in browser storage with idempotency keys, and sync when back online. Cached snapshot keeps the workspace usable if the API is unreachable at boot.
- FonePay flow: server payment intent (amount + reference) → QR modal → demo settlement or signed provider webhook (`x-nb-signature`, HMAC-SHA256 of raw body).
- Role-based access for 8 roles (owner, admin, manager, cashier, accountant, HR, warehouse, auditor) enforced server-side; UI hides inaccessible sections.

---

## Architecture at a glance

```
Browser (React SPA)
  │  /api/v1/* (same-origin in prod, Vite proxy in dev)
  ▼
Hono API  ── origin/CSRF guard ── rate limits ── secure headers ── body limit
  ├─ auth (bcrypt + hashed session tokens)
  ├─ workspace / reports (tenant-scoped snapshot + server reports)
  ├─ sales / KDS / payment intents / held orders / webhooks
  ├─ operations (inventory, GRN, catalogue, customers, staff, bookings, tables, rooms, expenses)
  ├─ team (members & role assignments)
  └─ SQLite (WAL, foreign keys, composite org-scoped keys, migrations)
```

- `server/src/` — API app, auth, domain rules, schema/migrations, seed importer, snapshot builder, validation, tests.
- `src/lib/` — API client, store (auth/workspace/offline queue), permissions, pure domain helpers, formatting/BS dates, vertical metadata.
- `src/pages/` & `src/components/` — landing, auth, onboarding and workspace modules.
- `scripts/dev.mjs` — dual dev runner; `scripts/backup.mjs` — SQLite backup.

More detail in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

### Key API routes

```
POST /api/v1/auth/signup | login | demo | logout | change-password
GET  /api/v1/auth/me
GET/POST /api/v1/workspace                 (snapshot / create or replace demo template)
POST /api/v1/workspace/reset               (demo workspaces only)
PATCH /api/v1/workspace/organization | settings
POST /api/v1/workspace/branches
GET  /api/v1/workspace/export | audit | reports/summary
POST /api/v1/workspace/cbms/sync
GET/POST/PATCH/DELETE /api/v1/team/:id?
POST /api/v1/sales | sales/sync            (idempotent clientUuid)
PATCH /api/v1/invoices/:id/kds
POST/GET /api/v1/payment-intents/:id? | /:id/simulate
POST /api/v1/webhooks/payments/:provider   (HMAC-SHA256)
POST/DELETE /api/v1/held-orders/:id?
POST /api/v1/inventory/:refId/adjust | purchases | suppliers/:id/pay
POST/PATCH/DELETE /api/v1/items/:id?
POST /api/v1/customers | customers/:id/payments | reminders | membership/renew
POST /api/v1/staff | staff/:id/attendance/toggle
POST /api/v1/bookings | PATCH bookings/:id/status
PATCH /api/v1/tables/:id | rooms/:id
POST /api/v1/expenses
GET  /api/v1/health
```

---

## Testing & verification

- `npm test` — 36 tests: 19 domain unit tests (VAT math, BS conversion, seed integrity across six verticals, stock/recipe deduction, credit limits, offline sync, purchases, khata, CBMS) + 17 API integration tests (auth, duplicate email, password change & session revocation, tenant isolation, CSRF origin rejection, RBAC team management, sales idempotency, stock deduction, credit limits, FonePay intent + webhook signature, batch sync, held orders, KDS, stock adjust, purchase/GRN, supplier pay, catalogue CRUD, expenses, CBMS, reports, settings/branches, bookings/stay room transitions, gym renewal, staff attendance, demo cleanup constraints).
- `npm run build` — strict TypeScript web + server and production bundles.
- Browser-verified with Playwright against the running stack: real signup → onboarding → workspace, session persistence on reload, POS cash + FonePay QR + receipt, offline cash/credit queue + sync, catalogue add, team add and cashier RBAC (hidden nav + access-denied page), demo template switching, CSV export, production server CSP/static serving.
- CI (`.github/workflows/ci.yml`): `npm ci`, `npm test`, `npm run build`.

---

## Honest scope notes

This is a complete single-node production application, not a multi-region SaaS platform. Before handling real money and live IRD filings:
- FonePay/eSewa/Khalti provider-specific signature adapters and credentials must replace the generic HMAC webhook + demo intent settlement (`DEMO_PAYMENTS=false` disables simulation). Card/eSewa/Khalti are recorded as counter settlements.
- CBMS `http` mode posts the invoice batch to a configured endpoint; map it to the exact IRD CBMS contract with your registered credentials.
- Reminder actions are recorded in the app; team members are added with a temporary password. Wire an SMS/WhatsApp/email provider for live reminders, invite emails and self-service password reset.
- Payroll is an indicative preview, not a statutory SSF/income-tax calculation.
- SQLite runs on one node; use Postgres and object storage before horizontal scaling. Rate limiting is in-process.
- Thermal print uses the browser print dialog (80mm receipt CSS); hardware ESC/POS drivers, barcode scanners and weighing scales are not bundled.
- UI localisation covers the shell and key actions; domain copy remains English.

Roadmap and original product brief: [`prompt.md`](prompt.md).
