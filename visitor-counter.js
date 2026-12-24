import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const statusKey = "wathefni_visit_status";
const setStatus = value => {
  try { localStorage.setItem(statusKey, value); } catch (_) {}
  window.dispatchEvent(new CustomEvent("wathefni:visit-status", { detail: value }));
};

// Set a visible status before loading the Supabase library. This also helps
// distinguish a CDN/module-loading failure from an RPC/database failure.
setStatus("تم تحميل ملف عدّاد الزيارات؛ جارٍ تهيئة الاتصال...");

async function startVisitorCounter() {
  const configured = /^https:\/\/.+\.supabase\.co$/.test(SUPABASE_URL) &&
    SUPABASE_ANON_KEY.length > 30 &&
    !SUPABASE_ANON_KEY.includes("PASTE_");

  if (!configured) {
    setStatus("إعدادات اتصال Supabase غير مكتملة.");
    return;
  }

  try {
    setStatus("جارٍ تحميل مكتبة Supabase...");
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
    const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Tunis", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const part = type => parts.find(item => item.type === type)?.value;
    const today = part("year") + "-" + part("month") + "-" + part("day");

    let visitorId = localStorage.getItem("wathefni_visitor_id");
    if (!visitorId) {
      visitorId = crypto.randomUUID();
      localStorage.setItem("wathefni_visitor_id", visitorId);
    }

    // Always retry the RPC on page load. The database primary key
    // (visitor_id, visit_date) prevents duplicate daily rows, while this
    // also repairs stale localStorage markers that may outlive a database row.
    setStatus("تم تحميل مكتبة Supabase؛ جارٍ التحقق من تسجيل زيارة اليوم...");
    const { error } = await db.rpc("record_wathefni_visit", {
      p_visitor_id: visitorId,
      p_visit_date: today
    });

    if (error) {
      setStatus("فشل تسجيل الزيارة: " + error.message);
      console.error("[Wathefni visitor counter]", error);
      return;
    }

    localStorage.setItem("wathefni_visit_counted_" + today, "1");
    setStatus("تم التحقق من تسجيل الزيارة بنجاح.");
  } catch (error) {
    const message = error?.message || String(error);
    setStatus("تعذر تشغيل عدّاد الزيارات: " + message);
    console.error("[Wathefni visitor counter]", error);
  }
}

startVisitorCounter();
