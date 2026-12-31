window.openPayrollReport = async function (month, empName) {
  var modal = document.getElementById('payflowViewModal');
  var body = document.getElementById('payflowViewBody');
  if (!modal || !body) return;

  // កែ CSS របស់ប្រអប់ Modal ឱ្យដិតច្បាស់ មិនថ្លាធ្លុះ និងមិនឱ្យតារាងលៀនចេញក្រៅ
  modal.style.cssText = 'display:flex;position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:9999999;align-items:center;justify-content:center;padding:16px;';
  var card = modal.firstElementChild;
  if (card) {
    card.style.cssText = 'background:#0f172a;border:1px solid #334155;border-radius:14px;max-width:480px;width:100%;padding:22px;color:#f8fafc;box-shadow:0 25px 50px rgba(0,0,0,0.75);overflow:hidden;box-sizing:border-box;';
  }

  body.innerHTML = '<div style="text-align:center;padding:20px;color:#94a3b8;">កំពុងទាញទិន្នន័យ...</div>';

  try {
    var results = await Promise.all([
      fetch('/api/payrolls').then(function (r) { return r.json(); }),
      fetch('/api/employees').then(function (r) { return r.json(); }),
      fetch('/api/attendance').then(function (r) { return r.json(); })
    ]);
    var payrolls = results[0] || [];
    var emps = results[1] || [];
    var atts = results[2] || [];
    var cleanM = String(month || '').trim().slice(0, 7);
    var cleanN = String(empName || '').trim().toLowerCase();

    var p = payrolls.find(function (x) {
      var m = String(x.month || '').trim().slice(0, 7);
      var eObj = emps.find(function (e) { return String(e.id) === String(x.employee_id); }) || {};
      var n = String(x.employee_name || eObj.name || '').trim().toLowerCase();
      return m === cleanM && n === cleanN;
    }) || payrolls.find(function (x) {
      var eObj = emps.find(function (e) { return String(e.id) === String(x.employee_id); }) || {};
      return String(x.employee_name || eObj.name || '').trim().toLowerCase() === cleanN;
    });

    if (!p) {
      body.innerHTML = '<div style="color:#f87171;padding:12px;">រកមិនឃើញទិន្នន័យសម្រាប់ ' + empName + ' (' + month + ') ទេ!</div>';
      return;
    }

    var emp = emps.find(function (e) { return String(e.id) === String(p.employee_id); }) || {};
    var att = atts.find(function (a) { return String(a.employee_id) === String(p.employee_id) && String(a.month || '').slice(0, 7) === cleanM; }) || {};
    var fmt = function (v) { return '$' + Number(v || 0).toFixed(2); };

    // គណនា Net Pay ឡើងវិញបើ DB ទទេ ឬ 0
    var basic = Number(p.basic_salary != null ? p.basic_salary : emp.basic_salary) || 0;
    var ot = Number(p.overtime_pay || 0);
    var allow = Number(p.allowance || 0);
    var absDed = Number(p.absence_deduction || 0);
    var othDed = Number(p.other_deduction || 0);
    var nssf = Number(p.nssf || 0);
    var tax = Number(p.tax || 0);
    var netPay = (p.net_pay != null && Number(p.net_pay) > 0) ? Number(p.net_pay) : (basic + ot + allow - absDed - othDed - nssf - tax);

    var row = function (label, val, color, extra) {
      return '<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid #1e293b;' + (extra || '') + '">' +
        '<span style="color:#94a3b8;font-size:13.5px;">' + label + '</span>' +
        '<span style="font-weight:600;color:' + (color || '#f1f5f9') + ';text-align:right;">' + val + '</span>' +
        '</div>';
    };

    body.innerHTML =
      '<div style="width:100%;box-sizing:border-box;">' +
      row('បុគ្គលិក / ផ្នែក:', (p.employee_name || emp.name || empName) + ' (' + (emp.position || 'Staff') + ')', '#ffffff') +
      row('ខែ:', p.month, '#e2e8f0') +
      row('ប្រាក់ខែគោល:', fmt(basic), '#f8fafc') +
      row('ប្រាក់ OT:', '+' + fmt(ot), '#34d399') +
      row('ប្រាក់ឧបត្ថម្ភ:', '+' + fmt(allow), '#34d399') +
      row('កាត់អវត្តមាន:', '-' + fmt(absDed), '#f87171') +
      row('កាត់ផ្សេងៗ:', '-' + fmt(othDed), '#f87171') +
      row('ប.ស.ស (NSSF):', '-' + fmt(nssf), '#f87171') +
      row('ពន្ធ (TAX):', '-' + fmt(tax), '#f87171') +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 10px;margin:10px 0;background:#1e293b;border-radius:8px;border:1px solid #334155;">' +
        '<span style="font-weight:bold;color:#fff;font-size:15px;">ប្រាក់ខែសុទ្ធ (Net Pay):</span>' +
        '<span style="font-weight:bold;font-size:20px;color:#38bdf8;">' + fmt(netPay) + '</span>' +
      '</div>' +
      row('ស្ថានភាព:', p.status === 'approved' ? 'បានយល់ព្រម (approved)' : p.status, '#34d399') +
      row('វត្តមានខែនេះ:', 'មកយឺត ' + (att.late_count || 0) + ' ដង | អវត្តមាន ' + (att.unpaid_days || 0) + ' ថ្ងៃ | ឥតច្បាប់ ' + (att.awol_days || 0) + ' ថ្ងៃ', '#e2e8f0') +
      (att.leave_reason ? row('មូលហេតុឈប់/ឈឺ:', att.leave_reason, '#cbd5e1', 'border-bottom:none;') : '') +
      '</div>';
  } catch (err) {
    body.innerHTML = '<div style="color:#f87171;padding:12px;">Error: ' + err.message + '</div>';
  }
};

document.addEventListener('click', function (e) {
  var btn = e.target.closest('button');
  if (!btn) return;
  var txt = (btn.textContent || '').trim();
  if (!btn.classList.contains('btn-view-report') && txt !== 'មើល (View)' && txt !== 'មើល' && txt !== 'View') return;
  var tr = btn.closest('tr');
  if (!tr) return;
  var tds = tr.querySelectorAll('td');
  if (tds.length < 2) return;
  e.preventDefault();
  e.stopPropagation();
  window.openPayrollReport(tds[0].textContent.trim().slice(0, 7), tds[1].textContent.trim());
}, true);

// Auto-calculate ចំនួនថ្ងៃឈប់ ក្នុង HR Submit Leave form (រាប់ទាំងថ្ងៃចាប់ផ្តើម និងថ្ងៃបញ្ចប់)
(function autoCalcLeaveDays() {
  function calcDays() {
    var form = document.querySelector('#leaveForm') || document.querySelector('form[action*="leave"]');
    if (!form) {
      // ស្វែងរកតាម input type="date" ២ នៅជិតគ្នាក្នុង HR tab
      var hrTab = document.querySelector('#tab-hr') || document;
      var forms = hrTab.querySelectorAll('form');
      for (var i = 0; i < forms.length; i++) {
        if (forms[i].querySelectorAll('input[type="date"]').length >= 2) {
          form = forms[i];
          break;
        }
      }
    }
    if (!form) return;

    var dates = form.querySelectorAll('input[type="date"]');
    var numInput = form.querySelector('input[type="number"]');
    if (dates.length < 2 || !numInput) return;

    var fromVal = dates[0].value;
    var toVal = dates[1].value;
    if (!fromVal || !toVal) return;

    var d1 = new Date(fromVal);
    var d2 = new Date(toVal);
    if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return;

    var diffDays = Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
    numInput.value = diffDays > 0 ? diffDays : 0;
  }

  document.addEventListener('change', function (e) {
    if (e.target && e.target.type === 'date') calcDays();
  });
  document.addEventListener('input', function (e) {
    if (e.target && e.target.type === 'date') calcDays();
  });
})();

// រក្សាទុក Tab / Role ដែលកំពុងបើក ដើម្បីពេល Refresh នៅផ្ទាំងដដែល
(function rememberActiveTab() {
  var STORAGE_KEY = 'payflow_active_tab';

  function saveTab(btn) {
    if (!btn) return;
    var key = btn.getAttribute('data-tab') || btn.getAttribute('onclick') || btn.textContent.trim();
    if (key) localStorage.setItem(STORAGE_KEY, key);
  }

  // ចាប់ពេលអ្នកចុចប្តូរ Tab (Report / HR / Account / Admin / Staff)
  document.addEventListener('click', function (e) {
    var tabBtn = e.target.closest('button[data-tab], .tab-btn, nav button, [role="tab"]');
    if (tabBtn) saveTab(tabBtn);
  }, true);

  // ពេល Refresh ទំព័ររួច ចុចត្រឡប់ទៅ Tab ចាស់វិញដោយស្វ័យប្រវត្តិ
  window.addEventListener('load', function () {
    var saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;

    setTimeout(function () {
      var buttons = document.querySelectorAll('button[data-tab], .tab-btn, nav button, [role="tab"]');
      for (var i = 0; i < buttons.length; i++) {
        var b = buttons[i];
        var key = b.getAttribute('data-tab') || b.getAttribute('onclick') || b.textContent.trim();
        if (key === saved || (b.textContent && b.textContent.trim() === saved)) {
          b.click();
          break;
        }
      }
    }, 150);
  });
})();

// ===== Staff Direct Leave / Late Request -> HR Approve -> Account =====
(function staffToHrFlow() {
  var STYLE_ID = 'staff-hr-flow-style';
  if (!document.getElementById(STYLE_ID)) {
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent =
      '.shf-card{background:#111827;border:1px solid #334155;border-radius:12px;padding:18px;margin-top:18px;color:#f8fafc;}' +
      '.shf-card h3{margin:0 0 12px;font-size:16px;color:#60a5fa;}' +
      '.shf-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;align-items:end;}' +
      '.shf-field label{display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;}' +
      '.shf-field input,.shf-field select{width:100%;padding:8px 10px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#f8fafc;box-sizing:border-box;}' +
      '.shf-btn{background:#2563eb;color:#fff;border:none;padding:9px 16px;border-radius:8px;cursor:pointer;font-weight:600;white-space:nowrap;}' +
      '.shf-btn:hover{background:#1d4ed8;}' +
      '.shf-btn-ok{background:#10b981;color:#fff;border:none;padding:6px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;}' +
      '.shf-tbl{width:100%;border-collapse:collapse;margin-top:10px;font-size:13px;}' +
      '.shf-tbl th,.shf-tbl td{padding:8px 10px;border-bottom:1px solid #1e293b;text-align:left;}' +
      '.shf-tbl th{color:#94a3b8;font-weight:600;}';
    document.head.appendChild(st);
  }

  function getStaffEmpId() {
    var sel = document.querySelector('#staffEmp, select[id*="staff"]');
    return sel ? sel.value : '';
  }

  function getStaffEmpName() {
    var sel = document.querySelector('#staffEmp, select[id*="staff"]');
    if (!sel || !sel.options[sel.selectedIndex]) return '';
    return sel.options[sel.selectedIndex].text.split('(')[0].trim();
  }

  function renderStaffRequestCard() {
    var staffTab = document.querySelector('#tab-staff');
    if (!staffTab || document.getElementById('staffRequestCard')) return;

    var card = document.createElement('div');
    card.id = 'staffRequestCard';
    card.className = 'shf-card';
    card.innerHTML =
      '<h3>📝 ស្នើសុំច្បាប់ឈប់សម្រាក / មកយឺត (ផ្ញើទៅ HR ផ្ទាល់)</h3>' +
      '<form id="staffLeaveReqForm" class="shf-grid">' +
        '<div class="shf-field"><label>ប្រភេទសំណើ *</label>' +
          '<select id="reqType"><option value="leave">សុំច្បាប់ឈប់សម្រាក (Leave)</option><option value="late">មកយឺត (Late)</option></select>' +
        '</div>' +
        '<div class="shf-field"><label>ពីថ្ងៃណា *</label><input type="date" id="reqFrom" required></div>' +
        '<div class="shf-field"><label>ដល់ថ្ងៃណា *</label><input type="date" id="reqTo" required></div>' +
        '<div class="shf-field"><label>ចំនួនថ្ងៃ</label><input type="number" id="reqDays" step="any" value="1" readonly></div>' +
        '<div class="shf-field" style="grid-column:span 2;"><label>មូលហេតុ *</label><input type="text" id="reqReason" placeholder="ឧ. ឈឺ / ធុរៈគ្រួសារ / ស្ទះចរាចរណ៍..." required></div>' +
        '<div><button type="submit" class="shf-btn">ផ្ញើទៅ HR →</button></div>' +
      '</form>' +
      '<div id="staffReqMsg" style="margin-top:8px;font-size:13px;"></div>';

    staffTab.appendChild(card);

    var calcReqDays = function () {
      var f = document.getElementById('reqFrom').value;
      var t = document.getElementById('reqTo').value;
      if (!f || !t) return;
      var d1 = new Date(f), d2 = new Date(t);
      var diff = Math.round((d2 - d1) / 86400000) + 1;
      document.getElementById('reqDays').value = diff > 0 ? diff : 0;
    };
    document.getElementById('reqFrom').addEventListener('change', calcReqDays);
    document.getElementById('reqTo').addEventListener('change', calcReqDays);

    document.getElementById('staffLeaveReqForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var msg = document.getElementById('staffReqMsg');
      var empId = getStaffEmpId();
      if (!empId) { msg.style.color = '#f87171'; msg.textContent = 'សូមជ្រើសរើសឈ្មោះបុគ្គលិកខាងលើជាមុនសិន!'; return; }

      var type = document.getElementById('reqType').value;
      var reasonText = (type === 'late' ? '[មកយឺត] ' : '[សុំច្បាប់] ') + document.getElementById('reqReason').value.trim();

      var payload = {
        employee_id: Number(empId),
        from_date: document.getElementById('reqFrom').value,
        to_date: document.getElementById('reqTo').value,
        days: Number(document.getElementById('reqDays').value || 1),
        reason: reasonText,
        status: 'pending_hr'
      };

      try {
        var r = await fetch('/api/leaves', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!r.ok) {
          var errData = await r.json().catch(function () { return {}; });
          throw new Error(errData.error || 'មិនអាចផ្ញើសំណើបានទេ');
        }
        msg.style.color = '#34d399';
        msg.textContent = '✅ បានផ្ញើសំណើទៅ HR រួចរាល់! (រង់ចាំ HR ពិនិត្យ)';
        e.target.reset();
        document.getElementById('reqDays').value = 1;
        loadHrPendingLeaves();
      } catch (err) {
        msg.style.color = '#f87171';
        msg.textContent = '❌ ' + err.message;
      }
    });
  }

  async function loadHrPendingLeaves() {
    var box = document.getElementById('hrPendingBody');
    if (!box) return;
    try {
      var res = await Promise.all([
        fetch('/api/leaves').then(function (r) { return r.json(); }),
        fetch('/api/employees').then(function (r) { return r.json(); })
      ]);
      var leaves = res[0] || [];
      var emps = res[1] || [];
      var pending = leaves.filter(function (l) {
        return String(l.status || '').toLowerCase() === 'pending_hr';
      });

      if (!pending.length) {
        box.innerHTML = '<tr><td colspan="6" style="color:#64748b;text-align:center;padding:12px;">មិនមានសំណើថ្មីពី Staff ទេ</td></tr>';
        return;
      }

      box.innerHTML = pending.map(function (l) {
        var e = emps.find(function (x) { return String(x.id) === String(l.employee_id); }) || {};
        return '<tr>' +
          '<td>' + (l.employee_name || e.name || '-') + '</td>' +
          '<td>' + String(l.from_date || '').slice(0, 10) + '</td>' +
          '<td>' + String(l.to_date || '').slice(0, 10) + '</td>' +
          '<td>' + (l.days || 0) + ' ថ្ងៃ</td>' +
          '<td>' + (l.reason || '-') + '</td>' +
          '<td><button type="button" class="shf-btn-ok" onclick="window.hrApproveToAccount(' + l.id + ')">យល់ព្រម & ផ្ញើទៅ Account →</button></td>' +
        '</tr>';
      }).join('');
    } catch (e) { console.error(e); }
  }

  window.hrApproveToAccount = async function (leaveId) {
    try {
      var r = await fetch('/api/leaves/' + leaveId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'pending_account' })
      });
      if (!r.ok) {
        // Fallback បើ server ប្រើ PUT
        r = await fetch('/api/leaves/' + leaveId + '/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'pending_account' })
        });
      }
      loadHrPendingLeaves();
      if (typeof toast === 'function') toast('✅ HR បានយល់ព្រម និងបញ្ជូនទៅ Account ហើយ!');
      else alert('✅ HR បានយល់ព្រម និងបញ្ជូនទៅ Account ហើយ!');
    } catch (e) {
      alert('Error: ' + e.message);
    }
  };

  function renderHrReviewCard() {
    var hrTab = document.querySelector('#tab-hr');
    if (!hrTab || document.getElementById('hrPendingCard')) return;

    var card = document.createElement('div');
    card.id = 'hrPendingCard';
    card.className = 'shf-card';
    card.innerHTML =
      '<h3>📥 សំណើសុំច្បាប់ / មកយឺត ពី Staff (រង់ចាំ HR ពិនិត្យ)</h3>' +
      '<table class="shf-tbl">' +
        '<thead><tr><th>បុគ្គលិក</th><th>ពីថ្ងៃ</th><th>ដល់ថ្ងៃ</th><th>ចំនួនថ្ងៃ</th><th>មូលហេតុ</th><th>សកម្មភាព</th></tr></thead>' +
        '<tbody id="hrPendingBody"><tr><td colspan="6" style="color:#64748b;text-align:center;">កំពុងទាញទិន្នន័យ...</td></tr></tbody>' +
      '</table>';

    hrTab.insertBefore(card, hrTab.firstChild);
    loadHrPendingLeaves();
  }

  setInterval(function () {
    renderStaffRequestCard();
    renderHrReviewCard();
  }, 600);
})();

// ===== Admin & HR Edit Staff Profile (Account NO permission) =====
(function adminHrEditStaff() {
  var MODAL_ID = 'editStaffProfileModal';
  if (!document.getElementById(MODAL_ID)) {
    var div = document.createElement('div');
    div.id = MODAL_ID;
    div.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.8);z-index:9999999;align-items:center;justify-content:center;padding:16px;';
    div.innerHTML =
      '<div style="background:#0f172a;border:1px solid #334155;border-radius:14px;max-width:480px;width:100%;padding:22px;color:#f8fafc;box-shadow:0 25px 50px rgba(0,0,0,0.75);box-sizing:border-box;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:12px;margin-bottom:16px;">' +
          '<h3 style="margin:0;font-size:17px;color:#60a5fa;">✏️ កែប្រែព័ត៌មានបុគ្គលិក</h3>' +
          '<button type="button" onclick="document.getElementById(\'editStaffProfileModal\').style.display=\'none\'" style="background:none;border:none;color:#94a3b8;font-size:22px;cursor:pointer;">✕</button>' +
        '</div>' +
        '<form id="editStaffProfileForm" style="display:grid;gap:12px;">' +
          '<input type="hidden" id="espId">' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">ឈ្មោះបុគ្គលិក</label><input type="text" id="espName" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;" required></div>' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">មកពីណា / ទីកន្លែងកំណើត</label><input type="text" id="espPob" placeholder="ឧ. ភ្នំពេញ / កំពង់ចាម..." style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">ថ្ងៃខែឆ្នាំកំណើត</label><input type="date" id="espDob" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">លេខទូរសព្ទ</label><input type="text" id="espPhone" placeholder="ឧ. 012 345 678" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">ស្ថានភាពគ្រួសារ</label>' +
            '<select id="espMarital" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;">' +
              '<option value="single">នៅលីវ (Single)</option>' +
              '<option value="married">មានគ្រួសារ / រៀបការហើយ (Married)</option>' +
            '</select>' +
          '</div>' +
          '<div id="espMsg" style="font-size:13px;"></div>' +
          '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">' +
            '<button type="button" onclick="document.getElementById(\'editStaffProfileModal\').style.display=\'none\'" style="background:#475569;color:#fff;border:none;padding:8px 14px;border-radius:8px;cursor:pointer;">បោះបង់</button>' +
            '<button type="submit" style="background:#2563eb;color:#fff;border:none;padding:8px 16px;border-radius:8px;cursor:pointer;font-weight:600;">💾 រក្សាទុក</button>' +
          '</div>' +
        '</form>' +
      '</div>';
    document.body.appendChild(div);

    document.getElementById('editStaffProfileForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var msg = document.getElementById('espMsg');
      var id = document.getElementById('espId').value;
      var payload = {
        name: document.getElementById('espName').value.trim(),
        place_of_birth: document.getElementById('espPob').value.trim(),
        dob: document.getElementById('espDob').value || null,
        phone: document.getElementById('espPhone').value.trim(),
        marital_status: document.getElementById('espMarital').value
      };

      try {
        var r = await fetch('/api/employees/' + id, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!r.ok) {
          r = await fetch('/api/employees/' + id, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
        }
        if (!r.ok) throw new Error('មិនអាចរក្សាទុកបានទេ (Status: ' + r.status + ')');
        msg.style.color = '#34d399';
        msg.textContent = '✅ បានកែប្រែព័ត៌មានរួចរាល់!';
        setTimeout(function () {
          document.getElementById(MODAL_ID).style.display = 'none';
          location.reload();
        }, 700);
      } catch (err) {
        msg.style.color = '#f87171';
        msg.textContent = '❌ ' + err.message;
      }
    });
  }

  function getCurrentRole() {
    var sel = document.querySelector('#roleSelect, select[id*="role"]');
    if (sel) return String(sel.value || '').toLowerCase();
    var txt = document.body.innerText || '';
    if (txt.includes('Role: Admin')) return 'admin';
    if (txt.includes('Role: HR')) return 'hr';
    if (txt.includes('Role: Account')) return 'account';
    return 'staff';
  }

  window.openEditStaffModal = async function (empId) {
    var role = getCurrentRole();
    if (role !== 'admin' && role !== 'hr') {
      alert('មានតែ Admin និង HR ប៉ុណ្ណោះដែលមានសិទ្ធិកែប្រែព័ត៌មានបុគ្គលិក!');
      return;
    }
    var emps = await fetch('/api/employees').then(function (r) { return r.json(); });
    var emp = emps.find(function (x) { return String(x.id) === String(empId); });
    if (!emp) return alert('រកមិនឃើញបុគ្គលិកទេ!');

    document.getElementById('espId').value = emp.id;
    document.getElementById('espName').value = emp.name || '';
    document.getElementById('espPob').value = emp.place_of_birth || emp.pob || '';
    document.getElementById('espDob').value = emp.dob ? String(emp.dob).slice(0, 10) : '';
    document.getElementById('espPhone').value = emp.phone || '';
    var ms = String(emp.marital_status || 'single').toLowerCase();
    document.getElementById('espMarital').value = (ms.includes('marry') || ms.includes('married') || ms.includes('គ្រួសារ')) ? 'married' : 'single';
    document.getElementById('espMsg').textContent = '';
    document.getElementById(MODAL_ID).style.display = 'flex';
  };

  function injectEditButtons() {
    var role = getCurrentRole();
    var canEdit = (role === 'admin' || role === 'hr');

    document.querySelectorAll('table').forEach(function (tbl) {
      var headText = (tbl.querySelector('thead') ? tbl.querySelector('thead').innerText : '') || '';
      if (!headText.includes('ទីកន្លែងកំណើត') && !headText.includes('ស្ថានភាពគ្រួសារ')) return;

      var thRow = tbl.querySelector('thead tr');
      if (canEdit && thRow && !thRow.querySelector('.th-edit-staff')) {
        var th = document.createElement('th');
        th.className = 'th-edit-staff';
        th.textContent = 'សកម្មភាព';
        thRow.appendChild(th);
      } else if (!canEdit && thRow && thRow.querySelector('.th-edit-staff')) {
        thRow.querySelector('.th-edit-staff').remove();
      }

      tbl.querySelectorAll('tbody tr').forEach(function (tr) {
        var oldTd = tr.querySelector('.td-edit-staff');
        if (!canEdit) {
          if (oldTd) oldTd.remove();
          return;
        }
        if (oldTd) return;
        var tds = tr.querySelectorAll('td');
        if (tds.length < 2) return;
        var empId = tds[0].textContent.trim();
        if (!empId || isNaN(Number(empId))) return;

        var td = document.createElement('td');
        td.className = 'td-edit-staff';
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'កែប្រែ';
        btn.style.cssText = 'background:#f59e0b;color:#111827;border:none;padding:4px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;';
        btn.onclick = function () { window.openEditStaffModal(empId); };
        td.appendChild(btn);
        tr.appendChild(td);
      });
    });
  }

  setInterval(injectEditButtons, 500);
})();

// ===== New Staff Username/Password -> Request Admin Approve -> Staff Login =====
(function newStaffAccountFlow() {
  function injectHrUsernamePassword() {
    var hrTab = document.querySelector('#tab-hr');
    if (!hrTab || document.getElementById('hrUserPassRow')) return;

    var forms = hrTab.querySelectorAll('form');
    var empForm = null;
    for (var i = 0; i < forms.length; i++) {
      if ((forms[i].innerText || '').includes('បន្ថែមបុគ្គលិក') || (forms[i].innerText || '').includes('Add Employee')) {
        empForm = forms[i];
        break;
      }
    }
    if (!empForm) return;

    var wrap = document.createElement('div');
    wrap.id = 'hrUserPassRow';
    wrap.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-top:10px;padding:10px;background:#0f172a;border:1px dashed #334155;border-radius:8px;grid-column:1 / -1;';
    wrap.innerHTML =
      '<div><label style="display:block;font-size:12px;color:#60a5fa;margin-bottom:4px;">👤 Username (សម្រាប់ Log in) *</label>' +
      '<input type="text" id="hrNewUsername" name="username" placeholder="ឧ. sokha.it" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
      '<div><label style="display:block;font-size:12px;color:#60a5fa;margin-bottom:4px;">🔑 Password *</label>' +
      '<input type="text" id="hrNewPassword" name="password" placeholder="ឧ. 123456" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
      '<div style="display:flex;align-items:flex-end;font-size:12px;color:#94a3b8;">បន្ទាប់ពីបន្ថែម វានឹងផ្ញើសំណើទៅ Admin ដើម្បីអនុម័តគណនី។</div>';

    var btn = empForm.querySelector('button[type="submit"]');
    if (btn && btn.parentElement && btn.parentElement !== empForm) {
      empForm.insertBefore(wrap, btn.parentElement);
    } else if (btn) {
      empForm.insertBefore(wrap, btn);
    } else {
      empForm.appendChild(wrap);
    }

    // ប្តូរអក្សរប៊ូតុងបន្តិចឱ្យច្បាស់
    if (btn && !btn.dataset.renamed) {
      btn.dataset.renamed = '1';
      btn.textContent = '+ បន្ថែមបុគ្គលិក & ស្នើទៅ Admin';
    }
  }

  async function loadAdminAccountRequests() {
    var box = document.getElementById('adminNewAccBody');
    if (!box) return;
    try {
      var emps = await fetch('/api/employees').then(function (r) { return r.json(); });
      var pending = (emps || []).filter(function (e) {
        return String(e.account_status || '').toLowerCase() === 'pending_admin' && e.username;
      });
      if (!pending.length) {
        box.innerHTML = '<tr><td colspan="5" style="color:#64748b;text-align:center;padding:12px;">មិនមានសំណើគណនីបុគ្គលិកថ្មីទេ</td></tr>';
        return;
      }
      box.innerHTML = pending.map(function (e) {
        return '<tr>' +
          '<td>' + (e.name || '-') + '</td>' +
          '<td>' + (e.position || '-') + '</td>' +
          '<td style="color:#60a5fa;font-weight:600;">' + (e.username || '-') + '</td>' +
          '<td>' + (e.phone || '-') + '</td>' +
          '<td><button type="button" class="shf-btn-ok" onclick="window.adminApproveStaffAcc(' + e.id + ')">✅ យល់ព្រម (Approve Account)</button></td>' +
        '</tr>';
      }).join('');
    } catch (e) { console.error(e); }
  }

  window.adminApproveStaffAcc = async function (empId) {
    try {
      await fetch('/api/employees/' + empId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_status: 'active' })
      });
      loadAdminAccountRequests();
      if (typeof toast === 'function') toast('✅ Admin បានអនុម័តគណនីបុគ្គលិកថ្មីហើយ! Staff អាច Log in បាន។');
      else alert('✅ Admin បានអនុម័តគណនីបុគ្គលិកថ្មីហើយ! Staff អាច Log in បាន។');
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  function injectAdminApprovalCard() {
    var adminTab = document.querySelector('#tab-admin');
    if (!adminTab || document.getElementById('adminNewAccCard')) return;

    var card = document.createElement('div');
    card.id = 'adminNewAccCard';
    card.className = 'shf-card';
    card.innerHTML =
      '<h3>🔐 សំណើអនុម័តគណនីបុគ្គលិកថ្មី (Username/Password ពី HR)</h3>' +
      '<table class="shf-tbl">' +
        '<thead><tr><th>ឈ្មោះ</th><th>តួនាទី</th><th>Username</th><th>លេខទូរសព្ទ</th><th>សកម្មភាព</th></tr></thead>' +
        '<tbody id="adminNewAccBody"><tr><td colspan="5" style="color:#64748b;text-align:center;">កំពុងទាញទិន្នន័យ...</td></tr></tbody>' +
      '</table>';

    adminTab.insertBefore(card, adminTab.firstChild);
    loadAdminAccountRequests();
  }

  setInterval(function () {
    injectHrUsernamePassword();
    injectAdminApprovalCard();
  }, 600);
})();

// ===== Role Management: HR (3 roles only) vs Admin (Full Control + Add Admin) =====
(function rolePermissionsFlow() {
  function injectHrRoleSelect() {
    var row = document.getElementById('hrUserPassRow');
    if (!row || document.getElementById('hrNewRoleWrap')) return;

    var wrap = document.createElement('div');
    wrap.id = 'hrNewRoleWrap';
    wrap.innerHTML =
      '<label style="display:block;font-size:12px;color:#60a5fa;margin-bottom:4px;">🛡️ កំណត់សិទ្ធិ (Role) *</label>' +
      '<select id="hrNewRole" name="role" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;">' +
        '<option value="staff">បុគ្គលិកធម្មតា (Staff)</option>' +
        '<option value="hr">ធនធានមនុស្ស (HR)</option>' +
        '<option value="account">គណនេយ្យ (Account)</option>' +
      '</select>';

    row.insertBefore(wrap, row.lastElementChild);
  }

  async function loadAdminRoleTable() {
    var box = document.getElementById('adminRoleMgmtBody');
    if (!box) return;
    try {
      var emps = await fetch('/api/employees').then(function (r) { return r.json(); });
      if (!emps || !emps.length) {
        box.innerHTML = '<tr><td colspan="5" style="color:#64748b;text-align:center;padding:12px;">មិនទាន់មានបុគ្គលិកទេ</td></tr>';
        return;
      }
      box.innerHTML = emps.map(function (e) {
        var r = String(e.role || 'staff').toLowerCase();
        return '<tr>' +
          '<td>' + (e.name || '-') + '</td>' +
          '<td>' + (e.username || '-') + '</td>' +
          '<td>' + (e.position || '-') + '</td>' +
          '<td>' +
            '<select id="admRoleSel_' + e.id + '" style="padding:5px 8px;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#f8fafc;">' +
              '<option value="staff"' + (r === 'staff' ? ' selected' : '') + '>Staff (បុគ្គលិក)</option>' +
              '<option value="hr"' + (r === 'hr' ? ' selected' : '') + '>HR (ធនធានមនុស្ស)</option>' +
              '<option value="account"' + (r === 'account' ? ' selected' : '') + '>Account (គណនេយ្យ)</option>' +
              '<option value="admin"' + (r === 'admin' ? ' selected' : '') + '>Admin (អ្នកគ្រប់គ្រង)</option>' +
            '</select>' +
          '</td>' +
          '<td><button type="button" class="shf-btn-ok" onclick="window.adminUpdateUserRole(' + e.id + ')">💾 រក្សាទុកសិទ្ធិ</button></td>' +
        '</tr>';
      }).join('');
    } catch (e) { console.error(e); }
  }

  window.adminUpdateUserRole = async function (empId) {
    var sel = document.getElementById('admRoleSel_' + empId);
    if (!sel) return;
    var newRole = sel.value;
    try {
      var r = await fetch('/api/employees/' + empId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole })
      });
      if (!r.ok) {
        r = await fetch('/api/employees/' + empId, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: newRole })
        });
      }
      if (typeof toast === 'function') toast('✅ បានប្តូរសិទ្ធិទៅជា ' + newRole.toUpperCase() + ' រួចរាល់!');
      else alert('✅ បានប្តូរសិទ្ធិទៅជា ' + newRole.toUpperCase() + ' រួចរាល់!');
      loadAdminRoleTable();
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  function injectAdminRoleCard() {
    var adminTab = document.querySelector('#tab-admin');
    if (!adminTab || document.getElementById('adminRoleMgmtCard')) return;

    var card = document.createElement('div');
    card.id = 'adminRoleMgmtCard';
    card.className = 'shf-card';
    card.innerHTML =
      '<h3>👑 គ្រប់គ្រងសិទ្ធិអ្នកប្រើប្រាស់ & បន្ថែម Admin (Admin Only)</h3>' +
      '<table class="shf-tbl">' +
        '<thead><tr><th>ឈ្មោះ</th><th>Username</th><th>តួនាទី</th><th>កំណត់សិទ្ធិ (Role)</th><th>សកម្មភាព</th></tr></thead>' +
        '<tbody id="adminRoleMgmtBody"><tr><td colspan="5" style="color:#64748b;text-align:center;">កំពុងទាញទិន្នន័យ...</td></tr></tbody>' +
      '</table>';

    var accCard = document.getElementById('adminNewAccCard');
    if (accCard && accCard.nextSibling) {
      adminTab.insertBefore(card, accCard.nextSibling);
    } else {
      adminTab.insertBefore(card, adminTab.firstChild);
    }
    loadAdminRoleTable();
  }

  setInterval(function () {
    injectHrRoleSelect();
    injectAdminRoleCard();
  }, 600);
})();

// ===== Admin Full Control: View/Edit Username & Password + Create User + Approve/Reject =====
(function adminFullAccountControl() {
  async function loadAdminPendingAndRoles() {
    var pendBox = document.getElementById('adminNewAccBody');
    var roleBox = document.getElementById('adminRoleMgmtBody');
    if (!pendBox && !roleBox) return;

    try {
      var emps = await fetch('/api/employees').then(function (r) { return r.json(); });
      emps = emps || [];

      // 1. តារាងរង់ចាំ Admin Approve / Reject
      if (pendBox) {
        var pending = emps.filter(function (e) {
          var st = String(e.account_status || '').toLowerCase();
          return (st === 'pending_admin' || st === 'pending') && (e.username || e.name);
        });
        if (!pending.length) {
          pendBox.innerHTML = '<tr><td colspan="5" style="color:#64748b;text-align:center;padding:12px;">មិនមានសំណើគណនីបុគ្គលិកថ្មីកំពុងរង់ចាំទេ</td></tr>';
        } else {
          pendBox.innerHTML = pending.map(function (e) {
            return '<tr>' +
              '<td>' + (e.name || '-') + '</td>' +
              '<td>' + (e.position || '-') + '</td>' +
              '<td style="color:#60a5fa;font-weight:600;">' + (e.username || '-') + '</td>' +
              '<td>' + (e.role || 'staff') + '</td>' +
              '<td style="display:flex;gap:6px;">' +
                '<button type="button" class="shf-btn-ok" onclick="window.adminSetAccStatus(' + e.id + ', \'active\')">✅ យល់ព្រម (Approve)</button>' +
                '<button type="button" style="background:#ef4444;color:#fff;border:none;padding:6px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;" onclick="window.adminSetAccStatus(' + e.id + ', \'rejected\')">❌ បដិសេធ (Reject)</button>' +
              '</td>' +
            '</tr>';
          }).join('');
        }
      }

      // 2. តារាងគ្រប់គ្រងសិទ្ធិ មើល/កែ Username, Password, Role (Admin Only)
      if (roleBox) {
        roleBox.innerHTML = emps.map(function (e) {
          var r = String(e.role || 'staff').toLowerCase();
          var st = String(e.account_status || 'active').toLowerCase();
          var stBadge = st === 'active' ? '<span style="color:#34d399;">active</span>'
            : (st === 'rejected' ? '<span style="color:#f87171;">rejected</span>' : '<span style="color:#fbbf24;">pending</span>');
          return '<tr>' +
            '<td>' + (e.name || '-') + '<br><small style="color:#94a3b8;">' + (e.position || '') + ' • ' + stBadge + '</small></td>' +
            '<td><input type="text" id="admUser_' + e.id + '" value="' + (e.username || '') + '" placeholder="username" style="width:120px;padding:5px 8px;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#60a5fa;"></td>' +
            '<td><input type="text" id="admPass_' + e.id + '" value="' + (e.password || '') + '" placeholder="password" style="width:110px;padding:5px 8px;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#fbbf24;"></td>' +
            '<td>' +
              '<select id="admRoleSel_' + e.id + '" style="padding:5px 8px;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#f8fafc;">' +
                '<option value="staff"' + (r === 'staff' ? ' selected' : '') + '>Staff</option>' +
                '<option value="hr"' + (r === 'hr' ? ' selected' : '') + '>HR</option>' +
                '<option value="account"' + (r === 'account' ? ' selected' : '') + '>Account</option>' +
                '<option value="admin"' + (r === 'admin' ? ' selected' : '') + '>Admin</option>' +
              '</select>' +
            '</td>' +
            '<td><button type="button" class="shf-btn-ok" onclick="window.adminSaveFullAccount(' + e.id + ')">💾 រក្សាទុក</button></td>' +
          '</tr>';
        }).join('');
      }
    } catch (e) { console.error(e); }
  }

  window.adminSetAccStatus = async function (empId, status) {
    try {
      await fetch('/api/employees/' + empId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_status: status })
      });
      loadAdminPendingAndRoles();
      var msg = status === 'active' ? '✅ បានយល់ព្រមគណនី (អាច Log in បាន)!' : '❌ បានបដិសេធគណនី (មិនអាច Log in បានទេ)!';
      if (typeof toast === 'function') toast(msg); else alert(msg);
    } catch (err) { alert('Error: ' + err.message); }
  };

  window.adminSaveFullAccount = async function (empId) {
    var u = document.getElementById('admUser_' + empId);
    var p = document.getElementById('admPass_' + empId);
    var r = document.getElementById('admRoleSel_' + empId);
    if (!u || !p || !r) return;
    try {
      var payload = { username: u.value.trim(), password: p.value.trim(), role: r.value };
      var res = await fetch('/api/employees/' + empId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        await fetch('/api/employees/' + empId, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }
      if (typeof toast === 'function') toast('✅ បានរក្សាទុក Username, Password & Role រួចរាល់!');
      else alert('✅ បានរក្សាទុក Username, Password & Role រួចរាល់!');
      loadAdminPendingAndRoles();
    } catch (err) { alert('Error: ' + err.message); }
  };

  function upgradeAdminRoleCard() {
    var card = document.getElementById('adminRoleMgmtCard');
    if (!card || card.dataset.upgraded) return;
    card.dataset.upgraded = '1';

    card.innerHTML =
      '<h3>👑 គ្រប់គ្រងសិទ្ធិ, Username/Password & បន្ថែមបុគ្គលិក/Admin (Admin Only)</h3>' +
      '<form id="adminQuickAddUser" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:14px;padding:12px;background:#0f172a;border:1px solid #334155;border-radius:8px;align-items:end;">' +
        '<div><label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:3px;">ឈ្មោះ *</label><input id="aqName" required placeholder="ឈ្មោះ" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;box-sizing:border-box;"></div>' +
        '<div><label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:3px;">តួនាទី</label><input id="aqPos" placeholder="IT / HR" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;box-sizing:border-box;"></div>' +
        '<div><label style="display:block;font-size:11px;color:#60a5fa;margin-bottom:3px;">Username *</label><input id="aqUser" required placeholder="username" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;box-sizing:border-box;"></div>' +
        '<div><label style="display:block;font-size:11px;color:#fbbf24;margin-bottom:3px;">Password *</label><input id="aqPass" required placeholder="password" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;box-sizing:border-box;"></div>' +
        '<div><label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:3px;">សិទ្ធិ (Role)</label><select id="aqRole" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;"><option value="staff">Staff</option><option value="hr">HR</option><option value="account">Account</option><option value="admin">Admin</option></select></div>' +
        '<div><button type="submit" class="shf-btn" style="width:100%;padding:7px 10px;font-size:12px;">+ បង្កើតគណនីថ្មី</button></div>' +
      '</form>' +
      '<table class="shf-tbl">' +
        '<thead><tr><th>ឈ្មោះ / ស្ថានភាព</th><th>Username</th><th>Password</th><th>សិទ្ធិ (Role)</th><th>សកម្មភាព</th></tr></thead>' +
        '<tbody id="adminRoleMgmtBody"><tr><td colspan="5" style="color:#64748b;text-align:center;">កំពុងទាញទិន្នន័យ...</td></tr></tbody>' +
      '</table>';

    document.getElementById('adminQuickAddUser').addEventListener('submit', async function (e) {
      e.preventDefault();
      var payload = {
        name: document.getElementById('aqName').value.trim(),
        position: document.getElementById('aqPos').value.trim() || 'Staff',
        basic_salary: 0,
        username: document.getElementById('aqUser').value.trim(),
        password: document.getElementById('aqPass').value.trim(),
        role: document.getElementById('aqRole').value,
        account_status: 'active'
      };
      try {
        var r = await fetch('/api/employees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!r.ok) throw new Error('មិនអាចបង្កើតគណនីបានទេ');
        e.target.reset();
        loadAdminPendingAndRoles();
        if (typeof toast === 'function') toast('✅ Admin បានបង្កើតគណនីថ្មីរួចរាល់!');
        else alert('✅ Admin បានបង្កើតគណនីថ្មីរួចរាល់!');
      } catch (err) { alert('Error: ' + err.message); }
    });

    loadAdminPendingAndRoles();
  }

  setInterval(upgradeAdminRoleCard, 600);
})();

// ===== Update Status Badges to Khmer + English (យល់ព្រម Accept / បដិសេធ Reject) =====
(function updateStatusLabelsKmEn() {
  function fmtStatusBadge(st) {
    st = String(st || '').toLowerCase();
    if (st === 'active' || st === 'approved' || st === 'accept' || st === 'accepted') {
      return '<span style="background:rgba(16,185,129,0.2);color:#34d399;border:1px solid #10b981;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap;">យល់ព្រម (Accept)</span>';
    }
    if (st === 'rejected' || st === 'reject') {
      return '<span style="background:rgba(239,68,68,0.2);color:#f87171;border:1px solid #ef4444;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap;">បដិសេធ (Reject)</span>';
    }
    return '<span style="background:rgba(245,158,11,0.2);color:#fbbf24;border:1px solid #f59e0b;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap;">រង់ចាំ (Pending)</span>';
  }

  // កែអក្សរនៅពេលចុច Approve / Reject ភ្លាមៗ
  var origSetStatus = window.adminSetAccStatus;
  window.adminSetAccStatus = async function (empId, status) {
    try {
      await fetch('/api/employees/' + empId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_status: status })
      });
      var msg = status === 'active'
        ? '✅ ស្ថានភាព៖ យល់ព្រម (Accept)'
        : '❌ ស្ថានភាព៖ បដិសេធ (Reject)';
      if (typeof toast === 'function') toast(msg); else alert(msg);
      refreshRoleBadges();
    } catch (err) { alert('Error: ' + err.message); }
  };

  async function refreshRoleBadges() {
    var roleBox = document.getElementById('adminRoleMgmtBody');
    var pendBox = document.getElementById('adminNewAccBody');
    if (!roleBox && !pendBox) return;
    try {
      var emps = await fetch('/api/employees').then(function (r) { return r.json(); });
      emps = emps || [];

      // 1. Update badge នៅក្នុងតារាងសំណើ (បង្ហាញទាំង Pending, យល់ព្រម Accept, បដិសេធ Reject)
      if (pendBox) {
        if (!emps.length) {
          pendBox.innerHTML = '<tr><td colspan="5" style="color:#64748b;text-align:center;padding:12px;">មិនមានសំណើគណនីបុគ្គលិកថ្មីទេ</td></tr>';
        } else {
          pendBox.innerHTML = emps.map(function (e) {
            return '<tr>' +
              '<td>' + (e.name || '-') + '</td>' +
              '<td>' + (e.position || '-') + '</td>' +
              '<td style="color:#60a5fa;font-weight:600;">' + (e.username || '-') + '</td>' +
              '<td>' + fmtStatusBadge(e.account_status) + '</td>' +
              '<td style="display:flex;gap:6px;">' +
                '<button type="button" class="shf-btn-ok" onclick="window.adminSetAccStatus(' + e.id + ', \'active\')">✅ យល់ព្រម (Accept)</button>' +
                '<button type="button" style="background:#ef4444;color:#fff;border:none;padding:6px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;" onclick="window.adminSetAccStatus(' + e.id + ', \'rejected\')">❌ បដិសេធ (Reject)</button>' +
              '</td>' +
            '</tr>';
          }).join('');
        }
      }

      // 2. Update badge នៅក្រោមឈ្មោះក្នុងតារាងគ្រប់គ្រងសិទ្ធិ
      if (roleBox) {
        roleBox.querySelectorAll('tr').forEach(function (tr, idx) {
          var emp = emps[idx];
          if (!emp) return;
          var small = tr.querySelector('small');
          if (small) {
            small.innerHTML = (emp.position || '') + ' • ' + fmtStatusBadge(emp.account_status);
          }
        });
      }
    } catch (e) { console.error(e); }
  }

  // កែចំណងជើងជួរឈរទី 4 ក្នុងតារាងសំណើពី "លេខទូរសព្ទ" -> "ស្ថានភាព (Status)"
  setInterval(function () {
    var card = document.getElementById('adminNewAccCard');
    if (card) {
      var ths = card.querySelectorAll('thead th');
      if (ths.length >= 4 && ths[3].textContent.trim() !== 'ស្ថានភាព (Status)') {
        ths[3].textContent = 'ស្ថានភាព (Status)';
      }
    }
    refreshRoleBadges();
  }, 1500);
})();

// ===== Update Status Badges to Khmer + English (យល់ព្រម Accept / បដិសេធ Reject) =====
(function updateStatusLabelsKmEn() {
  function fmtStatusBadge(st) {
    st = String(st || '').toLowerCase();
    if (st === 'active' || st === 'approved' || st === 'accept' || st === 'accepted') {
      return '<span style="background:rgba(16,185,129,0.2);color:#34d399;border:1px solid #10b981;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap;">យល់ព្រម (Accept)</span>';
    }
    if (st === 'rejected' || st === 'reject') {
      return '<span style="background:rgba(239,68,68,0.2);color:#f87171;border:1px solid #ef4444;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap;">បដិសេធ (Reject)</span>';
    }
    return '<span style="background:rgba(245,158,11,0.2);color:#fbbf24;border:1px solid #f59e0b;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap;">រង់ចាំ (Pending)</span>';
  }

  // កែអក្សរនៅពេលចុច Approve / Reject ភ្លាមៗ
  var origSetStatus = window.adminSetAccStatus;
  window.adminSetAccStatus = async function (empId, status) {
    try {
      await fetch('/api/employees/' + empId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_status: status })
      });
      var msg = status === 'active'
        ? '✅ ស្ថានភាព៖ យល់ព្រម (Accept)'
        : '❌ ស្ថានភាព៖ បដិសេធ (Reject)';
      if (typeof toast === 'function') toast(msg); else alert(msg);
      refreshRoleBadges();
    } catch (err) { alert('Error: ' + err.message); }
  };

  async function refreshRoleBadges() {
    var roleBox = document.getElementById('adminRoleMgmtBody');
    var pendBox = document.getElementById('adminNewAccBody');
    if (!roleBox && !pendBox) return;
    try {
      var emps = await fetch('/api/employees').then(function (r) { return r.json(); });
      emps = emps || [];

      // 1. Update badge នៅក្នុងតារាងសំណើ (បង្ហាញទាំង Pending, យល់ព្រម Accept, បដិសេធ Reject)
      if (pendBox) {
        if (!emps.length) {
          pendBox.innerHTML = '<tr><td colspan="5" style="color:#64748b;text-align:center;padding:12px;">មិនមានសំណើគណនីបុគ្គលិកថ្មីទេ</td></tr>';
        } else {
          pendBox.innerHTML = emps.map(function (e) {
            return '<tr>' +
              '<td>' + (e.name || '-') + '</td>' +
              '<td>' + (e.position || '-') + '</td>' +
              '<td style="color:#60a5fa;font-weight:600;">' + (e.username || '-') + '</td>' +
              '<td>' + fmtStatusBadge(e.account_status) + '</td>' +
              '<td style="display:flex;gap:6px;">' +
                '<button type="button" class="shf-btn-ok" onclick="window.adminSetAccStatus(' + e.id + ', \'active\')">✅ យល់ព្រម (Accept)</button>' +
                '<button type="button" style="background:#ef4444;color:#fff;border:none;padding:6px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;" onclick="window.adminSetAccStatus(' + e.id + ', \'rejected\')">❌ បដិសេធ (Reject)</button>' +
              '</td>' +
            '</tr>';
          }).join('');
        }
      }

      // 2. Update badge នៅក្រោមឈ្មោះក្នុងតារាងគ្រប់គ្រងសិទ្ធិ
      if (roleBox) {
        roleBox.querySelectorAll('tr').forEach(function (tr, idx) {
          var emp = emps[idx];
          if (!emp) return;
          var small = tr.querySelector('small');
          if (small) {
            small.innerHTML = (emp.position || '') + ' • ' + fmtStatusBadge(emp.account_status);
          }
        });
      }
    } catch (e) { console.error(e); }
  }

  // កែចំណងជើងជួរឈរទី 4 ក្នុងតារាងសំណើពី "លេខទូរសព្ទ" -> "ស្ថានភាព (Status)"
  setInterval(function () {
    var card = document.getElementById('adminNewAccCard');
    if (card) {
      var ths = card.querySelectorAll('thead th');
      if (ths.length >= 4 && ths[3].textContent.trim() !== 'ស្ថានភាព (Status)') {
        ths[3].textContent = 'ស្ថានភាព (Status)';
      }
    }
    refreshRoleBadges();
  }, 1500);
})();
