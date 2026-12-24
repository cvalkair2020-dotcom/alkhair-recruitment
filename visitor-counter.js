import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const statusKey = "wathefni_visit_status";
const setStatus = value => {
  try { localStorage.setItem(statusKey, value); } catch (_) {}
  // Notify the admin dashboard when the asynchronous visit request changes state.
  window.dispatchEvent(new CustomEvent("wathefni:visit-status", { detail: value }));
};

const configured = /^https:\/\/.+\.supabase\.co$/.test(SUPABASE_URL) &&
  SUPABASE_ANON_KEY.length > 30 && !SUPABASE_ANON_KEY.includes("PASTE_");

if (!configured) {
  setStatus("لم يتم ضبط اتصال Supabase في إعدادات الموقع.");
} else {
  try {
    const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const dateInTunisia = () => {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Tunis", year: "numeric", month: "2-digit", day: "2-digit"
      }).formatToParts(new Date());
      const part = type => parts.find(item => item.type === type)?.value;
      return part("year") + "-" + part("month") + "-" + part("day");
    };

    // Anonymous random browser ID; no names, emails or IP addresses are collected.
    let visitorId = localStorage.getItem("wathefni_visitor_id");
    if (!visitorId) {
      visitorId = crypto.randomUUID();
      localStorage.setItem("wathefni_visitor_id", visitorId);
    }

    const today = dateInTunisia();
    const dayKey = "wathefni_visit_counted_" + today;

    if (localStorage.getItem(dayKey)) {
      setStatus("تم تسجيل زيارة هذا المتصفح اليوم مسبقاً.");
    } else {
      setStatus("جارٍ إرسال زيارة إلى قاعدة البيانات...");
      db.rpc("record_wathefni_visit", {
        p_visitor_id: visitorId,
        p_visit_date: today
      }).then(({ error }) => {
        if (error) {
          setStatus("فشل تسجيل الزيارة: " + error.message);
          console.error("[Wathefni visitor counter]", error);
        } else {
          localStorage.setItem(dayKey, "1");
          setStatus("تم تسجيل الزيارة بنجاح.");
        }
      }).catch(error => {
        setStatus("تعذر الاتصال بخدمة تسجيل الزيارات: " + (error?.message || String(error)));
        console.error("[Wathefni visitor counter]", error);
      });
    }
  } catch (error) {
    setStatus("خطأ في تشغيل عدّاد الزيارات: " + (error?.message || String(error)));
    console.error("[Wathefni visitor counter]", error);
  }
}
