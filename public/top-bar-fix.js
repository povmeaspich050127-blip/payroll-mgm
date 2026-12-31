(function pfCleanTopBar() {
  function cleanAndAlign() {
    // 1. លុបប៊ូតុង fixed ចាស់ៗដែលបាំងគ្នា
    var oldFixedProfile = document.getElementById('pfTopProfileBtn');
    if (oldFixedProfile) oldFixedProfile.remove();

    var oldFixedBar = document.getElementById('pfTopActionBar');
    if (oldFixedBar) oldFixedBar.remove();

    // 2. បង្កើតរបារខាងស្តាំខាងលើតែមួយស្អាត (មិនបាំង Header ដើម)
    var bar = document.createElement('div');
    bar.id = 'pfTopActionBar';
    bar.style.cssText = 'position:fixed;top:12px;right:16px;z-index:9995;display:inline-flex;align-items:center;gap:8px;background:rgba(15,23,42,0.88);padding:4px 6px;border-radius:12px;border:1px solid rgba(51,65,85,0.8);backdrop-filter:blur(8px);box-shadow:0 6px 20px rgba(0,0,0,0.35);';

    // Role Badge (សម្រាប់ Staff / HR / Account)
    var session = null;
    try { session = JSON.parse(localStorage.getItem('pf_session') || 'null'); } catch (e) {}
    var role = session ? String(session.role || 'staff').toLowerCase() : '';
    if (role === 'accounting') role = 'account';

    if (role && role !== 'admin') {
      var roleTag = document.createElement('span');
      roleTag.textContent = 'Role: ' + role.toUpperCase();
      roleTag.style.cssText = 'padding:6px 11px;border-radius:8px;background:rgba(99,102,241,0.16);border:1px solid rgba(129,140,248,0.35);color:#c7d2fe;font-size:12px;font-weight:700;letter-spacing:0.3px;user-select:none;white-space:nowrap;';
      bar.appendChild(roleTag);
    }

    // លាក់ប៊ូតុង Role/Sign out ដើមដែលនៅពីក្រោយកុំឱ្យលៀនមកជាន់គ្នា
    var header = document.querySelector('header') || document.querySelector('.topbar');
    if (header) {
      header.querySelectorAll('#pfStaticRoleBadge').forEach(function (el) { el.style.display = 'none'; });
      header.querySelectorAll('button, a').forEach(function (el) {
        var t = (el.textContent || '').trim().toLowerCase();
        if (t === 'sign out' || t === 'logout') {
          el.style.visibility = 'hidden';
          el.style.pointerEvents = 'none';
        }
      });
    }

    // ប៊ូតុង Profile
    var profileBtn = document.createElement('button');
    profileBtn.type = 'button';
    profileBtn.textContent = '👤 Profile';
    profileBtn.style.cssText = 'padding:6px 12px;border-radius:8px;border:1px solid rgba(56,189,248,0.45);background:rgba(14,116,144,0.22);color:#7dd3fc;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;';
    profileBtn.onclick = function () {
      var innerEdit = document.getElementById('spEditProfileBtn');
      if (innerEdit) {
        innerEdit.click();
      } else {
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
      }
    };
    bar.appendChild(profileBtn);

    // ប៊ូតុង Sign out
    var logoutBtn = document.createElement('button');
    logoutBtn.type = 'button';
    logoutBtn.textContent = 'Sign out';
    logoutBtn.style.cssText = 'padding:6px 13px;border-radius:8px;border:1px solid rgba(248,113,113,0.45);background:rgba(153,27,27,0.55);color:#fecaca;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;';
    logoutBtn.onclick = function () {
      localStorage.removeItem('pf_session');
      window.location.href = '/auth.html';
    };
    bar.appendChild(logoutBtn);

    if (header) header.style.paddingRight = (role === "admin" ? "200px" : "290px");
    document.body.appendChild(bar);
  }

  window.addEventListener('DOMContentLoaded', cleanAndAlign);
  setTimeout(cleanAndAlign, 250);
  setTimeout(cleanAndAlign, 900);
})();
