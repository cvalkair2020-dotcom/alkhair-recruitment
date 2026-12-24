import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";


// A page-wide singleton prevents duplicate admin panels if this module is included more than once.
if(!window.__WAZZIFNI_ADS_MODULE_BOOTED){
 window.__WAZZIFNI_ADS_MODULE_BOOTED=true;
const db=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
const ar=()=>document.documentElement.lang!=="en";
const tr=(a,e)=>ar()?a:e;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const validHttps=value=>{try{return new URL(value).protocol==="https:"}catch{return false}};

function jobPoster(job){
 const rtl=ar(), title=rtl?job.title_ar:job.title_en, country=rtl?job.country_ar:job.country_en, salary=rtl?job.salary_ar:job.salary_en, details=(rtl?job.details_ar:job.details_en)||tr("فرصة مهنية جديدة","A new career opportunity");
 const safe=v=>String(v??"").replace(/\s+/g," ").trim().slice(0,160).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
 const x=rtl?"1450":"150", anchor=rtl?"end":"start", dir=rtl?"rtl":"ltr", bx=rtl?"1050":"150", cx=rtl?"1250":"350";
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="520" viewBox="0 0 1600 520"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0b2344"/><stop offset=".55" stop-color="#174d83"/><stop offset="1" stop-color="#2879ad"/></linearGradient><linearGradient id="gold"><stop stop-color="#f3d48c"/><stop offset="1" stop-color="#d9a83f"/></linearGradient></defs><rect width="1600" height="520" fill="url(#g)"/><circle cx="130" cy="70" r="250" fill="#fff" opacity=".05"/><circle cx="1490" cy="520" r="370" fill="#fff" opacity=".06"/><path d="M0 430 Q380 300 760 450 T1600 340 V520 H0Z" fill="#fff" opacity=".05"/><rect x="'+bx+'" y="55" width="400" height="48" rx="24" fill="url(#gold)"/><text x="'+cx+'" y="87" text-anchor="middle" font-family="Tahoma,Arial" font-size="23" font-weight="700" fill="#102c4e">'+safe(tr("فرصة وظيفية متاحة الآن","NOW HIRING"))+'</text><text x="'+x+'" y="205" text-anchor="'+anchor+'" direction="'+dir+'" unicode-bidi="plaintext" font-family="Tahoma,Arial" font-size="58" font-weight="800" fill="#fff">'+safe(title||tr("فرصة عمل","Job opportunity"))+'</text><text x="'+x+'" y="268" text-anchor="'+anchor+'" direction="'+dir+'" font-family="Tahoma,Arial" font-size="29" fill="#dbe9f7">'+safe(country||"")+'</text><text x="'+x+'" y="330" text-anchor="'+anchor+'" direction="'+dir+'" font-family="Tahoma,Arial" font-size="27" font-weight="700" fill="#f2cf7e">'+safe(salary||tr("راتب حسب العرض","Salary as advertised"))+'  •  '+safe(String(job.vacancies??1)+" "+tr("شاغر","vacancies"))+'</text><text x="'+x+'" y="385" text-anchor="'+anchor+'" direction="'+dir+'" font-family="Tahoma,Arial" font-size="21" fill="#e6eef8">'+safe(details)+'</text><rect x="'+bx+'" y="430" width="400" height="58" rx="13" fill="#f0c66c"/><text x="'+cx+'" y="467" text-anchor="middle" font-family="Tahoma,Arial" font-size="22" font-weight="800" fill="#102c4e">'+safe(tr("قدّم الآن عبر منصة وظفني","APPLY NOW ON WATHEFNI"))+'</text><text x="'+x+'" y="490" text-anchor="'+anchor+'" font-family="Tahoma,Arial" font-size="18" font-weight="700" fill="#fff">WATHEFNI</text></svg>';
 return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
}
async function renderPublicAds(){
 const jobsRoot=document.getElementById("jobs");if(!jobsRoot)return;
 if(window.__wathefniAdRotationTimer){clearInterval(window.__wathefniAdRotationTimer);window.__wathefniAdRotationTimer=null;}
 let section=document.getElementById("publicAds");
 if(!section){section=document.createElement("section");section.id="publicAds";section.style.cssText="width:100vw;max-width:100vw;margin-left:calc(50% - 50vw);padding:0;background:#0b2344;overflow:hidden";section.innerHTML='<div id="publicAdsList" style="width:100%;display:block"></div>';const header=document.querySelector("header");if(header)header.insertAdjacentElement("afterend",section);else jobsRoot.insertAdjacentElement("beforebegin",section);}
 const list=section.querySelector("#publicAdsList"),now=new Date().toISOString();
 const [adResult,jobResult]=await Promise.all([
  db.from("advertisements").select("id,title,advertiser,image_url,target_url").eq("status","active").lte("starts_at",now).gte("ends_at",now).order("created_at",{ascending:false}),
  db.from("jobs").select("id,title_ar,title_en,country_ar,country_en,salary_ar,salary_en,details_ar,details_en,vacancies").eq("is_active",true).order("created_at",{ascending:false})
 ]);
 const activeAds=(adResult.data||[]).filter(ad=>!(/technician|technical supervisor|فني|تقني/i.test(String(ad.title||""))&&/uae|united arab emirates|الإمارات|wathefni/i.test(String(ad.title||"")+" "+String(ad.advertiser||""))));
 const activeJobs=jobResult.data||[];
 if(!activeAds.length&&!activeJobs.length){section.remove();return;}
 list.replaceChildren();const slides=[];
 activeJobs.forEach(job=>{const link=document.createElement("a");link.href="#jobs";link.style.cssText="display:none;width:100%;line-height:0;text-decoration:none;overflow:hidden";link.setAttribute("aria-label",(ar()?job.title_ar:job.title_en)||tr("عرض وظيفي","Job vacancy"));const img=document.createElement("img");img.src=jobPoster(job);img.alt=(ar()?job.title_ar:job.title_en)||tr("إعلان وظيفة","Job advertisement");img.loading="lazy";img.style.cssText="display:block;width:100%;height:auto;max-height:520px;object-fit:cover;object-position:center";link.append(img);list.append(link);slides.push(link);});
 activeAds.forEach(ad=>{if(!validHttps(ad.image_url)||!validHttps(ad.target_url))return;const link=document.createElement("a");link.href=ad.target_url;link.target="_blank";link.rel="noopener noreferrer";link.style.cssText="display:none;width:100%;line-height:0;text-decoration:none;overflow:hidden";const img=document.createElement("img");img.src=ad.image_url;img.alt=ad.title||tr("إعلان","Advertisement");img.loading="lazy";img.style.cssText="display:block;width:100%;height:auto;max-height:520px;object-fit:cover;object-position:center";link.append(img);list.append(link);slides.push(link);});
 if(!slides.length){section.remove();return;}slides[0].style.display="block";
 if(slides.length>1){let current=0;window.__wathefniAdRotationTimer=setInterval(()=>{slides[current].style.display="none";current=(current+1)%slides.length;slides[current].style.display="block";},6000);}
}

let adminAdsRendering=false;
async function renderAdminAds(){
 const root=document.getElementById("adminApp");
 if(!root||!document.getElementById("logoutBtn"))return;
 // Clean up any panels left by earlier duplicate script executions.
 const panels=[...root.querySelectorAll("#adsAdminPanel")];
 panels.slice(1).forEach(panel=>panel.remove());
 if(panels.length||adminAdsRendering||window.__wazzifniAdsAdminRendering)return;
 window.__wazzifniAdsAdminRendering=true;
 adminAdsRendering=true;
 const {data:{user}}=await db.auth.getUser();
 if(user?.app_metadata?.role!=="admin"){adminAdsRendering=false;window.__wazzifniAdsAdminRendering=false;return}
 if(document.querySelector("#adsAdminPanel")){adminAdsRendering=false;window.__wazzifniAdsAdminRendering=false;return}
 const panel=document.createElement("div");panel.id="adsAdminPanel";panel.className="panel";panel.style.marginTop="18px";
 panel.innerHTML=`<h3>${tr("إدارة الإعلانات","Advertisement management")}</h3>
 <p class="hint">${tr("أضف إعلاناً باسم الشركة، وارفع صورته على رابط HTTPS، ثم حدّد مدة النشر. يظهر الإعلان للزوار بعد تفعيله فقط.","Create an ad with an HTTPS image and destination URL. Visitors see it only while it is active and within its scheduled dates.")}</p>
 <form id="adCreateForm" class="fields">
 <div class="field"><label>${tr("عنوان الإعلان","Ad title")}</label><input name="title" required maxlength="120"></div>
 <div class="field"><label>${tr("اسم الشركة / المعلن","Advertiser")}</label><input name="advertiser" required maxlength="120"></div>
 <div class="field full"><label>${tr("رابط صورة الإعلان (HTTPS)","Image URL (HTTPS)")}</label><input name="image_url" type="url" placeholder="https://..." required></div>
 <div class="field full"><label>${tr("رابط الوجهة (HTTPS)","Destination URL (HTTPS)")}</label><input name="target_url" type="url" placeholder="https://..." required></div>
 <div class="field"><label>${tr("بداية العرض","Start date")}</label><input name="starts_at" type="datetime-local" required></div>
 <div class="field"><label>${tr("نهاية العرض","End date")}</label><input name="ends_at" type="datetime-local" required></div>
 <div class="field"><label>${tr("الحالة","Status")}</label><select name="status"><option value="pending">${tr("بانتظار الموافقة","Pending")}</option><option value="active">${tr("منشور","Active")}</option><option value="paused">${tr("موقوف","Paused")}</option></select></div>
 <div class="field full"><button class="btn blue" type="submit">${tr("حفظ الإعلان","Save advertisement")}</button></div></form><p id="adAdminMsg" class="hint" role="status"></p>
 <div id="adsAdminList" style="margin-top:16px"></div>`;
 const anchor=root.querySelector("#wazzifniAnalytics")||root.querySelector(".stats")||root.firstElementChild;
 anchor.insertAdjacentElement("afterend",panel);
 const msg=panel.querySelector("#adAdminMsg"),list=panel.querySelector("#adsAdminList");
 async function load(){
  const {data,error}=await db.from("advertisements").select("*").order("created_at",{ascending:false});
  if(error){list.textContent=error.message;return}
  list.replaceChildren();
  if(!data?.length){list.textContent=tr("لا توجد إعلانات بعد.","No advertisements yet.");return}
  data.forEach(ad=>{
   const item=document.createElement("div");item.style.cssText="padding:12px 0;border-bottom:1px solid #dce5f0;display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap";
   const info=document.createElement("div");const title=document.createElement("strong");title.textContent=ad.title;
   const detail=document.createElement("p");detail.className="hint";detail.textContent=ad.advertiser+" · "+ad.status+" · "+new Date(ad.starts_at).toLocaleDateString()+" — "+new Date(ad.ends_at).toLocaleDateString();
   info.append(title,detail);
   const actions=document.createElement("div");actions.style.cssText="display:flex;gap:7px;flex-wrap:wrap";
   const select=document.createElement("select");
   [["pending",tr("بانتظار الموافقة","Pending")],["active",tr("منشور","Active")],["paused",tr("موقوف","Paused")],["rejected",tr("مرفوض","Rejected")]].forEach(([v,l])=>{const o=document.createElement("option");o.value=v;o.textContent=l;select.append(o)});
   select.value=ad.status;select.onchange=async()=>{select.disabled=true;const {error}=await db.from("advertisements").update({status:select.value}).eq("id",ad.id);if(error){alert(error.message);select.value=ad.status}else{ad.status=select.value;await load()}select.disabled=false};
   const del=document.createElement("button");del.className="btn secondary";del.style.cssText="padding:6px 10px";del.textContent=tr("حذف","Delete");del.onclick=async()=>{if(!confirm(tr("حذف هذا الإعلان نهائياً؟","Permanently delete this ad?")))return;del.disabled=true;const {error}=await db.from("advertisements").delete().eq("id",ad.id);if(error){alert(error.message);del.disabled=false}else load()};
   actions.append(select,del);item.append(info,actions);list.append(item);
  });
 }
 panel.querySelector("#adCreateForm").addEventListener("submit",async e=>{
  e.preventDefault();const f=e.currentTarget,fd=new FormData(f),button=f.querySelector("button[type=submit]");
  const image=String(fd.get("image_url")||""),target=String(fd.get("target_url")||"");
  const start=new Date(String(fd.get("starts_at"))),end=new Date(String(fd.get("ends_at")));
  if(!validHttps(image)||!validHttps(target)){msg.textContent=tr("يجب أن تبدأ روابط الصورة والوجهة بـ HTTPS.","Both image and destination URLs must use HTTPS.");return}
  if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||end<=start){msg.textContent=tr("تاريخ النهاية يجب أن يكون بعد تاريخ البداية.","End date must be later than start date.");return}
  button.disabled=true;
  const {error}=await db.from("advertisements").insert({title:fd.get("title"),advertiser:fd.get("advertiser"),image_url:image,target_url:target,starts_at:start.toISOString(),ends_at:end.toISOString(),status:fd.get("status")});
  if(error)msg.textContent=error.message;else{f.reset();msg.textContent=tr("تم حفظ الإعلان.","Advertisement saved.");await load();await renderPublicAds()}
  button.disabled=false;
 });
 await load();
 adminAdsRendering=false;
 window.__wazzifniAdsAdminRendering=false;
}
renderPublicAds();
const root=document.getElementById("adminApp");
if(root){const observer=new MutationObserver(()=>renderAdminAds());observer.observe(root,{childList:true,subtree:true});renderAdminAds()}
document.getElementById("langBtn")?.addEventListener("click",()=>{setTimeout(()=>{renderPublicAds()},0)});

}
