# NepalBiz OS

**One platform. Total control for your business.**

A unified business operations platform for Nepal, built after reverse-engineering the restaurant SaaS context of [SajiloRMS](https://sajilorms.com/) and [RestroPasa](https://restropasa.com/) and extending the same core to **six business verticals**: restaurant & cafe, retail & grocery, pharmacy & clinic, salon & spa, gym & fitness, and hotel & lodge.

The marketing site and a fully interactive, persistent demo workspace live in this repo. No signup, no backend, no card — open it and start clicking.

---

## What is inside

### 1. Marketing site (`/`)
- Hero with a live product collage, 6-vertical ticker, stats band and conversion-focused pricing in NPR.
- **Interactive industry explorer** — switch between the six templates and preview their workflow (floor + KDS, reorder list, expiry radar, appointment book, class/renewal board, room board).
- Bento feature grid, 3-step onboarding story, Nepal-first section (BS calendar, VAT 13% / CBMS, FonePay QR, offline, Nepali/English, multi-branch).
- Four-tier pricing with monthly/yearly toggle (Starter NPR 999, Growth NPR 1,499, Professional NPR 1,999, Enterprise custom).
- Scenarios, 8-question FAQ, CTA, footer, EN/नेपाली toggle, responsive nav.

### 2. Onboarding (`/start`)
- Pick one of six industry templates, rename the business and first branch, and launch a seeded workspace with **~300 bills, 30 days of history, staff, customers, suppliers, stock and domain objects** (tables, appointments, rooms, memberships, batches).
- Existing workspaces show a resume banner; launching another template replaces the current demo workspace (explicitly warned).

### 3. Workspace app (`/app`)
| Area | What works |
|---|---|
| **Dashboard** | Today's sales/bills/avg ticket/VAT, 14-day bar chart, payment-mix donut, top sellers, low stock, vertical-specific "today" panel (KDS + floor, reorder list, expiry radar, appointments, memberships, front desk). |
| **POS & Billing** | Category tabs, search, item grid with Rx/Low/Expiring flags, vertical order types, table picker, customer picker, qty steppers, note, %/NPR discount, VAT 13%, six payment methods, FonePay dynamic QR modal, receipt modal with print support, hold/restore orders, credit-limit validation. |
| **Operations** | Restaurant: KDS lanes (new → preparing → ready → served) + floor map + order history. Salon: appointment book + new appointment. Hotel: room board, stays, check-in/out, new booking. Gym: memberships with renewals, class board. Pharmacy: expiry radar with write-offs. Retail: sales log + reorder cards. |
| **Inventory** | Unified stock table (catalogue items + ingredients/supplies), low-stock & expiry filters, stock value, adjust/wastage modal, multi-line purchase/GRN modal with supplier payable, recent movements, supplier & purchase lists. |
| **Accounting** | Period switcher; P&L overview, VAT snapshot, category mix, sales invoices with receipt view, VAT return with CBMS sync action, expenses + add-expense modal, double-entry journal + trial balance. |
| **Customers** | Search/filter, add customer, customer 360 modal with loyalty points, udhaaro credit khata, receive payment, WhatsApp/SMS reminder (demo), recent purchases and credit ledger. |
| **Staff** | Attendance clock in/out, shift roster, payroll preview (indicative SSF/tax), add staff modal. |
| **Reports** | Period trends (hourly/daily), payment mix, top items/customers, category mix, peak hours, branch comparison, CSV export. |
| **Settings** | Business profile, PAN/VAT, VAT rate, invoice prefix, receipt footer, payment method toggles, branch add, dark/light theme, EN/नेपाली, low-stock alerts, JSON export, clear/reset workspace, audit trail. |

Cross-cutting:
- **Nepal-first:** NPR formatting (en-IN grouping), VAT 13% invoices, Bikram Sambat dates beside AD, IRD CBMS sync simulation, eSewa/Khalti/FonePay, udhaaro, Nepali Devanagari font.
- **Offline simulation:** toggle offline in the top bar; sales still complete, queue with visible pending count, and sync when you go back online. Offline state and queue survive reload.
- **Command palette:** `⌘K` / topbar search jumps to pages, catalogue items, customers and invoices.
- **Persistence:** workspace saved to `localStorage`; theme and language persist; reset or switch template any time.
- **Accessibility & responsiveness:** keyboard-focus rings, modal escape/overlay close, reduced-motion support, no horizontal overflow at 390px across app pages.

---

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build
npm run preview    # preview dist
npm test           # vitest unit suite
```

Tech: React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, Lucide icons, `nepali-date-converter`, self-hosted variable fonts (Sora, Inter, Noto Sans Devanagari).

---

## Suggested demo path

1. From `/`, click **Explore live demo** → pick a template → **Launch my workspace**.
2. On **POS**, add Chicken Momo + Masala Tea, hold the order, restore it, choose **FonePay** → **Show QR** → **Mark as paid** → view/print receipt.
3. Toggle **Online → Offline**, make a cash sale, open **Operations** to see the new KDS ticket, mark it preparing/ready/served, switch to **Tables** and reserve a table.
4. Go back online to sync the queued invoice; open **Accounting → VAT return** and sync CBMS.
5. Adjust stock / receive a purchase in **Inventory**, receive an udhaaro payment in **Customers**, clock a staff member in **Staff**, export CSV in **Reports**, and try dark mode + नेपाली in **Settings**.
6. Switch industry from the sidebar workspace card to try **Pharmacy**, **Salon**, **Gym**, **Hotel** or **Retail**.

---

## Architecture

```
src/
  lib/
    types.ts        Domain entities (org, branches, items, stock, invoices, customers, bookings, rooms…)
    seed.ts         Deterministic 30-day seed generator for all six verticals
    operations.ts   Pure state transitions (makeSale, stock adjust/GRN, expenses, khata, attendance…)
    selectors.ts    Derived analytics, stock helpers, VAT/P&L, ledgers, KDS/booking filters
    store.tsx       React context store with localStorage persistence, toasts, offline sync
    format.ts       NPR, dates, Bikram Sambat, payment labels
    calc.ts         Cart totals & VAT math
    verticals.ts    Vertical metadata, modules and defaults
    i18n.ts         EN + Nepali dictionary
  components/       UI primitives, charts, QR, receipt, app shell, operations boards
  pages/            Landing, Onboarding, Dashboard, POS, Operations, Inventory, Accounting,
                    Customers, Staff, Reports, Settings
docs/
  REVERSE_ENGINEERING.md   Findings from SajiloRMS + RestroPasa and how they shaped this build
prompt.md           The original NepalBiz OS product brief
```

**Data flow:** every UI action calls a pure function in `lib/operations.ts` (or store helper) against one immutable `WorkspaceState`; the provider commits the new state, persists it, and surfaces validation errors/success through toasts. No page keeps duplicate domain state — POS, inventory, KDS, khata, VAT and reports all read the same arrays. A sale updates invoice sequence, stock (direct stock or recipe ingredients), movements, customer points/credit and audit in one transition.

**Testing:** `src/lib/core.test.ts` covers money/VAT rounding, BS date conversion and Nepali digits, seed integrity for all six verticals, stock deduction (direct + recipe), credit-limit enforcement, offline queue/sync, purchase receiving/payables, khata payments and CBMS sync. 19 tests, all passing. Build and interactive browser flows (all pages, vertical flows, POS/offline/FonePay, CRUD actions, CSV download, mobile layout) were verified locally.

---

## Reverse engineering context

See [`docs/REVERSE_ENGINEERING.md`](docs/REVERSE_ENGINEERING.md) for the full teardown:
- **SajiloRMS:** restaurant-management positioning, one-time NPR 25k/45k licence + AMC, table/QR-menu/analytics anchor features, multi-platform downloads, Itahari base.
- **RestroPasa:** subscription NPR 999–1,999/mo, FonePay dynamic QR, KDS/BDS, offline-first, recipe costing, udhaaro + loyalty, double-entry accounting + IRD CBMS, rich JSON-LD/SEO and product-UI hero collage.
- **Gap → NepalBiz OS:** same Nepal-first primitives extended into a multi-vertical, unified-ledger product with accessible NPR subscription pricing and a genuinely interactive demo.

---

## Scope & production notes

This repository is a **front-end product demo** with a simulated backend surface:
- Data lives in this browser only (localStorage); there is no multi-tenant API/auth/database yet.
- FonePay QR, eSewa/Khalti settlement, WhatsApp/SMS reminders, CBMS sync, JSON backup and offline sync are simulated locally.
- Print uses the browser print dialog with an 80mm receipt layout; hardware ESC/POS, barcode scanners and weight scales are not wired up.
- Payroll is an indicative estimate, not a statutory SSF/tax calculation.

The roadmap and full target architecture (multi-tenant auth, offline IndexedDB/SQLite sync, real payment/IRD integrations, hardware, mobile apps) are described in [`prompt.md`](prompt.md).
