import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";
const db=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const ar=()=>document.documentElement.lang!=="en";
const tr=(a,e)=>ar()?a:e;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let busy=false;
function addPanel(){
 const host=document.getElementById("clientRequests");
 if(!host||document.getElementById("companyJobOffersPanel"))return;
 const panel=document.createElement("section");panel.id="companyJobOffersPanel";panel.className="panel";panel.style.marginTop="18px";
 panel.innerHTML='<div class="admin-head"><h3>'+tr("عروض العمل المرسلة من الشركات","Company-submitted job offers")+'</h3><button class="btn secondary" id="refreshCompanyOffers">'+tr("تحديث","Refresh")+'</button></div><p class="hint" id="companyOffersHint">'+tr("تحميل العروض...","Loading offers...")+'</p><div id="companyOffersList"></div>';
 host.closest(".panel")?.insertAdjacentElement("afterend",panel);
 panel.querySelector("#refreshCompanyOffers").onclick=load;
 load();
}
async function load(){
 if(busy)return;const panel=document.getElementById("companyJobOffersPanel");if(!panel)return;
 busy=true;const hint=panel.querySelector("#companyOffersHint"),list=panel.querySelector("#companyOffersList");
 hint.textContent=tr("جارٍ تحميل العروض...","Loading offers...");
 try{
  const {data:{user}}=await db.auth.getUser();
  if(user?.app_metadata?.role!=="admin"){panel.remove();return}
  const {data,error}=await db.from("company_job_offers").select("id,title_ar,title_en,country_ar,country_en,salary_ar,salary_en,vacancies,details_ar,details_en,status,created_at,companies(company_name,country)").order("created_at",{ascending:false});
  if(error)throw error;
  hint.textContent=tr("عدد العروض: ","Offers: ")+data.length;
  list.replaceChildren();
  if(!data.length){list.textContent=tr("لا توجد عروض من الشركات بعد.","No company offers yet.");return}
  data.forEach(o=>{
   const card=document.createElement("article");card.style.cssText="padding:14px 0;border-bottom:1px solid #dce5f0;display:grid;gap:7px";
   const title=document.createElement("strong");title.textContent=(ar()?o.title_ar:o.title_en)+" — "+(o.companies?.company_name||"");
   const detail=document.createElement("p");detail.style.margin="0";detail.textContent=[ar()?o.country_ar:o.country_en,ar()?o.salary_ar:o.salary_en,o.vacancies+" "+tr("شاغر","vacancies"),ar()?o.details_ar:o.details_en].filter(Boolean).join(" · ");
   const status=document.createElement("span");status.className="hint";status.textContent=tr(({pending:"بانتظار المراجعة",preparing:"قيد الإعداد",published:"منشور",rejected:"مرفوض"})[o.status]||o.status,({pending:"Pending review",preparing:"Preparing",published:"Published",rejected:"Rejected"})[o.status]||o.status);
   card.append(title,detail,status);
   const actions=document.createElement("div");actions.style.cssText="display:flex;gap:8px;flex-wrap:wrap";
   if(o.status!=="published"&&o.status!=="rejected"){
    const publish=document.createElement("button");publish.className="btn blue";publish.textContent=tr("تم إعداد العرض — نشره الآن","Offer prepared — publish now");
    publish.onclick=async()=>{if(!confirm(tr("سيظهر العرض مباشرة للزوار في صفحة عروض العمل. هل تريد المتابعة؟","This offer will become public immediately. Continue?")))return;publish.disabled=true;try{const {error}=await db.rpc("wazzifni_publish_company_job_offer",{p_offer_id:o.id});if(error)throw error;await load()}catch(e){alert(e.message);publish.disabled=false}};
    const reject=document.createElement("button");reject.className="btn secondary";reject.textContent=tr("رفض العرض","Reject offer");
    reject.onclick=async()=>{if(!confirm(tr("تأكيد رفض العرض؟","Reject this offer?")))return;reject.disabled=true;const {error}=await db.from("company_job_offers").update({status:"rejected",updated_at:new Date().toISOString()}).eq("id",o.id);if(error){alert(error.message);reject.disabled=false}else load()};
    actions.append(publish,reject);
   }else if(o.published_job_id){const link=document.createElement("a");link.href="#jobs";link.textContent=tr("العرض منشور في الصفحة العامة","Published on public vacancies");link.onclick=()=>document.getElementById("jobs")?.scrollIntoView({behavior:"smooth"});actions.append(link)}
   card.append(actions);list.append(card);
  });
 }catch(e){hint.textContent=tr("تعذر تحميل عروض الشركات: ","Could not load company offers: ")+e.message}
 finally{busy=false}
}
const observer=new MutationObserver(addPanel);
const root=document.getElementById("adminApp");if(root){observer.observe(root,{childList:true,subtree:true});addPanel()}
