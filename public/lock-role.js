(function pfLockRoleBadge() {
  function getSession() {
    try { return JSON.parse(localStorage.getItem('pf_session') || 'null'); }
    catch (e) { return null; }
  }

  function lockRoleSelect() {
    var session = getSession();
    if (!session) return;
    var role = String(session.role || 'staff').toLowerCase();
    if (role === 'accounting') role = 'account';

    // មានតែ Admin ប៉ុណ្ណោះដែលអាចចុចប្តូរ Role Dropdown បាន
    if (role === 'admin') return;

    var labelMap = {
      staff: 'Role: STAFF',
      hr: 'Role: HR',
      account: 'Role: ACCOUNT'
    };
    var badgeText = labelMap[role] || ('Role: ' + role.toUpperCase());

    document.querySelectorAll('select').forEach(function (sel) {
      var opts = (sel.innerText || '').toLowerCase();
      if (opts.includes('admin') && opts.includes('staff')) {
        // លាក់ select ដើមចោលទាំងស្រុង មិនឱ្យចុចបានទៀតទេ
        sel.style.display = 'none';
        sel.disabled = true;

        // បង្កើត Badge ថេរជំនួស (អត់អាច click បាន)
        var parent = sel.parentElement;
        if (parent && !parent.querySelector('#pfStaticRoleBadge')) {
          var badge = document.createElement('span');
          badge.id = 'pfStaticRoleBadge';
          badge.textContent = badgeText;
          badge.style.cssText = 'display:inline-flex;align-items:center;padding:6px 12px;border-radius:8px;background:rgba(99,102,241,0.18);border:1px solid rgba(129,140,248,0.45);color:#c7d2fe;font-size:13px;font-weight:700;letter-spacing:0.3px;user-select:none;pointer-events:none;margin-right:8px;';
          parent.insertBefore(badge, sel);
        }
      }
    });
  }

  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(lockRoleSelect, 50);
    setTimeout(lockRoleSelect, 300);
  });
  setInterval(lockRoleSelect, 800);
})();

// ចាក់សោ Dropdown ជ្រើសរើសឈ្មោះបុគ្គលិក កុំឱ្យ Staff មើលឈ្មោះអ្នកផ្សេងបាន
(function pfLockStaffEmployeeSelect() {
  function getSession() {
    try { return JSON.parse(localStorage.getItem('pf_session') || 'null'); }
    catch (e) { return null; }
  }

  function lockEmployeeDropdown() {
    var session = getSession();
    if (!session) return;
    var role = String(session.role || 'staff').toLowerCase();
    if (role !== 'staff') return;

    var myId = String(session.employee_id || session.id || '');
    var myName = String(session.name || '').trim().toLowerCase();

    document.querySelectorAll('select').forEach(function (sel) {
      if (sel.id === 'spType' || sel.id === 'epMarital' || sel.id === 'tpMarital') return;
      var txt = (sel.innerText || '').toLowerCase();
      // ស្គាល់ថាជា Dropdown បុគ្គលិកតាមរយៈសញ្ញា $ (ប្រាក់ខែ)
      if (txt.includes('$') && sel.options.length > 0) {
        var matchedOpt = null;
        Array.from(sel.options).forEach(function (opt) {
          var ov = String(opt.value || '');
          var ot = String(opt.textContent || '').toLowerCase();
          if ((myId && ov === myId) || (myName && ot.includes(myName))) {
            matchedOpt = opt;
          }
        });

        if (matchedOpt) {
          // លុប option បុគ្គលិកផ្សេងៗចោលទាំងអស់
          Array.from(sel.options).forEach(function (opt) {
            if (opt !== matchedOpt) opt.remove();
          });
          if (sel.value !== matchedOpt.value) {
            sel.value = matchedOpt.value;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
        sel.disabled = true;
        sel.style.cursor = 'not-allowed';
        sel.style.opacity = '0.9';
      }
    });
  }

  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(lockEmployeeDropdown, 100);
    setTimeout(lockEmployeeDropdown, 500);
  });
  setInterval(lockEmployeeDropdown, 700);
})();
