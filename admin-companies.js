import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const root = document.getElementById("adminApp");
const statusLabels = {
  pending: ["بانتظار المراجعة", "Pending review"],
  approved: ["مقبولة / مفعّلة", "Approved / active"],
  suspended: ["موقوفة", "Suspended"]
};
const ar = () => document.documentElement.lang !== "en";
const tr = (a, e) => ar() ? a : e;
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[c]));
let loading = false;

function addPanel() {
  if (!root || document.getElementById("adminCompaniesPanel")) return;
  const requests = document.getElementById("clientRequests");
  if (!requests) return;
  const host = requests.closest(".panel") || requests.parentElement;
  const panel = document.createElement("section");
  panel.id = "adminCompaniesPanel";
  panel.className = "panel";
  panel.style.marginTop = "18px";
  panel.innerHTML = `
    <div class="admin-head">
      <h3>${tr("إدارة الشركات","Company management")}</h3>
      <button type="button" class="btn secondary" id="refreshCompanies">${tr("تحديث القائمة","Refresh list")}</button>
    </div>
    <p class="hint" id="companiesSummary">${tr("تحميل الشركات...","Loading companies...")}</p>
    <div id="companiesList"></div>
  `;
  host.insertAdjacentElement("afterend", panel);
  panel.querySelector("#refreshCompanies").addEventListener("click", loadCompanies);
  loadCompanies();
}

async function loadCompanies() {
  if (loading) return;
  const panel = document.getElementById("adminCompaniesPanel");
  if (!panel) return;
  loading = true;
  const list = panel.querySelector("#companiesList");
  const summary = panel.querySelector("#companiesSummary");
  list.textContent = tr("جارٍ تحميل الشركات...","Loading companies...");
  try {
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError) throw authError;
    if (user?.app_metadata?.role !== "admin") {
      panel.remove();
      return;
    }
    const { data, error } = await db.from("companies")
      .select("id,company_name,country,contact_name,contact_phone,status,created_at")
      .order("created_at", { ascending: false });
    if (error) throw error;
    summary.textContent = tr(
      "عدد الشركات المسجلة: " + data.length,
      "Registered companies: " + data.length
    );
    list.replaceChildren();
    if (!data.length) {
      list.textContent = tr("لا توجد شركات مسجلة حالياً.","No companies registered yet.");
      return;
    }
    data.forEach(company => {
      const card = document.createElement("article");
      card.style.cssText = "padding:14px 0;border-bottom:1px solid #dce5f0;display:grid;gap:8px";
      const title = document.createElement("strong");
      title.textContent = company.company_name || tr("شركة دون اسم","Unnamed company");
      const details = document.createElement("p");
      details.style.margin = "0";
      details.textContent = [
        company.country,
        company.contact_name,
        company.contact_phone,
        company.created_at ? new Date(company.created_at).toLocaleDateString() : ""
      ].filter(Boolean).join(" · ");
      const controls = document.createElement("div");
      controls.style.cssText = "display:flex;gap:9px;align-items:center;flex-wrap:wrap";
      const select = document.createElement("select");
      select.style.maxWidth = "230px";
      Object.entries(statusLabels).forEach(([value, labels]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = tr(labels[0], labels[1]);
        select.append(option);
      });
      select.value = company.status || "pending";
      const save = document.createElement("button");
      save.type = "button";
      save.className = "btn blue";
      save.textContent = tr("حفظ الحالة","Save status");
      const feedback = document.createElement("span");
      feedback.className = "hint";
      save.addEventListener("click", async () => {
        save.disabled = true;
        select.disabled = true;
        feedback.textContent = tr("جارٍ الحفظ...","Saving...");
        const { error: updateError } = await db.from("companies")
          .update({ status: select.value })
          .eq("id", company.id);
        if (updateError) {
          feedback.textContent = tr("تعذر الحفظ: ","Could not save: ") + updateError.message;
          select.value = company.status || "pending";
        } else {
          company.status = select.value;
          feedback.textContent = tr("تم تحديث حالة الشركة.","Company status updated.");
        }
        save.disabled = false;
        select.disabled = false;
      });
      controls.append(select, save, feedback);
      card.append(title, details, controls);
      list.append(card);
    });
  } catch (error) {
    summary.textContent = tr("تعذر تحميل الشركات.","Could not load companies.") + " " + error.message;
    list.replaceChildren();
  } finally {
    loading = false;
  }
}

if (root) {
  const observer = new MutationObserver(() => {
    if (document.getElementById("clientRequests")) addPanel();
  });
  observer.observe(root, { childList: true, subtree: true });
  if (document.getElementById("clientRequests")) addPanel();
}
