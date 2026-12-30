import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";
const db=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const root=document.getElementById("adminApp");
const ar=()=>document.documentElement.lang!=="en";
const tr=(a,e)=>ar()?a:e;
let busy=false,requests=[],applications=[],assignments=[];
function mount(){
 const anchor=document.getElementById("clientRequests");
 if(!anchor||document.getElementById("adminShortlistPanel"))return;
 const panel=document.createElement("section");panel.id="adminShortlistPanel";panel.className="panel";panel.style.marginTop="18px";
 panel.innerHTML=`<div class="admin-head"><h3>${tr("ترشيح المترشحين للشركات","Shortlist candidates for companies")}</h3><button type="button" class="btn secondary" id="shortlistRefresh">${tr("تحديث","Refresh")}</button></div>
 <p class="hint">${tr("اختر طلب الشركة ثم حدد المترشحين الذين تسمح لها بمراجعتهم. لا تتم مشاركة الهاتف أو البريد أو جواز السفر.","Choose a company request, then select candidates it may review. Phone, email and passport are never shared.")}</p>
 <div class="field"><label>${tr("طلب الشركة","Company request")}</label><select id="shortlistRequest"><option value="">${tr("جارٍ التحميل...","Loading...")}</option></select></div>
 <p id="shortlistMeta" class="hint"></p><div id="shortlistCandidates" style="max-height:430px;overflow:auto;margin-top:12px"></div>
 <button type="button" class="btn blue" id="shortlistAssign" disabled>${tr("إرسال المختارين إلى الشركة","Send selected candidates")}</button><p id="shortlistMessage" class="hint" role="status"></p>
 <hr style="border:0;border-top:1px solid #dce5f0;margin:18px 0"><h3>${tr("الملفات المرسلة حالياً","Currently shared candidates")}</h3><div id="shortlistCurrent" class="hint">${tr("اختر طلباً لعرض القائمة.","Choose a request to view its shortlist.")}</div>`;
 (anchor.closest(".panel")||anchor.parentElement).insertAdjacentElement("afterend",panel);
 panel.querySelector("#shortlistRefresh").onclick=load;
 panel.querySelector("#shortlistRequest").onchange=renderRequest;
 panel.querySelector("#shortlistAssign").onclick=assignSelected;
 load();
}
async function load(){
 if(busy)return;busy=true;
 const msg=document.getElementById("shortlistMessage");
 try{
  const {data:{user},error:authError}=await db.auth.getUser();if(authError)throw authError;
  if(user?.app_metadata?.role!=="admin"){document.getElementById("adminShortlistPanel")?.remove();return}
  const results=await Promise.all([
   db.from("client_requests").select("id,company_id,job_title,destination_country,workers_count,status,companies(company_name)").order("created_at",{ascending:false}),
   db.from("applications").select("id,full_name,position,experience_years,preferred_country,portrait_path,cv_path").order("created_at",{ascending:false}),
   db.from("request_shortlist_candidates").select("id,request_id,application_id,company_decision,applications(full_name,position)").order("assigned_at",{ascending:false})
  ]);
  for(const x of results)if(x.error)throw x.error;
  [requests,applications,assignments]=results.map(x=>x.data||[]);
  const select=document.getElementById("shortlistRequest"),old=select.value;
  select.innerHTML='<option value="">'+tr("اختر طلباً","Select a request")+'</option>';
  requests.forEach(r=>{const o=document.createElement("option");o.value=r.id;o.textContent=(r.companies?.company_name||tr("شركة","Company"))+" — "+r.job_title+" — "+r.destination_country+" ("+r.workers_count+")";select.append(o)});
  if(requests.some(r=>r.id===old))select.value=old;
  renderRequest();
 }catch(e){if(msg)msg.textContent=tr("تعذر تحميل الترشيحات: ","Could not load shortlist: ")+e.message}
 finally{busy=false}
}
function renderRequest(){
 const id=document.getElementById("shortlistRequest")?.value,r=requests.find(x=>x.id===id);
 const host=document.getElementById("shortlistCandidates"),current=document.getElementById("shortlistCurrent"),meta=document.getElementById("shortlistMeta"),button=document.getElementById("shortlistAssign");
 if(!r){host.textContent=tr("اختر طلب شركة لبدء الترشيح.","Select a company request.");current.textContent=tr("اختر طلباً لعرض القائمة.","Choose a request.");meta.textContent="";button.disabled=true;return}
 const assigned=assignments.filter(x=>x.request_id===id),remaining=Math.max(0,r.workers_count-assigned.length);
 meta.textContent=tr("الشركة: ","Company: ")+(r.companies?.company_name||"")+" · "+tr("المطلوب: ","Requested: ")+r.workers_count+" · "+tr("تم إرسال: ","Shared: ")+assigned.length+" · "+tr("المتبقي: ","Remaining: ")+remaining;
 host.replaceChildren();
 applications.forEach(a=>{
  const exists=assigned.some(x=>x.application_id===a.id),row=document.createElement("label");
  row.style.cssText="display:flex;gap:10px;align-items:center;padding:9px;border-bottom:1px solid #e7edf4;font-weight:normal";
  const cb=document.createElement("input");cb.type="checkbox";cb.value=a.id;cb.disabled=exists||remaining===0;cb.style.width="auto";
  const text=document.createElement("span");text.textContent=a.full_name+" — "+a.position+" · "+tr("الخبرة: ","Experience: ")+(a.experience_years??"—")+" · "+(a.preferred_country||"");
  row.append(cb,text);host.append(row);
 });
 const update=()=>{const n=host.querySelectorAll("input:checked").length;button.disabled=!n||n>remaining;button.textContent=tr("إرسال المختارين إلى الشركة","Send selected candidates")+" ("+n+")"};
 host.querySelectorAll("input").forEach(x=>x.onchange=update);update();
 current.replaceChildren();
 if(!assigned.length){current.textContent=tr("لم يتم إرسال مترشحين لهذا الطلب بعد.","No candidates shared for this request.");return}
 assigned.forEach(a=>{
  const row=document.createElement("div");row.style.cssText="display:flex;justify-content:space-between;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid #e7edf4";
  const label=document.createElement("span");label.textContent=(a.applications?.full_name||"")+" — "+(a.applications?.position||"")+" · "+a.company_decision;
  const revoke=document.createElement("button");revoke.className="btn secondary";revoke.style.cssText="padding:5px 9px;font-size:12px";revoke.textContent=tr("سحب الوصول","Revoke access");
  revoke.onclick=async()=>{if(!confirm(tr("سيُلغى وصول الشركة إلى هذا الملف. متابعة؟","The company will lose access to this file. Continue?")))return;revoke.disabled=true;const {error}=await db.from("request_shortlist_candidates").delete().eq("id",a.id);if(error){alert(error.message);revoke.disabled=false}else await load()};
  row.append(label,revoke);current.append(row);
 });
}
async function assignSelected(){
 const r=requests.find(x=>x.id===document.getElementById("shortlistRequest").value),host=document.getElementById("shortlistCandidates"),msg=document.getElementById("shortlistMessage");
 const ids=[...host.querySelectorAll("input:checked")].map(x=>x.value);if(!r||!ids.length)return;
 if(assignments.filter(x=>x.request_id===r.id).length+ids.length>r.workers_count){msg.textContent=tr("تجاوزت العدد المطلوب.","This exceeds the requested number.");return}
 const button=document.getElementById("shortlistAssign");button.disabled=true;
 const {data:{user}}=await db.auth.getUser();
 const {error}=await db.from("request_shortlist_candidates").insert(ids.map(application_id=>({request_id:r.id,company_id:r.company_id,application_id,assigned_by:user.id})));
 if(error){msg.textContent=tr("تعذر الإرسال: ","Could not share: ")+error.message;button.disabled=false;return}
 msg.textContent=tr("تمت مشاركة الملفات المحدودة مع الشركة.","The limited candidate profiles have been shared with the company.");await load();
}
const observer=new MutationObserver(()=>{if(document.getElementById("logoutBtn"))mount()});
if(root){observer.observe(root,{childList:true,subtree:true});if(document.getElementById("logoutBtn"))mount()}
