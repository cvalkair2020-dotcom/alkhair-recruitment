import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const configured = /^https:\/\/.+\.supabase\.co$/.test(SUPABASE_URL) &&
  SUPABASE_ANON_KEY.length > 30 && !SUPABASE_ANON_KEY.includes("PASTE_");

if (configured) {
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
  if (!localStorage.getItem(dayKey)) {
    db.rpc("record_wathefni_visit", {
      p_visitor_id: visitorId,
      p_visit_date: today
    }).then(({ error }) => {
      if (!error) localStorage.setItem(dayKey, "1");
    }).catch(() => {});
  }
}
