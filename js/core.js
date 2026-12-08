/* MID: storage, helpers, the one month selection, tabs, save status and read-only mode */
const CLOUD_ON=!!(window.MID_CLOUD&&MID_CLOUD.url&&MID_CLOUD.anonKey);
// with the server, this browser only keeps a copy (key "-cloud"); the browser-only data stays under KEY
const STORE=CLOUD_ON?KEY+"-cloud":KEY;
/* ---------- storage ---------- */
function load(k){
  try{const s=JSON.parse(localStorage.getItem(k||STORE)); if(s&&typeof s==="object") return s;}catch(e){}
  return null;
}
let state=load()||{};
// defaults and one-time data fixes; also run again after data arrives from the server
function normalizeCore(){
  state.settings=Object.assign({},DEFAULT_SETTINGS,state.settings||{});
  if(CLOUD_ON){ state.sigCleared=1; state.seededIfa=1; state.seededMax=1; }   // the server's data is used as it is
  // "" = never set -> use the built-in images; "none" = removed by the user
  if(!state.sigCleared){ state.settings.sigImg=""; state.settings.stampImg=""; state.sigCleared=1; }
  state.fwd=state.fwd||{}; state.ifa=state.ifa||{};
  // one-time import of IFA data from the IFA booklet docx (Apr 2023 – Oct 2026)
  if(!state.seededIfa){ for(const k in SEED_IFA){ if(!state.ifa[k]) state.ifa[k]=JSON.parse(JSON.stringify(SEED_IFA[k])); } state.seededIfa=1; }
  if(!state.seededMax){ for(const k in SEED_MAX){ const d=state.ifa[k]; if(d&&d.cls) d.cls.forEach((c,i)=>{ if(!c.mx) c.mx=SEED_MAX[k][i]; }); } state.seededMax=1; }
  // v2 rule: ≥4 tablet is typed in, 0 tablet = enrolled − ≥4 (− 1-3), 1-3 is 0.
  // Convert records saved the old way (0 tablet typed in) so every number stays the same.
  for(const k in state.ifa){ const d=state.ifa[k]; if(!d||!d.cls) continue;
    d.cls.forEach(c=>{ if(!("g0" in c)&&!("b0" in c)) return;
      const typed=["g0","g13","b0","b13"].some(f=>c[f]!==""&&c[f]!=null);
      const N=v=>(v===""||v==null||isNaN(+v))?0:+v;
      c.g4=typed? String(N(c.g)-N(c.g0)-N(c.g13)):""; c.b4=typed? String(N(c.b)-N(c.b0)-N(c.b13)):"";
      c.g13=typed&&N(c.g13)?String(N(c.g13)):""; c.b13=typed&&N(c.b13)?String(N(c.b13)):"";
      delete c.g0; delete c.b0; }); }
  state.ui=state.ui||{};
}
normalizeCore();
// read-only: a client while the admin has not switched editing on
let READONLY=false;
function save(){
  try{localStorage.setItem(STORE,JSON.stringify(state));}
  catch(e){ setStatus("err","Could not save in this browser (storage full)"); return false; }
  if(CLOUD_ON){ if(window.Cloud) Cloud.queue(); }
  else setStatus("ok","Saved");
  return true;
}
/* ---------- save status in the top bar ---------- */
function setStatus(kind,text){
  const el=document.getElementById("saveStatus"); if(!el) return;
  el.className="status "+kind; el.textContent=(kind==="ok"?"✓ ":kind==="err"?"✗ ":"")+text;
  clearTimeout(el._t); if(kind==="ok") el._t=setTimeout(()=>{el.textContent="";el.className="status";},2500);
}
// head teacher's signature and the stamp: an uploaded image if there is one, nothing after "Remove",
// otherwise the built-in ones from js/signs.js (a private file that is never put online)
const BUILTIN=(typeof SIGN!=="undefined")?SIGN:{};
const pickImg=(v,def)=>v==="none"?"":(v||def||"");
const sigSrc=()=>pickImg(state.settings.sigImg,BUILTIN.dipen);
const stampSrc=()=>pickImg(state.settings.stampImg,BUILTIN.stamp);
const ajmiraSrc=()=>pickImg(state.settings.ajmiraImg,BUILTIN.ajmira);
// only embedded images (data:image/...) are used, so changed data cannot inject anything
const imgTag=(src,cls)=>src&&/^data:image\/[\w.+-]+;base64,[A-Za-z0-9+/=]+$/.test(src)?`<img class="${cls||""}" src="${src}" alt="">`:"";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const key=(y,m)=>y+"-"+String(m+1).padStart(2,"0");
function flash(el,msg){ if(!el) return; el.textContent=msg;clearTimeout(el._t);el._t=setTimeout(()=>el.textContent="",1800);}
const monthName=(y,m)=>`${MONTHS[m]} ${y}`;
// small line icons for buttons
const ICON={
  dl:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>',
  print:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z"/></svg>'
};

/* ---------- one month for every tab ---------- */
const now=new Date();
const prev=new Date(now.getFullYear(),now.getMonth()-1,1);
const cur={y:state.ui.y??state.ui.fwdY??prev.getFullYear(), m:state.ui.m??state.ui.fwdM??prev.getMonth()};
const sel={fwd:cur,ifa:cur,ret:cur};   // the tabs share the same selection
function yearList(){
  const ys=new Set();
  for(let y=now.getFullYear()-3;y<=now.getFullYear()+2;y++) ys.add(y);
  [...Object.keys(state.fwd),...Object.keys(state.ifa),...Object.keys((state.ret&&state.ret.months)||{})].forEach(k=>ys.add(+k.slice(0,4)));
  ys.add(cur.y); return [...ys].sort();
}
function renderMonthbar(){
  $("mMonth").innerHTML=MONTHS.map((n,i)=>`<option value="${i}" ${i===cur.m?"selected":""}>${n}</option>`).join("");
  $("mYear").innerHTML=yearList().map(y=>`<option value="${y}" ${y===cur.y?"selected":""}>${y}</option>`).join("");
}
function setMonth(y,m){
  if(m<0){y--;m=11;} if(m>11){y++;m=0;}
  cur.y=y; cur.m=m; state.ui.y=y; state.ui.m=m; saveUi(); renderAll(); seenNow();
}
// "NEW" badges (server only): the open document counts as seen
// only for a document that is ready: one that was changed and then cleared (Pending) shows no NEW
const docDone=id=>{ const [t,k]=id.split(":"), d=typeof DOCS!=="undefined"&&DOCS.find(x=>x[0]===t); return !!(d&&d[2](k)); };
const newMark=id=>!!(window.Cloud&&Cloud.isNew(id)&&docDone(id));
function seenNow(){ if(window.Cloud) Cloud.seeCurrent(); renderNewTabs(); }
// the selected month/tab are kept only in this browser, never sent to the server
function saveUi(){ try{localStorage.setItem(STORE,JSON.stringify(state));}catch(e){} }
$("mMonth").addEventListener("change",e=>setMonth(cur.y,+e.target.value));
$("mYear").addEventListener("change",e=>setMonth(+e.target.value,cur.m));
$("mPrev").onclick=()=>setMonth(cur.y,cur.m-1);
$("mNext").onclick=()=>setMonth(cur.y,cur.m+1);

/* ---------- tabs ---------- */
function activeTab(){ return state.ui.tab||"dash"; }
function showTab(t){
  if(!$("tab-"+t)) t="dash";
  if(t==="set"&&document.body.classList.contains("role-client")) t="dash";   // the client has no Settings
  document.querySelectorAll("nav.tabs button").forEach(b=>{b.classList.toggle("active",b.dataset.tab===t);b.setAttribute("aria-selected",b.dataset.tab===t);});
  document.querySelectorAll(".tab").forEach(s=>s.classList.toggle("active",s.id==="tab-"+t));
  document.body.dataset.tab=t;
  state.ui.tab=t; saveUi();
  if(t==="ifa") renderIfa();
  if(t==="ret") renderRet();
  if(t==="fwd") renderFwd();
  if(t==="dash") renderDash();
  if(t==="set") renderSettings();
  fitPaperZoom(); seenNow();
}
$("tabs").addEventListener("click",e=>{const b=e.target.closest("button");if(b)showTab(b.dataset.tab);});
document.querySelectorAll("[data-print]").forEach(b=>b.addEventListener("click",()=>window.print()));
// redraw everything after the month changes or new data arrives
function renderAll(){
  renderMonthbar();
  renderFwdControls(); renderIfaControls(); renderRetControls();
  const t=activeTab();
  if(t==="fwd") renderFwd(); if(t==="ifa") renderIfa(); if(t==="ret") renderRet(); if(t==="dash") renderDash();
  if(t==="set" && typeof renderSettings==="function") renderSettings();
  fitPaperZoom();
}

/* ---------- phone: form or preview ---------- */
function setMview(v){ state.ui.mview=v; document.body.dataset.mview=v; saveUi();
  document.querySelectorAll("#mview button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===v));
  fitPaperZoom(); if(activeTab()==="ret"&&v==="preview") renderRet(); }
$("mview").addEventListener("click",e=>{const b=e.target.closest("button"); if(b) setMview(b.dataset.v);});
// A4 pages shrink to the screen width (on a phone); the A3 Return has its own zoom
// width inside the padding of a preview box
function innerW(el){ if(!el.clientWidth) return 0; const s=getComputedStyle(el); return el.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight); }
function fitPaperZoom(){
  document.querySelectorAll("#fwdPreview,#ifaPreview").forEach(w=>{ const iw=innerW(w); if(!iw) return;
    w.style.setProperty("--pz",Math.min(1,(iw-2)/(210*96/25.4)).toFixed(3)); });
}
window.addEventListener("resize",fitPaperZoom);

/* ---------- header: when the page scrolls, only the row of tabs stays at the top ---------- */
function fitStickyHeader(){
  const h=document.querySelector("header.app"), n=$("tabs"); if(!h||!n) return;
  const r=document.documentElement.style;
  r.setProperty("--hdr-top",(n.offsetHeight-h.offsetHeight)+"px");   // header sticks with only its last row (the tabs) in view
  r.setProperty("--tabs-h",n.offsetHeight+"px");
  markStuck();
}
function markStuck(){ const h=document.querySelector("header.app"); if(!h) return;
  document.body.classList.toggle("stuck",h.getBoundingClientRect().top<-1); }
if(window.ResizeObserver) new ResizeObserver(fitStickyHeader).observe(document.querySelector("header.app"));
window.addEventListener("resize",fitStickyHeader);
window.addEventListener("scroll",markStuck,{passive:true});
fitStickyHeader();

/* ---------- light / dark ---------- */
function applyTheme(){ const t=state.ui.theme||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");
  document.documentElement.dataset.theme=t; $("btnDark").setAttribute("aria-pressed",t==="dark");
  const tc=document.querySelector('meta[name="theme-color"]'); if(tc) tc.content=t==="dark"?"#111827":"#F8FAFC"; }   // phone status bar = top bar
$("btnDark").onclick=()=>{ state.ui.theme=document.documentElement.dataset.theme==="dark"?"light":"dark"; saveUi(); applyTheme(); };

/* ---------- read-only mode (client without editing permission) ---------- */
function setReadonly(on){
  READONLY=!!on; document.body.classList.toggle("readonly",READONLY);   // css hides every .edit-only part
  if(READONLY&&state.ui.mview!=="preview") document.body.dataset.mview="preview";
  else document.body.dataset.mview=state.ui.mview||"form";
}
