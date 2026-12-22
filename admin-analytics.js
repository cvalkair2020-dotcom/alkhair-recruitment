import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";
const db=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const root=document.getElementById("adminApp");
const ar=()=>document.documentElement.lang!=="en";
const tr=(a,e)=>ar()?a:e;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function count(table,filters=[]){
 let q=db.from(table).select("id",{count:"exact",head:true});
 for(const [col,op,val] of filters)q=q[op](col,val);
 const {count,error}=await q;if(error)throw error;return count||0;
}
async function render(){
 const admin=document.getElementById("adminApp");
 if(!admin||!document.getElementById("logoutBtn"))return;
 const {data:{user}}=await db.auth.getUser();
 if(user?.app_metadata?.role!=="admin")return;
 let panel=document.getElementById("wazzifniAnalytics");
 if(!panel){
  panel=document.createElement("section");panel.id="wazzifniAnalytics";panel.className="panel";panel.style.marginTop="18px";
  const anchor=admin.querySelector(".stats")||admin.firstElementChild;
  anchor.insertAdjacentElement("afterend",panel);
 }
 panel.innerHTML='<div class="admin-head"><h3>'+tr("لوحة الإحصائيات","Analytics dashboard")+'</h3><button type="button" class="btn secondary" id="refreshAnalytics">'+tr("تحديث","Refresh")+'</button></div><p class="hint">'+tr("ملخص تشغيلي عام — لا يعرض بيانات شخصية للمترشحين.","Operational overview — no personal candidate details shown.")+'</p><div id="analyticsCards" class="stats"><div class="stat">'+tr("جارٍ التحميل...","Loading...")+'</div></div><div id="analyticsError" class="hint" role="status"></div>';
 panel.querySelector("#refreshAnalytics").onclick=load;
 await load();
 async function load(){
  const box=panel.querySelector("#analyticsCards"),err=panel.querySelector("#analyticsError");
  box.innerHTML='<div class="stat">'+tr("جارٍ تحديث الأرقام...","Updating figures...")+'</div>';err.textContent="";
  try{
   const [candidates,reviewing,interviews,selected,companies,requests,completed,jobs]=await Promise.all([
    count("applications"),count("applications",[["status","eq","reviewing"]]),count("applications",[["status","eq","interview_accepted"]]),count("applications",[["status","eq","selected"]]),count("companies"),count("client_requests"),count("client_requests",[["status","eq","completed"]]),count("jobs",[["is_active","eq",true]])
   ]);
   const cards=[
    [tr("إجمالي المترشحين","Total candidates"),candidates],
    [tr("قيد المراجعة","Under review"),reviewing],
    [tr("مقابلات مقبولة","Interview accepted"),interviews],
    [tr("تم اختيارهم","Selected"),selected],
    [tr("الشركات المسجلة","Registered companies"),companies],
    [tr("طلبات الشركات","Company requests"),requests],
    [tr("طلبات مكتملة","Completed requests"),completed],
    [tr("وظائف نشطة","Active vacancies"),jobs]
   ];
   box.innerHTML=cards.map(([label,value])=>'<div class="stat"><strong>'+esc(value)+'</strong><span>'+esc(label)+'</span></div>').join("");
  }catch(e){box.textContent=tr("تعذر تحميل الإحصائيات. تحقق من صلاحيات الجداول.","Could not load analytics. Check table permissions.");err.textContent=e.message;}
 }
}
if(root){
 const observer=new MutationObserver(()=>{if(document.getElementById("logoutBtn")&&!document.getElementById("wazzifniAnalytics"))render()});
 observer.observe(root,{childList:true,subtree:true});
 if(document.getElementById("logoutBtn"))render();
}
