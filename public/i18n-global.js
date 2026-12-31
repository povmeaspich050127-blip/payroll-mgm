(function () {
  const DICT_KM_TO_EN = {
    "ប្រវត្តិរូបផ្ទាល់ខ្លួន & របាយការណ៍ (Profile & Summary)": "Profile & Summary",
    "ប្រវត្តិរូបផ្ទាល់ខ្លួន & របាយការណ៍": "Profile & Summary",
    "កែប្រែប្រវត្តិរូប (Edit Profile)": "Edit Profile",
    "កែប្រែប្រវត្តិរូប": "Edit Profile",
    "ឈ្មោះ": "Name",
    "តួនាទី": "Position",
    "ថ្ងៃខែឆ្នាំកំណើត": "Date of Birth",
    "លេខទូរស័ព្ទ / ធនាគារ": "Phone / Bank Account",
    "ទីកន្លែងកំណើត": "Place of Birth",
    "ស្ថានភាពគ្រួសារ": "Marital Status",
    "ប្រាក់ខែគោល": "Basic Salary",
    "សុំច្បាប់សរុប": "Total Leave",
    "មកយឺតសរុប": "Total Late",
    "សំណើសរុប": "Total Requests",
    "Form ស្នើសុំច្បាប់ឈប់សម្រាក ឬ ពន្យល់មូលហេតុមកយឺត": "Leave Request & Late Explanation Form",
    "ប្រភេទ": "Type",
    "ពីថ្ងៃ": "From Date",
    "ដល់ថ្ងៃ": "To Date",
    "ចំនួនថ្ងៃ (Auto)": "Days (Auto)",
    "ថ្ងៃ": "Days",
    "មូលហេតុ": "Reason",
    "សរសេរមូលហេតុ...": "Enter reason...",
    "ផ្ញើសំណើទៅ HR": "Submit to HR",
    "អ្នកស្នើ (ឈ្មោះ / Role / ទូរសព្ទ)": "Requester (Name / Role / Phone)",
    "ស្ថានភាព": "Status",
    "មូលហេតុ Admin": "Admin Reason",
    "សកម្មភាព": "Action",
    "រង់ចាំ HR": "Pending HR",
    "រង់ចាំ Admin": "Pending Admin",
    "បញ្ជូនទៅ Admin": "Send to Admin",
    "✓ យល់ព្រម": "✓ Approve",
    "✕ បដិសេធ": "✕ Reject",
    "យល់ព្រម": "Approved",
    "បដិសេធ": "Rejected",
    "សុំច្បាប់": "Leave",
    "មកយឺត": "Late",
    "សុំច្បាប់ឈប់សម្រាក (Leave)": "Leave Request",
    "មកយឺត (Late)": "Late Arrival",
    "បញ្ជីលេខគណនីធនាគារ (Bank Accounts) របស់បុគ្គលិកទាំងអស់": "All Employee Bank Accounts",
    "បញ្ជីលេខគណនីធនាគារ": "Bank Accounts",
    "សំណើប្តូរលេខ Bank Account (Admin Approve / Reject)": "Bank Account Change Requests (Admin Approve / Reject)",
    "បុគ្គលិក": "Employee",
    "លេខចាស់": "Old Account",
    "លេខថ្មី": "New Account",
    "មិនមានសំណើពី Staff ទេ": "No requests from staff yet"
  };

  const DICT_EN_TO_KM = {};
  Object.keys(DICT_KM_TO_EN).forEach(k => {
    DICT_EN_TO_KM[DICT_KM_TO_EN[k]] = k;
  });
  DICT_EN_TO_KM["Approve"] = "យល់ព្រម";
  DICT_EN_TO_KM["Reject"] = "បដិសេធ";
  DICT_EN_TO_KM["Pending"] = "រង់ចាំ";
  DICT_EN_TO_KM["Approved"] = "យល់ព្រម";
  DICT_EN_TO_KM["Rejected"] = "បដិសេធ";
  DICT_EN_TO_KM["Action"] = "សកម្មភាព";
  DICT_EN_TO_KM["Status"] = "ស្ថានភាព";
  DICT_EN_TO_KM["Reason"] = "មូលហេតុ";
  DICT_EN_TO_KM["Name"] = "ឈ្មោះ";
  DICT_EN_TO_KM["Position"] = "តួនាទី";
  DICT_EN_TO_KM["Basic Salary"] = "ប្រាក់ខែគោល";
  DICT_EN_TO_KM["Submit"] = "ផ្ញើសំណើ";
  DICT_EN_TO_KM["Save"] = "រក្សាទុក";
  DICT_EN_TO_KM["Cancel"] = "បោះបង់";
  DICT_EN_TO_KM["Close"] = "បិទ";
  DICT_EN_TO_KM["Delete"] = "លុប";
  DICT_EN_TO_KM["Edit"] = "កែប្រែ";
  DICT_EN_TO_KM["Sign out"] = "ចាកចេញ";
  DICT_EN_TO_KM["Profile"] = "ប្រវត្តិរូប";

  function getLang() {
    const btn = document.getElementById("langToggle");
    if (!btn) return localStorage.getItem("payflow_lang") || "km";
    // When button shows "EN", current UI language is Khmer ("km")
    return btn.textContent.trim() === "EN" ? "km" : "en";
  }

  function translateDOM() {
    const lang = getLang();
    localStorage.setItem("payflow_lang", lang);
    const map = lang === "en" ? DICT_KM_TO_EN : DICT_EN_TO_KM;
    const keys = Object.keys(map).sort((a, b) => b.length - a.length);

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || parent.tagName === "SCRIPT" || parent.tagName === "STYLE" || parent.id === "langToggle") continue;
      let val = node.nodeValue;
      const trimmed = val.trim();
      if (!trimmed) continue;
      if (map[trimmed]) {
        node.nodeValue = val.replace(trimmed, map[trimmed]);
      } else {
        for (const k of keys) {
          if (k.length >= 4 && trimmed.includes(k)) {
            node.nodeValue = val.replace(k, map[k]);
            break;
          }
        }
      }
    }

    document.querySelectorAll("input[placeholder]").forEach(el => {
      const ph = el.getAttribute("placeholder");
      if (ph && map[ph]) el.setAttribute("placeholder", map[ph]);
    });

    const btn = document.getElementById("langToggle");
    if (btn) btn.style.display = "inline-flex";
  }

  window.addEventListener("DOMContentLoaded", () => {
    setTimeout(translateDOM, 300);
    setTimeout(translateDOM, 1000);
    document.addEventListener("click", (e) => {
      if (e.target && e.target.id === "langToggle") {
        setTimeout(translateDOM, 80);
        setTimeout(translateDOM, 300);
      }
    });
  });

  const obs = new MutationObserver(() => {
    clearTimeout(window._i18nTimer);
    window._i18nTimer = setTimeout(translateDOM, 150);
  });
  if (document.body) obs.observe(document.body, { childList: true, subtree: true });
})();
