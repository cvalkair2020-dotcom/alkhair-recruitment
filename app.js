import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const ready = /^https:\/\/.+\.supabase\.co$/.test(SUPABASE_URL) &&
  SUPABASE_ANON_KEY.length > 30 && !SUPABASE_ANON_KEY.includes("PASTE_");
const adminRoot = document.getElementById("adminApp");
const form = document.getElementById("candidateForm");
const msg = document.getElementById("formMsg");
let lang = "ar";
let supabase = null;
let adminUser = null;

function t(ar,en){return lang==="ar"?ar:en}
function setMsg(ar,en,isError=false){msg.textContent=t(ar,en);msg.style.color=isError?"#b64040":"#16845b"}
function esc(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function normalizeInternationalPhone(value){const raw=String(value||"").trim();if(!raw.startsWith("+")&&!raw.startsWith("00"))return null;let digits=raw.replace(/\D/g,"");if(digits.startsWith("00"))digits=digits.slice(2);if(digits.length<8||digits.length>15||digits.startsWith("0"))return null;return digits;}
function setLanguage(next){
 lang=next;document.documentElement.lang=next;document.documentElement.dir=next==="ar"?"rtl":"ltr";
 document.body.classList.toggle("ltr",next==="en");
 document.querySelectorAll("[data-ar][data-en]").forEach(el=>{el.innerHTML=el.dataset[next]});
 const b=document.getElementById("langBtn");if(b)b.textContent=next==="ar"?"English":"العربية";
}
document.getElementById("langBtn")?.addEventListener("click",()=>setLanguage(lang==="ar"?"en":"ar"));

function showConfigWarning(){
 adminRoot.innerHTML='<div class="notice">'+t("الاتصال بقاعدة البيانات لم يُضبط بعد. لن يتم إرسال أو حفظ أي بيانات في هذه المرحلة.","Database connection is not configured yet. No data will be submitted or stored.")+'</div><p class="hint">'+t("أضف رابط Supabase والمفتاح العام في ملف supabase-config.js بعد إنشاء مشروعك المجاني.","Add your Supabase URL and public key in supabase-config.js after creating your free project.")+'</p>';
}
function fileInput(label,accept,required=false){
 const wrap=document.createElement("div");wrap.className="field";
 const l=document.createElement("label");l.textContent=label;
 const input=document.createElement("input");input.type="file";input.accept=accept;input.required=required;
 wrap.append(l,input);return {wrap,input};
}
function ext(file){const name=file.name||"";const i=name.lastIndexOf(".");return i>=0?name.slice(i+1).toLowerCase():""}
async function uploadFile(folder,kind,file){
 if(!file)return null;
 if(file.size>10*1024*1024)throw new Error(t("حجم كل ملف يجب ألا يتجاوز 10 ميغابايت.","Each file must be 10 MB or smaller."));
 const allowed=["pdf","jpg","jpeg","png","webp"];
 if(!allowed.includes(ext(file)))throw new Error(t("نوع الملف غير مسموح. استخدم PDF أو JPG أو PNG أو WebP.","Unsupported file type. Use PDF, JPG, PNG, or WebP."));
 const path=folder+"/"+kind+"."+ext(file);
 const {error}=await supabase.storage.from("candidate-private").upload(path,file,{upsert:false,contentType:file.type||"application/octet-stream"});
 if(error)throw error;return path;
}
async function loadJobs(){
 const list=document.getElementById("jobsList");if(!list)return;
 list.innerHTML='<div class="empty">'+t("جارٍ تحميل الوظائف...","Loading vacancies...")+'</div>';
 const {data,error}=await supabase.from("jobs").select("id,title_ar,title_en,country_ar,country_en,salary_ar,salary_en,details_ar,details_en,vacancies").eq("is_active",true).order("created_at",{ascending:false});
 if(error){list.innerHTML='<div class="empty">'+t("تعذر تحميل الوظائف. حاول لاحقاً.","Could not load vacancies. Please try again.")+'</div>';return}
 if(!data?.length){list.innerHTML='<div class="empty">'+t("لا توجد عروض منشورة حالياً.","No vacancies published yet.")+'</div>';return}
 list.replaceChildren();
 data.forEach(job=>{
  const card=document.createElement("article");card.className="job";
  const title=document.createElement("h3");title.textContent=lang==="ar"?job.title_ar:job.title_en;
  const meta=document.createElement("div");meta.className="meta";
  [(lang==="ar"?job.country_ar:job.country_en),(lang==="ar"?job.salary_ar:job.salary_en),String(job.vacancies)+" "+t("شاغر","vacancies")].filter(Boolean).forEach(v=>{const tag=document.createElement("span");tag.className="tag";tag.textContent=v;meta.append(tag)});
  const p=document.createElement("p");p.textContent=lang==="ar"?job.details_ar||"":job.details_en||"";
  const btn=document.createElement("button");btn.className="btn blue apply";btn.textContent=t("قدّم الآن","Apply now");btn.onclick=()=>{form.elements.position.value=lang==="ar"?job.title_ar:job.title_en;document.getElementById("apply").scrollIntoView({behavior:"smooth"})};
  card.append(title,meta,p,btn);list.append(card);
 });
}
async function submitApplication(event){
 event.preventDefault();
 if(!ready){setMsg("الاتصال غير مفعّل بعد؛ لم يتم إرسال الطلب.","Connection is not configured; nothing was submitted.",true);return}
 const fd=new FormData(form);const files=form.querySelectorAll('input[type="file"]');
 const cv=files[0]?.files[0],portrait=files[1]?.files[0],full=files[2]?.files[0],passport=files[3]?.files[0];
 if(!cv){setMsg("السيرة الذاتية PDF مطلوبة.","A PDF CV is required.",true);return}
 if(ext(cv)!=="pdf"){setMsg("السيرة الذاتية يجب أن تكون PDF.","CV must be a PDF.",true);return}
 const id=crypto.randomUUID();const paths=[];
 const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent=t("جارٍ إرسال الطلب...","Submitting...");
 try{
  const cvPath=await uploadFile(id,"cv",cv);if(cvPath)paths.push(cvPath);
  const portraitPath=await uploadFile(id,"portrait",portrait);if(portraitPath)paths.push(portraitPath);
  const fullPath=await uploadFile(id,"full-body",full);if(fullPath)paths.push(fullPath);
  const passportPath=await uploadFile(id,"passport",passport);if(passportPath)paths.push(passportPath);
  const payload={id,full_name:fd.get("name"),nationality:fd.get("nationality"),date_of_birth:fd.get("dob")||null,phone:null,email:fd.get("email")||null,position:fd.get("position"),experience_years:fd.get("experience")?Number(fd.get("experience")):null,preferred_country:fd.get("country")||null,notes:fd.get("notes")||null,cv_path:cvPath,portrait_path:portraitPath,full_body_path:fullPath,passport_path:passportPath,status:"submitted"};
  const {error}=await supabase.from("applications").insert(payload);
  if(error)throw error;
  form.reset();setMsg("تم استلام طلبك بنجاح. احتفظ برقم المتابعة: "+id,"Your application was received. Save your tracking ID: "+id);
 }catch(error){
  if(paths.length)await supabase.storage.from("candidate-private").remove(paths).catch(()=>{});
  setMsg("لم نتمكن من إرسال الطلب: "+(error.message||"خطأ غير معروف"),"Submission failed: "+(error.message||"Unknown error"),true);
 }finally{button.disabled=false;button.textContent=t("إرسال طلب الترشح","Submit application")}
}
function adminLoginView(){
 adminRoot.innerHTML=`<form id="adminLogin" class="admin-login"><h3>${t("تسجيل دخول المسؤول","Administrator sign in")}</h3><div class="field"><label>${t("البريد الإلكتروني","Email")}</label><input name="email" type="email" required autocomplete="username"></div><div class="field" style="margin-top:12px"><label>${t("كلمة المرور","Password")}</label><input name="password" type="password" required autocomplete="current-password"></div><button class="btn blue" style="margin-top:14px" type="submit">${t("دخول آمن","Secure sign in")}</button><p id="loginMsg" class="hint" role="status"></p></form>`;
 document.getElementById("adminLogin").addEventListener("submit",async e=>{
  e.preventDefault();const b=e.target.querySelector("button");b.disabled=true;
  const {data,error}=await supabase.auth.signInWithPassword({email:e.target.email.value,password:e.target.password.value});
  if(error){document.getElementById("loginMsg").textContent=error.message;b.disabled=false;return}
  if(data.user?.app_metadata?.role!=="admin"){await supabase.auth.signOut();document.getElementById("loginMsg").textContent=t("هذا الحساب لا يملك صلاحية المسؤول.","This account is not an administrator.");b.disabled=false;return}
  adminUser=data.user;await adminDashboard();
 });
}
const statusLabels={submitted:["وصل حديثاً","Submitted"],reviewing:["قيد المراجعة","Under review"],interview_accepted:["مقبول في المقابلة","Interview accepted"],rejected:["مرفوض","Rejected"],selected:["تم اختياره","Selected"]};
async function signedLink(path){
 const {data,error}=await supabase.storage.from("candidate-private").createSignedUrl(path,90);
 if(error)throw error;return data.signedUrl;
}
async function adminDashboard(){
 const {data:apps,error}=await supabase.from("applications").select("*").order("created_at",{ascending:false});
 if(error){adminRoot.innerHTML='<div class="notice">'+esc(error.message)+'</div>';return}
 const {data:jobs}=await supabase.from("jobs").select("*").order("created_at",{ascending:false});
 const {data:clientRequests}=await supabase.from("client_requests").select("id,job_title,destination_country,workers_count,salary_offer,requirements,status,created_at,companies(company_name,country,contact_name,contact_phone)").order("created_at",{ascending:false});
 const {data:companyOffers,error:companyOffersError}=await supabase.from("company_job_offers").select("id,company_id,title_ar,title_en,country_ar,country_en,salary_ar,salary_en,details_ar,details_en,vacancies,status,created_at,companies(company_name,country)").order("created_at",{ascending:false});
 if(companyOffersError){adminRoot.innerHTML='<div class="notice">'+esc(companyOffersError.message)+'</div>';return}
 adminRoot.innerHTML=`<div class="admin-head"><h3>${t("مرحباً بك في لوحة المسؤول","Welcome to the admin dashboard")}</h3><button id="logoutBtn" class="btn secondary">${t("تسجيل الخروج","Sign out")}</button></div>
 <div class="stats"><div class="stat"><strong>${apps.length}</strong><span>${t("إجمالي الطلبات","Applications")}</span></div><div class="stat"><strong>${apps.filter(a=>a.status==="reviewing").length}</strong><span>${t("قيد المراجعة","Under review")}</span></div><div class="stat"><strong>${apps.filter(a=>a.status==="interview_accepted").length}</strong><span>${t("مقبولون في المقابلة","Interview accepted")}</span></div></div>
 <div class="panel"><h3>${t("إضافة وظيفة جديدة","Publish a vacancy")}</h3><form id="newJob" class="fields">
 <div class="field"><label>المسمى الوظيفي (عربي)</label><input name="title_ar" required></div><div class="field"><label>Job title (English)</label><input name="title_en" required></div>
 <div class="field"><label>الدولة (عربي)</label><input name="country_ar" required></div><div class="field"><label>Country (English)</label><input name="country_en" required></div>
 <div class="field"><label>الراتب (عربي)</label><input name="salary_ar"></div><div class="field"><label>Salary (English)</label><input name="salary_en"></div>
 <div class="field"><label>عدد الشواغر</label><input name="vacancies" type="number" min="1" value="1" required></div>
 <div class="field full"><label>التفاصيل بالعربية</label><textarea name="details_ar"></textarea></div><div class="field full"><label>Details in English</label><textarea name="details_en"></textarea></div>
 <div class="field full"><button class="btn blue" type="submit">${t("نشر الوظيفة","Publish job")}</button></div></form><p id="jobMsg" class="hint"></p></div>
 <div class="panel" style="margin-top:18px"><h3>${t("طلبات المترشحين","Candidate applications")} (${apps.length})</h3><div class="fields" style="margin-bottom:14px"><div class="field"><label>${t("بحث بالاسم أو المهنة أو الهاتف","Search name, position or phone")}</label><input id="appSearch" type="search" placeholder="${t("اكتب كلمة للبحث","Type to search")}"></div><div class="field"><label>${t("تصفية حسب الدولة","Filter by country")}</label><select id="countryFilter"><option value="">${t("كل الدول","All countries")}</option>${[...new Set(apps.map(a=>a.preferred_country).filter(Boolean))].sort().map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join("")}</select></div><div class="field"><label>${t("تصفية حسب الحالة","Filter by status")}</label><select id="statusFilter"><option value="">${t("كل الحالات","All statuses")}</option>${Object.entries(statusLabels).map(([k,v])=>`<option value="${k}">${t(v[0],v[1])}</option>`).join("")}</select></div></div><p id="filterCount" class="hint"></p><div class="table-wrap"><table><thead><tr><th>${t("الاسم","Name")}</th><th>${t("الوظيفة","Position")}</th><th>${t("الهاتف","Phone")}</th><th>${t("الوثائق","Documents")}</th><th>${t("الحالة","Status")}</th><th>${t("الملف","Profile")}</th></tr></thead><tbody id="appRows"></tbody></table></div></div>
 <div class="panel" style="margin-top:18px"><h3>${t("الوظائف المنشورة","Published vacancies")}</h3><div id="adminJobs"></div></div>
 <div class="panel" style="margin-top:18px"><h3>طلبات الشركات / Company requests</h3><div id="clientRequests"></div></div>
 <div class="panel" style="margin-top:18px"><h3>عروض الشركات للمراجعة / Company job offers</h3><div id="companyOffers"></div></div>`;
 document.getElementById("logoutBtn").onclick=async()=>{await supabase.auth.signOut();adminUser=null;adminLoginView()};
 const rows=document.getElementById("appRows");
 const searchInput=document.getElementById("appSearch"),countryFilter=document.getElementById("countryFilter"),statusFilter=document.getElementById("statusFilter"),filterCount=document.getElementById("filterCount");
 function renderApplications(){
  const query=(searchInput.value||"").trim().toLocaleLowerCase();const country=countryFilter.value;const statusValue=statusFilter.value;
  const filtered=apps.filter(a=>{const hay=[a.full_name,a.position,a.phone,a.email,a.preferred_country,a.nationality].join(" ").toLocaleLowerCase();return (!query||hay.includes(query))&&(!country||a.preferred_country===country)&&(!statusValue||a.status===statusValue)});
  rows.replaceChildren();filterCount.textContent=t("عدد النتائج: ","Results: ")+filtered.length+" / "+apps.length;
  filtered.forEach(a=>{
  const tr=document.createElement("tr");
  const name=document.createElement("td");name.textContent=a.full_name;
  const pos=document.createElement("td");pos.textContent=a.position;
  const phone=document.createElement("td");phone.textContent=a.phone||"—";const editPhone=document.createElement("button");editPhone.className="btn secondary";editPhone.style.cssText="padding:4px 8px;margin:2px;font-size:11px";editPhone.textContent=t("تعديل الرقم","Edit phone");editPhone.onclick=async()=>{const entered=prompt(t("أدخل الرقم بالصيغة الدولية مع رمز الدولة، مثال +216 أو +212 أو +213:","Enter the number in international format with country code, e.g. +216, +212, or +213:"),a.phone||"+");if(entered===null)return;const normalized=normalizeInternationalPhone(entered);if(!normalized){alert(t("الرقم غير صحيح. استخدم رمز الدولة ورقماً من 8 إلى 15 رقماً.","Invalid number. Include the country code and 8 to 15 digits."));return}editPhone.disabled=true;const saved="+"+normalized;const {error}=await supabase.from("applications").update({phone:saved,updated_at:new Date().toISOString()}).eq("id",a.id);if(error){alert(error.message)}else{a.phone=saved;renderApplications()}editPhone.disabled=false};phone.append(editPhone);
  const docs=document.createElement("td");
  [["CV",a.cv_path],["Portrait",a.portrait_path],["Full photo",a.full_body_path],["Passport",a.passport_path]].forEach(([label,path])=>{if(!path)return;const link=document.createElement("button");link.className="btn secondary";link.style.cssText="padding:4px 8px;margin:2px;font-size:11px";link.textContent=label;link.onclick=async()=>{try{window.open(await signedLink(path),"_blank","noopener")}catch(err){alert(err.message)}};docs.append(link)});
  const status=document.createElement("td");const select=document.createElement("select");Object.entries(statusLabels).forEach(([key,labels])=>{const op=document.createElement("option");op.value=key;op.textContent=t(labels[0],labels[1]);select.append(op)});select.value=a.status;select.onchange=async()=>{select.disabled=true;const {error}=await supabase.from("applications").update({status:select.value,updated_at:new Date().toISOString()}).eq("id",a.id);if(error){alert(error.message);select.value=a.status}else{a.status=select.value;renderApplications()}select.disabled=false};status.append(select);
  const detailCell=document.createElement("td");const interviewBtn=document.createElement("button");interviewBtn.className="btn secondary";interviewBtn.style.cssText="padding:5px 9px;font-size:12px;margin:2px";interviewBtn.textContent=t("موعد المقابلة","Interview");interviewBtn.onclick=async()=>{const current=a.interview_at?new Date(a.interview_at).toISOString().slice(0,16):"";const when=prompt(t("أدخل الموعد بصيغة YYYY-MM-DDTHH:MM (مثال 2026-12-25T10:30). اتركه فارغاً لإلغاء الموعد:","Enter date/time as YYYY-MM-DDTHH:MM (e.g. 2026-12-25T10:30). Leave blank to clear:"),current);if(when===null)return;let iso=null;if(when.trim()){const d=new Date(when);if(Number.isNaN(d.getTime())){alert(t("صيغة التاريخ غير صحيحة.","Invalid date/time."));return}iso=d.toISOString()}const notes=prompt(t("ملاحظات المقابلة (اختياري):","Interview notes (optional):"),a.interview_notes||"");if(notes===null)return;interviewBtn.disabled=true;const {error}=await supabase.from("applications").update({interview_at:iso,interview_notes:notes.trim()||null,updated_at:new Date().toISOString()}).eq("id",a.id);if(error){alert(error.message)}else{a.interview_at=iso;a.interview_notes=notes.trim()||null;alert(t("تم حفظ موعد المقابلة.","Interview details saved."));renderApplications()}interviewBtn.disabled=false};const dossierBtn=document.createElement("button");dossierBtn.className="btn blue";dossierBtn.style.cssText="padding:5px 9px;font-size:12px;margin:2px";dossierBtn.textContent=t("إنشاء ملف انتداب","Create dossier");dossierBtn.onclick=async()=>{const w=window.open("","_blank");if(!w){alert(t("اسمح بالنوافذ المنبثقة لإنشاء الملف.","Allow pop-ups to create the dossier."));return}w.document.write("<!doctype html><html><meta charset='utf-8'><title>"+t("ملف انتداب داخلي","Internal recruitment dossier")+"</title><body style='font:16px Arial;padding:30px;color:#172338'>"+t("جارٍ تجهيز ملف الانتداب...","Preparing recruitment dossier...")+"</body></html>");try{const docs=[];for(const [label,path] of [[t("السيرة الذاتية","CV"),a.cv_path],[t("الصورة الشخصية","Portrait"),a.portrait_path],[t("الصورة الكاملة","Full-length photo"),a.full_body_path],[t("وثيقة جواز السفر","Passport document"),a.passport_path]])if(path)docs.push([label,await signedLink(path)]);const photo=docs.find(x=>x[0]===t("الصورة الشخصية","Portrait"));const fields=[[t("الاسم الكامل","Full name"),a.full_name],[t("الجنسية","Nationality"),a.nationality],[t("تاريخ الميلاد","Date of birth"),a.date_of_birth],[t("الهاتف","Phone"),a.phone],[t("البريد الإلكتروني","Email"),a.email],[t("المهنة المطلوبة","Target position"),a.position],[t("سنوات الخبرة","Experience (years)"),a.experience_years],[t("الدولة المفضلة","Preferred destination"),a.preferred_country],[t("الحالة","Application status"),t((statusLabels[a.status]||["غير محدد","Unspecified"])[0],(statusLabels[a.status]||["","Unspecified"])[1])],[t("تاريخ التقديم","Application date"),a.created_at?new Date(a.created_at).toLocaleDateString():"—"],[t("ملاحظات المترشح","Candidate notes"),a.notes]];const isAr=lang==="ar";w.document.open();w.document.write("<!doctype html><html lang='"+(isAr?"ar":"en")+"' dir='"+(isAr?"rtl":"ltr")+"'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>"+t("ملف انتداب داخلي","Internal recruitment dossier")+"</title><style>body{font:14px Arial,sans-serif;max-width:900px;margin:28px auto;padding:0 22px;color:#172338;line-height:1.7}.top{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #123b70;padding-bottom:15px}.brand{font-size:22px;font-weight:bold;color:#123b70}.stamp{color:#a33;font-weight:bold;border:1px solid #a33;padding:5px 10px;border-radius:5px}.profile{display:flex;gap:22px;align-items:center;margin:24px 0}.profile img{width:125px;height:145px;object-fit:cover;border-radius:8px;border:1px solid #ddd}.profile h1{color:#123b70;margin:0 0 5px}.meta{color:#65738a}.grid{display:grid;grid-template-columns:1fr 1fr;border:1px solid #dce5f0;border-radius:8px;overflow:hidden}.item{padding:10px 12px;border-bottom:1px solid #dce5f0}.item:nth-child(odd){border-inline-end:1px solid #dce5f0}.key{font-size:11px;color:#65738a;display:block}.value{font-weight:600;overflow-wrap:anywhere}.section{color:#123b70;margin:22px 0 8px}.docs a{display:inline-block;margin:5px;padding:8px 12px;background:#edf3fa;color:#123b70;border-radius:6px;text-decoration:none}.foot{margin-top:28px;padding-top:12px;border-top:1px solid #ddd;color:#7b3440;font-size:12px}.actions{margin:22px 0}button{background:#123b70;color:#fff;border:0;border-radius:7px;padding:11px 18px;font-size:14px}@media print{.actions{display:none}body{margin:0;padding:8mm}.foot{position:static}}@media(max-width:560px){.grid{grid-template-columns:1fr}.item:nth-child(odd){border-inline-end:0}.profile{align-items:flex-start}.profile img{width:90px;height:110px}}</style></head><body><div class='top'><div class='brand'>WAZZIFNI | ALKAIR</div><div class='stamp'>"+t("سري — للاستخدام الداخلي فقط","CONFIDENTIAL — INTERNAL USE ONLY")+"</div></div><div class='profile'>"+(photo?"<img src='"+esc(photo[1])+"' alt='Candidate portrait'>":"")+"<div><h1>"+esc(a.full_name)+"</h1><div class='meta'>"+esc(a.position)+" · "+esc(a.nationality)+"</div><div class='meta'>"+t("رقم الملف: ","File ID: ")+esc(a.id)+"</div></div></div><h2 class='section'>"+t("البيانات المهنية والشخصية","Candidate profile")+"</h2><div class='grid'>"+fields.map(([k,v])=>"<div class='item'><span class='key'>"+esc(k)+"</span><span class='value'>"+esc(v??"—")+"</span></div>").join("")+"</div><h2 class='section'>"+t("الوثائق المرفقة","Attached documents")+"</h2><div class='docs'>"+(docs.length?docs.map(([k,u])=>"<a href='"+esc(u)+"' target='_blank' rel='noopener'>"+esc(k)+"</a>").join(""):t("لا توجد وثائق مرفقة","No documents attached"))+"</div><div class='foot'>"+t("وثيقة سرية تحتوي على بيانات شخصية. لا تُرسل إلى أي شركة أو طرف خارجي دون موافقة صريحة من الإدارة وصاحب البيانات.","Confidential document containing personal data. Do not share with any company or external party without explicit approval from management and the data subject.")+"</div><div class='actions'><button onclick='window.print()'>"+t("طباعة / حفظ بصيغة PDF","Print / Save as PDF")+"</button></div></body></html>");w.document.close()}catch(err){w.document.body.textContent=t("تعذر إنشاء الملف: ","Could not create dossier: ")+err.message}};detailCell.append(dossierBtn);const detailBtn=document.createElement("button");detailBtn.className="btn secondary";detailBtn.style.cssText="padding:5px 9px;font-size:12px";detailBtn.textContent=t("الملف الكامل","Full profile");detailBtn.onclick=async()=>{const w=window.open("","_blank");if(!w){alert(t("اسمح بالنوافذ المنبثقة لعرض الملف.","Allow pop-ups to view the profile."));return}w.document.write("<p style='font-family:Arial;padding:24px'>"+t("جارٍ تحميل الملف...","Loading profile...")+"</p>");try{const fields=[[t("الاسم الكامل","Full name"),a.full_name],[t("الجنسية","Nationality"),a.nationality],[t("تاريخ الميلاد","Date of birth"),a.date_of_birth],[t("الهاتف","Phone"),a.phone],[t("البريد الإلكتروني","Email"),a.email],[t("المهنة","Position"),a.position],[t("سنوات الخبرة","Experience (years)"),a.experience_years],[t("الدولة المفضلة","Preferred country"),a.preferred_country],[t("ملاحظات","Notes"),a.notes],[t("موعد المقابلة","Interview date"),a.interview_at?new Date(a.interview_at).toLocaleString():"—"],[t("ملاحظات المقابلة","Interview notes"),a.interview_notes],[t("الحالة","Status"),t((statusLabels[a.status]||["",""])[0],(statusLabels[a.status]||["",""])[1])],[t("تاريخ التقديم","Submitted"),a.created_at?new Date(a.created_at).toLocaleString():""]];const links=[];for(const [label,path] of [["CV",a.cv_path],["Portrait",a.portrait_path],["Full photo",a.full_body_path],["Passport",a.passport_path]])if(path)links.push([label,await signedLink(path)]);w.document.open();w.document.write("<!doctype html><html><head><meta charset='utf-8'><title>"+t("ملف المترشح","Candidate profile")+"</title><style>body{font:15px Arial,sans-serif;max-width:850px;margin:35px auto;padding:0 18px;color:#172338}h1{color:#123b70}table{width:100%;border-collapse:collapse}td{padding:10px;border-bottom:1px solid #ddd}td:first-child{font-weight:bold;width:35%}.actions{margin:20px 0}button{padding:10px 18px;background:#123b70;color:white;border:0;border-radius:6px}a{margin:8px}@media print{.actions{display:none}body{margin:0}}</style></head><body><h1>"+t("ملف المترشح","Candidate profile")+"</h1><p>"+t("رقم الملف: ","File ID: ")+esc(a.id)+"</p><table>"+fields.map(([k,v])=>"<tr><td>"+esc(k)+"</td><td>"+esc(v??"—")+"</td></tr>").join("")+"</table><h2>"+t("الوثائق","Documents")+"</h2>"+(links.length?links.map(([k,u])=>"<p><a href='"+esc(u)+"' target='_blank'>"+esc(k)+"</a></p>").join(""):"<p>"+t("لا توجد وثائق مرفقة","No documents attached")+"</p>")+"<div class='actions'><button onclick='window.print()'>"+t("طباعة / حفظ PDF","Print / Save PDF")+"</button></div></body></html>");w.document.close()}catch(err){w.document.body.textContent=err.message}};const deleteBtn=document.createElement("button");deleteBtn.className="btn secondary";deleteBtn.style.cssText="padding:5px 9px;font-size:12px;margin:2px;border-color:#b64040;color:#b64040";deleteBtn.textContent=t("حذف المترشح","Delete candidate");deleteBtn.onclick=async()=>{if(!confirm(t("هل أنت متأكد من حذف هذا المترشح وجميع وثائقه نهائياً؟","Are you sure you want to permanently delete this candidate and all attached documents?")))return;deleteBtn.disabled=true;deleteBtn.textContent=t("جارٍ الحذف...","Deleting...");try{const paths=[a.cv_path,a.portrait_path,a.full_body_path,a.passport_path].filter(Boolean);if(paths.length){const {error:storageError}=await supabase.storage.from("candidate-private").remove(paths);if(storageError)throw storageError}const {data:deletedRows,error:deleteError}=await supabase.from("applications").delete().eq("id",a.id).select("id");if(deleteError)throw deleteError;if(!deletedRows||deletedRows.length!==1)throw new Error(t("لم يُحذف أي سجل. تحقق من صلاحية حساب المسؤول وسياسات الحذف في Supabase.","No row was deleted. Check the administrator role and Supabase delete policies."));const index=apps.findIndex(item=>item.id===a.id);if(index>=0)apps.splice(index,1);alert(t("تم حذف المترشح ووثائقه بنجاح.","Candidate and documents deleted successfully."));renderApplications()}catch(error){alert(t("تعذر حذف المترشح: ","Could not delete candidate: ")+error.message);deleteBtn.disabled=false;deleteBtn.textContent=t("حذف المترشح","Delete candidate")}};detailCell.append(deleteBtn);if(a.status==="selected"){const waBtn=document.createElement("button");waBtn.className="btn blue";waBtn.style.cssText="padding:5px 9px;font-size:12px;margin:2px";waBtn.textContent=t("واتساب — المقبول نهائياً","WhatsApp — selected");waBtn.onclick=()=>{const digits=normalizeInternationalPhone(a.phone);if(!digits){alert(t("رقم هذا المترشح غير محفوظ بصيغة دولية صحيحة. حدّث الرقم مع رمز الدولة مثل +216.","This candidate phone is not in a valid international format. Update it with a country code, e.g. +216."));return}const message=t("مرحباً "+a.full_name+"، نهنئك! تم اختيارك نهائياً لوظيفة "+a.position+". يرجى التواصل معنا لتأكيد الخطوات القادمة.","Hello "+a.full_name+", congratulations! You have been selected for the "+a.position+" position. Please contact us to confirm the next steps.");window.open("https://wa.me/"+digits+"?text="+encodeURIComponent(message),"_blank","noopener")};detailCell.append(waBtn)}detailCell.append(interviewBtn,detailBtn);tr.append(name,pos,phone,docs,status,detailCell);rows.append(tr);
  });
 }
 [searchInput,countryFilter,statusFilter].forEach(el=>el.addEventListener("input",renderApplications));
 [countryFilter,statusFilter].forEach(el=>el.addEventListener("change",renderApplications));
 renderApplications();
 const requestRoot=document.getElementById("clientRequests");
 const requestStatuses={received:["تم الاستلام","Received"],under_review:["قيد الدراسة","Under review"],awaiting_details:["ننتظر تفاصيل","Awaiting details"],quoted:["تم إعداد العرض","Quoted"],in_progress:["قيد التنفيذ","In progress"],completed:["مكتمل","Completed"],closed:["مغلق","Closed"]};
 if(clientRequests?.length){
  clientRequests.forEach(r=>{
   const card=document.createElement("article");card.style.cssText="padding:14px 0;border-bottom:1px solid #dce5f0";
   const companyName=r.companies?.company_name||"شركة";
   const title=document.createElement("strong");title.textContent=companyName+" — "+r.job_title;
   const details=document.createElement("p");details.textContent=(r.companies?.country||"")+" · "+r.destination_country+" · "+r.workers_count+" عامل · "+(r.salary_offer||"—");
   const requirements=document.createElement("p");requirements.textContent=r.requirements||"—";
   const status=document.createElement("select");Object.entries(requestStatuses).forEach(([key,label])=>{const o=document.createElement("option");o.value=key;o.textContent=t(label[0],label[1]);status.append(o)});status.value=r.status;
   status.onchange=async()=>{status.disabled=true;const {error}=await supabase.from("client_requests").update({status:status.value,updated_at:new Date().toISOString()}).eq("id",r.id);if(error){alert(error.message);status.value=r.status}else{r.status=status.value}status.disabled=false};
   card.append(title,details,requirements,status);requestRoot.append(card);
  });
 }else{requestRoot.textContent="لا توجد طلبات شركات حالياً / No company requests yet.";}
 const offerRoot=document.getElementById("companyOffers");
 const offerLabels={pending:["بانتظار المراجعة","Pending review"],preparing:["قيد الإعداد","Preparing"],published:["تم النشر","Published"],rejected:["مرفوض","Rejected"]};
 if(companyOffers?.length){
  companyOffers.forEach(o=>{
   const card=document.createElement("article");card.style.cssText="padding:14px 0;border-bottom:1px solid #dce5f0";
   const companyName=o.companies?.company_name||"شركة";
   const title=document.createElement("strong");title.textContent=companyName+" — "+o.title_ar+" / "+o.title_en;
   const details=document.createElement("p");details.textContent=o.country_ar+" / "+o.country_en+" · "+o.vacancies+" شاغر · "+(o.salary_ar||o.salary_en||"—");
   const description=document.createElement("p");description.textContent=o.details_ar||o.details_en||"—";
   const status=document.createElement("select");
   Object.entries(offerLabels).forEach(([key,label])=>{const option=document.createElement("option");option.value=key;option.textContent=t(label[0],label[1]);status.append(option)});
   status.value=o.status;
   status.onchange=async()=>{
    const next=status.value;status.disabled=true;
    if(next==="published"&&o.status!=="published"){
     const {error:publishError}=await supabase.from("jobs").insert({title_ar:o.title_ar,title_en:o.title_en,country_ar:o.country_ar,country_en:o.country_en,salary_ar:o.salary_ar,salary_en:o.salary_en,details_ar:o.details_ar,details_en:o.details_en,vacancies:o.vacancies,is_active:true});
     if(publishError){alert(publishError.message);status.value=o.status;status.disabled=false;return}
    }
    const {error:updateError}=await supabase.from("company_job_offers").update({status:next,updated_at:new Date().toISOString()}).eq("id",o.id);
    if(updateError){alert(updateError.message);status.value=o.status}
    else{o.status=next;await loadJobs()}
    status.disabled=false;
   };
   card.append(title,details,description,status);offerRoot.append(card);
  });
 }else{offerRoot.textContent="لا توجد عروض شركات للمراجعة / No company offers yet.";}
 const jobRoot=document.getElementById("adminJobs");
 (jobs||[]).forEach(j=>{const p=document.createElement("p");p.textContent=(j.title_ar||j.title_en)+" — "+(j.is_active?"نشطة":"موقوفة")+" ";const toggle=document.createElement("button");toggle.className="btn secondary";toggle.textContent=j.is_active?t("إيقاف","Deactivate"):t("تفعيل","Activate");toggle.onclick=async()=>{const {error}=await supabase.from("jobs").update({is_active:!j.is_active}).eq("id",j.id);if(error)alert(error.message);else await adminDashboard()};p.append(toggle);jobRoot.append(p)});
 document.getElementById("newJob").addEventListener("submit",async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));d.vacancies=Number(d.vacancies);const {error}=await supabase.from("jobs").insert(d);const m=document.getElementById("jobMsg");m.textContent=error?error.message:t("تم نشر الوظيفة.","Vacancy published.");if(!error){await loadJobs();await adminDashboard()}});
}
async function start(){
 form?.addEventListener("submit",submitApplication);
 if(!ready){showConfigWarning();const list=document.getElementById("jobsList");if(list)list.innerHTML='<div class="empty">'+t("سيتم عرض الوظائف بعد ربط قاعدة البيانات.","Vacancies will appear after the database is connected.")+'</div>';return}
 supabase=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
 await loadJobs();
 adminLoginView();
 const {data:{session}}=await supabase.auth.getSession();
 if(session?.user?.app_metadata?.role==="admin"){adminUser=session.user;await adminDashboard()}
 supabase.auth.onAuthStateChange((_event,session)=>{if(!session){adminUser=null;adminLoginView()}});
}
start().catch(err=>{adminRoot.innerHTML='<div class="notice">'+esc(err.message)+'</div>'});
