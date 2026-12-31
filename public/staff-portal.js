
window.spUpdateLeaveStatus = async function(id, status) {
  let admin_reason = "";
  if (status === "rejected") {
    admin_reason = prompt("សូមបញ្ចូលមូលហេតុបដិសេធ (Reject Reason):") || "";
  }
  await fetch("/api/leave-requests/" + id, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status, admin_reason })
  });
  location.reload();
};
(function pfStaffPortalMaster() {
  function getSession() {
    try { return JSON.parse(localStorage.getItem('pf_session') || 'null'); }
    catch (e) { return null; }
  }

  function calcDays(f, t) {
    if (!f || !t) return 1;
    var diff = Math.round((new Date(t) - new Date(f)) / 86400000) + 1;
    return diff > 0 ? diff : 1;
  }

  function badge(st) {
    st = String(st || 'pending_hr').toLowerCase();
    if (st === 'approved') return '<span style="background:rgba(16,185,129,0.2);color:#34d399;padding:3px 9px;border-radius:999px;font-size:12px;">✅ យល់ព្រម</span>';
    if (st === 'rejected') return '<span style="background:rgba(239,68,68,0.2);color:#f87171;padding:3px 9px;border-radius:999px;font-size:12px;">❌ បដិសេធ</span>';
    if (st === 'pending_admin') return '<span style="background:rgba(59,130,246,0.2);color:#60a5fa;padding:3px 9px;border-radius:999px;font-size:12px;">⏳ រង់ចាំ Admin</span>';
    return '<span style="background:rgba(245,158,11,0.2);color:#fbbf24;padding:3px 9px;border-radius:999px;font-size:12px;">⏳ រង់ចាំ HR</span>';
  }

  function openEditProfileModal(emp) {
    var old = document.getElementById('pfEditProfileModal');
    if (old) old.remove();

    var dobVal = emp.dob ? String(emp.dob).slice(0, 10) : '';
    var ov = document.createElement('div');
    ov.id = 'pfEditProfileModal';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,0.78);backdrop-filter:blur(4px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
    ov.innerHTML =
      '<div style="width:100%;max-width:460px;background:#0f172a;border:1px solid #334155;border-radius:14px;padding:20px;color:#f8fafc;box-shadow:0 20px 50px rgba(0,0,0,0.6);">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">' +
          '<h3 style="margin:0;font-size:16px;color:#38bdf8;">✏️ កែប្រែប្រវត្តិរូបផ្ទាល់ខ្លួន</h3>' +
          '<button type="button" id="epClose" style="background:transparent;border:none;color:#94a3b8;font-size:22px;cursor:pointer;line-height:1;">&times;</button>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:13px;">' +
          '<div style="grid-column:1/-1;"><label style="display:block;color:#94a3b8;font-size:12px;margin-bottom:4px;">ឈ្មោះ (Name)</label>' +
            '<input id="epName" type="text" value="' + String(emp.name || '').replace(/"/g, '&quot;') + '" style="width:100%;padding:9px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<div><label style="display:block;color:#94a3b8;font-size:12px;margin-bottom:4px;">ថ្ងៃខែឆ្នាំកំណើត (DOB)</label>' +
            '<div style="position:relative;display:flex;align-items:center;"><input id="epDob" type="text" value="' + dobVal + '" placeholder="DD/MM/YYYY ឬ YYYY-MM-DD" style="width:100%;padding:9px 38px 9px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"><input id="epDobPicker" type="date" value="' + dobVal + '" style="position:absolute;right:6px;width:26px;height:26px;opacity:0;cursor:pointer;" onchange="document.getElementById(\'epDob\').value=this.value;"><span style="position:absolute;right:10px;pointer-events:none;font-size:15px;">📅</span></div></div>' +
          '<div><label style="display:block;color:#94a3b8;font-size:12px;margin-bottom:4px;">លេខទូរស័ព្ទ (Phone)</label>' +
            '<input id="epPhone" type="text" value="' + String(emp.phone || '').replace(/"/g, '&quot;') + '" placeholder="012 345 678" style="width:100%;padding:9px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<div><label style="display:block;color:#94a3b8;font-size:12px;margin-bottom:4px;">ស្ថានភាពគ្រួសារ</label>' +
            '<select id="epMarital" style="width:100%;padding:9px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;">' +
              '<option value="single"' + (String(emp.marital_status || '').toLowerCase() === 'single' ? ' selected' : '') + '>នៅលីវ (Single)</option>' +
              '<option value="married"' + (String(emp.marital_status || '').toLowerCase() === 'married' ? ' selected' : '') + '>រៀបការហើយ (Married)</option>' +
            '</select></div>' +
          '<div><label style="display:block;color:#94a3b8;font-size:12px;margin-bottom:4px;">លេខគណនីធនាគារ</label>' +
            '<input id="epBank" type="text" readonly disabled value="' + String(emp.bank_acc || '').replace(/"/g, '&quot;') + '" placeholder="ស្នើសុំប្តូរទៅ Account → Admin" style="width:100%;padding:9px 10px;border-radius:8px;border:1px solid #334155;background:#0b1120;color:#64748b;box-sizing:border-box;cursor:not-allowed;opacity:0.85;"></div>' +
          '<div style="grid-column:1/-1;"><label style="display:block;color:#94a3b8;font-size:12px;margin-bottom:4px;">ទីកន្លែងកំណើត (POB)</label>' +
            '<input id="epPob" type="text" value="' + String(emp.pob || '').replace(/"/g, '&quot;') + '" placeholder="ភ្នំពេញ / ខេត្ត..." style="width:100%;padding:9px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
        '</div>' +
        '<div id="epMsg" style="margin-top:10px;font-size:12px;"></div>' +
        '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">' +
          '<button type="button" id="epCancel" style="padding:8px 14px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;cursor:pointer;">បោះបង់</button>' +
          '<button type="button" id="epSave" style="padding:8px 16px;border-radius:8px;border:none;background:#10b981;color:#fff;font-weight:600;cursor:pointer;">💾 រក្សាទុក</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);

    function close() { ov.remove(); }
    document.getElementById('epClose').onclick = close;
    document.getElementById('epCancel').onclick = close;
    ov.onclick = function (e) { if (e.target === ov) close(); };

    document.getElementById('epSave').onclick = async function () {
      var name = (document.getElementById('epName').value || '').trim();
      var rawDob = (document.getElementById('epDob').value || '').trim(); var dob = null; if (/^\d{2}\/\d{2}\/\d{4}$/.test(rawDob)) { var p = rawDob.split('/'); dob = p[2] + '-' + p[1] + '-' + p[0]; } else if (rawDob) { dob = rawDob; }
      var phone = (document.getElementById('epPhone').value || '').trim();
      var marital = document.getElementById('epMarital').value;
      var bank = (document.getElementById('epBank').value || '').trim();
      var pob = (document.getElementById('epPob').value || '').trim();
      var msg = document.getElementById('epMsg');
      if (!name) {
        msg.style.color = '#f87171';
        msg.textContent = 'សូមបញ្ចូលឈ្មោះ!';
        return;
      }
      var btn = this;
      btn.disabled = true;
      btn.textContent = 'កំពុងរក្សាទុក...';
      try {
        var r = await fetch('/api/employees/' + emp.id, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name,
            dob: dob,
            phone: phone,
            marital_status: marital,
            pob: pob
          })
        });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var s = getSession();
        if (s) {
          s.name = name;
          localStorage.setItem('pf_session', JSON.stringify(s));
        }
        close();
        renderStaffPortal();
      } catch (e) {
        msg.style.color = '#f87171';
        msg.textContent = 'Error: ' + e.message;
        btn.disabled = false;
        btn.textContent = '💾 រក្សាទុក';
      }
    };
  }

  async function renderStaffPortal() {
    var session = getSession();
    if (!session) return;
    var role = String(session.role || 'staff').toLowerCase();
    if (role === 'accounting') role = 'account';

    var root = document.getElementById('pfStaffPortalRoot');
    if (!root) {
      root = document.createElement('div');
      root.id = 'pfStaffPortalRoot';
      root.style.cssText = 'max-width:1280px;margin:20px auto;padding:0 16px 40px;color:#f8fafc;font-family:inherit;position:relative;z-index:20;';
      document.body.appendChild(root);
    }

    var emps = [], reqs = [];
    try { emps = await fetch('/api/employees').then(function (r) { return r.json(); }); } catch (e) {}
    try { reqs = await fetch('/api/leave-requests').then(function (r) { return r.json(); }); } catch (e) {}

    var myEmp = (Array.isArray(emps) ? emps : []).find(function (e) {
      return String(e.id) === String(session.employee_id || session.id) ||
             String(e.username || '').toLowerCase() === String(session.email || '').toLowerCase();
    }) || {
      id: session.employee_id || session.id || 1,
      name: session.name || session.email || 'Staff',
      position: role.toUpperCase(),
      basic_salary: 0,
      username: session.email || '-'
    };

    var myReqs = (Array.isArray(reqs) ? reqs : []).filter(function (x) {
      return String(x.employee_id) === String(myEmp.id) ||
             String(x.employee_name || '').toLowerCase() === String(myEmp.name || '').toLowerCase();
    });

    var leaveCount = myReqs.filter(function (x) { return x.req_type !== 'late'; }).length;
    var lateCount = myReqs.filter(function (x) { return x.req_type === 'late'; }).length;
    var totalDays = myReqs.reduce(function (sum, x) { return sum + (x.req_type !== 'late' ? Number(x.days || 0) : 0); }, 0);
    var today = new Date().toISOString().slice(0, 10);

    root.innerHTML =
      '<div style="background:#0f172a;border:1px solid #334155;border-radius:14px;padding:18px;margin-bottom:16px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">' +
          '<h3 style="margin:0;font-size:15px;color:#38bdf8;">👤 ប្រវត្តិរូបផ្ទាល់ខ្លួន &amp; របាយការណ៍ (Profile &amp; Summary)</h3>' +
          '<button type="button" id="spEditProfileBtn" style="padding:7px 14px;border-radius:8px;border:1px solid #38bdf8;background:rgba(56,189,248,0.12);color:#38bdf8;font-size:12px;font-weight:600;cursor:pointer;">✏️ កែប្រែប្រវត្តិរូប (Edit Profile)</button>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;font-size:13px;">' +
          '<div style="background:#1e293b;padding:10px;border-radius:10px;"><div style="color:#94a3b8;font-size:12px;">ឈ្មោះ</div><div style="font-weight:700;">' + (myEmp.name || '-') + '</div></div>' +
          '<div style="background:#1e293b;padding:10px;border-radius:10px;"><div style="color:#94a3b8;font-size:12px;">តួនាទី</div><div style="font-weight:700;">' + (myEmp.position || '-') + '</div></div>' +
          '<div style="background:#1e293b;padding:10px;border-radius:10px;"><div style="color:#94a3b8;font-size:12px;">ថ្ងៃខែឆ្នាំកំណើត</div><div>' + (myEmp.dob ? String(myEmp.dob).slice(0, 10) : '-') + '</div></div>' +
          '<div style="background:#1e293b;padding:10px;border-radius:10px;"><div style="color:#94a3b8;font-size:12px;">លេខទូរស័ព្ទ / ធនាគារ</div><div>' + (myEmp.phone || '-') + ' / ' + (myEmp.bank_acc || '-') + '</div></div>' +
          '<div style="background:#1e293b;padding:10px;border-radius:10px;"><div style="color:#94a3b8;font-size:12px;">ទីកន្លែងកំណើត</div><div>' + (myEmp.pob || '-') + '</div></div>' +
          '<div style="background:#1e293b;padding:10px;border-radius:10px;"><div style="color:#94a3b8;font-size:12px;">ស្ថានភាពគ្រួសារ</div><div>' + (myEmp.marital_status || '-') + '</div></div>' +
          '<div style="background:#1e293b;padding:10px;border-radius:10px;"><div style="color:#94a3b8;font-size:12px;">Username / Email</div><div style="font-weight:600;">' + (myEmp.username || '-') + '</div></div>' +
          '<div style="background:#1e293b;padding:10px;border-radius:10px;"><div style="color:#94a3b8;font-size:12px;">ប្រាក់ខែគោល</div><div style="font-weight:700;color:#34d399;">$' + Number(myEmp.basic_salary || 0).toFixed(2) + '</div></div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:12px;">' +
          '<div style="background:#0b1120;border:1px solid #1e293b;padding:12px;border-radius:10px;"><div style="color:#94a3b8;font-size:12px;">សុំច្បាប់សរុប</div><div style="font-size:20px;font-weight:700;color:#60a5fa;">' + leaveCount + ' ដង (' + totalDays + ' ថ្ងៃ)</div></div>' +
          '<div style="background:#0b1120;border:1px solid #1e293b;padding:12px;border-radius:10px;"><div style="color:#94a3b8;font-size:12px;">មកយឺតសរុប</div><div style="font-size:20px;font-weight:700;color:#fbbf24;">' + lateCount + ' ដង</div></div>' +
          '<div style="background:#0b1120;border:1px solid #1e293b;padding:12px;border-radius:10px;"><div style="color:#94a3b8;font-size:12px;">សំណើសរុប</div><div style="font-size:20px;font-weight:700;color:#a78bfa;">' + myReqs.length + ' សំណើ</div></div>' +
        '</div>' +
      '</div>' +

      '<div style="background:#0f172a;border:1px solid #334155;border-radius:14px;padding:18px;">' +
        '<h3 style="margin:0 0 12px;font-size:15px;color:#e2e8f0;">📝 Form ស្នើសុំច្បាប់ឈប់សម្រាក ឬ ពន្យល់មូលហេតុមកយឺត</h3>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;align-items:end;">' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">ប្រភេទ</label>' +
            '<select id="spType" style="width:100%;padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;">' +
              '<option value="leave">📅 សុំច្បាប់ឈប់សម្រាក (Leave)</option>' +
              '<option value="late">⏰ មកយឺត (Late)</option>' +
            '</select></div>' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">ពីថ្ងៃ</label>' +
            '<input type="date" id="spFrom" value="' + today + '" style="width:100%;padding:8px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">ដល់ថ្ងៃ</label>' +
            '<input type="date" id="spTo" value="' + today + '" style="width:100%;padding:8px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">ចំនួនថ្ងៃ (Auto)</label>' +
            '<input type="text" id="spDays" value="1" readonly style="width:100%;padding:9px;border-radius:8px;border:1px solid #334155;background:#0b1120;color:#34d399;font-weight:700;text-align:center;box-sizing:border-box;"></div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1fr auto;gap:10px;margin-top:10px;align-items:end;">' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">មូលហេតុ</label>' +
            '<input type="text" id="spReason" placeholder="សរសេរមូលហេតុ..." style="width:100%;padding:9px 12px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<button type="button" id="spSubmitBtn" style="padding:10px 18px;border-radius:8px;border:none;background:#6366f1;color:#fff;font-weight:600;cursor:pointer;white-space:nowrap;">📤 ផ្ញើសំណើទៅ HR</button>' +
        '</div>' +
        '<div id="spMsg" style="margin-top:8px;font-size:13px;"></div>' +
        '<div style="overflow-x:auto;margin-top:14px;">' +
          '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
            '<thead><tr style="border-bottom:1px solid #1e293b;color:#94a3b8;text-align:left;">' +
              '<th style="padding:8px;">អ្នកស្នើ (ឈ្មោះ / Role / ទូរសព្ទ)</th><th style="padding:8px;">ប្រភេទ</th><th style="padding:8px;">ពីថ្ងៃ</th><th style="padding:8px;">ដល់ថ្ងៃ</th><th style="padding:8px;">ថ្ងៃ</th><th style="padding:8px;">មូលហេតុ</th><th style="padding:8px;">ស្ថានភាព</th><th style="padding:8px;">មូលហេតុ Admin</th><th style="padding:8px;">សកម្មភាព</th>' +
            '</tr></thead>' +
            '<tbody>' + (myReqs.length ? myReqs.map(function (x) {
              return '<tr style="border-bottom:1px solid #1e293b;">' +
                '<td style="padding:8px;">' + (x.req_type === 'late' ? '⏰ មកយឺត' : '📅 សុំច្បាប់') + '</td>' +
                '<td style="padding:8px;">' + String(x.from_date || x.start_date || '').slice(0, 10) + '</td>' +
                '<td style="padding:8px;">' + String(x.to_date || x.end_date || '').slice(0, 10) + '</td>' +
                '<td style="padding:8px;font-weight:700;">' + (x.days || 1) + '</td>' +
                '<td style="padding:8px;">' + (x.reason || '-') + '</td>' +
                '<td style="padding:8px;">' + badge(x.status) + '</td>' +
                '<td style="padding:8px;color:#f87171;">' + (x.admin_reason || '-') + '</td>' +
                '<td style="padding:8px;white-space:nowrap;">' +
                  (String(x.status || "pending_hr").toLowerCase() === "pending_hr"
                    ? '<button onclick="window.spUpdateLeaveStatus(' + x.id + ', \'pending_admin\')" style="padding:5px 10px;border:none;border-radius:6px;background:#3b82f6;color:#fff;font-size:12px;cursor:pointer;">បញ្ជូនទៅ Admin</button>'
                    : String(x.status || "").toLowerCase() === "pending_admin"
                      ? '<button onclick="window.spUpdateLeaveStatus(' + x.id + ', \'approved\')" style="padding:5px 10px;border:none;border-radius:6px;background:#10b981;color:#fff;font-size:12px;cursor:pointer;margin-right:4px;">✓ យល់ព្រម</button>' +
                        '<button onclick="window.spUpdateLeaveStatus(' + x.id + ', \'rejected\')" style="padding:5px 10px;border:none;border-radius:6px;background:#ef4444;color:#fff;font-size:12px;cursor:pointer;">✕ បដិសេធ</button>'
                      : '-') +
                '</td>' +
              '</tr>';
            }).join('') : '<tr><td colspan="9" style="padding:12px;color:#64748b;text-align:center;">មិនទាន់មានសំណើទេ</td></tr>') + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';

    document.getElementById('spEditProfileBtn').onclick = function () {
      openEditProfileModal(myEmp);
    };

    var fEl = document.getElementById('spFrom'), tEl = document.getElementById('spTo'), dEl = document.getElementById('spDays');
    function syncD() { dEl.value = calcDays(fEl.value, tEl.value); }
    fEl.onchange = syncD; tEl.onchange = syncD;

    document.getElementById('spSubmitBtn').onclick = async function () {
      var reason = (document.getElementById('spReason').value || '').trim();
      var msg = document.getElementById('spMsg');
      if (!reason) { msg.style.color = '#f87171'; msg.textContent = 'សូមសរសេរមូលហេតុជាមុនសិន!'; return; }
      this.disabled = true;
      try {
        var r = await fetch('/api/leave-requests', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            employee_id: myEmp.id,
            employee_name: myEmp.name,
            req_type: document.getElementById('spType').value,
            from_date: fEl.value,
            to_date: tEl.value,
            days: Number(dEl.value || 1),
            reason: reason
          })
        });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        msg.style.color = '#34d399';
        msg.textContent = '✅ បានផ្ញើសំណើទៅ HR រួចរាល់!';
        setTimeout(renderStaffPortal, 300);
      } catch (e) {
        msg.style.color = '#f87171';
        msg.textContent = 'Error: ' + e.message;
        this.disabled = false;
      }
    };
  }

  window.addEventListener('DOMContentLoaded', function () { setTimeout(renderStaffPortal, 150); });
})();
