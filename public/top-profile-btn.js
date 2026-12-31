(function pfTopProfileButton() {
  function getSession() {
    try { return JSON.parse(localStorage.getItem('pf_session') || 'null'); }
    catch (e) { return null; }
  }

  async function openMyProfileModal() {
    var session = getSession();
    if (!session) return;
    var emps = [];
    try { emps = await fetch('/api/employees').then(function (r) { return r.json(); }); } catch (e) {}
    var emp = (Array.isArray(emps) ? emps : []).find(function (e) {
      return String(e.id) === String(session.employee_id || session.id) ||
             String(e.username || '').toLowerCase() === String(session.email || '').toLowerCase();
    }) || { id: session.employee_id || session.id || 1, name: session.name || 'Staff', position: session.role || 'STAFF', basic_salary: 0 };

    var old = document.getElementById('pfTopProfileModal');
    if (old) old.remove();
    var dobVal = emp.dob ? String(emp.dob).slice(0, 10) : '';
    var ov = document.createElement('div');
    ov.id = 'pfTopProfileModal';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,0.8);backdrop-filter:blur(4px);z-index:10000;display:flex;align-items:center;justify-content:center;padding:16px;';
    ov.innerHTML =
      '<div style="width:100%;max-width:480px;background:#0f172a;border:1px solid #334155;border-radius:14px;padding:20px;color:#f8fafc;box-shadow:0 20px 50px rgba(0,0,0,0.65);">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
          '<h3 style="margin:0;font-size:16px;color:#38bdf8;">👤 ប្រវត្តិរូបរបស់ខ្ញុំ (My Profile)</h3>' +
          '<button type="button" id="tpClose" style="background:transparent;border:none;color:#94a3b8;font-size:22px;cursor:pointer;">&times;</button>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;font-size:12px;">' +
          '<div style="background:#1e293b;padding:8px 10px;border-radius:8px;"><span style="color:#94a3b8;">តួនាទី៖</span> <b>' + (emp.position || '-') + '</b></div>' +
          '<div style="background:#1e293b;padding:8px 10px;border-radius:8px;"><span style="color:#94a3b8;">ប្រាក់ខែគោល៖</span> <b style="color:#34d399;">$' + Number(emp.basic_salary || 0).toFixed(2) + '</b></div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:13px;">' +
          '<div style="grid-column:1/-1;"><label style="display:block;color:#94a3b8;font-size:12px;margin-bottom:4px;">ឈ្មោះ (Name)</label>' +
            '<input id="tpName" type="text" value="' + String(emp.name || '').replace(/"/g, '&quot;') + '" style="width:100%;padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<div><label style="display:block;color:#94a3b8;font-size:12px;margin-bottom:4px;">ថ្ងៃខែឆ្នាំកំណើត</label>' +
            '<input id="tpDob" type="date" value="' + dobVal + '" style="width:100%;padding:8px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<div><label style="display:block;color:#94a3b8;font-size:12px;margin-bottom:4px;">លេខទូរស័ព្ទ</label>' +
            '<input id="tpPhone" type="text" value="' + String(emp.phone || '').replace(/"/g, '&quot;') + '" placeholder="012 345 678" style="width:100%;padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<div><label style="display:block;color:#94a3b8;font-size:12px;margin-bottom:4px;">ស្ថានភាពគ្រួសារ</label>' +
            '<select id="tpMarital" style="width:100%;padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;">' +
              '<option value="single"' + (String(emp.marital_status || '').toLowerCase() === 'single' ? ' selected' : '') + '>នៅលីវ</option>' +
              '<option value="married"' + (String(emp.marital_status || '').toLowerCase() === 'married' ? ' selected' : '') + '>រៀបការហើយ</option>' +
            '</select></div>' +
          '<div><label style="display:block;color:#94a3b8;font-size:12px;margin-bottom:4px;">គណនីធនាគារ</label>' +
            '<input id="tpBank" type="text" value="' + String(emp.bank_acc || '').replace(/"/g, '&quot;') + '" style="width:100%;padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
          '<div style="grid-column:1/-1;"><label style="display:block;color:#94a3b8;font-size:12px;margin-bottom:4px;">អាសយដ្ឋាន / ទីកន្លែងកំណើត</label>' +
            '<input id="tpPob" type="text" value="' + String(emp.pob || '').replace(/"/g, '&quot;') + '" placeholder="ភ្នំពេញ / ខេត្ត..." style="width:100%;padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#f8fafc;box-sizing:border-box;"></div>' +
        '</div>' +
        '<div id="tpMsg" style="margin-top:10px;font-size:12px;"></div>' +
        '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">' +
          '<button type="button" id="tpCancel" style="padding:8px 14px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;cursor:pointer;">បិទ</button>' +
          '<button type="button" id="tpSave" style="padding:8px 16px;border-radius:8px;border:none;background:#10b981;color:#fff;font-weight:600;cursor:pointer;">💾 រក្សាទុក</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    document.getElementById('tpClose').onclick = function () { ov.remove(); };
    document.getElementById('tpCancel').onclick = function () { ov.remove(); };
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    document.getElementById('tpSave').onclick = async function () {
      var name = (document.getElementById('tpName').value || '').trim();
      var msg = document.getElementById('tpMsg');
      if (!name) { msg.style.color = '#f87171'; msg.textContent = 'សូមបញ្ចូលឈ្មោះ!'; return; }
      this.disabled = true;
      try {
        var r = await fetch('/api/employees/' + emp.id, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name,
            dob: document.getElementById('tpDob').value || null,
            phone: (document.getElementById('tpPhone').value || '').trim(),
            marital_status: document.getElementById('tpMarital').value,
            bank_acc: (document.getElementById('tpBank').value || '').trim(),
            pob: (document.getElementById('tpPob').value || '').trim()
          })
        });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        session.name = name;
        localStorage.setItem('pf_session', JSON.stringify(session));
        msg.style.color = '#34d399';
        msg.textContent = '✅ រក្សាទុករួចរាល់!';
        setTimeout(function () { ov.remove(); location.reload(); }, 400);
      } catch (e) {
        msg.style.color = '#f87171';
        msg.textContent = 'Error: ' + e.message;
        this.disabled = false;
      }
    };
  }

  function injectTopButton() {
    if (document.getElementById('pfTopProfileBtn')) return;
    var btn = document.createElement('button');
    btn.id = 'pfTopProfileBtn';
    btn.type = 'button';
    btn.textContent = '👤 Profile / កែប្រវត្តិរូប';
    btn.style.cssText = 'position:fixed;top:14px;right:128px;z-index:9990;padding:8px 14px;border-radius:10px;border:1px solid #38bdf8;background:rgba(15,23,42,0.92);color:#38bdf8;font-size:13px;font-weight:600;cursor:pointer;backdrop-filter:blur(6px);box-shadow:0 6px 20px rgba(0,0,0,0.4);';
    btn.onclick = openMyProfileModal;
    document.body.appendChild(btn);
  }

  window.addEventListener('DOMContentLoaded', injectTopButton);
  setTimeout(injectTopButton, 300);
})();
