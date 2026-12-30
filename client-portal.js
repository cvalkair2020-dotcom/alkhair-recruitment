import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const root = document.getElementById("portal");
const ar = (a,e) => document.documentElement.lang === "ar" ? a : e;
const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const statuses = {
 received:["تم استلام الطلب","Received"],
 under_review:["قيد الدراسة","Under review"],
 awaiting_details:["ننتظر تفاصيل إضافية","Awaiting details"],
 quoted:["تم إعداد العرض","Quotation prepared"],
 in_progress:["قيد التنفيذ","In progress"],
 completed:["مكتمل","Completed"],
 closed:["مغلق","Closed"]
};
let session = null;
let company = null;

function message(text,isError=false){
 const el=document.getElementById("message");
 if(el){el.textContent=text;el.style.color=isError?"#b64040":"#16845b";}
}
function authView(){
 root.innerHTML=`<div class="grid">
 <form id="login" class="card"><h2>دخول الشركات</h2>
 <label>البريد الإلكتروني<input name="email" type="email" required autocomplete="username"></label>
 <label>كلمة المرور<input name="password" type="password" required autocomplete="current-password"></label>
 <button class="primary">دخول</button><p id="loginMessage" class="hint"></p></form>
 <form id="signup" class="card"><h2>إنشاء حساب شركة</h2>
 <label>اسم الشركة<input name="company_name" required maxlength="140"></label>
 <label>الدولة<input name="country" required maxlength="80"></label>
 <label>اسم المسؤول<input name="contact_name" required maxlength="120"></label>
 <label>هاتف التواصل<input name="contact_phone" type="tel" required maxlength="24"></label>
 <label>البريد الإلكتروني<input name="email" type="email" required autocomplete="email"></label>
 <label>كلمة المرور<input name="password" type="password" minlength="8" required autocomplete="new-password"></label>
 <button class="primary">إنشاء الحساب</button><p id="signupMessage" class="hint"></p></form></div>
 <p class="privacy">بوابة الشركات مخصصة لطلبات التوظيف والتواصل مع Alkair فقط. لا تتيح الاطلاع على أسماء المترشحين أو ملفاتهم أو وثائقهم أو حالات ترشحهم.</p>
 <p id="message" role="status"></p>`;
 document.getElementById("login").onsubmit=async e=>{
  e.preventDefault();const f=e.currentTarget;const b=f.querySelector("button");b.disabled=true;
  const {data,error}=await supabase.auth.signInWithPassword({email:f.email.value,password:f.password.value});
  b.disabled=false;const m=document.getElementById("loginMessage");
  if(error){m.textContent=error.message;return}
  session=data.session;await loadPortal();
 };
 document.getElementById("signup").onsubmit=async e=>{
  e.preventDefault();const f=e.currentTarget;const b=f.querySelector("button");b.disabled=true;
  const details={company_name:f.company_name.value.trim(),country:f.country.value.trim(),contact_name:f.contact_name.value.trim(),contact_phone:f.contact_phone.value.trim()};
  const {data,error}=await supabase.auth.signUp({email:f.email.value,password:f.password.value,options:{data:details}});
  b.disabled=false;const m=document.getElementById("signupMessage");
  if(error){m.textContent=error.message;return}
  if(data.session){session=data.session;await ensureCompany(details);await loadPortal();}
  else{m.textContent="تم إنشاء الحساب. تحقق من بريدك الإلكتروني لتفعيل الحساب، ثم سجّل الدخول.";}
 };
}
async function ensureCompany(details){
 const {data:existing,error:readError}=await supabase.from("companies").select("*").maybeSingle();
 if(readError)throw readError;
 if(existing){company=existing;return existing;}
 const d=details||session.user.user_metadata||{};
 if(!d.company_name||!d.country||!d.contact_name||!d.contact_phone){
  throw new Error("أكمل بيانات الشركة عبر إنشاء الحساب من جديد أو تواصل مع Alkair لإتمام التسجيل.");
 }
 const {data,error}=await supabase.from("companies").insert({
  user_id:session.user.id,company_name:d.company_name,country:d.country,
  contact_name:d.contact_name,contact_phone:d.contact_phone
 }).select("*").single();
 if(error)throw error;company=data;return data;
}
async function loadPortal(){
 try{
  const {data:{user}}=await supabase.auth.getUser();if(!user){authView();return}
  session={user};await ensureCompany();
  const {data:requests,error}=await supabase.from("client_requests")
   .select("id,job_title,destination_country,workers_count,salary_offer,status,created_at")
   .eq("company_id",company.id).order("created_at",{ascending:false});
  if(error)throw error;
  const {data:offers,error:offersError}=await supabase.from("company_job_offers").select("id,title_ar,title_en,country_ar,country_en,salary_ar,salary_en,vacancies,status,created_at").eq("company_id",company.id).order("created_at",{ascending:false});
  if(offersError)throw offersError;
  const offerStatus={pending:"بانتظار مراجعة Alkair",preparing:"قيد الإعداد",published:"تم نشر العرض",rejected:"مرفوض"};
  root.innerHTML=`<div class="top"><div><h2>${esc(company.company_name)}</h2><p>${esc(company.country)} · ${company.status==="approved"?"حساب مفعل":"الحساب قيد مراجعة بيانات الشركة"}</p></div><button id="logout" class="secondary">تسجيل الخروج</button></div>
  <div class="privacy">هذه المساحة تعرض طلبات شركتك وعروضها فقط. لا تحتوي على بيانات المترشحين ولا تتيح الوصول إلى ملفاتهم أو وثائقهم.</div>
  <section class="card" id="companyShortlist"><h2>المترشحون المختارون من Alkair</h2><p id="companyShortlistSummary" class="hint">ستظهر هنا الملفات التي تختار Alkair مشاركتها مع شركتك.</p><div id="companyShortlistList"></div></section>
  ${company.status==="approved"?`<form id="companyOffer" class="card"><h2>إرسال عرض عمل للنشر على المنصة</h2><div class="grid">
  <label>المسمى الوظيفي بالعربية<input name="title_ar" required maxlength="140"></label><label>Job title in English<input name="title_en" required maxlength="140"></label>
  <label>بلد العمل بالعربية<input name="country_ar" required maxlength="80"></label><label>Country in English<input name="country_en" required maxlength="80"></label>
  <label>الراتب بالعربية<input name="salary_ar" maxlength="100"></label><label>Salary in English<input name="salary_en" maxlength="100"></label>
  <label>عدد الشواغر<input name="vacancies" type="number" min="1" max="500" value="1" required></label></div>
  <label>التفاصيل والشروط بالعربية<textarea name="details_ar" maxlength="4000"></textarea></label><label>Job details and requirements<textarea name="details_en" maxlength="4000"></textarea></label>
  <button class="primary">إرسال العرض إلى Alkair للمراجعة</button><p id="offerMessage" role="status"></p></form>`:`<div class="card"><h2>إرسال عروض العمل</h2><p>ستتمكن من إرسال عروض العمل بعد تفعيل حساب شركتك من طرف Alkair.</p></div>`}
  <section class="card"><h2>عروض شركتك</h2>${offers?.length?offers.map(o=>`<article class="request"><strong>${esc(o.title_ar)} / ${esc(o.title_en)}</strong><p>${esc(o.country_ar)} · ${o.vacancies} شاغر · ${esc(o.salary_ar||"")}</p><p>الحالة: ${esc(offerStatus[o.status]||o.status)}</p><small>${new Date(o.created_at).toLocaleDateString()}</small></article>`).join(""):"<p>لا توجد عروض بعد.</p>"}</section>
  <form id="request" class="card"><h2>إرسال طلب عمال جديد</h2><div class="grid">
  <label>المهنة المطلوبة<input name="job_title" required maxlength="140" placeholder="مثال: نادل / سائق"></label>
  <label>بلد العمل<input name="destination_country" required maxlength="80"></label>
  <label>عدد العمال<input name="workers_count" type="number" min="1" max="500" required></label>
  <label>الراتب المقترح<input name="salary_offer" maxlength="100"></label>
  </div><label>الشروط والتفاصيل<textarea name="requirements" maxlength="4000"></textarea></label>
  <button class="primary">إرسال الطلب إلى Alkair</button><p id="message" role="status"></p></form>
  <section class="card"><h2>طلبات شركتك</h2>${requests?.length?requests.map(r=>`<article class="request"><strong>${esc(r.job_title)}</strong><p>${esc(r.destination_country)} · ${r.workers_count} عامل</p><p>الحالة: ${esc((statuses[r.status]||["قيد المعالجة","Processing"])[0])}</p><small>${new Date(r.created_at).toLocaleDateString()}</small></article>`).join(""):"<p>لا توجد طلبات بعد.</p>"}</section>`;
  await loadCompanyShortlist();
  const offerForm=document.getElementById("companyOffer");
  if(offerForm)offerForm.onsubmit=async e=>{
   e.preventDefault();const f=e.currentTarget;const b=f.querySelector("button");b.disabled=true;
   const payload={company_id:company.id,title_ar:f.title_ar.value.trim(),title_en:f.title_en.value.trim(),country_ar:f.country_ar.value.trim(),country_en:f.country_en.value.trim(),salary_ar:f.salary_ar.value.trim()||null,salary_en:f.salary_en.value.trim()||null,vacancies:Number(f.vacancies.value),details_ar:f.details_ar.value.trim()||null,details_en:f.details_en.value.trim()||null,status:"pending"};
   const {error}=await supabase.from("company_job_offers").insert(payload);
   b.disabled=false;const m=document.getElementById("offerMessage");if(error){m.textContent=error.message;m.style.color="#b64040";return}
   await loadPortal();
  };
  document.getElementById("logout").onclick=async()=>{await supabase.auth.signOut();session=null;company=null;authView()};
  document.getElementById("request").onsubmit=async e=>{
   e.preventDefault();const f=e.currentTarget;const b=f.querySelector("button");b.disabled=true;
   const {error}=await supabase.from("client_requests").insert({company_id:company.id,job_title:f.job_title.value.trim(),destination_country:f.destination_country.value.trim(),workers_count:Number(f.workers_count.value),salary_offer:f.salary_offer.value.trim()||null,requirements:f.requirements.value.trim()||null});
   b.disabled=false;if(error){message(error.message,true);return}
   await loadPortal();
  };
 }catch(error){root.innerHTML='<div class="card error">'+esc(error.message)+'</div><button id="retry" class="primary">إعادة المحاولة</button>';document.getElementById("retry").onclick=loadPortal;}
}
async function loadCompanyShortlist() {
  const host=document.getElementById("companyShortlistList");
  const summary=document.getElementById("companyShortlistSummary");
  if(!host||!summary)return;
  const {data,error}=await supabase.rpc("company_get_my_shortlist");
  host.replaceChildren();
  if(error){
    summary.textContent="ميزة الملفات المختارة تنتظر تفعيل تحديث قاعدة البيانات من الإدارة.";
    host.textContent=error.message;
    return;
  }
  if(!data?.length){
    summary.textContent="ستظهر هنا الملفات التي تختار Alkair مشاركتها مع شركتك.";
    host.textContent="لم يتم ترشيح مترشحين لشركتك بعد.";
    return;
  }
  summary.textContent="هذه الملفات اختارت Alkair مشاركتها مع شركتك فقط.";
  for(const candidate of data){
    const card=document.createElement("article");card.className="request";
    const name=document.createElement("strong");name.textContent=candidate.full_name+" — "+candidate.position;
    const meta=document.createElement("p");meta.textContent="الخبرة: "+(candidate.experience_years??"غير محددة")+" سنة · الطلب: "+candidate.request_job_title+" · "+candidate.request_country;
    card.append(name,meta);
    if(candidate.portrait_path){
      const img=document.createElement("img");img.alt="Candidate portrait";img.loading="lazy";
      img.style.cssText="width:110px;height:125px;object-fit:cover;border-radius:9px;margin:8px 0";
      const {data:signed,error:imageError}=await supabase.storage.from("candidate-private").createSignedUrl(candidate.portrait_path,120);
      if(!imageError)img.src=signed.signedUrl;
      card.append(img);
    }
    if(candidate.cv_path){
      const cv=document.createElement("button");cv.className="secondary";cv.textContent="عرض السيرة الذاتية";
      cv.onclick=async()=>{cv.disabled=true;const {data:signed,error:cvError}=await supabase.storage.from("candidate-private").createSignedUrl(candidate.cv_path,120);cv.disabled=false;if(cvError){alert(cvError.message);return}window.open(signed.signedUrl,"_blank","noopener")};
      card.append(cv);
    }
    const decision=document.createElement("select");decision.style.maxWidth="260px";
    [["pending","قيد المراجعة"],["interview","طلب مقابلة"],["accepted","موافقة مبدئية"],["rejected","غير مناسب"]].forEach(([value,label])=>{const o=document.createElement("option");o.value=value;o.textContent=label;decision.append(o)});
    decision.value=candidate.company_decision;
    const note=document.createElement("textarea");note.maxLength=1000;note.placeholder="ملاحظة للشركة / Alkair (اختياري)";note.value=candidate.company_note||"";note.style.marginTop="8px";
    const save=document.createElement("button");save.className="primary";save.textContent="حفظ رأي الشركة";
    save.onclick=async()=>{save.disabled=true;const {error:saveError}=await supabase.rpc("company_update_shortlist_decision",{p_assignment_id:candidate.assignment_id,p_decision:decision.value,p_note:note.value});save.disabled=false;if(saveError){alert(saveError.message);return}save.textContent="تم الحفظ"};
    card.append(document.createElement("br"),decision,note,save);host.append(card);
  }
}
async function start(){
 const {data:{session:current}}=await supabase.auth.getSession();
 if(current){session=current;await loadPortal()}else authView();
 supabase.auth.onAuthStateChange((_event,next)=>{if(!next){session=null;company=null;authView()}});
}
start().catch(e=>{root.textContent=e.message});
