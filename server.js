import express from 'express';
import pg from 'pg';
import { calculatePay, parseBrackets } from './calc.js';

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
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const idOf = req => Number(req.params.id) || 0;
const dependentsOf = v => Math.max(0, parseInt(v, 10) || 0);
const locked = async (q, month) => (await q.query('SELECT 1 FROM month_locks WHERE month=$1', [month])).rowCount > 0;

// Works out one payroll from the employee, settings and that month's attendance.
async function figures(q, emp, month, allowance, deduction) {
  const s = (await q.query('SELECT * FROM settings')).rows[0];
  const a = (await q.query('SELECT * FROM attendance WHERE employee_id=$1 AND month=$2', [emp.id, month])).rows[0] || {};
  return calculatePay({ basic: emp.basic_salary, allowance, deduction,
    overtimeHours: a.overtime_hours || 0, unpaidDays: a.unpaid_days || 0,
    dependents: emp.dependents, settings: { ...s, brackets: parseBrackets(s.brackets) } });
}
const COLS = 'overtime_pay=$2, absence_deduction=$3, nssf=$4, tax=$5, net=$6, basic=$7';
// Recalculates DRAFT payrolls only (approved ones never change).
async function refreshDrafts(q, employeeId, month = null) {
  const emp = (await q.query('SELECT * FROM employees WHERE id=$1', [employeeId])).rows[0];
  const drafts = (await q.query(
    "SELECT id, month, allowance, deduction FROM payrolls WHERE employee_id=$1 AND status='draft' AND ($2::text IS NULL OR month=$2)",
    [employeeId, month])).rows;
  for (const d of drafts) {
    const f = await figures(q, emp, d.month, d.allowance, d.deduction);
    await q.query(`UPDATE payrolls SET ${COLS} WHERE id=$1`,
      [d.id, f.overtime_pay, f.absence_deduction, f.nssf, f.tax, f.net, emp.basic_salary]);
  }
  return drafts.length;
}

// ---- Employees
app.get('/api/employees', route(async (req, res) =>
  res.json((await db.query('SELECT * FROM employees ORDER BY id')).rows)));

app.post('/api/employees', route(async (req, res) => {
  const { name, position = '', basic_salary } = req.body;
  if (!name?.trim() || !isAmount(basic_salary)) return bad(res, 'Name and salary are required');
  const r = await db.query(
    'INSERT INTO employees (name, position, basic_salary, dependents) VALUES ($1,$2,$3,$4) RETURNING *',
    [name.trim(), position, basic_salary, dependentsOf(req.body.dependents)]);
  res.status(201).json(r.rows[0]);
}));

app.put('/api/employees/:id', route(async (req, res) => {
  const { name, position = '', basic_salary } = req.body;
  if (!name?.trim() || !isAmount(basic_salary)) return bad(res, 'Name and salary are required');
  const id = idOf(req);
  if ((await db.query("SELECT 1 FROM payrolls WHERE employee_id=$1 AND status='approved' LIMIT 1", [id])).rowCount)
    return bad(res, 'Locked: this employee has an approved payroll and cannot be edited');
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const r = await client.query(
      'UPDATE employees SET name=$1, position=$2, basic_salary=$3, dependents=$4 WHERE id=$5 RETURNING *',
      [name.trim(), position, basic_salary, dependentsOf(req.body.dependents), id]);
    if (!r.rowCount) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Employee not found' }); }
    const drafts_updated = await refreshDrafts(client, id);
    await client.query('COMMIT');
    res.json({ ...r.rows[0], drafts_updated });
  } catch (err) { await client.query('ROLLBACK'); throw err; } finally { client.release(); }
}));

app.delete('/api/employees/:id', route(async (req, res) => {
  const id = idOf(req);
  if ((await db.query('SELECT 1 FROM payrolls WHERE employee_id=$1 LIMIT 1', [id])).rowCount)
    return bad(res, 'This employee has payroll records and cannot be deleted');
  const r = await db.query('DELETE FROM employees WHERE id=$1', [id]);
  r.rowCount ? res.json({ ok: true }) : res.status(404).json({ error: 'Employee not found' });
}));

// ---- Settings (tax and NSSF rates you can update)
app.get('/api/settings', route(async (req, res) =>
  res.json((await db.query('SELECT * FROM settings')).rows[0])));

app.put('/api/settings', route(async (req, res) => {
  const b = req.body;
  const nums = ['fx_rate', 'working_days', 'ot_multiplier', 'nssf_percent', 'nssf_min', 'nssf_max', 'dependent_deduction'];
  const mustBePositive = new Set(["fx_rate", "working_days", "ot_multiplier"]);
  if (!nums.every(k => isAmount(b[k]) && (!mustBePositive.has(k) || Number(b[k]) > 0)))
    return bad(res, "All rates must be valid non-negative numbers (fx_rate, working_days, and ot_multiplier must be > 0)");
  try { parseBrackets(b.brackets); } catch (e) { return bad(res, e.message); }
  await db.query(
    `UPDATE settings SET fx_rate=$1, working_days=$2, ot_multiplier=$3, nssf_percent=$4,
     nssf_min=$5, nssf_max=$6, dependent_deduction=$7, brackets=$8`,
    [...nums.map(k => b[k]), b.brackets.trim()]);
  const ids = (await db.query("SELECT DISTINCT employee_id FROM payrolls WHERE status='draft'")).rows;
  let drafts_updated = 0;
  for (const { employee_id } of ids) drafts_updated += await refreshDrafts(db, employee_id);
  res.json({ ok: true, drafts_updated });
}));

// ---- Attendance and leave (feeds overtime and unpaid absences into pay)
app.get('/api/attendance', route(async (req, res) =>
  res.json((await db.query('SELECT * FROM attendance ORDER BY month DESC, employee_id')).rows)));

app.put('/api/attendance', route(async (req, res) => {
  const { employee_id, month, overtime_hours = 0, unpaid_days = 0, paid_leave_days = 0 } = req.body;
  if (!MONTH.test(month) || ![overtime_hours, unpaid_days, paid_leave_days].every(isAmount))
    return bad(res, 'Check the month and numbers');
  if (await locked(db, month)) return bad(res, 'This month is locked');
  const emp = (await db.query('SELECT 1 FROM employees WHERE id=$1', [Number(employee_id) || 0])).rowCount;
  if (!emp) return bad(res, 'Employee not found');
  await db.query(
    `INSERT INTO attendance (employee_id, month, overtime_hours, unpaid_days, paid_leave_days)
     VALUES ($1,$2,$3,$4,$5) ON CONFLICT (employee_id, month)
     DO UPDATE SET overtime_hours=$3, unpaid_days=$4, paid_leave_days=$5`,
    [employee_id, month, overtime_hours, unpaid_days, paid_leave_days]);
  res.json({ ok: true, drafts_updated: await refreshDrafts(db, Number(employee_id), month) });
}));

// ---- Payrolls
app.post('/api/payrolls', route(async (req, res) => {
  const { employee_id, month, allowance = 0, deduction = 0 } = req.body;
  if (!MONTH.test(month) || !isAmount(allowance) || !isAmount(deduction)) return bad(res, 'Check the month and amounts');
  if (await locked(db, month)) return bad(res, 'This month is locked');
  const emp = (await db.query('SELECT * FROM employees WHERE id=$1', [Number(employee_id) || 0])).rows[0];
  if (!emp) return bad(res, 'Employee not found');
  const f = await figures(db, emp, month, allowance, deduction);
  const r = await db.query(
    `INSERT INTO payrolls (employee_id, month, basic, allowance, deduction, overtime_pay, absence_deduction, nssf, tax, net)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     ON CONFLICT (employee_id, month) DO UPDATE SET basic=$3, allowance=$4, deduction=$5,
       overtime_pay=$6, absence_deduction=$7, nssf=$8, tax=$9, net=$10 WHERE payrolls.status='draft'
     RETURNING *`,
    [emp.id, month, emp.basic_salary, allowance, deduction, f.overtime_pay, f.absence_deduction, f.nssf, f.tax, f.net]);
  if (!r.rowCount) return bad(res, 'This payroll is already approved');
  res.json(r.rows[0]);
}));

app.get('/api/payrolls', route(async (req, res) =>
  res.json((await db.query(
    `SELECT p.*, e.name, e.position, e.dependents FROM payrolls p JOIN employees e ON e.id = p.employee_id
     ORDER BY month DESC, e.name`)).rows)));

app.patch('/api/payrolls/:id/approve', route(async (req, res) => {
  const r = await db.query("UPDATE payrolls SET status='approved' WHERE id=$1 RETURNING *", [idOf(req)]);
  r.rowCount ? res.json(r.rows[0]) : res.status(404).json({ error: 'Not found' });
}));

app.delete('/api/payrolls/:id', route(async (req, res) => {
  const r = await db.query("DELETE FROM payrolls WHERE id=$1 AND status='draft'", [idOf(req)]);
  r.rowCount ? res.json({ ok: true }) : bad(res, 'Only draft payrolls can be deleted');
}));

// Approves every draft of the month and locks the month against further changes.
app.post('/api/months/:month/lock', route(async (req, res) => {
  const month = req.params.month;
  if (!MONTH.test(month)) return bad(res, 'Bad month');
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const r = await client.query("UPDATE payrolls SET status='approved' WHERE month=$1 AND status='draft'", [month]);
    await client.query('INSERT INTO month_locks (month) VALUES ($1) ON CONFLICT DO NOTHING', [month]);
    await client.query('COMMIT');
    res.json({ ok: true, approved: r.rowCount });
  } catch (err) { await client.query('ROLLBACK'); throw err; } finally { client.release(); }
}));

app.listen(PORT, () => console.log(`http://localhost:${PORT}`));
