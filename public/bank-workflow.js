(function pfBankWorkflow() {
  function getSession() {
    try { return JSON.parse(localStorage.getItem('pf_session') || 'null'); }
    catch (e) { return null; }
  }

  function statusBadge(st) {
    st = String(st || 'pending_account').toLowerCase();
    if (st === 'approved') return '<span style="background:rgba(16,185,129,0.2);color:#34d399;padding:3px 9px;border-radius:999px;font-size:12px;">✅ អនុម័ត (Approved)</span>';
    if (st === 'rejected') return '<span style="background:rgba(239,68,68,0.2);color:#f87171;padding:3px 9px;border-radius:999px;font-size:12px;">❌ បដិសេធ</span>';
    if (st === 'pending_admin') return '<span style="background:rgba(59,130,246,0.2);color:#60a5fa;padding:3px 9px;border-radius:999px;font-size:12px;">⏳ រង់ចាំ Admin</span>';
    return '<span style="background:rgba(245,158,11,0.2);color:#fbbf24;padding:3px 9px;border-radius:999px;font-size:12px;">⏳ រង់ចាំ Account</span>';
  }

  async function renderBankSection() {
    var session = getSession();
    if (!session) return;
    var role = String(session.role || 'staff').toLowerCase();
    if (role === 'accounting') role = 'account';

    var box = document.getElementById('pfBankWorkflowRoot');
    if (!box) {
      box = document.createElement('div');
      box.id = 'pfBankWorkflowRoot';
      box.style.cssText = 'max-width:1280px;margin:0 auto 40px;padding:0 16px;color:#f8fafc;font-family:inherit;';
      document.body.appendChild(box);
    }

    var emps = [], reqs = [];
    try { emps = await fetch('/api/employees').then(function (r) { return r.json(); }); } catch (e) {}
    try { reqs = await fetch('/api/bank-requests').then(function (r) { return r.json(); }); } catch (e) {}
    if (!Array.isArray(emps)) emps = [];
    if (!Array.isArray(reqs)) reqs = [];

    var myEmp = emps.find(function (e) {
      return String(e.id) === String(session.employee_id || session.id) ||
             String(e.username || '').toLowerCase() === String(session.email || '').toLowerCase();
    }) || { id: session.employee_id || session.id || 1, name: session.name || 'Staff', bank_acc: '' };

    var html = '';

    // 1. សម្រាប់ Staff: Form ស្នើសុំប្តូរលេខគណនីធនាគារទៅ Account
    if (role === 'staff') {
      html +=
        '<div style="background:#0f172a;border:1px solid #334155;border-radius:14px;padding:18px;margin-top:16px;">' +
          '<h3 style="margin:0 0 10px;font-size:15px;color:#38bdf8;">🏦 ស្នើសុំប្តូរលេខគណនីធនាគារ (Bank Account Request)</h3>' +
          '<div style="font-size:12px;color:#94a3b8;margin-bottom:10px;">លេខគណនីបច្ចុប្បន្ន៖ <b style="color:#f8fafc;">' + (myEmp.bank_acc || 'មិនទាន់មាន') + '</b> (Staff មិនអាចកែផ្ទាល់បានទេ ត្រូវស្នើសុំទៅ Account → Admin Approve)</div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr auto;gap:10px;align-items:end;">' +
            '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">លេខគណនីធនាគារថ្មី</label>' +
              '<input id="bkNewAcc" type="text" placeholder="ABA / ACLEDA..." style="width:100%;padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
            '<div><label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">មូលហេតុ</label>' +
              '<input id="bkReason" type="text" placeholder="ប្តូរធនាគារថ្មី..." style="width:100%;padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
            '<button type="button" id="bkSubmitBtn" style="padding:10px 16px;border-radius:8px;border:none;background:#0ea5e9;color:#fff;font-weight:600;cursor:pointer;white-space:nowrap;">📤 ផ្ញើទៅ Account</button>' +
          '</div>' +
          '<div id="bkMsg" style="margin-top:8px;font-size:12px;"></div>' +
        '</div>';
    }

    // 2. សម្រាប់ Account & Admin: បញ្ជីសំណើប្តូរលេខគណនី + តារាងមើលលេខ Bank Account របស់ Staff ទាំងអស់
    if (role === 'account' || role === 'admin') {
      html +=
        '<div style="background:#0f172a;border:1px solid #334155;border-radius:14px;padding:18px;margin-top:16px;">' +
          '<h3 style="margin:0 0 12px;font-size:15px;color:#38bdf8;">🏦 បញ្ជីលេខគណនីធនាគារ (Bank Accounts) របស់បុគ្គលិកទាំងអស់</h3>' +
          '<div style="overflow-x:auto;">' +
            '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
              '<thead><tr style="border-bottom:1px solid #1e293b;color:#94a3b8;text-align:left;">' +
                '<th style="padding:8px;">ID</th><th style="padding:8px;">ឈ្មោះ</th><th style="padding:8px;">តួនាទី</th><th style="padding:8px;">លេខ Bank Account</th>' +
              '</tr></thead>' +
              '<tbody>' + emps.map(function (e) {
                return '<tr style="border-bottom:1px solid #1e293b;">' +
                  '<td style="padding:8px;">' + e.id + '</td>' +
                  '<td style="padding:8px;font-weight:600;">' + (e.name || '-') + '</td>' +
                  '<td style="padding:8px;">' + (e.position || '-') + '</td>' +
                  '<td style="padding:8px;color:#34d399;font-weight:700;">' + (e.bank_acc || '-') + '</td>' +
                '</tr>';
              }).join('') + '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>' +

        '<div style="background:#0f172a;border:1px solid #334155;border-radius:14px;padding:18px;margin-top:16px;">' +
          '<h3 style="margin:0 0 12px;font-size:15px;color:#fbbf24;">📝 សំណើប្តូរលេខ Bank Account (' + (role === 'admin' ? 'Admin Approve / Reject' : 'Account Review → Admin') + ')</h3>' +
          '<div style="overflow-x:auto;">' +
            '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
              '<thead><tr style="border-bottom:1px solid #1e293b;color:#94a3b8;text-align:left;">' +
                '<th style="padding:8px;">បុគ្គលិក</th><th style="padding:8px;">លេខចាស់</th><th style="padding:8px;">លេខថ្មី</th><th style="padding:8px;">មូលហេតុ</th><th style="padding:8px;">ស្ថានភាព</th><th style="padding:8px;">សកម្មភាព</th>' +
              '</tr></thead>' +
              '<tbody>' + (reqs.length ? reqs.map(function (x) {
                var actions = '-';
                if (role === 'account' && x.status === 'pending_account') {
                  actions = '<button data-bkid="' + x.id + '" data-st="pending_admin" class="bkActBtn" style="padding:5px 10px;border-radius:6px;border:none;background:#3b82f6;color:#fff;cursor:pointer;font-size:12px;">បញ្ជូនទៅ Admin</button>';
                } else if (role === 'admin' && (x.status === 'pending_admin' || x.status === 'pending_account')) {
                  actions =
                    '<button data-bkid="' + x.id + '" data-st="approved" class="bkActBtn" style="padding:5px 10px;border-radius:6px;border:none;background:#10b981;color:#fff;cursor:pointer;font-size:12px;margin-right:6px;">✅ Approve</button>' +
                    '<button data-bkid="' + x.id + '" data-st="rejected" class="bkActBtn" style="padding:5px 10px;border-radius:6px;border:none;background:#ef4444;color:#fff;cursor:pointer;font-size:12px;">❌ Reject</button>';
                }
                return '<tr style="border-bottom:1px solid #1e293b;">' +
                  '<td style="padding:8px;font-weight:600;">' + (x.employee_name || '-') + '</td>' +
                  '<td style="padding:8px;color:#94a3b8;">' + (x.old_bank_acc || '-') + '</td>' +
                  '<td style="padding:8px;color:#38bdf8;font-weight:700;">' + (x.new_bank_acc || '-') + '</td>' +
                  '<td style="padding:8px;">' + (x.reason || '-') + '</td>' +
                  '<td style="padding:8px;">' + statusBadge(x.status) + '</td>' +
                  '<td style="padding:8px;">' + actions + '</td>' +
                '</tr>';
              }).join('') : '<tr><td colspan="6" style="padding:12px;color:#64748b;text-align:center;">មិនទាន់មានសំណើទេ</td></tr>') + '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>';
    }

    box.innerHTML = html;

    var submitBtn = document.getElementById('bkSubmitBtn');
    if (submitBtn) {
      submitBtn.onclick = async function () {
        var newAcc = (document.getElementById('bkNewAcc').value || '').trim();
        var reason = (document.getElementById('bkReason').value || '').trim();
        var msg = document.getElementById('bkMsg');
        if (!newAcc) { msg.style.color = '#f87171'; msg.textContent = 'សូមបញ្ចូលលេខគណនីធនាគារថ្មី!'; return; }
        this.disabled = true;
        try {
          var r = await fetch('/api/bank-requests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              employee_id: myEmp.id,
              employee_name: myEmp.name,
              old_bank_acc: myEmp.bank_acc || '',
              new_bank_acc: newAcc,
              reason: reason
            })
          });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          msg.style.color = '#34d399';
          msg.textContent = '✅ បានផ្ញើសំណើប្តូរ Bank Account ទៅ Account រួចរាល់!';
          setTimeout(renderBankSection, 400);
        } catch (e) {
          msg.style.color = '#f87171';
          msg.textContent = 'Error: ' + e.message;
          this.disabled = false;
        }
      };
    }

    box.querySelectorAll('.bkActBtn').forEach(function (btn) {
      btn.onclick = async function () {
        var id = this.getAttribute('data-bkid');
        var st = this.getAttribute('data-st');
        var adminReason = '';
        if (st === 'rejected') adminReason = prompt('មូលហេតុបដិសេធ៖') || '';
        this.disabled = true;
        await fetch('/api/bank-requests/' + id, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: st, admin_reason: adminReason })
        });
        renderBankSection();
      };
    });
  }

  window.addEventListener('DOMContentLoaded', function () { setTimeout(renderBankSection, 400); });
})();
