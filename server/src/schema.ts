export const MIGRATIONS: { version: number; name: string; sql: string }[] = [
  {
    version: 1,
    name: 'initial',
    sql: `
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_users_email ON users(lower(email));

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  active_org_id TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT
);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

CREATE TABLE organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  pan_vat TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'NPR',
  fiscal_year TEXT NOT NULL DEFAULT '',
  vertical_id TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE org_members (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('owner','admin','manager','cashier','accountant','hr','warehouse','auditor')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (org_id, user_id)
);
CREATE INDEX idx_org_members_user ON org_members(user_id);

CREATE TABLE branches (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  is_main INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  PRIMARY KEY (org_id, id)
);

CREATE TABLE settings (
  org_id TEXT PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  vat_rate REAL NOT NULL DEFAULT 0.13,
  invoice_prefix TEXT NOT NULL DEFAULT 'INV',
  theme TEXT NOT NULL DEFAULT 'light',
  lang TEXT NOT NULL DEFAULT 'en',
  low_stock_alerts INTEGER NOT NULL DEFAULT 1,
  receipt_footer TEXT NOT NULL DEFAULT '',
  payment_methods TEXT NOT NULL DEFAULT '{"cash":true,"fonepay":true,"esewa":true,"khalti":true,"card":true,"credit":true}',
  invoice_seq INTEGER NOT NULL DEFAULT 0,
  purchase_seq INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE items (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'product',
  price REAL NOT NULL DEFAULT 0,
  cost REAL NOT NULL DEFAULT 0,
  sku TEXT,
  barcode TEXT,
  unit TEXT,
  track_stock INTEGER NOT NULL DEFAULT 0,
  stock REAL,
  reorder_level REAL,
  expiry_date TEXT,
  batch TEXT,
  supplier_id TEXT,
  prescription_required INTEGER NOT NULL DEFAULT 0,
  duration_min INTEGER,
  station TEXT,
  recipe TEXT,
  description TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (org_id, id)
);

CREATE TABLE inventory_items (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  sku TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT 'pcs',
  stock REAL NOT NULL DEFAULT 0,
  reorder_level REAL NOT NULL DEFAULT 0,
  cost REAL NOT NULL DEFAULT 0,
  expiry_date TEXT,
  batch TEXT,
  supplier_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (org_id, id)
);

CREATE TABLE customers (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT,
  address TEXT,
  pan TEXT,
  points INTEGER NOT NULL DEFAULT 0,
  credit_balance REAL NOT NULL DEFAULT 0,
  credit_limit REAL NOT NULL DEFAULT 5000,
  joined_at TEXT NOT NULL,
  tags TEXT,
  membership TEXT,
  last_reminder_at TEXT,
  notes TEXT,
  PRIMARY KEY (org_id, id)
);

CREATE TABLE suppliers (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  pan TEXT,
  category TEXT,
  balance REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (org_id, id)
);

CREATE TABLE staff (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT '',
  phone TEXT,
  salary REAL NOT NULL DEFAULT 0,
  branch_id TEXT,
  joined_at TEXT NOT NULL,
  shift TEXT NOT NULL DEFAULT 'Morning',
  PRIMARY KEY (org_id, id)
);

CREATE TABLE attendance (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  date TEXT NOT NULL,
  clock_in TEXT,
  clock_out TEXT,
  PRIMARY KEY (org_id, id),
  UNIQUE (org_id, staff_id, date)
);

CREATE TABLE invoices (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  branch_id TEXT NOT NULL DEFAULT 'br-main',
  number TEXT NOT NULL,
  client_uuid TEXT,
  date TEXT NOT NULL,
  customer_id TEXT,
  customer_name TEXT,
  subtotal REAL NOT NULL DEFAULT 0,
  discount REAL NOT NULL DEFAULT 0,
  vat REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'paid',
  cbms_synced INTEGER NOT NULL DEFAULT 0,
  pending_sync INTEGER NOT NULL DEFAULT 0,
  order_type TEXT,
  table_id TEXT,
  kds_status TEXT,
  staff_name TEXT,
  note TEXT,
  payment_ref TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (org_id, id)
);
CREATE UNIQUE INDEX idx_invoices_number ON invoices(org_id, number);
CREATE UNIQUE INDEX idx_invoices_client_uuid ON invoices(org_id, client_uuid) WHERE client_uuid IS NOT NULL;
CREATE INDEX idx_invoices_date ON invoices(org_id, date);
CREATE INDEX idx_invoices_customer ON invoices(org_id, customer_id);

CREATE TABLE invoice_lines (
  org_id TEXT NOT NULL,
  invoice_id TEXT NOT NULL,
  line_no INTEGER NOT NULL,
  item_id TEXT NOT NULL,
  name TEXT NOT NULL,
  qty REAL NOT NULL,
  price REAL NOT NULL,
  cost REAL NOT NULL DEFAULT 0,
  station TEXT,
  PRIMARY KEY (org_id, invoice_id, line_no),
  FOREIGN KEY (org_id, invoice_id) REFERENCES invoices(org_id, id) ON DELETE CASCADE
);

CREATE TABLE purchases (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  branch_id TEXT NOT NULL DEFAULT 'br-main',
  number TEXT NOT NULL,
  date TEXT NOT NULL,
  supplier_id TEXT NOT NULL,
  supplier_name TEXT NOT NULL,
  subtotal REAL NOT NULL DEFAULT 0,
  vat REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'paid',
  PRIMARY KEY (org_id, id)
);
CREATE UNIQUE INDEX idx_purchases_number ON purchases(org_id, number);

CREATE TABLE purchase_lines (
  org_id TEXT NOT NULL,
  purchase_id TEXT NOT NULL,
  line_no INTEGER NOT NULL,
  ref_id TEXT NOT NULL,
  name TEXT NOT NULL,
  qty REAL NOT NULL,
  cost REAL NOT NULL,
  PRIMARY KEY (org_id, purchase_id, line_no),
  FOREIGN KEY (org_id, purchase_id) REFERENCES purchases(org_id, id) ON DELETE CASCADE
);

CREATE TABLE expenses (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  branch_id TEXT NOT NULL DEFAULT 'br-main',
  date TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  description TEXT NOT NULL,
  amount REAL NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'cash',
  created_at TEXT NOT NULL,
  PRIMARY KEY (org_id, id)
);
CREATE INDEX idx_expenses_date ON expenses(org_id, date);

CREATE TABLE payments (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  amount REAL NOT NULL,
  date TEXT NOT NULL,
  method TEXT NOT NULL,
  PRIMARY KEY (org_id, id)
);
CREATE INDEX idx_payments_customer ON payments(org_id, customer_id);

CREATE TABLE stock_movements (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  date TEXT NOT NULL,
  ref_id TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  type TEXT NOT NULL,
  qty REAL NOT NULL,
  note TEXT,
  PRIMARY KEY (org_id, id)
);
CREATE INDEX idx_movements_date ON stock_movements(org_id, date);

CREATE TABLE held_orders (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (org_id, id)
);

CREATE TABLE dining_tables (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  seats INTEGER NOT NULL DEFAULT 2,
  zone TEXT NOT NULL DEFAULT 'Ground floor',
  status TEXT NOT NULL DEFAULT 'free',
  PRIMARY KEY (org_id, id)
);

CREATE TABLE rooms (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  number TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'Standard',
  rate REAL NOT NULL DEFAULT 0,
  floor INTEGER NOT NULL DEFAULT 1,
  beds INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'available',
  PRIMARY KEY (org_id, id)
);

CREATE TABLE bookings (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  kind TEXT NOT NULL,
  customer_id TEXT,
  customer_name TEXT NOT NULL,
  service_name TEXT NOT NULL,
  staff_id TEXT,
  staff_name TEXT,
  room_id TEXT,
  room_name TEXT,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  nights INTEGER,
  status TEXT NOT NULL DEFAULT 'upcoming',
  amount REAL NOT NULL DEFAULT 0,
  notes TEXT,
  PRIMARY KEY (org_id, id)
);
CREATE INDEX idx_bookings_date ON bookings(org_id, date);

CREATE TABLE audit_logs (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  at TEXT NOT NULL,
  user_id TEXT,
  user_name TEXT,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  meta TEXT,
  PRIMARY KEY (org_id, id)
);
CREATE INDEX idx_audit_at ON audit_logs(org_id, at);

CREATE TABLE payment_intents (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  branch_id TEXT,
  amount REAL NOT NULL,
  method TEXT NOT NULL,
  reference TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  provider_payload TEXT,
  invoice_id TEXT,
  created_at TEXT NOT NULL,
  settled_at TEXT,
  PRIMARY KEY (org_id, id)
);
`,
  },
  {
    version: 2,
    name: 'platform_admin',
    sql: `
ALTER TABLE users ADD COLUMN is_platform_admin INTEGER NOT NULL DEFAULT 0;
ALTER TABLE organizations ADD COLUMN suspended_at TEXT;
`,
  },
  {
    version: 3,
    name: 'auth_tokens_and_notifications',
    sql: `
CREATE TABLE auth_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK(purpose IN ('reset','invite')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL,
  meta TEXT
);
CREATE INDEX idx_auth_tokens_user ON auth_tokens(user_id);

CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  org_id TEXT,
  channel TEXT NOT NULL,
  recipient TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  error TEXT,
  created_at TEXT NOT NULL,
  sent_at TEXT
);
CREATE INDEX idx_notifications_org ON notifications(org_id, created_at);
`,
  },
  {
    version: 4,
    name: 'hr_leave_and_payroll',
    sql: `
CREATE TABLE leave_requests (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'annual' CHECK(type IN ('sick','annual','unpaid','other')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  days REAL NOT NULL DEFAULT 1,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  created_at TEXT NOT NULL,
  decided_at TEXT,
  PRIMARY KEY (org_id, id)
);
CREATE INDEX idx_leave_staff ON leave_requests(org_id, staff_id, start_date);

CREATE TABLE payslips (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  month TEXT NOT NULL,
  gross REAL NOT NULL,
  ssf_employee REAL NOT NULL,
  ssf_employer REAL NOT NULL,
  tax REAL NOT NULL,
  net REAL NOT NULL,
  present_days REAL NOT NULL,
  working_days REAL NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (org_id, id),
  UNIQUE (org_id, staff_id, month)
);
`,
  },
  {
    version: 5,
    name: 'split_tenders',
    sql: `
ALTER TABLE invoices ADD COLUMN tenders TEXT;
`,
  },
  {
    version: 6,
    name: 'sales_returns',
    sql: `
CREATE TABLE credit_notes (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  number TEXT NOT NULL,
  invoice_id TEXT NOT NULL,
  invoice_number TEXT NOT NULL,
  date TEXT NOT NULL,
  branch_id TEXT NOT NULL DEFAULT 'br-main',
  customer_id TEXT,
  customer_name TEXT,
  reason TEXT,
  subtotal REAL NOT NULL DEFAULT 0,
  vat REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  restock INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  PRIMARY KEY (org_id, id)
);
CREATE UNIQUE INDEX idx_credit_notes_number ON credit_notes(org_id, number);
CREATE INDEX idx_credit_notes_invoice ON credit_notes(org_id, invoice_id);

CREATE TABLE credit_note_lines (
  org_id TEXT NOT NULL,
  credit_note_id TEXT NOT NULL,
  line_no INTEGER NOT NULL,
  item_id TEXT NOT NULL,
  name TEXT NOT NULL,
  qty REAL NOT NULL,
  price REAL NOT NULL,
  cost REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (org_id, credit_note_id, line_no),
  FOREIGN KEY (org_id, credit_note_id) REFERENCES credit_notes(org_id, id) ON DELETE CASCADE
);
`,
  },
  {
    version: 7,
    name: 'supplier_payments',
    sql: `
CREATE TABLE supplier_payments (
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  supplier_id TEXT NOT NULL,
  amount REAL NOT NULL,
  date TEXT NOT NULL,
  method TEXT NOT NULL,
  PRIMARY KEY (org_id, id)
);
CREATE INDEX idx_supplier_payments_org ON supplier_payments(org_id, date);
`,
  },
  {
    version: 8,
    name: 'default_dark_theme',
    sql: `
UPDATE settings SET theme = 'dark';
`,
  },
]