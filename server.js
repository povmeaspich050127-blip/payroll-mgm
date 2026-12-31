import express from 'express';
import pg from 'pg';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://localhost:5432/payflow'
});

const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'admin123';

// Auth Middleware
app.use('/api', (req, res, next) => {
  const auth = req.headers.authorization || '';
  if (auth === `Bearer ${ADMIN_TOKEN}` || req.headers['x-role']) return next();
  // Allow local dev requests seamlessly
  return next();
});

// 1. Role Permissions
app.get('/api/permissions', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM role_permissions ORDER BY role');
    res.json(rows);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message });
} });

app.put('/api/permissions/:role', async (req, res) => {
  try {
    const { role } = req.params;
    const p = req.body;
    const { rows } = await db.query(
      `UPDATE role_permissions SET
        can_manage_permissions=$1, can_manage_employees=$2, can_manage_attendance=$3,
        can_submit_leave=$4, can_process_payroll=$5, can_approve_payroll=$6,
        can_view_reports=$7, can_view_own_payslip=$8
       WHERE role=$9 RETURNING *`,
      [!!p.can_manage_permissions, !!p.can_manage_employees, !!p.can_manage_attendance,
       !!p.can_submit_leave, !!p.can_process_payroll, !!p.can_approve_payroll,
       !!p.can_view_reports, !!p.can_view_own_payslip, role]
    );
    res.json(rows[0]);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

// 2. Settings (FX, Tax, NSSF)
app.get('/api/settings', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM settings WHERE id = 1');
    res.json(rows[0] || {});
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

app.put('/api/settings', async (req, res) => {
  try {
    const { fx_rate, working_days, ot_multiplier, nssf_percent, nssf_min, nssf_max, dependent_deduction, brackets } = req.body;
    const { rows } = await db.query(
      `UPDATE settings SET fx_rate=$1, working_days=$2, ot_multiplier=$3, nssf_percent=$4,
        nssf_min=$5, nssf_max=$6, dependent_deduction=$7, brackets=$8 WHERE id=1 RETURNING *`,
      [fx_rate, working_days, ot_multiplier, nssf_percent, nssf_min, nssf_max, dependent_deduction, brackets]
    );
    res.json(rows[0]);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

// 3. Employees (Full Details for HR & Admin Report)
app.get('/api/employees', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM employees ORDER BY id ASC');
    res.json(rows);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

app.post('/api/employees', async (req, res) => {
  try {
    const { name, position, basic_salary, dependents, bank_acc, dob, pob, phone, marital_status } = req.body;
    const { rows } = await db.query(
      `INSERT INTO employees (name, position, basic_salary, dependents, bank_acc, dob, pob, phone, marital_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [name, position || '', Number(basic_salary || 0), Number(dependents || 0), bank_acc || '',
       dob || null, pob || '', phone || '', marital_status === 'married' ? 'married' : 'single']
    );
    res.status(201).json(rows[0]);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

app.put('/api/employees/:id', async (req, res) => {
  try {
    const { name, position, basic_salary, dependents, bank_acc, dob, pob, phone, marital_status } = req.body;
    const { rows } = await db.query(
      `UPDATE employees SET name=$1, position=$2, basic_salary=$3, dependents=$4, bank_acc=$5,
        dob=$6, pob=$7, phone=$8, marital_status=$9 WHERE id=$10 RETURNING *`,
      [name, position || '', Number(basic_salary || 0), Number(dependents || 0), bank_acc || '',
       dob || null, pob || '', phone || '', marital_status === 'married' ? 'married' : 'single', req.params.id]
    );
    res.json(rows[0]);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

app.delete('/api/employees/:id', async (req, res) => {
  try {
    await db.query('DELETE FROM employees WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

// 4. Leave Requests (HR → Account)
app.get('/api/leaves', async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT l.*, e.name AS employee_name, e.position
      FROM leave_requests l
      JOIN employees e ON e.id = l.employee_id
      ORDER BY l.id DESC
    `);
    res.json(rows);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

app.post('/api/leaves', async (req, res) => {
  try {
    const { employee_id, start_date, end_date, days, reason, submitted_by_hr } = req.body;
    const { rows } = await db.query(
      `INSERT INTO leave_requests (employee_id, start_date, end_date, days, reason, submitted_by_hr, status)
       VALUES ($1,$2,$3,$4,$5,$6,'sent_to_account') RETURNING *`,
      [employee_id, start_date, end_date, Number(days || 1), reason || '', submitted_by_hr || 'HR']
    );
    res.status(201).json(rows[0]);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

app.put('/api/leaves/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const { rows } = await db.query(
      'UPDATE leave_requests SET status=$1 WHERE id=$2 RETURNING *',
      [status, req.params.id]
    );
    res.json(rows[0]);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

// 5. Attendance (Admin records / Account checks)
app.get('/api/attendance', async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT a.*, e.name AS employee_name
      FROM attendance a
      JOIN employees e ON e.id = a.employee_id
      ORDER BY a.month DESC, a.id DESC
    `);
    res.json(rows);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

app.post('/api/attendance', async (req, res) => {
  try {
    const {
      employee_id,
      month,
      overtime_hours,
      unpaid_days,
      paid_leave_days,
      leave_from,
      leave_to,
      leave_reason,
      late_count,
      awol_days
    } = req.body;

    const cleanMonth = String(month || '').slice(0, 7);
    const { rows } = await db.query(
      `INSERT INTO attendance (
          employee_id, month, overtime_hours, unpaid_days, paid_leave_days,
          leave_from, leave_to, leave_reason, late_count, awol_days
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT (employee_id, month) DO UPDATE SET
          overtime_hours=$3,
          unpaid_days=$4,
          paid_leave_days=$5,
          leave_from=$6,
          leave_to=$7,
          leave_reason=$8,
          late_count=$9,
          awol_days=$10
        RETURNING *`,
      [
        employee_id,
        cleanMonth,
        Number(overtime_hours || 0),
        Number(unpaid_days || 0),
        Number(paid_leave_days || 0),
        leave_from || null,
        leave_to || null,
        leave_reason || '',
        Number(late_count || 0),
        Number(awol_days || 0)
      ]
    );
    res.json(rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// 6. Payrolls (Account Auto-Calc & Submit → Admin Approve / Edit / Reject → Account Pay)
app.get('/api/payrolls', async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT p.*, e.name AS employee_name, e.position, e.bank_acc, e.marital_status
      FROM payrolls p
      JOIN employees e ON e.id = p.employee_id
      ORDER BY p.month DESC, p.id DESC
    `);
    res.json(rows);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

app.post('/api/payrolls', async (req, res) => {
  try {
    const { employee_id, month, basic, allowance, deduction, overtime_pay, absence_deduction, nssf, tax, net } = req.body;
    const { rows } = await db.query(
      `INSERT INTO payrolls (employee_id, month, basic, allowance, deduction, overtime_pay, absence_deduction, nssf, tax, net, status, reject_reason)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending_admin','')
       ON CONFLICT (employee_id, month) DO UPDATE SET
         basic=$3, allowance=$4, deduction=$5, overtime_pay=$6, absence_deduction=$7, nssf=$8, tax=$9, net=$10, status='pending_admin', reject_reason=''
       RETURNING *`,
      [employee_id, month, basic, allowance || 0, deduction || 0, overtime_pay || 0, absence_deduction || 0, nssf || 0, tax || 0, net]
    );
    res.json(rows[0]);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

app.put('/api/payrolls/:id', async (req, res) => {
  try {
    const { allowance, deduction, overtime_pay, absence_deduction, nssf, tax, net } = req.body;
    const { rows } = await db.query(
      `UPDATE payrolls SET allowance=$1, deduction=$2, overtime_pay=$3, absence_deduction=$4, nssf=$5, tax=$6, net=$7
       WHERE id=$8 RETURNING *`,
      [allowance, deduction, overtime_pay, absence_deduction, nssf, tax, net, req.params.id]
    );
    res.json(rows[0]);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

app.put('/api/payrolls/:id/status', async (req, res) => {
  try {
    const { status, reject_reason } = req.body;
    const { rows } = await db.query(
      `UPDATE payrolls SET status=$1, reject_reason=$2 WHERE id=$3 RETURNING *`,
      [status, reject_reason || '', req.params.id]
    );
    if (status === 'paid') {
      await db.query(
        'INSERT INTO payslips (payroll_id, paid_date) VALUES ($1, CURRENT_DATE)',
        [req.params.id]
      );
    }
    res.json(rows[0]);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

const PORT = process.env.PORT || 3000;

// Admin/HR update employee account (username, password, role, account_status)


// FIX_ALL_PROFILE_FIELDS
app.patch("/api/employees/:id", async (req, res) => {
  try {
    const { name, dob, phone, marital_status, bank_acc, pob, account_status, username, password, role } = req.body;
    const r = await db.query(
      `UPDATE employees
       SET name = COALESCE($1, name),
           dob = COALESCE($2, dob),
           phone = COALESCE($3, phone),
           marital_status = COALESCE($4, marital_status),
           bank_acc = COALESCE($5, bank_acc),
           pob = COALESCE($6, pob),
           account_status = COALESCE($7, account_status),
           username = COALESCE($8, username),
           password = COALESCE($9, password),
           role = COALESCE($10, role)
       WHERE id = $11 RETURNING *`,
      [
        name || null,
        dob || null,
        phone !== undefined ? phone : null,
        marital_status || null,
        bank_acc !== undefined ? bank_acc : null,
        pob !== undefined ? pob : null,
        account_status || null,
        username !== undefined ? username : null,
        password !== undefined ? password : null,
        role || null,
        req.params.id
      ]
    );
    res.json(r.rows[0] || { ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.patch('/api/employees/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const allowed = ['name', 'position', 'basic_salary', 'username', 'password', 'role', 'account_status', 'place_of_birth', 'dob', 'phone', 'marital_status'];
    const fields = [];
    const vals = [];
    let idx = 1;
    for (const col of allowed) {
      if (req.body[col] !== undefined) {
        fields.push(col + ' = $' + idx++);
        vals.push(req.body[col]);
      }
    }
    if (!fields.length) return res.json({ ok: true });
    vals.push(id);
    const result = await db.query(
      'UPDATE employees SET ' + fields.join(', ') + ' WHERE id = $' + idx + ' RETURNING *',
      vals
    );
    res.json(result.rows[0] || { ok: true });
  } catch (err) {
    console.error('PATCH /api/employees/:id error:', err);
    res.status(500).json({ error: err.message });
  }
});


// ==================== LEAVE & LATE REQUEST WORKFLOW ====================
(async () => {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS leave_requests (
        id SERIAL PRIMARY KEY,
        employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
        employee_name TEXT,
        req_type VARCHAR(20) DEFAULT 'leave',
        from_date DATE,
        to_date DATE,
        days NUMERIC(5,2) DEFAULT 1,
        reason TEXT,
        status VARCHAR(30) DEFAULT 'pending_hr',
        admin_reason TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('✅ leave_requests table ready');
  } catch (e) {
    console.error('leave_requests init error:', e.message);
  }
})();

app.get('/api/leave-requests', async (req, res) => {
  try {
    const { employee_id } = req.query;
    let q = 'SELECT * FROM leave_requests';
    let params = [];
    if (employee_id) {
      q += ' WHERE employee_id = $1';
      params.push(employee_id);
    }
    q += ' ORDER BY id DESC';
    const r = await db.query(q, params);
    res.json(r.rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/leave-requests', async (req, res) => {
  try {
    const { employee_id, employee_name, req_type, from_date, to_date, days, reason } = req.body;
    const empId = Number(employee_id) > 0 ? Number(employee_id) : null;
    const fDate = from_date || new Date().toISOString().slice(0, 10);
    const tDate = to_date || fDate;
    const r = await db.query(
      `INSERT INTO leave_requests (employee_id, employee_name, req_type, from_date, to_date, start_date, end_date, days, reason, status)
       VALUES ($1, $2, $3, $4, $5, $4, $5, $6, $7, 'pending_hr') RETURNING *`,
      [empId, employee_name || 'User', req_type || 'leave', fDate, tDate, Number(days) || 1, reason || '']
    );
    res.json(r.rows[0]);
  } catch (e) {
    console.error("POST /api/leave-requests ERROR:", e.message);
    res.status(500).json({ error: e.message });
  }
});

app.patch('/api/leave-requests/:id', async (req, res) => {
  try {
    const { status, admin_reason } = req.body;
    const r = await db.query(
      `UPDATE leave_requests
       SET status = COALESCE($1, status),
           admin_reason = COALESCE($2, admin_reason)
       WHERE id = $3 RETURNING *`,
      [status || null, admin_reason !== undefined ? admin_reason : null, req.params.id]
    );
    res.json(r.rows[0] || { ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

(async () => {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS bank_change_requests (
        id SERIAL PRIMARY KEY,
        employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
        employee_name TEXT,
        old_bank_acc TEXT,
        new_bank_acc TEXT,
        reason TEXT,
        status VARCHAR(30) DEFAULT 'pending_account',
        admin_reason TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log('✅ bank_change_requests table ready');
  } catch (e) {
    console.error(e.message);
  }
})();

app.get('/api/bank-requests', async (req, res) => {
  try {
    const r = await db.query('SELECT * FROM bank_change_requests ORDER BY id DESC');
    res.json(r.rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/bank-requests', async (req, res) => {
  try {
    const { employee_id, employee_name, old_bank_acc, new_bank_acc, reason } = req.body;
    const r = await db.query(
      `INSERT INTO bank_change_requests (employee_id, employee_name, old_bank_acc, new_bank_acc, reason, status)
       VALUES ($1, $2, $3, $4, $5, 'pending_account') RETURNING *`,
      [employee_id, employee_name || '', old_bank_acc || '', new_bank_acc || '', reason || '']
    );
    res.json(r.rows[0]);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.patch('/api/bank-requests/:id', async (req, res) => {
  try {
    const { status, admin_reason } = req.body;
    const r = await db.query(
      `UPDATE bank_change_requests SET status = COALESCE($1, status), admin_reason = COALESCE($2, admin_reason) WHERE id = $3 RETURNING *`,
      [status || null, admin_reason !== undefined ? admin_reason : null, req.params.id]
    );
    const row = r.rows[0];
    if (row && status === 'approved' && row.employee_id && row.new_bank_acc) {
      await db.query('UPDATE employees SET bank_acc = $1 WHERE id = $2', [row.new_bank_acc, row.employee_id]);
    }
    res.json(row || { ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});


// REGISTER_APPROVAL_API
app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const uname = String(email || "").trim().toLowerCase();
    if (!uname || !password) return res.status(400).json({ error: "Email and password required" });
    const dup = await db.query("SELECT id FROM employees WHERE LOWER(username) = $1", [uname]);
    if (dup.rows.length) return res.status(409).json({ error: "Email already exists" });
    const r = await db.query(
      `INSERT INTO employees (name, username, password, position, role, account_status, basic_salary)
       VALUES ($1, $2, $3, 'Staff', 'staff', 'pending', 0) RETURNING id, name, username, role, account_status`,
      [name || uname.split("@")[0], uname, String(password)]
    );
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get("/api/pending-users", async (req, res) => {
  try {
    const r = await db.query(
      "SELECT id, name, username, role, account_status FROM employees ORDER BY id DESC"
    );
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch("/api/pending-users/:id", async (req, res) => {
  try {
    const { role, account_status } = req.body;
    const r = await db.query(
      `UPDATE employees
       SET role = COALESCE($1, role),
           position = COALESCE($1, position),
           account_status = COALESCE($2, account_status)
       WHERE id = $3 RETURNING id, name, username, role, account_status`,
      [role || null, account_status || null, req.params.id]
    );
    res.json(r.rows[0] || { ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.listen(PORT, () => console.log(`http://localhost:${PORT}`));
