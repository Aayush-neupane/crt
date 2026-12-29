# NepalBiz OS — Architecture (as built)

This document describes what is implemented in this repository and how the demo maps to the production system described in [`prompt.md`](../prompt.md).

---

## 1. System shape

```
┌──────────────────────────────────────────────────────────────┐
│  Browser (React 19 + Vite + Tailwind v4)                     │
│                                                              │
│  /                Landing (marketing, industry explorer)     │
│  /start           Onboarding (pick vertical, seed workspace) │
│  /app/*           Workspace shell (sidebar, topbar, ⌘K)      │
│    dashboard      KPIs, charts, vertical widget, recent bills│
│    pos            catalogue, cart, VAT, payments, receipt    │
│    operations     KDS/tables · appointments · rooms/stays ·  │
│                   memberships/classes · expiry · reorders    │
│    inventory      stock, adjustments, GRN/purchases, moves   │
│    accounting     P&L, invoices, VAT/CBMS, expenses, journal │
│    customers      CRM, loyalty, udhaaro khata, payments      │
│    staff          attendance, roster, payroll preview        │
│    reports        trends, mixes, top lists, CSV export       │
│    settings       org, tax, payments, preferences, audit     │
└──────────────────────────────┬───────────────────────────────┘
                               │ pure transitions
                    ┌──────────▼───────────┐
                    │  WorkspaceState      │
                    │  lib/types.ts        │
                    └──────────┬───────────┘
                               │ persist
                    ┌──────────▼───────────┐
                    │ localStorage (demo)  │  → production: REST API + Postgres/SQLite
                    └──────────────────────┘
```

**Layers**
- `lib/types.ts` — single source of truth for entities and `WorkspaceState`.
- `lib/seed.ts` — deterministic seed builder per vertical (30 days of history + domain fixtures).
- `lib/calc.ts` + `lib/operations.ts` — pure business rules; every mutation returns a new state or throws a domain error.
- `lib/selectors.ts` — derived analytics and filters (no duplicated state).
- `lib/store.tsx` — React context: commit state, persist localStorage, toasts, offline queue simulation, theme/lang, workspace lifecycle.
- `components/` — reusable UI primitives, SVG charts, receipt, QR graphic, app shell, operations boards.
- `pages/` — one file per route; pages compose selectors + pure operations via the store.

---

## 2. Data model

| Entity | Key fields | Notes |
|---|---|---|
| `WorkspaceState` | verticalId, offline, org, branches, items, inventory, customers, suppliers, staff, attendance, invoices, purchases, expenses, payments, movements, heldOrders, tables, bookings, rooms, settings, audit, seq counters | Persisted under `nepalbiz-os-workspace-v1` |
| `Organization` | name, panVat, address, phone, email, fiscalYear, currency | Fiscal year derived from BS year |
| `Branch` | id, name, address, phone, isMain | Top-bar filter = `all` or branch id |
| `Item` | name, category, kind (`product/dish/service/medicine/membership`), price, cost, sku/barcode, trackStock/stock/reorderLevel, batch/expiryDate, prescriptionRequired, durationMin, station, recipe[] | Restaurant dishes use `recipe` → `inventory` ingredients; other verticals use direct tracked stock |
| `InventoryItem` | name, sku, category, unit, stock, reorderLevel, cost, batch/expiry, supplierId | Raw ingredients / backbar / housekeeping supplies |
| `Customer` | name, phone, points, creditBalance, creditLimit, tags, membership | Udhaaro + loyalty + membership in one entity |
| `Supplier` | name, phone, category, balance | Balance increases on credit GRNs |
| `Staff` / `Attendance` | role, salary, shift, branchId / date, clockIn, clockOut | Attendance keyed by staff + ISO date |
| `Invoice` | number, branchId, date, customer, lines[], subtotal/discount/vat/total, paymentMethod, status (`paid/credit`), cbmsSynced, pendingSync, orderType, tableId, kdsStatus | Immutable number `PREFIX-<BS year>-0001` |
| `Purchase` | number, supplier, lines[], subtotal, vat, total, paymentStatus | GRN increments stock and optionally supplier payable |
| `Expense` | category, description, amount, paymentMethod, branchId | Feeds P&L, ledger and cash/bank |
| `StockMovement` | refId, kind (`item/inventory`), type (`sale/purchase/adjustment/waste`), qty, note | Append-only stock audit |
| `HeldOrder` | lines, discount, orderType, tableId, customer, note | Parked POS carts |
| `TableDef` / `Room` | seats/zone/status · number/type/rate/floor/status | Restaurant floor and hotel room board |
| `Booking` | kind (`appointment/stay/class`), customer, service/class/room, staff, date/time, status, amount | Salon, hotel and gym schedules share one entity |
| `CreditPayment` | customerId, amount, method, date | Khata repayments |
| `Settings` | vatRate, invoicePrefix, theme, lang, lowStockAlerts, receiptFooter, paymentMethods | Per workspace |

All money transitions round to 2 decimals (`lib/calc.ts`); stock quantities round to 3 decimals for recipe deductions (kg/litre).

---

## 3. Core business rules

- **VAT:** exclusive 13% by default; `calcTotals` applies discount first, then VAT, with clamping so discount cannot exceed subtotal. VAT rate is editable in Settings and stored as a decimal fraction.
- **Invoice numbering:** `INV-<BS fiscal year>-<zero-padded seq>`; sequence increments only after successful validation.
- **Stock:** every sale deducts recipe ingredients (restaurant) or direct stock (tracked items), writes `StockMovement` rows, and allows overselling to go negative only through sales — wastage is rejected if it exceeds available stock.
- **Recipes:** quantity × ingredient qty deducted per sale; low-stock is `stock <= reorderLevel`; expiry urgency is `days <= 60` (with `expired` before 0 days).
- **Udhaaro (credit):** requires a customer; rejected when `creditBalance + total > creditLimit`; adds loyalty points (`floor(total / 100)`) to the customer; payments reduce balance and record a ledger entry.
- **Offline:** the offline toggle makes new invoices `pendingSync: true`; going online clears the flag for all queued invoices and reports the count. The flag and pending queue persist across reloads.
- **CBMS:** invoices start `cbmsSynced: false`; the Accounting action marks all pending invoices synced (demo replacement for the IRD API).
- **Bikram Sambat:** `nepali-date-converter` provides AD↔BS conversion; every receipt shows BS + AD; Nepali digits/months used when language is `ne`.
- **Bookings:** check-in marks the linked room `occupied`; check-out marks it `cleaning`; cancellation releases it; appointment/class statuses flow `upcoming → in-progress/completed` or `cancelled`; gym renewal extends expiry by 30 days from max(today, current expiry).
- **Branch filter:** dashboard, operations, inventory, accounting, customers, staff and reports respect `currentBranchId` (`all` or branch id); POS posts to the chosen billing branch.

---

## 4. APIs for a production backend

The pure transitions in `lib/operations.ts` map 1:1 to service methods. A REST/Next API would expose:

```
POST   /api/v1/auth/signup | login | refresh | otp/verify
GET    /api/v1/me | organizations | branches
CRUD   /api/v1/branches
GET    /api/v1/items?branch=&q=          POST/PATCH /api/v1/items
GET    /api/v1/inventory?branch=         POST /api/v1/inventory/adjust
POST   /api/v1/purchases                  (GRN: lines in, stock/payable updated)
GET    /api/v1/customers                 POST /api/v1/customers
POST   /api/v1/customers/:id/payments    POST /api/v1/customers/:id/reminders
POST   /api/v1/sales/invoices             (with Idempotency-Key for offline replay)
GET    /api/v1/invoices?from=&to=&branch=&cbms=
POST   /api/v1/invoices/sync-cbms
POST   /api/v1/expenses
GET    /api/v1/bookings?date=&kind=       POST/PATCH /api/v1/bookings
GET    /api/v1/rooms | PATCH /api/v1/rooms/:id/status
GET    /api/v1/staff | POST /api/v1/staff | POST /api/v1/attendance/toggle
GET    /api/v1/reports/sales | vat | pnl | stock
GET    /api/v1/audit-logs
```

Webhooks: payment gateway callbacks (FonePay/eSewa/Khalti/ConnectIPS signature verification), SMS/WhatsApp delivery receipts. All endpoints validate with Zod and enforce organization/branch scoping + role permissions server-side.

---

## 5. Offline & sync (demo → production)

**Demo:** offline is simulated in memory/localStorage; queued invoice count and banner make the flow visible.

**Production path:**
1. POS writes sale + stock deduction to SQLite (mobile) / IndexedDB (web) with an idempotency key and local monotonic sequence.
2. Background sync posts queued invoices when connectivity returns; server deduplicates by idempotency key and returns canonical invoice number.
3. Conflicts: server is source of truth for stock and invoice numbering; client merges price/catalogue updates; held orders stay local.
4. Sync status per invoice (`pendingSync` here) becomes a sync state machine with retry/backoff and conflict log.

---

## 6. Security, tenancy and compliance (production)

- Row-level `organization_id` scoping on every table; JWT access + httpOnly refresh cookies; MFA for owners/admins; API keys for integrations.
- RBAC roles: owner, admin, manager, cashier, accountant, HR, warehouse, field staff, auditor — branch-level visibility.
- Argon2/bcrypt passwords, TLS 1.3, encryption at rest, append-only audit log exported for tax retention (7 years), immutable invoice numbers.
- No card data stored (gateway redirect/QR only); CSRF/CORS allowlist + per-tenant and IP rate limits.
- VAT records and PAN/VAT printable invoices already follow the Nepali layout in the demo receipt; production adds CBMS credentials and official serial registration.

---

## 7. Verification

- `npm test` — 19 unit tests covering VAT math, BS conversion, seed integrity across six verticals, stock/recipe deduction, credit limits, offline sync, GRN payables, khata payments, CBMS sync.
- `npm run build` — strict TypeScript build + Vite production bundle.
- Browser verification (Playwright, local): all nine app routes, all six vertical templates, onboarding, POS cash/FonePay/credit/offline/hold flows, KDS progression, table reservation, inventory adjust/GRN, appointment/booking creation, hotel check-in/out, gym renewal/class completion, pharmacy write-off, customer add/payment, staff clock, accounting expense/CBMS, CSV download, command palette, mobile 390px layout with no horizontal overflow, dark mode, EN/NE toggle.

---

## 8. Deployment & roadmap

**Deploy (demo):** `npm run build` → static `dist/` (any static host; configure SPA fallback to `index.html`).

**CI:** GitHub Actions runs `npm ci`, `npm test`, `npm run build` on push/PR.

**Roadmap from `prompt.md`:**
- **Phase 1 (next):** Node/Postgres or SQLite backend implementing the API above, real auth/tenancy/RBAC, real offline IndexedDB sync, PDF/ESC-POS receipts.
- **Phase 2:** multi-branch stock transfers, supplier ledger workflows, CRM pipeline, HR payroll with SSF/tax rules, scheduled reports.
- **Phase 3:** manufacturing BOM/work orders, logistics/delivery app, marketing campaigns via SMS/WhatsApp, device/IoT integrations.
- **Phase 4:** remaining industry templates (logistics, manufacturing, education, real estate, agriculture, ecommerce, cinema, services), mobile apps, marketplace, live payment/IRD gateway credentials.
