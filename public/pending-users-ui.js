(function () {
  window.pfUpdatePendingUser = async function (id, status) {
    const sel = document.getElementById("pfRoleSel_" + id);
    const role = sel ? sel.value : "staff";
    const body = { role };
    if (status) body.account_status = status;
    await fetch("/api/pending-users/" + id, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    loadPendingUsers();
  };

  async function loadPendingUsers() {
    let raw = localStorage.getItem("pf_session");
    let session = raw ? JSON.parse(raw) : {};
    let curRole = String(session.role || "").toLowerCase();
    if (curRole !== "admin") return;

    let box = document.getElementById("pfPendingUsersBox");
    if (!box) {
      box = document.createElement("div");
      box.id = "pfPendingUsersBox";
      box.style.cssText = "max-width:1280px;margin:16px auto;padding:18px;background:#0f172a;border:1px solid #334155;border-radius:14px;color:#f8fafc;";
      document.body.appendChild(box);
    }

    let users = [];
    try { users = await fetch("/api/pending-users").then(r => r.json()); } catch (e) {}
    if (!Array.isArray(users)) users = [];

    const rows = users.map(u => {
      const st = String(u.account_status || "approved").toLowerCase();
      const badge = st === "pending"
        ? '<span style="background:rgba(245,158,11,0.2);color:#fbbf24;padding:3px 9px;border-radius:999px;font-size:12px;">⏳ Pending</span>'
        : st === "rejected"
          ? '<span style="background:rgba(239,68,68,0.2);color:#f87171;padding:3px 9px;border-radius:999px;font-size:12px;">✕ Rejected</span>'
          : '<span style="background:rgba(16,185,129,0.2);color:#34d399;padding:3px 9px;border-radius:999px;font-size:12px;">✓ Approved</span>';

      const rVal = String(u.role || "staff").toLowerCase();
      return `<tr style="border-bottom:1px solid #1e293b;">
        <td style="padding:8px;font-weight:600;">${u.name || "-"}</td>
        <td style="padding:8px;color:#94a3b8;">${u.username || "-"}</td>
        <td style="padding:8px;">
          <select id="pfRoleSel_${u.id}" onchange="window.pfUpdatePendingUser(${u.id}, null)" style="padding:5px 8px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#f8fafc;cursor:pointer;">
            <option value="staff" ${rVal==="staff"?"selected":""}>Staff</option>
            <option value="hr" ${rVal==="hr"?"selected":""}>HR</option>
            <option value="account" ${rVal==="account"?"selected":""}>Account</option>
            <option value="admin" ${rVal==="admin"?"selected":""}>Admin</option>
          </select>
        </td>
        <td style="padding:8px;">${badge}</td>
        <td style="padding:8px;white-space:nowrap;">
          <button onclick="window.pfUpdatePendingUser(${u.id}, 'approved')" style="padding:5px 10px;border:none;border-radius:6px;background:#10b981;color:#fff;font-size:12px;cursor:pointer;margin-right:4px;">✓ Accept</button>
          <button onclick="window.pfUpdatePendingUser(${u.id}, 'rejected')" style="padding:5px 10px;border:none;border-radius:6px;background:#ef4444;color:#fff;font-size:12px;cursor:pointer;">✕ Reject</button>
        </td>
      </tr>`;
    }).join("");

    box.innerHTML = `
      <h3 style="margin:0 0 12px;font-size:15px;color:#38bdf8;">👥 គណនីចុះឈ្មោះថ្មី &amp; កំណត់សិទ្ធិ (User Approval &amp; Role)</h3>
      <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="border-bottom:1px solid #334155;color:#94a3b8;text-align:left;">
              <th style="padding:8px;">ឈ្មោះ (Name)</th>
              <th style="padding:8px;">Email / Username</th>
              <th style="padding:8px;">Role</th>
              <th style="padding:8px;">ស្ថានភាព (Status)</th>
              <th style="padding:8px;">សកម្មភាព (Action)</th>
            </tr>
          </thead>
          <tbody>${rows || '<tr><td colspan="5" style="padding:12px;color:#64748b;text-align:center;">មិនទាន់មានគណនីចុះឈ្មោះថ្មីទេ</td></tr>'}</tbody>
        </table>
      </div>
    `;
  }

  window.addEventListener("DOMContentLoaded", () => setTimeout(loadPendingUsers, 400));
})();
