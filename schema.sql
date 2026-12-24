CREATE TABLE IF NOT EXISTS employees (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  position TEXT NOT NULL DEFAULT '',
  basic_salary NUMERIC(12,2) NOT NULL CHECK (basic_salary >= 0),
  dependents INT NOT NULL DEFAULT 0 CHECK (dependents >= 0)
);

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

CREATE TABLE IF NOT EXISTS attendance (
  id SERIAL PRIMARY KEY,
  employee_id INT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  month CHAR(7) NOT NULL,
  overtime_hours NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (overtime_hours >= 0),
  unpaid_days NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (unpaid_days >= 0),
  paid_leave_days NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (paid_leave_days >= 0),
  UNIQUE (employee_id, month)
);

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
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved')),
  UNIQUE (employee_id, month)
);

CREATE TABLE IF NOT EXISTS month_locks (
  month CHAR(7) PRIMARY KEY,
  locked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
