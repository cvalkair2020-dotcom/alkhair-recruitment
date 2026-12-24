import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const configured = /^https:\/\/.+\.supabase\.co$/.test(SUPABASE_URL) &&
  SUPABASE_ANON_KEY.length > 30 && !SUPABASE_ANON_KEY.includes("PASTE_");

if (configured) {
  const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const localDate = () => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Tunis", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const part = type => parts.find(item => item.type === type)?.value;
    return part("year") + "-" + part("month") + "-" + part("day");
  };

  // Count each browser once per Tunisia calendar day; no names, IPs or personal data are stored.
  const key = "wathefni_visit_counted_" + localDate();
  if (!localStorage.getItem(key)) {
    db.rpc("record_wathefni_visit", { p_visit_date: localDate() })
      .then(({ error }) => {
        if (!error) localStorage.setItem(key, "1");
      })
      .catch(() => {});
  }
}
