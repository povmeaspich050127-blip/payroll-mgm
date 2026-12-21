CREATE TABLE employees (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  position TEXT NOT NULL DEFAULT '',
  basic_salary NUMERIC(12,2) NOT NULL CHECK (basic_salary >= 0)
);
CREATE TABLE settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  tax_percent NUMERIC(5,2) NOT NULL DEFAULT 0  -- sample flat rate, set your own
);
INSERT INTO settings DEFAULT VALUES;
CREATE TABLE payrolls (
  id SERIAL PRIMARY KEY,
  employee_id INT NOT NULL REFERENCES employees(id),
  month CHAR(7) NOT NULL,
  basic NUMERIC(12,2) NOT NULL,
  allowance NUMERIC(12,2) NOT NULL,
  deduction NUMERIC(12,2) NOT NULL,
  tax NUMERIC(12,2) NOT NULL,
  net NUMERIC(12,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved')),
  UNIQUE (employee_id, month)
);
