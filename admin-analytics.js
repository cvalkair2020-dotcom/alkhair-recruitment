import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const root = document.getElementById("adminApp");
const ar = () => document.documentElement.lang !== "en";
const tr = (a, e) => ar() ? a : e;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

async function count(table, filters = []) {
  let q = db.from(table).select("id", { count: "exact", head: true });
  for (const [col, op, val] of filters) q = q[op](col, val);
  const { count: total, error } = await q;
  if (error) throw error;
  return total || 0;
}

function tunisianDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Tunis",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const part = type => parts.find(item => item.type === type)?.value;
  return part("year") + "-" + part("month") + "-" + part("day");
}

async function renderVisitorStats() {
  const host = document.getElementById("adminApp");
  if (!host) return;

  let section = document.getElementById("wathefniVisitorStats");
  if (!section) {
    section = document.createElement("section");
    section.id = "wathefniVisitorStats";
    section.className = "panel";
    section.style.marginTop = "18px";
    section.innerHTML =
      '<div class="admin-head"><h3>' + tr("إحصائيات زوار المنصة", "Platform visitors") + '</h3>' +
      '<button type="button" class="btn secondary" id="refreshVisitorStats">' + tr("تحديث", "Refresh") + '</button></div>' +
      '<div class="stats">' +
        '<div class="stat"><strong id="visitorTotal">—</strong><span>' + tr("إجمالي الزوار", "Total visitors") + '</span></div>' +
        '<div class="stat"><strong id="visitorToday">—</strong><span>' + tr("زوار اليوم", "Visitors today") + '</span></div>' +
      '</div><p id="visitorStatsError" class="hint" role="status"></p>';

    const anchor = host.querySelector(".stats");
    (anchor || host.firstElementChild)?.insertAdjacentElement("afterend", section);
    section.querySelector("#refreshVisitorStats").addEventListener("click", loadVisitorStats);
    window.addEventListener("wathefni:visit-status", event => {
      const status = section.querySelector("#visitorStatsError");
      if (status) status.textContent = event.detail || "";
      if (String(event.detail || "").includes("بنجاح") || String(event.detail || "").includes("successfully")) {
        loadVisitorStats();
      }
    });
  }

  const savedStatus = localStorage.getItem("wathefni_visit_status");
  if (savedStatus) section.querySelector("#visitorStatsError").textContent = savedStatus;
  await loadVisitorStats();

  async function loadVisitorStats() {
    try {
      const { data, error } = await db
        .from("wathefni_visitors")
        .select("visitor_id,visit_date");
      if (error) throw error;

      const rows = data || [];
      const total = new Set(rows.map(row => row.visitor_id)).size;
      const todayCount = rows.filter(row => row.visit_date === tunisianDate()).length;
      section.querySelector("#visitorTotal").textContent = total.toLocaleString();
      section.querySelector("#visitorToday").textContent = todayCount.toLocaleString();

      const counterStatus = localStorage.getItem("wathefni_visit_status");
      if (counterStatus) section.querySelector("#visitorStatsError").textContent = counterStatus;
    } catch (error) {
      section.querySelector("#visitorTotal").textContent = "—";
      section.querySelector("#visitorToday").textContent = "—";
      section.querySelector("#visitorStatsError").textContent =
        tr(
          "تعذر تحميل إحصائيات الزوار. تحقق من صلاحيات قراءة جدول الزوار.",
          "Could not load visitor statistics. Check visitor table read permissions."
        ) + " " + error.message;
    }
  }
}

async function render() {
  const admin = document.getElementById("adminApp");
  if (!admin || !document.getElementById("logoutBtn")) return;

  const { data: { user } } = await db.auth.getUser();
  if (user?.app_metadata?.role !== "admin") return;

  await renderVisitorStats();

  let panel = document.getElementById("wazzifniAnalytics");
  if (!panel) {
    panel = document.createElement("section");
    panel.id = "wazzifniAnalytics";
    panel.className = "panel";
    panel.style.marginTop = "18px";
    const anchor = admin.querySelector(".stats") || admin.firstElementChild;
    anchor?.insertAdjacentElement("afterend", panel);
  }

  panel.innerHTML =
    '<div class="admin-head"><h3>' + tr("لوحة الإحصائيات", "Analytics dashboard") + '</h3>' +
    '<button type="button" class="btn secondary" id="refreshAnalytics">' + tr("تحديث", "Refresh") + '</button></div>' +
    '<p class="hint">' + tr("ملخص تشغيلي عام — لا يعرض بيانات شخصية للمترشحين.", "Operational overview — no personal candidate details shown.") + '</p>' +
    '<div id="analyticsCards" class="stats"><div class="stat">' + tr("جارٍ التحميل...", "Loading...") + '</div></div>' +
    '<div id="analyticsError" class="hint" role="status"></div>';

  panel.querySelector("#refreshAnalytics").onclick = load;
  await load();

  async function load() {
    const box = panel.querySelector("#analyticsCards");
    const err = panel.querySelector("#analyticsError");
    box.innerHTML = '<div class="stat">' + tr("جارٍ تحديث الأرقام...", "Updating figures...") + '</div>';
    err.textContent = "";

    try {
      const [candidates, reviewing, interviews, selected, companies, requests, completed, jobs] =
        await Promise.all([
          count("applications"),
          count("applications", [["status", "eq", "reviewing"]]),
          count("applications", [["status", "eq", "interview_accepted"]]),
          count("applications", [["status", "eq", "selected"]]),
          count("companies"),
          count("client_requests"),
          count("client_requests", [["status", "eq", "completed"]]),
          count("jobs", [["is_active", "eq", true]])
        ]);

      const cards = [
        [tr("إجمالي المترشحين", "Total candidates"), candidates],
        [tr("قيد المراجعة", "Under review"), reviewing],
        [tr("مقابلات مقبولة", "Interview accepted"), interviews],
        [tr("تم اختيارهم", "Selected"), selected],
        [tr("الشركات المسجلة", "Registered companies"), companies],
        [tr("طلبات الشركات", "Company requests"), requests],
        [tr("طلبات مكتملة", "Completed requests"), completed],
        [tr("وظائف نشطة", "Active vacancies"), jobs]
      ];

      box.innerHTML = cards.map(([label, value]) =>
        '<div class="stat"><strong>' + esc(value) + '</strong><span>' + esc(label) + '</span></div>'
      ).join("");
    } catch (error) {
      box.textContent = tr(
        "تعذر تحميل الإحصائيات. تحقق من صلاحيات الجداول.",
        "Could not load analytics. Check table permissions."
      );
      err.textContent = error.message;
    }
  }
}

if (root) {
  const observer = new MutationObserver(() => {
    if (document.getElementById("logoutBtn") && !document.getElementById("wazzifniAnalytics")) {
      render();
    }
  });
  observer.observe(root, { childList: true, subtree: true });
  if (document.getElementById("logoutBtn")) render();
}
