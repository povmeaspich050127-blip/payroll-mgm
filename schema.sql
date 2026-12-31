-- 1. Users & Roles (admin, hr, account, employee)
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'employee' CHECK (role IN ('admin','hr','account','employee')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Role Permissions (Admin ជាអ្នកកំណត់)
CREATE TABLE IF NOT EXISTS role_permissions (
  role TEXT PRIMARY KEY CHECK (role IN ('admin','hr','account','employee')),
  can_manage_permissions BOOLEAN NOT NULL DEFAULT FALSE,
  can_manage_employees BOOLEAN NOT NULL DEFAULT FALSE,
  can_manage_attendance BOOLEAN NOT NULL DEFAULT FALSE,
  can_submit_leave BOOLEAN NOT NULL DEFAULT FALSE,
  can_process_payroll BOOLEAN NOT NULL DEFAULT FALSE,
  can_approve_payroll BOOLEAN NOT NULL DEFAULT FALSE,
  can_view_reports BOOLEAN NOT NULL DEFAULT FALSE,
  can_view_own_payslip BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO role_permissions VALUES
  ('admin',    TRUE,  TRUE,  TRUE,  TRUE,  TRUE,  TRUE,  TRUE,  TRUE),
  ('hr',       FALSE, TRUE,  FALSE, TRUE,  FALSE, FALSE, TRUE,  TRUE),
  ('account',  FALSE, FALSE, FALSE, FALSE, TRUE,  FALSE, TRUE,  TRUE),
  ('employee', FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, TRUE)
ON CONFLICT (role) DO NOTHING;

CREATE TABLE IF NOT EXISTS password_resets (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  otp_token TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN NOT NULL DEFAULT FALSE
);

-- 3. Employees Master Data (បន្ថែម ទីកន្លែងកំណើត, លេខទូរសព្ទ, ថ្ងៃកំណើត, ស្ថានភាពគ្រួសារ)
CREATE TABLE IF NOT EXISTS employees (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  position TEXT NOT NULL DEFAULT '',
  basic_salary NUMERIC(12,2) NOT NULL CHECK (basic_salary >= 0),
  dependents INT NOT NULL DEFAULT 0 CHECK (dependents >= 0),
  bank_acc TEXT NOT NULL DEFAULT '',
  dob DATE,
  pob TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  marital_status TEXT NOT NULL DEFAULT 'single' CHECK (marital_status IN ('single','married'))
);

-- ធានាថា columns ថ្មីត្រូវបានបន្ថែម បើ table មានស្រាប់
ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS dob DATE,
  ADD COLUMN IF NOT EXISTS pob TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS marital_status TEXT NOT NULL DEFAULT 'single';

-- 4. Settings (FX, Tax, NSSF)
CREATE TABLE IF NOT EXISTS settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  fx_rate NUMERIC(12,2) NOT NULL DEFAULT 4100,
  working_days INT NOT NULL DEFAULT 26,
  ot_multiplier NUMERIC(5,2) NOT NULL DEFAULT 1.5,
  nssf_percent NUMERIC(5,2) NOT NULL DEFAULT 2.0,
  nssf_min NUMERIC(14,2) NOT NULL DEFAULT 400000,
  nssf_max NUMERIC(14,2) NOT NULL DEFAULT 1200000,
  dependent_deduction NUMERIC(14,2) NOT NULL DEFAULT 150000,
  brackets TEXT NOT NULL DEFAULT E'0,0\n1500000,5\n2000000,10\n8500000,15\n12500000,20'
);
INSERT INTO settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 5. Leave Requests (HR ដាក់ឱ្យ → បោះទៅ Account ពិនិត្យ)
CREATE TABLE IF NOT EXISTS leave_requests (
  id SERIAL PRIMARY KEY,
  employee_id INT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  days NUMERIC(6,2) NOT NULL DEFAULT 1,
  reason TEXT NOT NULL DEFAULT '',
  submitted_by_hr TEXT NOT NULL DEFAULT 'HR',
  status TEXT NOT NULL DEFAULT 'sent_to_account' CHECK (status IN ('sent_to_account','checked_by_account','rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Attendance & Timesheets (Admin កត់វត្តមាន / Account កំណត់ថ្ងៃឈប់ & OT)
CREATE TABLE IF NOT EXISTS attendance (
  id SERIAL PRIMARY KEY,
  employee_id INT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  month CHAR(7) NOT NULL,
  overtime_hours NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (overtime_hours >= 0),
  unpaid_days NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (unpaid_days >= 0),
  paid_leave_days NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (paid_leave_days >= 0),
  leave_from DATE,
  leave_to DATE,
  leave_reason TEXT NOT NULL DEFAULT '',
  UNIQUE (employee_id, month)
);

ALTER TABLE attendance
  ADD COLUMN IF NOT EXISTS leave_from DATE,
  ADD COLUMN IF NOT EXISTS leave_to DATE,
  ADD COLUMN IF NOT EXISTS leave_reason TEXT NOT NULL DEFAULT '';

-- 7. Payrolls (Account Auto-Calculate & Submit → Admin Approve / Edit / Reject → Account បើកលុយ)
CREATE TABLE IF NOT EXISTS payrolls (
  id SERIAL PRIMARY KEY,
  employee_id INT NOT NULL REFERENCES employees(id),
  month CHAR(7) NOT NULL,
  basic NUMERIC(12,2) NOT NULL,
  allowance NUMERIC(12,2) NOT NULL DEFAULT 0,
  deduction NUMERIC(12,2) NOT NULL DEFAULT 0,
  overtime_pay NUMERIC(12,2) NOT NULL DEFAULT 0,
  absence_deduction NUMERIC(12,2) NOT NULL DEFAULT 0,
  nssf NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax NUMERIC(12,2) NOT NULL DEFAULT 0,
  net NUMERIC(12,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_admin' CHECK (status IN ('draft','pending_admin','approved','rejected','paid')),
  reject_reason TEXT NOT NULL DEFAULT '',
  UNIQUE (employee_id, month)
);

ALTER TABLE payrolls
  ADD COLUMN IF NOT EXISTS reject_reason TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS payslips (
  id SERIAL PRIMARY KEY,
  payroll_id INT NOT NULL REFERENCES payrolls(id) ON DELETE CASCADE,
  paid_date DATE,
  file_url TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS month_locks (
  month CHAR(7) PRIMARY KEY,
  locked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
