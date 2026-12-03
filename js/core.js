/* MID: storage, helpers, month selection and tabs */
/* ---------- storage ---------- */
function load(){
  try{const s=JSON.parse(localStorage.getItem(KEY)); if(s&&typeof s==="object") return s;}catch(e){}
  return null;
}
let state=load()||{};
state.settings=Object.assign({},DEFAULT_SETTINGS,state.settings||{});
// "" = never set -> use the docx images; "none" = removed by the user
// earlier versions filled in a signature/stamp automatically: clear those once, keep only the space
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
function save(){
  try{localStorage.setItem(KEY,JSON.stringify(state)); return true;}
  catch(e){alert("Could not save in this browser (storage full or blocked). Use Backup to keep a copy."); return false;}
}
// head teacher's signature and the stamp: an uploaded image if there is one, nothing after "Remove",
// otherwise the built-in ones from js/signs.js. signs.js is a private file that is never put online:
// on the hosted site there is none, and the images are uploaded in the browser (kept only in this browser).
const BUILTIN=(typeof SIGN!=="undefined")?SIGN:{};
const pickImg=(v,def)=>v==="none"?"":(v||def||"");
const sigSrc=()=>pickImg(state.settings.sigImg,BUILTIN.dipen);
const stampSrc=()=>pickImg(state.settings.stampImg,BUILTIN.stamp);
const ajmiraSrc=()=>pickImg(state.settings.ajmiraImg,BUILTIN.ajmira);
// only embedded images (data:image/...) are used, so a changed backup file cannot inject anything
const imgTag=(src,cls)=>src&&/^data:image\/[\w.+-]+;base64,[A-Za-z0-9+/=]+$/.test(src)?`<img class="${cls||""}" src="${src}" alt="">`:"";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const key=(y,m)=>y+"-"+String(m+1).padStart(2,"0");
function flash(el,msg){el.textContent=msg;clearTimeout(el._t);el._t=setTimeout(()=>el.textContent="",1800);}

/* ---------- default selection: previous month ---------- */
const now=new Date();
let prev=new Date(now.getFullYear(),now.getMonth()-1,1);
const sel={
  fwd:{y:state.ui.fwdY??prev.getFullYear(), m:state.ui.fwdM??prev.getMonth()},
  ifa:{y:state.ui.ifaY??prev.getFullYear(), m:state.ui.ifaM??prev.getMonth()}
};
function yearOptions(selectEl,cur){
  const ys=new Set();
  for(let y=now.getFullYear()-3;y<=now.getFullYear()+2;y++) ys.add(y);
  [...Object.keys(state.fwd),...Object.keys(state.ifa)].forEach(k=>ys.add(+k.slice(0,4)));
  ys.add(cur);
  selectEl.innerHTML=[...ys].sort().map(y=>`<option ${y===cur?"selected":""}>${y}</option>`).join("");
}
function monthButtons(container,which,hasFn){
  const s=sel[which];
  container.innerHTML=SHORT.map((n,i)=>`<button data-m="${i}" class="${i===s.m?"sel":""} ${hasFn(key(s.y,i))?"has":""}">${n}</button>`).join("");
}

/* ---------- tabs ---------- */
function showTab(t){
  document.querySelectorAll("nav.tabs button").forEach(b=>b.classList.toggle("active",b.dataset.tab===t));
  document.querySelectorAll(".tab").forEach(s=>s.classList.toggle("active",s.id==="tab-"+t));
  state.ui.tab=t; save();
  if(t==="ifa") renderIfa();
  if(t==="ret") renderRet();
}
$("tabs").addEventListener("click",e=>{const b=e.target.closest("button");if(b)showTab(b.dataset.tab);});
document.querySelectorAll("[data-print]").forEach(b=>b.addEventListener("click",()=>window.print()));
