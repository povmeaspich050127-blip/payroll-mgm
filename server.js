import express from 'express';
import pg from 'pg';
import { calculatePay } from './calc.js';

const { DATABASE_URL, ADMIN_TOKEN, PORT = 3000 } = process.env;
if (!ADMIN_TOKEN) throw new Error('Set ADMIN_TOKEN in .env');
const db = new pg.Pool({ connectionString: DATABASE_URL });
const app = express();
app.use(express.json(), express.static('public'));
app.use('/api', (req, res, next) =>
  req.get('authorization') === `Bearer ${ADMIN_TOKEN}`
    ? next() : res.status(401).json({ error: 'Wrong admin token' }));

const route = fn => (req, res) => fn(req, res).catch(err => {
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});
const bad = (res, error) => res.status(400).json({ error });
const isAmount = v => Number.isFinite(Number(v)) && Number(v) >= 0;

app.get('/api/employees', route(async (req, res) =>
  res.json((await db.query('SELECT * FROM employees ORDER BY id')).rows)));

app.post('/api/employees', route(async (req, res) => {
  const { name, position = '', basic_salary } = req.body;
  if (!name?.trim() || !isAmount(basic_salary)) return bad(res, 'Name and salary are required');
  const r = await db.query(
    'INSERT INTO employees (name, position, basic_salary) VALUES ($1,$2,$3) RETURNING *',
    [name.trim(), position, basic_salary]);
  res.status(201).json(r.rows[0]);
}));

// Saves the employee, then recalculates that employee's DRAFT payrolls.
// Approved payrolls are never touched.
app.put('/api/employees/:id', route(async (req, res) => {
  const { name, position = '', basic_salary } = req.body;
  if (!name?.trim() || !isAmount(basic_salary)) return bad(res, 'Name and salary are required');
  const id = Number(req.params.id) || 0;
  const locked = await db.query(
    "SELECT 1 FROM payrolls WHERE employee_id=$1 AND status='approved' LIMIT 1", [id]);
  if (locked.rowCount) return bad(res, 'Locked: this employee has an approved payroll and cannot be edited');
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const r = await client.query(
      'UPDATE employees SET name=$1, position=$2, basic_salary=$3 WHERE id=$4 RETURNING *',
      [name.trim(), position, basic_salary, id]);
    if (!r.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Employee not found' });
    }
    const { tax_percent } = (await client.query('SELECT tax_percent FROM settings')).rows[0];
    const drafts = (await client.query(
      "SELECT id, allowance, deduction FROM payrolls WHERE employee_id=$1 AND status='draft'", [id])).rows;
    for (const d of drafts) {
      const { tax, net } = calculatePay({
        basic: r.rows[0].basic_salary, allowance: d.allowance,
        deduction: d.deduction, taxPercent: tax_percent });
      await client.query('UPDATE payrolls SET basic=$1, tax=$2, net=$3 WHERE id=$4',
        [r.rows[0].basic_salary, tax, net, d.id]);
    }
    await client.query('COMMIT');
    res.json({ ...r.rows[0], drafts_updated: drafts.length });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}));

// Employees with payroll records cannot be deleted, to keep pay history.
app.delete('/api/employees/:id', route(async (req, res) => {
  const id = Number(req.params.id) || 0;
  const used = await db.query('SELECT 1 FROM payrolls WHERE employee_id=$1 LIMIT 1', [id]);
  if (used.rowCount) return bad(res, 'This employee has payroll records and cannot be deleted');
  const r = await db.query('DELETE FROM employees WHERE id=$1', [id]);
  r.rowCount ? res.json({ ok: true }) : res.status(404).json({ error: 'Employee not found' });
}));

app.delete('/api/payrolls/:id', route(async (req, res) => {
  const r = await db.query("DELETE FROM payrolls WHERE id=$1 AND status='draft'",
    [Number(req.params.id) || 0]);
  r.rowCount ? res.json({ ok: true }) : bad(res, 'Only draft payrolls can be deleted');
}));

// Creates or recalculates a draft. Approved payrolls are never changed.
app.post('/api/payrolls', route(async (req, res) => {
  const { employee_id, month, allowance = 0, deduction = 0 } = req.body;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !isAmount(allowance) || !isAmount(deduction))
    return bad(res, 'Check the month and amounts');
  const emp = (await db.query('SELECT * FROM employees WHERE id=$1', [Number(employee_id) || 0])).rows[0];
  if (!emp) return bad(res, 'Employee not found');
  const { tax_percent } = (await db.query('SELECT tax_percent FROM settings')).rows[0];
  const { tax, net } = calculatePay({
    basic: emp.basic_salary, allowance, deduction, taxPercent: tax_percent });
  const r = await db.query(
    `INSERT INTO payrolls (employee_id, month, basic, allowance, deduction, tax, net)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (employee_id, month) DO UPDATE SET basic=$3, allowance=$4,
       deduction=$5, tax=$6, net=$7 WHERE payrolls.status='draft'
     RETURNING *`,
    [emp.id, month, emp.basic_salary, allowance, deduction, tax, net]);
  if (!r.rowCount) return bad(res, 'This payroll is already approved');
  res.json(r.rows[0]);
}));

app.get('/api/payrolls', route(async (req, res) =>
  res.json((await db.query(
    `SELECT p.*, e.name FROM payrolls p JOIN employees e ON e.id = p.employee_id
     ORDER BY month DESC, e.name`)).rows)));

app.patch('/api/payrolls/:id/approve', route(async (req, res) => {
  const r = await db.query("UPDATE payrolls SET status='approved' WHERE id=$1 RETURNING *",
    [Number(req.params.id) || 0]);
  r.rowCount ? res.json(r.rows[0]) : res.status(404).json({ error: 'Not found' });
}));

app.listen(PORT, () => console.log(`http://localhost:${PORT}`));
