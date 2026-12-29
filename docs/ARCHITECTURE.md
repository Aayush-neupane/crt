# Khatalaya — Architecture (as built)

This document describes the production-shaped full-stack system implemented in this repository.

---

## 1. Topology

```
┌────────────────────────────────────────────────────────────────────────┐
│  React 19 SPA (Vite + Tailwind v4 + React Router)                      │
│                                                                        │
│  /                 Landing (editorial marketing + live demo entry)     │
│  /login /signup    Auth pages (cookie session)                         │
│  /start            Onboarding: pick trade, create/reset workspace      │
│  /admin            Platform admin console (ADMIN_EMAILS)              │
│  /app/*            Workspace shell (sidebar, branch filter, ⌘K, theme) │
│    dashboard, pos, operations, catalogue, inventory, accounting,       │
│    customers, staff, reports, settings                                 │
│                                                                        │
│  src/lib/api.ts        typed fetch client → /api/v1                    │
│  src/lib/store.tsx     auth/session, snapshot state, offline queue     │
│  src/lib/permissions   UI visibility mirror of server RBAC            │
└───────────────────────────────┬────────────────────────────────────────┘
                                │ same origin (Vite proxy in dev)
┌───────────────────────────────▼────────────────────────────────────────┐
│  Hono 5 API on Node 22+ (@hono/node-server)                            │
│   middleware: request-id, secure headers/CSP (static), origin/CSRF,    │
│               body limit 1 MB, rate limits, structured logger          │
│   routes: auth · workspace · team · sales/payments · operations ·      │
│           webhooks · health                                            │
│   domain: recordSale, receivePurchase, adjustStock, bookings, CBMS …   │
│   persistence: node:sqlite DatabaseSync, WAL, FK, composite tenant PKs │
│   snapshot builder: SQL rows → WorkspaceState aggregate                │
│   static serving: dist/ SPA fallback with HTML5 history fallback       │
└───────────────────────────────┬────────────────────────────────────────┘
                                │
                     data/khatalaya.db (WAL)
```

In dev, `scripts/dev.mjs` runs `tsx watch server/src/index.ts` (port 8787) and Vite (default 5173, or passed `--port`), with Vite proxying `/api` to 8787. In production, `npm run build` emits `dist/` and `server/dist/index.js`; `npm start` serves both API and SPA from one process.

---

## 2. Authentication, sessions & security

- **Passwords:** bcryptjs, configurable rounds (12 default, 4 in tests). Signup enforces min 8 chars with letter + number.
- **Sessions:** opaque 32-byte random token; SHA-256 hash stored in `sessions`; browser receives only an `httpOnly`, `SameSite=Lax` cookie (`Secure` controlled by `COOKIE_SECURE` / HTTPS `APP_ORIGIN`), 30-day expiry. Logout deletes the session; password change revokes all other sessions.
- **CSRF/origin guard:** state-changing requests with an `Origin` header must match the request host or `ALLOWED_ORIGINS`; webhooks are excluded and authenticated by HMAC instead.
- **Webhook authentication:** `POST /api/v1/webhooks/payments/:provider` verifies `x-nb-signature` = hex HMAC-SHA256(raw body, `PAYMENT_WEBHOOK_SECRET`) with constant-time compare; returns 503 when no secret is configured.
- **Validation:** every body/query is parsed with Zod; failures return `{ error: { code, message, fields } }`.
- **Rate limiting:** in-process sliding windows — global 600 req/min/IP, auth 40 per 15 min, demo creation 12/hour (10k in tests). Move to Redis for multi-instance.
- **Headers & limits:** Hono `secureHeaders` (CSP for served SPA, frame denial, etc.), 1 MB JSON body limit, request-id header, generic 500 error handler that logs stack server-side without leaking internals.
- **Multi-tenancy:** every domain row carries `org_id`; composite primary keys `(org_id, id)` allow seed IDs to repeat safely across tenants; all queries filter by the session's active org. Foreign keys cascade from `organizations`. Demo workspaces are isolated per demo user and purged after `DEMO_RETENTION_HOURS` (24h default).
- **RBAC:** roles `owner, admin, manager, cashier, accountant, hr, warehouse, auditor`. Matrix in `server/src/auth.ts` (`PERMISSIONS`) gates routes: sales, operations, inventory, purchases, customers, accounting, hr, catalogue, settings, team, reports, export. Team management protects the last owner and self-removal. Frontend mirrors the matrix for navigation and page access. Platform admins (emails in `ADMIN_EMAILS` or `users.is_platform_admin`) can open `/admin`, inspect tenants/users/activity, suspend or reactivate tenants (sessions revoked) and delete demo tenants.
- **Email & reminders:** `server/src/notify.ts` writes every outbound message to `notifications` and sends email via Resend when `RESEND_API_KEY` is set; without a provider, dev logs the message and exposes reset/invite links in the API response and UI, production leaves it queued.
- **Password reset & invites:** single-use hashed tokens in `auth_tokens` (30 min reset, 7 day invite). Resetting a password revokes every session; accepting an invite sets the password and signs the member in.

---

## 3. Data model (SQLite)

Migrations run automatically at boot (`server/src/schema.ts`, tracked in `schema_migrations`). Main tables:

- `users`, `sessions`
- `organizations`, `org_members` (role), `settings` (VAT, prefix, theme/lang, payment methods, invoice/purchase sequences)
- `branches`
- `items` (catalogue: kind, price, cost, sku/barcode, track_stock/stock/reorder, expiry/batch, Rx, duration, station, recipe JSON, active)
- `inventory_items` (ingredients/supplies)
- `customers` (points, credit_balance/limit, tags, membership, last_reminder_at), `suppliers`
- `staff`, `attendance` (unique staff/date)
- `invoices` + `invoice_lines` (immutable numbers, unique `(org_id, client_uuid)` idempotency, totals, payment method/ref, CBMS flag, KDS status, order/table)
- `purchases` + `purchase_lines`
- `expenses`, `payments` (khata), `stock_movements`, `held_orders`
- `dining_tables`, `rooms`, `bookings` (appointment/stay/class)
- `audit_logs`, `payment_intents` (reference, provider payload, status, invoice link)
- `auth_tokens` (single-use password reset and team invite tokens, hashed) and `notifications` (email/SMS/WhatsApp outbox)
- `leave_requests` (staff leave workflow) and `payslips` (one statutory payroll estimate per staff/month)
- `credit_notes` + `credit_note_lines` (partial/full sales returns with stock restock and VAT reversal)
- `invoices.tenders` (split payments across cash, cards, wallets, FonePay intents and udhaaro)
- `users.is_platform_admin`, `organizations.suspended_at` (platform admin console and tenant suspension)
- `schema_migrations`

All money is rounded to 2 decimals; stock/recipe quantities to 3.

---

## 4. Request & state flow

1. **Boot:** store calls `GET /auth/me`; if signed in and an org exists, `GET /workspace` returns `{ snapshot, organization, role, isDemo }` built by `buildSnapshot()` from normalized tables. If the network is unavailable and a local cache exists, the app boots into offline cached mode.
2. **Mutations:** pages call named store methods (e.g., `sale`, `adjustStock`, `addBooking`) → typed API request → server domain transaction → refreshed snapshot returned → `applySnapshot()` preserves local-only UI prefs (`currentBranchId`, simulated offline flag) and caches it.
3. **Server domain rules:**
   - `recordSale`: loads item prices/costs from DB (never trusts client prices), validates enabled payment method, computes discount/VAT/total, credit limit, FonePay settled intent/amount match, invoice sequence in a transaction, inserts lines, deducts recipe ingredients or direct stock, writes movements, updates customer points/credit, frees table, marks KDS ticket for restaurants, audits.
   - `receivePurchase`: validates supplier/items, computes totals, increments stock & updates costs, writes purchase/lines/movements, supplier balance on credit.
   - `adjustStock`: ingredient or tracked item, blocks wastage beyond stock.
   - Bookings: adding a stay reserves an available room; check-in → occupied; checkout → cleaning; cancellation → available. Tables and rooms status endpoints.
   - Customers: khata payments cannot exceed balance; membership renewal extends from max(today, expiry).
   - Staff: attendance computed in Asia/Kathmandu date/time; clock-in → clock-out cycle.
   - CBMS: `demo` marks unsynced invoices, `http` POSTs a batch to `CBMS_URL` with bearer key (8s timeout, 502 on failure), `disabled` returns 503.
   - Payments: intent creation returns reference + QR payload; `simulate` only when `DEMO_PAYMENTS`; webhook settles by reference/amount.
4. **Reports:** snapshot selectors power UI; a server `/workspace/reports/summary` endpoint exposes period summary, P&L, VAT, mixes, top lists and trend series from the same selectors for API consumers.

---

## 5. Offline & sync

- **Offline toggle** (top bar) or browser `offline` event enters local mode; cash and credit sales are validated locally with the shared pure rules and appended to `WorkspaceState` as pending invoices.
- Each queued sale is persisted in `localStorage` (`khatalaya-queue-v1`) with a UUID `clientUuid` and minimal server payload; a cached snapshot (`khatalaya-cache-v1`) allows reload while the API is unreachable.
- Going online (or `online` event) calls `POST /sales/sync`; the server processes each sale transactionally and skips duplicates by unique `(org_id, client_uuid)`. Successful items leave the queue, failures remain with a toast; the canonical snapshot replaces local state.
- Digital payments are blocked offline; FonePay requires a server intent so it cannot settle offline.

---

## 6. Production operations

- **Env config** (`server/src/config.ts`, see `.env.example`): `PORT`, `NODE_ENV`, `APP_ORIGIN`, `ALLOWED_ORIGINS`, `DATABASE_PATH`, `SESSION_DAYS`, `COOKIE_SECURE`, `BCRYPT_ROUNDS`, `ALLOW_DEMO`, `DEMO_PAYMENTS`, `DEMO_RETENTION_HOURS`, `CBMS_MODE`, `CBMS_URL`, `CBMS_API_KEY`, `PAYMENT_WEBHOOK_SECRET`, `SERVE_STATIC`, `STATIC_ROOT`.
- **Build:** `tsc -b` (web) + `tsc -p tsconfig.server.json` + Vite production build + esbuild server bundle (`server/dist/index.js`, npm deps external).
- **Run:** `NODE_ENV=production node server/dist/index.js`; graceful shutdown on SIGINT/SIGTERM; hourly demo cleanup timer.
- **Backups:** `npm run backup` runs `VACUUM INTO` to a timestamped file under `backups/`. Schedule externally.
- **Static serving:** `serveStatic` serves `dist/`; non-file GETs fall back to `index.html` (SPA routes) with CSP allowing self scripts/styles/fonts/data images. API paths never fall back.
- **CI:** GitHub Actions `npm ci`, `npm test`, `npm run build`.

---

## 7. Verification

- 19 client/shared domain tests + 17 API integration tests using in-memory SQLite (auth, tenancy, RBAC, idempotent sync, payments/webhooks, CBMS, reports, vertical booking transitions, demo lifecycle).
- TypeScript strict build for both app and server.
- Manual Playwright verification: landing/auth UI, real signup → onboarding → seeded workspace, reload persistence, POS cash + FonePay QR + receipt, offline cash/credit queue and sync, catalogue create, team add + cashier RBAC (nav hidden, settings access denied), demo template switching, CSV export, mobile 390px overflow checks, production-bundle static serving under CSP.

---

## 8. Deliberate boundaries

Single-node SQLite architecture (swap repository queries for Postgres before horizontal scale), in-process rate limiting, provider-agnostic HMAC webhook plus demo payment intents (map real FonePay/eSewa/Khalti contracts), CBMS HTTP adapter target contract configurable, reminders/invites recorded in-app rather than wired to SMS/email vendors, browser print dialog for 80mm receipts, indicative payroll, partial UI localisation. See README "Honest scope notes".
