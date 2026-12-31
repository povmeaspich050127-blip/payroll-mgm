import fs from 'fs';

// 1. បន្ថែម Database table & API routes ក្នុង server.js
let s = fs.readFileSync('server.js', 'utf8');

if (!s.includes("app.get('/api/leave-requests'")) {
  const apiBlock = `
// ==================== LEAVE & LATE REQUEST WORKFLOW ====================
(async () => {
  try {
    await db.query(\`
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
    \`);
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
    const r = await db.query(
      \`INSERT INTO leave_requests (employee_id, employee_name, req_type, from_date, to_date, days, reason, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending_hr') RETURNING *\`,
      [employee_id, employee_name || '', req_type || 'leave', from_date, to_date, days || 1, reason || '']
    );
    res.json(r.rows[0]);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.patch('/api/leave-requests/:id', async (req, res) => {
  try {
    const { status, admin_reason } = req.body;
    const r = await db.query(
      \`UPDATE leave_requests
       SET status = COALESCE($1, status),
           admin_reason = COALESCE($2, admin_reason)
       WHERE id = $3 RETURNING *\`,
      [status || null, admin_reason !== undefined ? admin_reason : null, req.params.id]
    );
    res.json(r.rows[0] || { ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
// =======================================================================
`;
  const listenIdx = s.lastIndexOf('app.listen(');
  if (listenIdx !== -1) {
    s = s.slice(0, listenIdx) + apiBlock + '\n' + s.slice(listenIdx);
  } else {
    s += '\n' + apiBlock;
  }
  fs.writeFileSync('server.js', s);
  console.log('✅ Added /api/leave-requests routes to server.js');
} else {
  console.log('ℹ️ /api/leave-requests already in server.js');
}

// 2. បន្ថែម UI & Workflow ក្នុង public/index.html
let h = fs.readFileSync('public/index.html', 'utf8');
h = h.replace(/<script id="pfLeaveWorkflowScript">[\s\S]*?<\/script>/g, '');

const uiScript = `<script id="pfLeaveWorkflowScript">
(function pfLeaveWorkflow() {
  function getSession() {
    try { return JSON.parse(localStorage.getItem('pf_session') || 'null'); }
    catch (e) { return null; }
  }

  function statusBadge(st) {
    st = String(st || 'pending_hr').toLowerCase();
    if (st === 'approved') return '<span style="background:rgba(16,185,129,0.2);color:#34d399;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;">✅ យល់ព្រម (Approved)</span>';
    if (st === 'rejected') return '<span style="background:rgba(239,68,68,0.2);color:#f87171;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;">❌ បដិសេធ (Rejected)</span>';
    if (st === 'pending_admin') return '<span style="background:rgba(59,130,246,0.2);color:#60a5fa;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;">⏳ រង់ចាំ Admin</span>';
    return '<span style="background:rgba(245,158,11,0.2);color:#fbbf24;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;">⏳ រង់ចាំ HR</span>';
  }

  function typeBadge(t) {
    if (String(t) === 'late') return '<span style="color:#fbbf24;font-weight:600;">⏰ មកយឺត (Late)</span>';
    return '<span style="color:#60a5fa;font-weight:600;">📅 សុំច្បាប់ (Leave)</span>';
  }

  function fmtDate(d) {
    if (!d) return '-';
    return String(d).slice(0, 10);
  }

  function ensureRejectModal() {
    if (document.getElementById('pfLeaveRejModal')) return;
    var ov = document.createElement('div');
    ov.id = 'pfLeaveRejModal';
    ov.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(2,6,23,0.78);backdrop-filter:blur(4px);z-index:9999;align-items:center;justify-content:center;padding:16px;';
    ov.innerHTML =
      '<div style="width:100%;max-width:420px;background:#0f172a;border:1px solid #334155;border-radius:14px;padding:20px;color:#f8fafc;box-shadow:0 20px 50px rgba(0,0,0,0.6);">' +
        '<h3 style="margin:0 0 8px;font-size:16px;">❌ បដិសេធសំណើ (Reject Reason)</h3>' +
        '<p id="pfRejSub" style="margin:0 0 12px;font-size:13px;color:#94a3b8;"></p>' +
        '<textarea id="pfRejReason" rows="3" placeholder="សរសេរមូលហេតុ ឧ. ថ្ងៃហ្នឹងការងាររវល់ខ្លាំង មិនអាចសុំច្បាប់បានទេ..." style="width:100%;padding:10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;font-size:13px;box-sizing:border-box;outline:none;resize:vertical;"></textarea>' +
        '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">' +
          '<button type="button" id="pfRejCancel" style="padding:8px 14px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;cursor:pointer;">បោះបង់</button>' +
          '<button type="button" id="pfRejConfirm" style="padding:8px 16px;border-radius:8px;border:none;background:#ef4444;color:#fff;font-weight:600;cursor:pointer;">បដិសេធ (Reject)</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    document.getElementById('pfRejCancel').onclick = function () { ov.style.display = 'none'; };
    ov.onclick = function (e) { if (e.target === ov) ov.style.display = 'none'; };
  }

  window.pfRejectLeaveReq = function (id, empName) {
    ensureRejectModal();
    var ov = document.getElementById('pfLeaveRejModal');
    document.getElementById('pfRejSub').textContent = 'បុគ្គលិក៖ ' + empName;
    var inp = document.getElementById('pfRejReason');
    inp.value = '';
    ov.style.display = 'flex';
    setTimeout(function () { inp.focus(); }, 50);
    document.getElementById('pfRejConfirm').onclick = async function () {
      var reason = (inp.value || '').trim() || 'ថ្ងៃហ្នឹងការងាររវល់ មិនអាចអនុញ្ញាតបានទេ';
      await fetch('/api/leave-requests/' + id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'rejected', admin_reason: reason })
      });
      ov.style.display = 'none';
      loadAllLeaveTables();
    };
  };

  window.pfUpdateLeaveStatus = async function (id, status) {
    await fetch('/api/leave-requests/' + id, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: status })
    });
    loadAllLeaveTables();
  };

  function calcDays(fromVal, toVal) {
    if (!fromVal || !toVal) return 1;
    var d1 = new Date(fromVal);
    var d2 = new Date(toVal);
    var diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
    return diff > 0 ? diff : 1;
  }

  function buildCards() {
    var session = getSession();
    if (!session) return;
    var role = String(session.role || 'staff').toLowerCase();
    if (role === 'accounting') role = 'account';

    var mainContainer = document.querySelector('main') || document.querySelector('.container') || document.body;

    // A. Card សម្រាប់ Staff / HR / Account ដាក់សំណើសុំច្បាប់ ឬ មកយឺត
    if (!document.getElementById('pfStaffLeaveCard')) {
      var today = new Date().toISOString().slice(0, 10);
      var card = document.createElement('section');
      card.id = 'pfStaffLeaveCard';
      card.style.cssText = 'background:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:18px;margin:18px auto;max-width:1280px;color:#f8fafc;';
      card.innerHTML =
        '<h3 style="margin:0 0 12px;font-size:15px;color:#e2e8f0;">📝 ស្នើសុំច្បាប់ឈប់សម្រាក ឬ ពន្យល់មូលហេតុមកយឺត (Submit to HR → Admin)</h3>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;align-items:end;">' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">ប្រភេទ</label>' +
            '<select id="pfReqType" style="width:100%;padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;">' +
              '<option value="leave">📅 សុំច្បាប់ឈប់សម្រាក (Leave)</option>' +
              '<option value="late">⏰ មកយឺត (Late)</option>' +
            '</select></div>' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">ពីថ្ងៃ (From)</label>' +
            '<input type="date" id="pfReqFrom" value="' + today + '" style="width:100%;padding:8px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">ដល់ថ្ងៃ (To)</label>' +
            '<input type="date" id="pfReqTo" value="' + today + '" style="width:100%;padding:8px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">ចំនួនថ្ងៃ (Auto)</label>' +
            '<input type="text" id="pfReqDays" value="1" readonly style="width:100%;padding:9px;border-radius:8px;border:1px solid #334155;background:#0b1120;color:#34d399;font-weight:700;text-align:center;box-sizing:border-box;"></div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1fr auto;gap:10px;margin-top:10px;align-items:end;">' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">មូលហេតុ (Reason)</label>' +
            '<input type="text" id="pfReqReason" placeholder="សរសេរមូលហេតុ..." style="width:100%;padding:9px 12px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<button type="button" id="pfReqSubmitBtn" style="padding:10px 18px;border-radius:8px;border:none;background:#6366f1;color:#fff;font-weight:600;cursor:pointer;white-space:nowrap;">📤 ផ្ញើសំណើទៅ HR</button>' +
        '</div>' +
        '<div id="pfReqMsg" style="margin-top:8px;font-size:13px;"></div>' +
        '<div style="overflow-x:auto;margin-top:14px;">' +
          '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
            '<thead><tr style="border-bottom:1px solid #1e293b;color:#94a3b8;text-align:left;">' +
              '<th style="padding:8px;">ប្រភេទ</th><th style="padding:8px;">ពីថ្ងៃ</th><th style="padding:8px;">ដល់ថ្ងៃ</th>' +
              '<th style="padding:8px;">ថ្ងៃ</th><th style="padding:8px;">មូលហេតុ</th><th style="padding:8px;">ស្ថានភាព</th><th style="padding:8px;">ចម្លើយ / មូលហេតុ Admin</th>' +
            '</tr></thead>' +
            '<tbody id="pfMyLeaveRows"></tbody>' +
          '</table>' +
        '</div>';
      mainContainer.appendChild(card);

      var inpFrom = document.getElementById('pfReqFrom');
      var inpTo = document.getElementById('pfReqTo');
      var inpDays = document.getElementById('pfReqDays');
      function syncDays() { inpDays.value = calcDays(inpFrom.value, inpTo.value); }
      inpFrom.addEventListener('change', syncDays);
      inpTo.addEventListener('change', syncDays);

      document.getElementById('pfReqSubmitBtn').onclick = async function () {
        var reason = (document.getElementById('pfReqReason').value || '').trim();
        var msg = document.getElementById('pfReqMsg');
        if (!reason) {
          msg.style.color = '#f87171';
          msg.textContent = 'សូមសរសេរមូលហេតុជាមុនសិន!';
          return;
        }
        var btn = this;
        btn.disabled = true;
        try {
          var r = await fetch('/api/leave-requests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              employee_id: session.employee_id || session.id || null,
              employee_name: session.name || session.email || 'Staff',
              req_type: document.getElementById('pfReqType').value,
              from_date: inpFrom.value,
              to_date: inpTo.value,
              days: Number(inpDays.value || 1),
              reason: reason
            })
          });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          document.getElementById('pfReqReason').value = '';
          msg.style.color = '#34d399';
          msg.textContent = '✅ បានផ្ញើសំណើទៅ HR រួចរាល់!';
          loadAllLeaveTables();
        } catch (e) {
          msg.style.color = '#f87171';
          msg.textContent = 'Error: ' + e.message;
        } finally {
          btn.disabled = false;
        }
      };
    }

    // B. Card សម្រាប់ HR & Admin ពិនិត្យ / Approve / Reject
    if ((role === 'hr' || role === 'admin') && !document.getElementById('pfHrAdminLeaveCard')) {
      var mCard = document.createElement('section');
      mCard.id = 'pfHrAdminLeaveCard';
      mCard.style.cssText = 'background:#0f172a;border:1px solid #334155;border-radius:14px;padding:18px;margin:18px auto;max-width:1280px;color:#f8fafc;';
      mCard.innerHTML =
        '<h3 style="margin:0 0 12px;font-size:15px;color:#38bdf8;">' +
          (role === 'admin' ? '👑 Admin — ពិនិត្យសំណើសុំច្បាប់ / មកយឺត (Approve ឬ Reject ជាមួយមូលហេតុ)' : '🗂 HR — ពិនិត្យសំណើសុំច្បាប់ / មកយឺត (បញ្ជូនទៅ Admin)') +
        '</h3>' +
        '<div style="overflow-x:auto;">' +
          '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
            '<thead><tr style="border-bottom:1px solid #1e293b;color:#94a3b8;text-align:left;">' +
              '<th style="padding:8px;">បុគ្គលិក</th><th style="padding:8px;">ប្រភេទ</th><th style="padding:8px;">ពីថ្ងៃ</th><th style="padding:8px;">ដល់ថ្ងៃ</th>' +
              '<th style="padding:8px;">ថ្ងៃ</th><th style="padding:8px;">មូលហេតុ</th><th style="padding:8px;">ស្ថានភាព</th><th style="padding:8px;">មូលហេតុ Admin</th><th style="padding:8px;">សកម្មភាព</th>' +
            '</tr></thead>' +
            '<tbody id="pfMgmtLeaveRows"></tbody>' +
          '</table>' +
        '</div>';
      mainContainer.appendChild(mCard);
    }
  }

  async function loadAllLeaveTables() {
    var session = getSession();
    if (!session) return;
    var role = String(session.role || 'staff').toLowerCase();
    var myEmpId = session.employee_id || session.id;

    try {
      var res = await fetch('/api/leave-requests');
      if (!res.ok) return;
      var list = await res.json();
      if (!Array.isArray(list)) return;

      // Update តារាងផ្ទាល់ខ្លួន
      var myBody = document.getElementById('pfMyLeaveRows');
      if (myBody) {
        var mine = list.filter(function (x) {
          return String(x.employee_id) === String(myEmpId) || String(x.employee_name) === String(session.name);
        });
        myBody.innerHTML = mine.length ? mine.map(function (x) {
          return '<tr style="border-bottom:1px solid #1e293b;">' +
            '<td style="padding:8px;">' + typeBadge(x.req_type) + '</td>' +
            '<td style="padding:8px;">' + fmtDate(x.from_date) + '</td>' +
            '<td style="padding:8px;">' + fmtDate(x.to_date) + '</td>' +
            '<td style="padding:8px;font-weight:700;">' + x.days + '</td>' +
            '<td style="padding:8px;">' + (x.reason || '-') + '</td>' +
            '<td style="padding:8px;">' + statusBadge(x.status) + '</td>' +
            '<td style="padding:8px;color:#f87171;">' + (x.admin_reason || '-') + '</td>' +
          '</tr>';
        }).join('') : '<tr><td colspan="7" style="padding:12px;color:#64748b;text-align:center;">មិនទាន់មានសំណើទេ</td></tr>';
      }

      // Update តារាង HR / Admin
      var mgmtBody = document.getElementById('pfMgmtLeaveRows');
      if (mgmtBody) {
        mgmtBody.innerHTML = list.length ? list.map(function (x) {
          var safeName = String(x.employee_name || '').replace(/["']/g, '');
          var actions = '-';
          if (role === 'hr' && x.status === 'pending_hr') {
            actions =
              '<button type="button" onclick="window.pfUpdateLeaveStatus(' + x.id + ', \'pending_admin\')" style="background:#3b82f6;color:#fff;border:none;padding:5px 10px;border-radius:6px;cursor:pointer;margin-right:4px;font-size:12px;">✅ យល់ព្រម (→ Admin)</button>' +
              '<button type="button" onclick="window.pfRejectLeaveReq(' + x.id + ', \'' + safeName + '\')" style="background:#ef4444;color:#fff;border:none;padding:5px 10px;border-radius:6px;cursor:pointer;font-size:12px;">❌ បដិសេធ</button>';
          } else if (role === 'admin' && (x.status === 'pending_admin' || x.status === 'pending_hr')) {
            actions =
              '<button type="button" onclick="window.pfUpdateLeaveStatus(' + x.id + ', \'approved\')" style="background:#10b981;color:#fff;border:none;padding:5px 10px;border-radius:6px;cursor:pointer;margin-right:4px;font-size:12px;">✅ យល់ព្រម</button>' +
              '<button type="button" onclick="window.pfRejectLeaveReq(' + x.id + ', \'' + safeName + '\')" style="background:#ef4444;color:#fff;border:none;padding:5px 10px;border-radius:6px;cursor:pointer;font-size:12px;">❌ បដិសេធ</button>';
          }
          return '<tr style="border-bottom:1px solid #1e293b;">' +
            '<td style="padding:8px;font-weight:600;">' + (x.employee_name || '-') + '</td>' +
            '<td style="padding:8px;">' + typeBadge(x.req_type) + '</td>' +
            '<td style="padding:8px;">' + fmtDate(x.from_date) + '</td>' +
            '<td style="padding:8px;">' + fmtDate(x.to_date) + '</td>' +
            '<td style="padding:8px;font-weight:700;">' + x.days + '</td>' +
            '<td style="padding:8px;">' + (x.reason || '-') + '</td>' +
            '<td style="padding:8px;">' + statusBadge(x.status) + '</td>' +
            '<td style="padding:8px;color:#f87171;">' + (x.admin_reason || '-') + '</td>' +
            '<td style="padding:8px;white-space:nowrap;">' + actions + '</td>' +
          '</tr>';
        }).join('') : '<tr><td colspan="9" style="padding:12px;color:#64748b;text-align:center;">មិនទាន់មានសំណើពីបុគ្គលិកទេ</td></tr>';
      }
    } catch (e) {
      console.error('Leave workflow error:', e);
    }
  }

  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(function () { buildCards(); loadAllLeaveTables(); }, 300);
  });
  setInterval(loadAllLeaveTables, 5000);
})();
</script>`;

h = h.replace(/<\/body>/i, uiScript + '\n</body>');

// ឆែក Syntax គ្រប់ <script> ក្នុង index.html មុន save
const scripts = [...h.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)];
let allOk = true;
scripts.forEach((m, i) => {
  try {
    new Function(m[1]);
    console.log('✅ index.html script #' + (i + 1) + ' OK');
  } catch (e) {
    allOk = false;
    console.log('❌ index.html script #' + (i + 1) + ' ERROR:', e.message);
  }
});

if (allOk) {
  fs.writeFileSync('public/index.html', h);
  console.log('💾 Saved Leave & Late Workflow to public/index.html!');
} else {
  process.exit(1);
}
