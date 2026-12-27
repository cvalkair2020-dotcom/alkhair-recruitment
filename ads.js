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
 const rawRole=String((job.title_ar||"")+" "+(job.title_en||"")).toLowerCase(); // Match by job title only; descriptions can mention unrelated roles.
 const role=rawRole.replace(/[\u064B-\u065F\u0670]/g,"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه");
 const photos=[
  [/bodybuild|body builder|كمال\s*اجسام/,"https://images.pexels.com/photos/14918312/pexels-photo-14918312.jpeg?auto=compress&cs=tinysrgb&w=1600"],
  [/waiter|waitress|waitresses|نادل|نادله|نادلات|نادلون|نادلين|نادلات الطعام|مقدمات طعام|مقدمة طعام|مقدم طعام|food server|server/,"https://images.pexels.com/photos/29129767/pexels-photo-29129767.jpeg?auto=compress&cs=tinysrgb&w=1600"],
  [/chef|cook|طباخ|طباخه|شيف|طاهي|طاهيه|مساعد مطبخ/,"https://images.pexels.com/photos/24357592/pexels-photo-24357592.jpeg?auto=compress&cs=tinysrgb&w=1600"],
  [/reception|استقبال|hotel|فندق|hospitality/,"https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=85"],
  [/warehouse|picker|order\s*picker|warehouse\s*picker|عامل تجهيز طلبات|تجهيز طلبات|مخازن|مستودع|سوبرماركت/,"https://logistics.ru/sites/default/files/2026-03/egrocery-darkstore-order-picking-online-grocery-russia.jpg"],
  [/driver|سائق|taxi|تاكسي|delivery|توصيل/,"https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1200&q=85"],
  [/technician|فني|تقني|electric|كهرب|mechanic|ميكانيك|maintenance|صيانة/,"https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=1200&q=85"],
  [/clean|نظافة|housekeep|عامل تنظيف/,"https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1200&q=85"],
  [/hair|حلاق|تجميل|beauty|massage|مساج|صالون/,"https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1200&q=85"],
  [/security|حراسة|أمن/,"https://images.unsplash.com/photo-1517502474097-f9b5e9e9e5a4?auto=format&fit=crop&w=1200&q=85"],
  [/nurse|doctor|طبيب|ممرض|ممرضة|medical/,"https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=1200&q=85"]
 ];
 const photo=(photos.find(([pattern])=>pattern.test(role))||[])[1]||"https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1200&q=85";
 return {photo,title:title||tr("فرصة عمل","Job opportunity"),country:country||"",salary:salary||tr("راتب حسب العرض","Salary as advertised"),vacancies:String(job.vacancies??1),details:details};
}
async function renderPublicAds(){
 const jobsRoot=document.getElementById("jobs");if(!jobsRoot)return;
 if(window.__wathefniAdRotationTimer){clearInterval(window.__wathefniAdRotationTimer);window.__wathefniAdRotationTimer=null;}
 let section=document.getElementById("publicAds");
 if(!section){section=document.createElement("section");section.id="publicAds";section.style.cssText="display:block;width:100%;max-width:100%;margin:0;padding:0;background:#0b2344;overflow:hidden";section.innerHTML='<div id="publicAdsList" style="width:100%;display:block"></div>';const hero=document.querySelector("main#home .hero");if(hero)hero.insertAdjacentElement("afterend",section);else jobsRoot.insertAdjacentElement("beforebegin",section);}
 const list=section.querySelector("#publicAdsList"),now=new Date().toISOString();
 const [adResult,jobResult]=await Promise.all([
  db.from("advertisements").select("id,title,advertiser,image_url,target_url").eq("status","active").lte("starts_at",now).gte("ends_at",now).order("created_at",{ascending:false}),
  db.from("jobs").select("id,title_ar,title_en,country_ar,country_en,salary_ar,salary_en,details_ar,details_en,vacancies").eq("is_active",true).order("created_at",{ascending:false})
 ]);
 const activeAds=(adResult.data||[]).filter(ad=>!(/technician|technical supervisor|فني|تقني/i.test(String(ad.title||""))&&/uae|united arab emirates|الإمارات|wathefni/i.test(String(ad.title||"")+" "+String(ad.advertiser||""))));
 const activeJobs=jobResult.data||[];
 if(!activeAds.length&&!activeJobs.length){section.remove();return;}
 list.replaceChildren();const slides=[];
 activeJobs.forEach(job=>{const p=jobPoster(job),link=document.createElement("a");link.href="#jobs";link.style.cssText="display:none;position:relative;width:100%;height:clamp(300px,32.5vw,520px);min-height:300px;line-height:normal;text-decoration:none;overflow:hidden;background:#102c4e;color:#fff";link.setAttribute("aria-label",p.title);const img=document.createElement("img");img.src=p.photo;img.alt=p.title;img.loading="lazy";img.style.cssText="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center";const shade=document.createElement("div");shade.style.cssText="position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,20,40,.94) 0%,rgba(5,20,40,.78) 43%,rgba(5,20,40,.12) 100%)";const panel=document.createElement("div");panel.dir=ar()?"rtl":"ltr";panel.style.cssText="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:clamp(22px,5vw,76px);gap:12px;text-align:start;max-width:900px";const pill=document.createElement("span");pill.textContent=tr("فرصة وظيفية متاحة الآن","NOW HIRING");pill.style.cssText="display:inline-block;background:#efc66d;color:#102c4e;border-radius:30px;padding:9px 18px;font-size:clamp(12px,1.4vw,18px);font-weight:800";const h=document.createElement("div");h.textContent=p.title;h.style.cssText="font-size:clamp(27px,4.3vw,62px);font-weight:900;line-height:1.2;text-shadow:0 2px 12px #000";const meta=document.createElement("div");meta.textContent=p.country+"  •  "+p.salary;meta.style.cssText="font-size:clamp(16px,2vw,27px);font-weight:800;color:#f5d58f";const count=document.createElement("div");count.textContent=p.vacancies+" "+tr("شاغر","vacancies");count.style.cssText="font-size:clamp(14px,1.5vw,20px);font-weight:700";const desc=document.createElement("div");desc.textContent=p.details;desc.style.cssText="font-size:clamp(13px,1.4vw,19px);line-height:1.5;max-width:720px;color:#f1f5fa";const cta=document.createElement("span");cta.textContent=tr("قدّم الآن عبر منصة وظفني","APPLY NOW ON WATHEFNI");cta.style.cssText="margin-top:8px;background:#efc66d;color:#102c4e;border-radius:8px;padding:13px 22px;font-weight:900;font-size:clamp(13px,1.5vw,19px)";panel.append(pill,h,meta,count,desc,cta);link.append(img,shade,panel);list.append(link);slides.push(link);});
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
