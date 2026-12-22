import nodemailer from "nodemailer";

const required = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "BRAVE_SEARCH_API_KEY"];
for (const key of required) if (!process.env[key]) throw new Error("Missing secret: " + key);
const supabaseUrl = process.env.SUPABASE_URL.replace(/\/$/, "");
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const braveKey = process.env.BRAVE_SEARCH_API_KEY;
const dryRun = String(process.env.DRY_RUN ?? "true").toLowerCase() !== "false";
const liveEnabled = String(process.env.ENABLE_REAL_EMAIL ?? "false").toLowerCase() === "true";
const cap = Math.min(5, Math.max(1, Number(process.env.MAX_EMAILS_PER_RUN || 5)));
const sender = process.env.GMAIL_USER || "cv.alkair2020@gmail.com";
const markets = [
  ["Saudi Arabia","Saudi Arabia hiring hotel restaurant airport careers"],
  ["United Arab Emirates","United Arab Emirates hiring hotel restaurant airport careers"],
  ["Qatar","Qatar hiring hotel restaurant airport careers"],
  ["Kuwait","Kuwait hiring hotel restaurant airport careers"],
  ["Bahrain","Bahrain hiring hotel restaurant airport careers"],
  ["Oman","Oman hiring hotel restaurant airport careers"]
];
const categories = ["hotel","restaurant","airport","cafe","salon","logistics","maintenance","retail"];
const personal = new Set(["gmail.com","yahoo.com","hotmail.com","outlook.com","icloud.com","aol.com","live.com","msn.com","proton.me","protonmail.com"]);

async function db(path, options = {}) {
  const response = await fetch(supabaseUrl + "/rest/v1/" + path, {
    ...options,
    headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json",
      Prefer: options.prefer || "return=representation", ...(options.headers || {}) }
  });
  const body = await response.text();
  if (!response.ok) throw new Error("Supabase " + response.status + ": " + body.slice(0, 400));
  return body ? JSON.parse(body) : null;
}
async function search(query) {
  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.searchParams.set("q", query); url.searchParams.set("count", "8");
  const response = await fetch(url, { headers: { "X-Subscription-Token": braveKey, Accept: "application/json" } });
  if (!response.ok) throw new Error("Brave Search " + response.status);
  const data = await response.json();
  return (data.web?.results || []).map(r => ({ title: String(r.title || ""), url: String(r.url || ""), description: String(r.description || "") }))
    .filter(r => /^https?:\/\//i.test(r.url));
}
function hostOf(url) { try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; } }
function rootOf(url) { try { const u = new URL(url); return u.protocol + "//" + u.host; } catch { return ""; } }
function classify(s) {
  s = s.toLowerCase();
  if (/airport|aviation/.test(s)) return "airport";
  if (/hotel|hospitality|resort/.test(s)) return "hotel";
  if (/restaurant|dining|waiter|chef/.test(s)) return "restaurant";
  if (/cafe|coffee/.test(s)) return "cafe";
  if (/salon|spa|beauty/.test(s)) return "salon";
  if (/logistic|warehouse|supply chain/.test(s)) return "logistics";
  if (/maintenance|technician|engineering|hvac/.test(s)) return "maintenance";
  if (/retail|store|shop/.test(s)) return "retail";
  return null;
}
async function page(url) {
  try {
    const r = await fetch(url, { redirect: "follow", headers: { "User-Agent": "WazzifniJobHunter/1.0 contact: cv.alkair2020@gmail.com" }, signal: AbortSignal.timeout(8000) });
    if (!r.ok || !(r.headers.get("content-type") || "").includes("text/html")) return "";
    return (await r.text()).slice(0, 300000);
  } catch { return ""; }
}
function emailOnOwnDomain(html, domain) {
  const cleaned = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/&#64;/g, "@").replace(/&#46;/g, ".");
  const emails = cleaned.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  return emails.map(e => e.toLowerCase().replace(/[),.;:]+$/, ""))
    .find(e => e.split("@")[1] === domain && !personal.has(domain) && !/^(noreply|no-reply|donotreply|test)@/.test(e)) || null;
}
function absolute(base, path) { try { return new URL(path, base).toString(); } catch { return null; } }
async function findPublicEmail(site, domain) {
  for (const url of [site, absolute(site, "/contact"), absolute(site, "/contact-us")].filter(Boolean)) {
    const email = emailOnOwnDomain(await page(url), domain);
    if (email) return { email, page: url };
  }
  return null;
}
async function main() {
  const configRows = await db("job_hunter_settings?select=*&id=eq.true");
  if (!configRows?.length) throw new Error("Run both Job Hunter SQL migrations first.");
  if (!dryRun && (!configRows[0].enabled || !liveEnabled || !process.env.GMAIL_APP_PASSWORD || !process.env.GMAIL_USER))
    throw new Error("Live sending is disabled or Gmail secrets are missing. No email sent.");
  const mailer = !dryRun ? nodemailer.createTransport({ service: "gmail", auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD } }) : null;
  const run = (await db("job_hunter_runs", { method: "POST", body: JSON.stringify([{ status: "running" }]) }))[0];
  let checked = 0, found = 0, saved = 0, sent = 0;
  const visited = new Set();
  try {
    for (const [country, query] of markets) {
      for (const category of categories) {
        const results = await search(query + " " + category + " official company hiring contact");
        checked++;
        for (const item of results) {
          const domain = hostOf(item.url);
          if (!domain || visited.has(domain) || /linkedin\.com|facebook\.com|instagram\.com|indeed\.com|glassdoor\.com|bayt\.com|gulftalent\.com/.test(domain)) continue;
          visited.add(domain);
          const site = rootOf(item.url);
          const contact = await findPublicEmail(site, domain);
          if (!contact) continue;
          found++;
          const kind = classify(item.title + " " + item.description) || category;
          const companyName = item.title.split(/\s[-|–—]\s/)[0].slice(0, 180) || domain;
          const lookup = "job_hunter_companies?select=id,company_name,country,category,public_business_email,status&public_business_email=eq." + encodeURIComponent(contact.email);
          let company = (await db(lookup))?.[0];
          if (!company) {
            try {
              const inserted = await db("job_hunter_companies", {
                method: "POST",
                body: JSON.stringify([{ company_name: companyName, country, category: kind, official_website: site,
                  public_business_email: contact.email, contact_page_url: contact.page, source_url: item.url,
                  source_title: item.title, verification_note: "Email found on the company's own public website/contact page." }])
              });
              company = inserted?.[0];
            } catch (error) {
              if (!String(error).includes("409")) throw error;
              company = (await db(lookup))?.[0];
            }
          }
          if (!company) continue;
          await db("job_hunter_opportunities?on_conflict=source_url", {
            method: "POST",
            headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
            body: JSON.stringify([{ company_id: company.id, title: item.title.slice(0, 250) || kind + " hiring",
              country, category: kind, description: item.description.slice(0, 1000), source_url: item.url, is_current: true }])
          });
          saved++;
          if (!dryRun && sent < cap && !["do_not_contact","not_interested","invalid"].includes(company.status)) {
            const subject = "Recruitment support for your " + kind + " hiring needs";
            const body = "Dear Hiring Team,\n\nI am contacting you on behalf of Alkair Recruitment, based in Tunisia. We support employers with sourcing and pre-screening suitable candidates from Tunisia and Morocco for hospitality, airport services, restaurants, cafés, salons, logistics and maintenance roles.\n\nIf your team is currently recruiting in " + country + ", we would be pleased to learn about your requirements and share a recruitment proposal. We found your public hiring information here: " + item.url + "\n\nIf this is not relevant, reply with “No further contact” and we will add your organisation to our do-not-contact list.\n\nKind regards,\nAlkair Recruitment\ncv.alkair2020@gmail.com";
            const reserved = await db("rpc/wazzifni_job_hunter_reserve_send", {
              method: "POST", body: JSON.stringify({ p_company_id: company.id, p_run_id: run.id, p_subject: subject, p_body: body })
            });
            const outboxId = reserved;
            try {
              const info = await mailer.sendMail({ from: '"Alkair Recruitment" <' + sender + '>', to: contact.email, subject, text: body });
              await db("job_hunter_outbox?id=eq." + outboxId, { method: "PATCH", body: JSON.stringify({ status: "sent", provider_message_id: info.messageId, sent_at: new Date().toISOString() }) });
              await db("job_hunter_companies?id=eq." + company.id, { method: "PATCH", body: JSON.stringify({ status: "contacted", last_contacted_at: new Date().toISOString() }) });
              sent++;
            } catch (e) {
              await db("job_hunter_outbox?id=eq." + outboxId, { method: "PATCH", body: JSON.stringify({ status: "failed", error_message: String(e).slice(0, 700) }) });
              throw e;
            }
          }
        }
      }
    }
    await db("job_hunter_runs?id=eq." + run.id, { method: "PATCH", body: JSON.stringify({
      status: "completed", finished_at: new Date().toISOString(), sources_checked: checked,
      opportunities_found: found, companies_added: saved, emails_sent: sent
    }) });
    console.log(JSON.stringify({ mode: dryRun ? "DRY_RUN" : "LIVE", sourcesChecked: checked, publicBusinessEmailsFound: found, recordsSaved: saved, emailsSent: sent }));
  } catch (e) {
    await db("job_hunter_runs?id=eq." + run.id, { method: "PATCH", body: JSON.stringify({
      status: "failed", finished_at: new Date().toISOString(), sources_checked: checked,
      opportunities_found: found, companies_added: saved, emails_sent: sent, error_message: String(e).slice(0, 900)
    }) }).catch(() => {});
    throw e;
  }
}
main().catch(e => { console.error("JOB HUNTER ERROR:", e.message); process.exitCode = 1; });
