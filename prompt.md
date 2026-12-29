# Build Prompt: NepalBiz OS — Unified Business Operations Platform for Nepal

## 0. Meta
- **Product name (working):** NepalBiz OS
- **Tagline:** One platform. Total control for your business.
- **Target market:** Nepal (SMEs and mid-market), with global multi-tenant capability.
- **Delivery model:** Modular SaaS (web + mobile), offline-capable POS.
- **Primary currency:** NPR. Secondary: USD/EUR for export businesses (optional).
- **Languages:** Nepali (Devanagari) + English (i18n from day 1).
- **Timezone:** Asia/Kathmandu. Calendar: Bikram Sambat (BS) primary, AD secondary.

---

## 1. Vision & Problem Framing
Businesses in Nepal juggle disconnected tools: spreadsheets, separate POS, accounting software, HR notebooks, WhatsApp for orders. Data is scattered, teams are siloed, reports take hours, decisions are made on incomplete information. Every extra tool adds complexity, cost, and compounding risk.

NepalBiz OS replaces disconnected tools with a single, unified system where everything works together automatically. A business starts with only the modules it needs and adds more as it grows — all modules share one data model, one auth, one audit trail.

---

## 2. Target Users & Roles
### 2.1 Organizations
- Single shop, multi-branch retail, restaurant groups, clinic chains, manufacturers, distributors, service providers, schools, real estate firms, ecommerce sellers.

### 2.2 Roles (RBAC)
- **Owner/Super Admin:** full control, billing, data export.
- **Admin:** configuration, users, branches.
- **Manager:** reports, approvals, staff oversight.
- **Cashier:** POS, sales, receipts.
- **Accountant:** ledger, VAT/TDS, reconciliation, reports.
- **HR Officer:** attendance, payroll, leave.
- **Warehouse Staff:** stock, GRN, transfers.
- **Field Staff:** deliveries, route updates (mobile).
- **Read-only Auditor:** reports and audit logs only.

### 2.3 Tenancy
- Organization → Branch/Location → User.
- Strict tenant isolation at DB row level (organization_id on every table).
- Branch-level data visibility configurable per role.

---

## 3. Nepal-Specific Requirements (First-Class)
1. **Currency & tax:** NPR; VAT 13%; TDS; PAN/VAT registration numbers; fiscal-year aware (Shrawan–Ashadh, BS).
2. **Dates:** Bikram Sambat display with AD conversion; Nepali fiscal periods; Nepali month names.
3. **Payments:** eSewa, Khalti, ConnectIPS, bank transfer, cash, cheque; Nepal QR generation; partial payments.
4. **Connectivity:** Offline-first POS and inventory; sync queue with conflict resolution; low-bandwidth UI (compressed payloads, lazy loading).
5. **Language:** Nepali (Devanagari) + English; Nepali number formatting (e.g., 1,00,000).
6. **Compliance:** VAT invoice format (Nepal), audit trails, data retention for tax (7 years), immutable invoice numbering.
7. **Local context:** Ward/municipality/province addresses; Nepali phone validation (+977); NRB-friendly reporting; Nepali calendar holidays.
8. **Notifications:** SMS (Sparrow SMS / Aakash SMS), WhatsApp Business API, email.

---

## 4. Module Catalog (Modular, Opt-In)
Each module is independently enableable per organization. Modules share entities: Product, Customer, Supplier, Invoice, Payment, Branch, User.

### 4.1 POS & Billing
- Fast checkout, barcode scan, weight-scale integration.
- Multiple payment methods, split payments, credit sales.
- Receipt printing (thermal 58/80mm), digital receipt (PDF/WhatsApp).
- Offline mode with local queue; sync on reconnect.
- Discount rules, loyalty points, coupon codes.
- Hold/park bills, table management (restaurant), kitchen display (KDS).

### 4.2 Inventory & Warehouse
- Multi-location stock; real-time levels.
- Batches, serial numbers, expiry tracking.
- Reorder levels, low-stock alerts.
- Stock adjustments, transfers between branches, stock counts.
- FIFO/FEFO costing; landed cost.

### 4.3 Accounting & Finance
- Chart of accounts (Nepal standard).
- Double-entry ledger; journal entries.
- VAT (output/input) computation; TDS.
- P&L, Balance Sheet, Cash Flow, Trial Balance.
- Bank reconciliation; cash book.
- Fiscal year management (BS); period lock.

### 4.4 Purchases & Sales
- Purchase orders, GRN, purchase invoices.
- Sales orders, delivery notes, sales invoices.
- Credit/debit notes; returns.
- Supplier/customer ledgers; aging reports.

### 4.5 CRM
- Leads, contacts, companies.
- Pipeline (Kanban) with stages.
- Follow-up tasks, reminders, WhatsApp/SMS templates.
- Customer 360: purchase history, outstanding, notes.

### 4.6 Human Resources
- Employee records, documents.
- Attendance (manual/biometric/geo-fence).
- Leave management (Nepal public holidays).
- Payroll with tax (SSF, income tax brackets), payslips.
- Onboarding checklists.

### 4.7 Manufacturing
- Bill of Materials (BOM).
- Work orders, production runs, material consumption.
- WIP tracking; yield/loss.
- Costing per batch.

### 4.8 Project Management
- Projects, tasks, subtasks, Kanban/Gantt.
- Time tracking; resource allocation.
- Milestones, dependencies.

### 4.9 Logistics & Delivery
- Fleet/vehicle management.
- Route planning, delivery tracking.
- Driver app; proof of delivery (photo/signature).
- Fuel & maintenance logs.

### 4.10 Marketing
- Campaign builder (SMS/WhatsApp/Email).
- Audience segmentation.
- Performance tracking (open/click/conversion).

### 4.11 IoT & Devices
- Weighing scales, barcode/QR scanners, thermal printers, KDS screens.
- Device pairing and health monitoring.

### 4.12 Reporting & Analytics
- Dashboards (sales, purchases, inventory, finance, HR).
- Hourly/daily/weekly/monthly trends.
- Top products, customers, suppliers.
- Export: PDF, Excel, CSV.
- Scheduled reports via email/WhatsApp.

### 4.13 System Setup
- Users & roles, branches, tax rates, number series.
- Integrations (payment gateways, SMS, WhatsApp, accounting export).
- Branding (logo, colors), themes (light/dark).
- Data import/export; backup.

---

## 5. Industry Templates (Pre-Configured Workspaces)
Provide demo workspaces with realistic seed data for:
1. Bar & Restaurant (POS, KDS, inventory, table management)
2. Hotel & Lodge (reservations, housekeeping, billing)
3. Mart & Super Market (POS, inventory, reorder)
4. Pharmacy / Clinic (patients, prescriptions, compliance)
5. Warehouse / Logistics (WMS, fleet, tracking)
6. Salon & Spa (bookings, services, staff)
7. Manufacturing (BOM, production)
8. Gym (memberships, attendance)
9. Cinema (ticketing, concessions)
10. Real Estate & Construction
11. Agriculture (crops, livestock, supply chain)
12. Education & Training (courses, attendance, fees)
13. Ecommerce (store, orders, fulfillment)
14. Media & Content (publishing, distribution)

Each template includes: sample products/services, customers, suppliers, transactions, and a guided tour.

---

## 6. Core User Flows
### 6.1 Onboarding
1. Sign up (email/phone OTP).
2. Create organization + first branch.
3. Choose industry template or blank.
4. Select modules.
5. Guided setup wizard (tax, number series, branding).
6. Land on dashboard with sample data tour.

### 6.2 Daily Sales (POS)
1. Open shift (cash float).
2. Add items (scan/search).
3. Apply discounts/coupons.
4. Select payment method(s).
5. Print/digital receipt.
6. Close shift with cash reconciliation.

### 6.3 Month-End (Accounting)
1. Lock period.
2. Review VAT report; generate VAT invoice summary.
3. Bank reconciliation.
4. Generate P&L, Balance Sheet.
5. Export for auditor/tax filing.

### 6.4 Inventory Replenishment
1. Low-stock alert.
2. Create PO.
3. Receive GRN.
4. Stock updated; supplier ledger updated.

---

## 7. Data Model (Core Entities)
- **Organization** (id, name, pan_vat, address, fiscal_year_start, currency, timezone, locale)
- **Branch** (id, org_id, name, address, is_default)
- **User** (id, org_id, email, phone, role, branch_access[])
- **Product** (id, org_id, sku, name, category, unit, tax_rate, price, cost, reorder_level, is_active)
- **ProductVariant** (id, product_id, attributes, price, cost, barcode)
- **Batch** (id, product_id, branch_id, batch_no, mfg_date, expiry_date, qty, cost)
- **Customer** (id, org_id, name, phone, email, pan_vat, credit_limit, balance)
- **Supplier** (id, org_id, name, phone, pan_vat, balance)
- **Invoice** (id, org_id, branch_id, type[sale/purchase], number, date_bs, date_ad, customer_id/supplier_id, items[], subtotal, tax, total, status)
- **InvoiceItem** (id, invoice_id, product_id, batch_id, qty, price, tax, discount)
- **Payment** (id, invoice_id, method, amount, reference, date)
- **StockMovement** (id, product_id, branch_id, batch_id, type[in/out/transfer/adjust], qty, reference_id, date)
- **Employee** (id, org_id, name, pan, position, salary, branch_id)
- **Attendance** (id, employee_id, date, check_in, check_out, status)
- **PayrollRun** (id, org_id, period, items[], total)
- **AuditLog** (id, org_id, user_id, action, entity_type, entity_id, diff, timestamp)
- **Notification** (id, org_id, user_id, channel, template, status, sent_at)

All tables: `created_at`, `updated_at`, `deleted_at` (soft delete), `organization_id`.

---

## 8. API Design
### 8.1 Style
- REST + typed server functions (tRPC-style) for internal; REST for external integrations.
- Versioned: `/api/v1/...`.
- Auth: JWT (access + refresh) + session cookies for web; API keys for integrations.

### 8.2 Key Endpoints
- `POST /api/v1/auth/signup`, `/login`, `/otp/verify`, `/refresh`
- `GET/POST /api/v1/organizations`, `/branches`
- `GET/POST /api/v1/products`, `/inventory/stock`, `/inventory/movements`
- `POST /api/v1/sales/invoices`, `GET /api/v1/sales/invoices/:id`
- `POST /api/v1/purchases/orders`, `/purchases/grn`
- `GET /api/v1/reports/sales`, `/reports/vat`, `/reports/pnl`
- `POST /api/v1/payments/webhook/esewa`, `/khalti`, `/connectips`
- `GET /api/v1/audit-logs`
- `POST /api/v1/notifications/send`

### 8.3 Webhooks
- Payment gateway callbacks (verify signature).
- SMS/WhatsApp delivery receipts.

### 8.4 Rate Limiting & Security
- Per-tenant rate limits; IP-based for auth.
- CSRF protection for web; CORS allowlist.
- Input validation (Zod) on all endpoints.
- SQL injection prevention (parameterized queries / ORM).

---

## 9. Offline & Sync Engine
- **Local store:** IndexedDB (web) / SQLite (mobile).
- **Sync queue:** operations stored locally with idempotency keys.
- **Conflict resolution:** last-write-wins for non-financial; manual merge for invoices; server is source of truth for stock.
- **Offline scope:** POS sales, stock adjustments, customer creation.
- **Sync triggers:** on reconnect, on app foreground, manual.
- **Status indicator:** online/offline badge; pending sync count.

---

## 10. Security, Privacy & Compliance
- Encryption at rest (DB) and in transit (TLS 1.3).
- Password hashing (argon2/bcrypt).
- MFA (TOTP/SMS) for admin roles.
- Row-level security (tenant isolation).
- Audit log immutability (append-only).
- Data export (GDPR-style) for organization owner.
- Account deletion flow with legal retention of tax records.
- Regular backups (daily) with point-in-time recovery.
- No storage of card data; PCI scope avoided (redirect to gateways).

---

## 11. Integrations
- **Payments:** eSewa, Khalti, ConnectIPS, bank APIs.
- **SMS:** Sparrow SMS, Aakash SMS.
- **WhatsApp:** Business API (Meta) for receipts, reminders, campaigns.
- **Accounting export:** Tally, Excel.
- **Hardware:** thermal printers (ESC/POS), barcode scanners, weighing scales, KDS screens.
- **Ecommerce:** Shopify/WooCommerce sync (future).

---

## 12. UX & Design System
- **Style:** Clean, modern, data-dense but readable; light/dark themes.
- **Colors:** Primary green (#145C36), accent bright green, neutral grays, semantic colors (success/warning/danger).
- **Typography:** Sora (headings), Inter (body); Nepali via Noto Sans Devanagari.
- **Layout:** Sidebar navigation (collapsible), top bar (search, notifications, profile), main content area, right panel for details.
- **Components:** shadcn/ui + Tailwind; accessible (WCAG 2.1 AA).
- **Mobile:** Responsive; dedicated mobile POS view; bottom nav for field staff.
- **Empty states:** helpful illustrations + next action.
- **Loading:** skeletons, not spinners where possible.
- **Errors:** inline, actionable, never blame user.

---

## 13. Reporting & Analytics
- **Dashboards:** Sales today, purchases, income, expense, hourly sales chart, top products, top customers, top suppliers.
- **Filters:** date range (BS/AD), branch, product, customer, staff.
- **Exports:** PDF (branded), Excel, CSV.
- **Scheduled:** daily/weekly/monthly email/WhatsApp.
- **Audit reports:** user activity, changes, login history.

---

## 14. Non-Functional Requirements
- **Performance:** Page load < 2s (3G); API p95 < 300ms; POS transaction < 1s.
- **Availability:** 99.9% uptime.
- **Scalability:** 10k concurrent users; horizontal scaling.
- **Observability:** structured logs, metrics, tracing, error tracking (Sentry).
- **Testing:** unit + integration + E2E; 80% coverage on core logic.
- **CI/CD:** automated tests, lint, type-check, deploy on merge.

---

## 15. Phased Delivery Roadmap
### Phase 1 — MVP (8–10 weeks)
- Auth & tenancy (org, branch, users, roles).
- Product & inventory (single location).
- POS (online) + receipts.
- Basic accounting (sales/purchase ledger, VAT summary).
- Dashboard + audit log.
- Admin setup (tax, number series, branding).

### Phase 2 — Core Operations (6–8 weeks)
- Multi-branch inventory + transfers.
- Purchases (PO, GRN) & supplier ledger.
- CRM (leads, pipeline, follow-ups).
- HR (attendance, basic payroll).
- Offline POS sync.
- Reporting (sales, inventory, VAT).

### Phase 3 — Advanced (8–10 weeks)
- Manufacturing (BOM, work orders).
- Logistics & delivery tracking.
- Marketing campaigns (SMS/WhatsApp).
- IoT device integrations.
- Advanced analytics & scheduled reports.

### Phase 4 — Scale & Ecosystem (ongoing)
- Industry templates with seed data.
- Payment gateway live integrations.
- Mobile apps (iOS/Android).
- Ecommerce sync.
- Marketplace for third-party integrations.

---

## 16. Success Metrics
- Time to first transaction: < 1 hour from signup.
- Report generation: < 5s for standard reports.
- Offline POS: works without connectivity; syncs within 30s of reconnect.
- User adoption: 60% weekly active users among onboarded orgs.
- NPS: > 40 within 6 months.

---

## 17. Non-Goals (v1)
- Not a full ERP for enterprises > 500 users.
- Not a website builder or ecommerce storefront (integrations only).
- Not a banking/financial institution (no deposit handling).
- No custom accounting beyond standard Nepal chart of accounts.

---

## 18. Deliverables Expected from the Build
1. **Architecture doc** (system, data, deployment).
2. **Data model** (ERD + migrations).
3. **API spec** (OpenAPI).
4. **Design system** (Figma tokens + component library).
5. **Module specs** (per-module user stories + acceptance criteria).
6. **Test plan** (unit/integration/E2E).
7. **Deployment runbook** (CI/CD, infra, monitoring).
8. **Seed data** (industry templates).
9. **Documentation** (admin guide, user guide, API docs).

---

## 19. Nepal-Specific Edge Cases to Handle
- Bikram Sambat date conversion accuracy (including leap years).
- VAT invoice numbering resets per fiscal year.
- Nepali phone numbers with/without country code.
- Multi-currency for import/export businesses.
- Power outages: offline POS must not lose data.
- Low-end Android devices: optimize bundle size, lazy load.
- Nepali Unicode rendering in PDFs (use Devanagari-capable fonts).
- Province/ward address hierarchy changes (federal restructuring).

---

## 20. Open Questions
- Which payment gateways to prioritize for v1 (eSewa vs Khalti vs ConnectIPS)?
- Should payroll include SSF/CIT calculations in v1 or v2?
- Multi-language: Nepali-first or English-first for admin?
- On-premise option for large enterprises?

---

*End of prompt. Use this as the master specification for planning, design, and implementation.*
