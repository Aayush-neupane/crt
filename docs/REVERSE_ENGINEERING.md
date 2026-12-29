# Reverse Engineering: SajiloRMS & RestroPasa

Both sites sell restaurant management / POS software in Nepal. We inspected their public HTML, JS bundles, CSS tokens and embedded structured data (JSON-LD) to extract product scope, pricing, positioning and UX patterns, then used that context to design **NepalBiz OS** for many business types instead of restaurants only.

---

## 1. SajiloRMS — https://sajilorms.com/

### Snapshot
- **Company:** Sajilo Software, Itahari-6, Sunsari, Nepal · +977 025580011
- **Positioning:** "Organize Restaurant — Manage Restaurant effortlessly with your powerful platform. Go from traditional to tech-driven in an instant."
- **Platforms:** Android, iOS, Windows (x64), macOS
- **Social proof:** "Trusted by thousands of Restaurant" + logos (Arabica Coffee, Chintan Chautari, Donut Drool, Foodshala, Majheri, Siblings Coffee, Syanko Katti Rolls, The Saze Restaurant & Bar)
- **Stack:** Next.js (App Router, RSC payloads) + Tailwind, Inter font, indigo (#4f39f6) accent, dark ink (#121213), generous whitespace.

### How it works
1. Setup & Configure
2. Multi-device Support
3. Order Management
4. Accounting & Reports
- "Ready in less than 5 minutes" promise.

### Feature pillars
| Pillar | Marketing stat | What it does |
|---|---|---|
| Smart Table Management | 100% table efficiency | Live occupancy, reservations, seating optimisation |
| Digital Menu & Ordering | 3x faster service | QR table ordering, fewer order errors |
| Real-Time Analytics | 40% revenue growth | Sales, popular dishes, peak hours, staff performance |
| Inventory & Billing | 99.9% accuracy | Live stock, low-stock alerts, instant bills |

Other capabilities named in pricing: POS, order management, basic/completed inventory, customer & vendor ledgers, basic/advanced reports, multi-outlet, mobile app, chart of accounts, print stations & sections, service personnel management, KDS, recipe management, priority support, custom POS configurations, order tracking/cancellation logs, dedicated account manager.

### Pricing (one-time licence + AMC, excl. VAT)
- **Basic — NPR 25,000 + AMC:** small restaurants & cafes; POS, order management, basic inventory, customer & vendor ledgers, basic reports, multi-outlet, mobile app.
- **Professional — NPR 45,000 + AMC (Most Popular):** growing restaurants; advanced POS, full inventory, chart of accounts, print stations, service personnel, KDS, advanced billing & reports, recipe management, priority support.
- **Custom — Custom pricing:** large restaurants & chains; multi-outlet sync, custom pricing/rates, order tracking & cancellation logs, advanced POS configs, dedicated manager, 24/7 support, custom workflows, staff training.
- All plans include free demo + training. Prices exclusive of VAT.

### UX / conversion patterns
- Single long landing page: hero → platform downloads → client logos → 4-step how-it-works → 4 feature cards → 3 pricing cards → FAQ accordion → contact form → footer.
- FAQ covers onboarding first step, separate financial entities, multiple outlets, POS, report types.
- Contact section with name/company/email/phone/subject/message + direct phone/address.

---

## 2. RestroPasa — https://restropasa.com/

### Snapshot
- **Company:** RRD Technologies Private Limited, Kathmandu · +977-9843803426
- **Positioning:** "RestroPasa: Restaurant POS & Management for Nepal" — all-in-one platform for restaurants, cafes, bars, bakeries and cloud kitchens.
- **Hero:** "Run your whole restaurant from one system" / "Take orders, run the kitchen, track stock and settle bills, even when the internet drops."
- **Proof:** 30+ cities, restaurant logos (60 Beans, Bar Pipal, Friends of Mine, Hamro Jhamghat, Pachali Bhairab, Food Dude, Thapa Restro & Bar, Rangeli NYC, The Location, Aamlaa's Caffotea, Protein Point, Arose Cafe, 99 Bhansa), 3 named testimonials.
- **Stack:** React 19 + Vite SPA (prerendered semantic fallback + JSON-LD), custom "boardui" design system, Inter font, red-orange accent (`#f01f0e`), warm stone neutrals, rounded-3xl cards, subtle rise animations, PWA manifest.
- **SEO/LLM:** rich JSON-LD (`WebSite`, `Organization`, `SoftwareApplication`, `SiteNavigationElement`, `FAQPage`), geo tags for Kathmandu, bilingual hreflang intent, full sitemap of pages (features, pricing, docs, blog, demo, referral, changelog, roadmap, about, careers, press, help, contact, status, privacy, terms).

### Feature catalogue (from bundle + pricing comparison)
**Point of sale & billing:** Smart Touch POS, quick billing, split/merge bills, modifiers, FonePay Dynamic QR (exact bill amount, scannable by eSewa/Khalti/bank apps, auto-closes bill), cash/card, 58/80mm thermal printing over Bluetooth/WiFi/USB/LAN, 100% offline mode with cloud auto-sync, table & floor map, daily shift close / Z-report.

**Kitchen & service:** Kitchen Display System (KDS) with station routing and ticket age colouring, Bar Display (BDS), customer QR menu + contactless ordering, smart delivery/in-house rider dispatch, commission-free direct ordering portal.

**Inventory & costing:** live ingredient stock, recipe-level deduction, food margin costing, low-stock alerts, supplier ledger + purchase orders, wastage tracking.

**Customers, staff & security:** Udhaaro (digital credit khata) with WhatsApp reminders, digital loyalty pass, 100 SMS/branch/month (NPR 0.95 after), reviews & table feedback, promotions/happy hours/combos, staff attendance with PIN/biometric clock-in, expense tracking, encrypted daily backups.

**Accounting, tax & scale:** double-entry accounting (COA, journal, ledger, trial balance, P&L), Nepal VAT returns & sales registers, CBMS / Nepal IRD real-time invoice sync, multi-branch consolidated reports, custom API, dedicated manager.

### Pricing (subscription in NPR, 7-day free trial, no card; yearly = 2 months free)
| Plan | Monthly | Yearly | Notes |
|---|---|---|---|
| Starter | NPR 999 (orig. 1,499) | NPR 9,999 | Most popular; full FOH, kitchen, billing, inventory, loyalty, delivery |
| Growth | NPR 1,499 (orig. 1,999) | NPR 14,999 | Adds double-entry accounting + VAT registers |
| Professional | NPR 1,999 (orig. 2,499) | NPR 19,999 | Adds CBMS / IRD real-time invoice sync |
| Enterprise | Custom | Custom | Multi-branch, API, dedicated manager, custom integrations |

### UX / conversion patterns
- Hero with CSS-rendered dashboard collage / phone mockups: real product UI tiles (Today's Revenue NPR 48,350, Kitchen Display tickets with age, low-stock card, payment modal).
- Trust marquee → problem/solution narrative → feature grid → product deep-dive → pricing with monthly/yearly toggle + detailed comparison table → FAQ → CTA.
- Pricing anchored low (subscription) vs SajiloRMS's high one-time licence + AMC.
- Nepal-specific trust builders: offline-first, IRD/CBMS, FonePay QR, Nepali support hours, local phone/WhatsApp support, works on existing devices.

---

## 3. Shared context & gaps

### What both validate
- Nepali SMBs buy **local compliance + payments + offline reliability**, not generic POS.
- Must-haves: NPR pricing, 13% VAT invoices, IRD/CBMS, eSewa/Khalti/FonePay QR, thermal printers, low-stock alerts, multi-outlet, staff attendance, customer credit (udhaaro), local Nepali support.
- Restaurants are the wedge, but the same primitives (catalogue, cart, stock, ledger, staff, reports) apply to every Nepali SMB.

### Gaps we extend in NepalBiz OS
1. **Vertical lock-in:** both are restaurant-only. NepalBiz OS ships industry templates: restaurant & cafe, retail/grocery, pharmacy, salon & spa, gym & fitness, hotel & lodge — each with its own catalogue, workflow, dashboard widgets and seed data.
2. **Fragmented stack:** competitors cover POS+inventory OR accounting. NepalBiz OS unifies POS, inventory, purchases, accounting/VAT, CRM/udhaaro, staff, reports and multi-branch under one data model and one audit trail.
3. **Pricing accessibility:** SajiloRMS's NPR 25k–45k upfront + AMC blocks micro-businesses; RestroPasa's NPR 999/mo is restaurant-scoped. We keep transparent NPR subscription tiers that work for any vertical.
4. **Nepal-first depth:** BS calendar dates alongside AD everywhere, Nepali/English toggle, Devanagari font support, VAT 13% + CBMS sync visibility, offline queue that visibly syncs on reconnect, QR payment demo flow.
5. **Modern UX:** reference sites rely on static marketing collages. Our live demo is an actual interactive, persistent workspace where every module reads/writes the same data.

---

## 4. Design direction for NepalBiz OS
- **Brand:** deep forest green `#145C36` + bright lime accent `#B8E62E` on warm paper backgrounds — trustworthy, local, distinct from RestroPasa red and SajiloRMS indigo.
- **Type:** Sora (display), Inter (body), Noto Sans Devanagari (Nepali) — self-hosted for offline/fast loads.
- **Marketing:** SajiloRMS's clear step narrative + RestroPasa's product-UI-in-hero and pricing comparison patterns, reframed as "one system, tuned for your business" with an interactive industry explorer.
- **Product:** collapsible sidebar, top bar with branch switcher, BS/AD date, offline indicator, command search, theme + language toggles; data-dense but calm cards; tabular numerals; skeleton/empty states; accessible focus states.
