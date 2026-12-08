/* ================= MONTHLY RETURN ================= */
// One record per month (state.ret.months["YYYY-MM"]). A month that has not been saved yet is shown as a
// copy of the last saved month (or, before the first one, of the first saved month), with the month-only
// fields (working days, leave taken, attendance) emptied.
// A change carries on into the later saved months that still had the old value (it stops at a month that
// has its own value); earlier months stay as they are. A teacher's own details (name, qualification,
// dates, mobile) are the same in every month, so a change there goes into all months.
const LEAVES=[["cl","ক) নৈমিত্তিক"],["sv","খ) সবেতন"],["hv","গ) অর্ধবেতন"],["wv","ঘ) বিনাবেতন"]];
const SCLASSES=["প্রাক-প্রাথমিক","প্রথম*","দ্বিতীয়","তৃতীয়","চতুর্থ","পঞ্চম"];
const SCATS=[["gen","সাধারণ"],["sc","তপশিলী জাতি"],["st","তপশিলী উপজাতি"],["obc","অনগ্রসর শ্রেণী"]]; // these four add up to মোট সংখ্যা
const MAX_T=8;
const DEFAULT_SCHOOL={no:"09",village:"Berhampore",po:"Khagra",gp:"Berhampore",code:"19073102304",circle:"Sargachi",ward:"05",land:"0.05",house:"pakka",rooms:"04",para:"00"};
const blankTeacher=()=>({name:"",post:"",qual:"",dob:"",join:"",retire:"",scale:"",incr:"",mobile:"",
  lv:{cl:{m:"",yb:""},sv:{m:"",yb:""},hv:{m:"",yb:""},wv:{m:"",yb:""}},days:"",basic:"",sp:"",hra:"",med:"",ca:"",gpf:"",ptax:"",loan:"",it:""});
const srow=(gen,min,att)=>({gen,sc:["",""],st:["",""],obc:["",""],min,att,half:"",rem:""});
function normalizeRet(){
  state.ret=state.ret||{};
  if(!state.ret.months) state.ret.months={};   // teachers' details are typed once in the form (or come from the server); none are kept in the code
  state.ret.school=Object.assign({},DEFAULT_SCHOOL,state.ret.school||{});
}
normalizeRet();

const N=v=>{const x=parseFloat(String(v??"").replace(/[^0-9.]/g,""));return isNaN(x)?0:x;};
const has=v=>/\d/.test(String(v??""));
const NS=v=>{const x=parseFloat(String(v??"").replace(/[^0-9.\-]/g,""));return isNaN(x)?0:x;};   // like N, but keeps a minus sign
const p2=v=>String(v).padStart(2,"0");
const daysIn=(y,m)=>new Date(y,m+1,0).getDate();
const prevKey=k=>{let y=+k.slice(0,4),m=+k.slice(5)-1; if(m===0){y--;m=12;} return y+"-"+p2(m);};
function retTemplate(k){
  const all=Object.keys(state.ret.months).sort(), before=all.filter(x=>x<k), after=all.filter(x=>x>k);
  const src=before.length?state.ret.months[before.at(-1)]:after.length?state.ret.months[after[0]]:{wd:"",da:"38",insp:["","",""],T:[blankTeacher(),blankTeacher()],S:SCLASSES.map(()=>srow(["",""],["",""],""))};
  const r=JSON.parse(JSON.stringify(src)), y=+k.slice(0,4), m=+k.slice(5)-1;
  r.wd=""; r.insp=["","",""];
  r.T.forEach(t=>{LEAVES.forEach(([l])=>t.lv[l]={m:"",yb:""}); if(t.name) t.days=daysIn(y,m)+" Days";});
  r.S.forEach(s=>{s.att="";s.half="";s.rem="";});
  return r;
}
const retRec=k=>state.ret.months[k]||retTemplate(k);
function retStore(k){ if(!state.ret.months[k]) state.ret.months[k]=retTemplate(k); return state.ret.months[k]; }
const MONTH_ONLY=/^(wd|insp\.\d|T\.\d+\.(lv\..*|days)|S\.\d+\.(att|half|rem))$/;   // belong to one month only
const T_OWN=["name","qual","dob","join","retire","mobile"];   // a teacher's own details: the same in every month
const getPath=(o,path)=>path.split(".").reduce((x,q)=>x==null?x:x[q],o);
const laterKeys=k=>Object.keys(state.ret.months).filter(x=>x>k).sort();
// the same teacher in another month: found by name; a teacher without a name by place in the list
function sameTeacher(r,name,i){ if(name) return r.T.findIndex(t=>t.name===name); return r.T[i]&&!r.T[i].name?i:-1; }
// month k's value at path changed from old to v: carry it into the other months (see the note at the top)
function retSpread(k,path,old,v){
  if(MONTH_ONLY.test(path)) return;
  const same=x=>String(x??"")===String(old??""), t=path.match(/^T\.(\d+)\.(\w+)$/);
  if(t){ const i=+t[1], f=t[2], name=f==="name"?old:state.ret.months[k].T[i].name;
    if(T_OWN.includes(f)){ Object.keys(state.ret.months).forEach(k2=>{ if(k2===k) return;
      const r2=state.ret.months[k2], j=sameTeacher(r2,name,i); if(j>=0) r2.T[j][f]=v; }); return; }
    for(const k2 of laterKeys(k)){ const r2=state.ret.months[k2], j=sameTeacher(r2,name,i);
      if(j<0||!same(r2.T[j][f])) break; r2.T[j][f]=v; }
    return; }
  for(const k2 of laterKeys(k)){ const r2=state.ret.months[k2]; if(!same(getPath(r2,path))) break; setPath(r2,path,v); }
}
// leave taken this calendar year = (previous month's year total, 0 in January) + adjustment + this month
function leaveYear(k,i,l){
  const r=retRec(k), t=r.T[i]; if(!t) return 0;
  const m=N(t.lv[l].m), yb=NS(t.lv[l].yb), pk=prevKey(k);   // the adjustment can be below 0
  const prevY=(k.slice(5)==="01"||!state.ret.months[pk])?0:leaveYear(pk,i,l);
  return prevY+yb+m;
}
function pay(r,t){
  const b=has(t.basic);
  const da=b?Math.round(N(t.basic)*N(r.da)/100):null;
  const gross=b?N(t.basic)+da+N(t.sp)+N(t.hra)+N(t.med)+N(t.ca):null;
  const anyDed=["gpf","ptax","loan","it"].some(f=>has(t[f]));
  const ded=anyDed?N(t.gpf)+N(t.ptax)+N(t.loan)+N(t.it):null;
  const net=gross==null?null:gross-(ded||0);
  return {da,gross,ded,net};
}
const retDate=(y,m,d)=>`${p2(d)}-${p2(m+1)}-${y}`;

/* ---------- form ---------- */
function retInput(label,path,val,attrs=""){return `<div><label>${label}</label><input data-p="${path}" value="${esc(val??"")}" ${attrs}></div>`;}
const RSTEPS=["This month","Teachers","Students","School"];
function renderRetControls(){
  const k=key(sel.ret.y,sel.ret.m), r=retRec(k);
  $("retTitle").innerHTML=`Data — ${monthName(sel.ret.y,sel.ret.m)}`+(state.ret.months[k]?"":`<span class="sub">${Object.keys(state.ret.months).some(x=>x<k)?"not saved yet — copied from last month":Object.keys(state.ret.months).length?"not saved yet — copied from the first saved month":"not saved yet — fill in the form"}</span>`);
  if($("retForm").contains(document.activeElement)&&document.activeElement.matches("input,select,textarea")) return;   // typing: keep the inputs
  const sc=state.ret.school, next=i=>i<3?`<button class="btn next" data-go="${i+1}">Next: ${RSTEPS[i+1]} →</button>`:"";
  let h=`<div class="rf">
  <div data-step="0">
  <fieldset><legend>এই মাস</legend>
    <div class="g3">${retInput("মোট কার্য দিবস","wd",r.wd,'inputmode="numeric"')}${retInput("মহার্ঘ ভাতা %","da",r.da,'inputmode="decimal"')}
      <div><label>তারিখ</label><div class="out">01 – ${daysIn(sel.ret.y,sel.ret.m)} ${MONTHS[sel.ret.m].slice(0,3)}</div></div></div>
    <div class="g3">${retInput("পরিদর্শিত হয়েছে কিনা","insp.0",r.insp[0])}${retInput("কার দ্বারা","insp.1",r.insp[1])}${retInput("বর্ষে পরিদর্শন সংখ্যা","insp.2",r.insp[2])}</div>
  </fieldset>${next(0)}</div>
  <div data-step="1">`;
  r.T.forEach((t,i)=>{
    const P=`T.${i}.`, c=pay(r,t);
    h+=`<details class="t" ${i<2?"open":""}><summary>${esc(t.name||"Teacher "+(i+1))} <span class="nt" data-c="net.${i}">${c.net??""}</span></summary>
      <h3>ছুটি (এই মাসে → এই বছরে মোট)</h3>
      ${LEAVES.map(([l,lab])=>`<div class="g2"><div><label>${lab.slice(3)} — এই মাসে</label><input inputmode="numeric" data-p="${P}lv.${l}.m" value="${esc(t.lv[l].m)}"></div>
        <div><label>বর্তমান বর্ষে (auto)</label><input inputmode="numeric" data-yl="${i}.${l}" value="${leaveYear(k,i,l)||""}"></div></div>`).join("")}
      <h3>বেতন</h3>
      <div class="g2">${retInput("কদিন বেতন পাওয়ার যোগ্য",P+"days",t.days)}${retInput("মূল বেতন (PB + GP)",P+"basic",t.basic,'inputmode="numeric"')}
        <div><label>মহার্ঘ ভাতা (${esc(r.da)}%) — auto</label><div class="out" data-c="da.${i}">${c.da??"–"}</div></div>
        ${retInput("স্পেশাল পে/ভাতা (H.T.)",P+"sp",t.sp)}${retInput("বাড়ি ভাড়া ভাতা",P+"hra",t.hra,'inputmode="numeric"')}
        ${retInput("চিকিৎসা ভাতা",P+"med",t.med,'inputmode="numeric"')}${retInput("নৈমিত্তিক ভাতা",P+"ca",t.ca,'inputmode="numeric"')}
        <div><label>মোট বেতন — auto</label><div class="out" data-c="gross.${i}">${c.gross??"–"}</div></div></div>
      <h3>বাদ</h3>
      <div class="g2">${retInput("ভবিষ্যনিধি",P+"gpf",t.gpf,'inputmode="numeric"')}${retInput("বৃত্তিকর",P+"ptax",t.ptax,'inputmode="numeric"')}
        ${retInput("ভবিষ্যনিধি ঋণশোধ",P+"loan",t.loan,'inputmode="numeric"')}${retInput("অন্যান্য বাদ (IT)",P+"it",t.it,'inputmode="numeric"')}
        <div><label>মোট বাদ — auto</label><div class="out" data-c="ded.${i}">${c.ded??"–"}</div></div>
        <div><label>নিট বেতন — auto</label><div class="out big" data-c="net2.${i}">${c.net??"–"}</div></div></div>
      <details><summary>শিক্ষকের তথ্য (নাম, তারিখ, বেতন বৃদ্ধি…)</summary>
        <div class="g2">${retInput("নাম",P+"name",t.name)}${retInput("পদের নাম",P+"post",t.post)}${retInput("শিক্ষাগত যোগ্যতা",P+"qual",t.qual)}
        ${retInput("জন্ম তারিখ",P+"dob",t.dob)}${retInput("চাকুরীতে যোগদান",P+"join",t.join)}${retInput("অবসরের তারিখ",P+"retire",t.retire)}
        ${retInput("বেতন ক্রম",P+"scale",t.scale)}${retInput("বারসরিক বেতন বৃদ্ধির তারিখ",P+"incr",t.incr)}${retInput("মোবাইল নং",P+"mobile",t.mobile)}</div>
        <button class="btn danger" style="margin-top:8px" data-rmt="${i}">Remove this teacher</button>
      </details></details>`;
  });
  if(r.T.length<MAX_T) h+=`<button class="btn" style="margin-top:8px;width:100%" id="retAddT">+ Add teacher</button>`;
  h+=`${next(1)}</div>
  <div data-step="2">`;
  // students
  h+=`<fieldset><legend>ছাত্র-ছাত্রী (ছাত্র / ছাত্রী)</legend>
    <div class="tablewrap"><table class="st"><tr><th>শ্রেণী</th><th></th>${SCATS.map(([,l])=>`<th>${l}</th>`).join("")}<th>সংখ্যালঘু</th><th>গড় উপস্থিতি</th></tr>
    ${r.S.map((s,j)=>[0,1].map(g=>`<tr>${g?"":`<td class="cl" rowspan="2">${SCLASSES[j].replace("*","")}</td>`}<td>${g?"ছাত্রী":"ছাত্র"}</td>
      ${[...SCATS.map(([c])=>c),"min"].map(c=>`<td><input inputmode="numeric" data-p="S.${j}.${c}.${g}" value="${esc(s[c][g])}"></td>`).join("")}
      ${g?"":`<td rowspan="2"><input inputmode="decimal" data-p="S.${j}.att" value="${esc(s.att)}"></td>`}</tr>`).join("")).join("")}
    </table></div><p class="hint">মোট সংখ্যা = সাধারণ + তপশিলী জাতি + তপশিলী উপজাতি + অনগ্রসর (auto)। গড় উপস্থিতির "মোট" auto।</p>
  </fieldset>${next(2)}</div>
  <div data-step="3"><fieldset><legend>বিদ্যালয়ের তথ্য</legend><div class="g2">
    ${[["no","নং"],["village","গ্রাম / শহর"],["po","ডাকঘর"],["gp","গ্রাম পঞ্চায়েত / পৌরসভা"],["code","স্কুল কোড নং"],["circle","চক্রের নাম"],["ward","পৌরসভা ও ওয়ার্ড নং"],["land","জমির পরিমাণ (একর)"],["rooms","ব্যবহার যোগ্য কক্ষ"],["para","পার্শ শিক্ষক সংখ্যা"]]
      .map(([f,l])=>`<div><label>${l}</label><input data-s="${f}" value="${esc(sc[f])}"></div>`).join("")}
    <div><label>গৃহের অবস্থা</label><select data-s="house">${[["pakka","পাকা"],["kacha","কাঁচা"],["semi","অর্দ্ধপাকা"]].map(([v,l])=>`<option value="${v}" ${sc.house===v?"selected":""}>${l}</option>`).join("")}</select></div>
  </div></fieldset></div>
  ${state.ret.months[k]?`<button class="btn danger" style="margin-top:10px" id="retClear">Clear this month</button>`:""}</div>`;
  $("retForm").innerHTML=h;
  retShowStep(); retValidate();
}
// which part of the form is shown; ✓ when the part has its main data, ! when something is wrong
function retShowStep(){ const s=state.ui.retStep||0;
  $("retForm").querySelectorAll(".rf>[data-step]").forEach(x=>x.hidden=+x.dataset.step!==s); }
function retSteps(bad){
  const s=state.ui.retStep||0, r=retRec(key(sel.ret.y,sel.ret.m));
  const done=[has(r.wd), r.T.length>0&&r.T.every(t=>!t.name||has(t.basic)), r.S.some(x=>has(x.att)), !!state.ret.school.code];
  $("retSteps").innerHTML=RSTEPS.map((n,i)=>`<button role="tab" data-step="${i}" aria-selected="${i===s}" class="${i===s?"on":""} ${bad[i]?"err":done[i]?"done":""}"><b class="n">${bad[i]?"!":done[i]?"✓":i+1}</b><span>${n}</span></button>`).join("");
}
function retGo(i){ state.ui.retStep=i; saveUi(); retShowStep(); retValidate(); $("retSteps").scrollIntoView({block:"nearest"}); }
$("retSteps").addEventListener("click",e=>{const b=e.target.closest("button"); if(b) retGo(+b.dataset.step);});
// red mark and a short note under a value that cannot be right
function retValidate(){
  const k=key(sel.ret.y,sel.ret.m), r=retRec(k), dim=daysIn(sel.ret.y,sel.ret.m), bad=[0,0,0,0];
  $("retForm").querySelectorAll("input[data-p],input[data-yl]").forEach(inp=>{
    const v=inp.value.trim(), p=inp.dataset.p||""; let msg="";
    const numeric=inp.inputMode==="numeric"||inp.inputMode==="decimal";
    if(v&&numeric&&!/^[0-9]*\.?[0-9]*$/.test(v)) msg="Numbers only (0-9)";
    else if((p==="wd"||/\.lv\.\w+\.m$/.test(p))&&v&&N(v)>dim) msg=`This month has ${dim} days`;
    else if(/^S\.\d+\.att$/.test(p)&&v){ const s=r.S[+p.split(".")[1]];
      const tot=[0,1].reduce((a,g)=>a+SCATS.reduce((x,[c])=>x+N(s[c][g]),0),0);
      if(tot&&N(v)>tot) msg=`This class has ${tot} students`; }
    inp.classList.toggle("bad",!!msg); inp.setAttribute("aria-invalid",msg?"true":"false");
    let em=inp.nextElementSibling;
    if(!em||!em.classList.contains("errmsg")){ if(!msg) return; em=document.createElement("span"); em.className="errmsg"; inp.after(em); }
    em.textContent=msg;
    if(msg){ const st=inp.closest(".rf>[data-step]"); if(st) bad[+st.dataset.step]++; }
  });
  retSteps(bad); return bad;
}
function setPath(o,path,v){const ps=path.split(".");let x=o;for(let i=0;i<ps.length-1;i++)x=x[ps[i]];x[ps.at(-1)]=v;}
function retChanged(){
  save(); flash($("retSaved"),"✓ Saved "+monthName(sel.ret.y,sel.ret.m));
  const k=key(sel.ret.y,sel.ret.m), r=retRec(k);
  r.T.forEach((t,i)=>{const c=pay(r,t);
    document.querySelectorAll(`[data-c$=".${i}"]`).forEach(el=>{const f=el.dataset.c.split(".")[0];
      el.textContent=f==="net"?(c.net??""):(f==="net2"?c.net:c[f])??"–";});
    LEAVES.forEach(([l])=>{const el=document.querySelector(`[data-yl="${i}.${l}"]`); if(el&&document.activeElement!==el) el.value=leaveYear(k,i,l)||"";});});
  $("retTitle").querySelector(".sub")?.remove();
  retValidate(); renderRet();
}
$("retForm").addEventListener("input",e=>{
  if(READONLY) return;
  const t=e.target, k=key(sel.ret.y,sel.ret.m);
  if(t.dataset.p){ const r=retStore(k), old=getPath(r,t.dataset.p); setPath(r,t.dataset.p,t.value); retSpread(k,t.dataset.p,old,t.value); retChanged(); }
  else if(t.dataset.yl){ // typed a year total by hand: keep it as an adjustment on top of last month's total
    const r=retStore(k); const [i,l]=t.dataset.yl.split("."); const lv=r.T[i].lv[l];
    lv.yb=""; const without=leaveYear(k,+i,l); lv.yb=has(t.value)?String(N(t.value)-without):""; retChanged(); }
  else if(t.dataset.s){ state.ret.school[t.dataset.s]=t.value; save(); renderRet(); }
});
$("retForm").addEventListener("change",e=>{ if(READONLY) return; if(e.target.dataset.s){ state.ret.school[e.target.dataset.s]=e.target.value; save(); renderRet(); } });
$("retForm").addEventListener("click",e=>{
  const b=e.target.closest("button"); if(!b||READONLY) return; const k=key(sel.ret.y,sel.ret.m);
  if(b.dataset.go){ retGo(+b.dataset.go); return; }
  if(b.id==="retAddT"){ const r=retStore(k); [k,...laterKeys(k)].forEach(k2=>{ const r2=state.ret.months[k2]; if(r2.T.length<MAX_T) r2.T.push(blankTeacher()); });   // from this month on
    save(); renderRetControls(); renderRet(); }
  else if(b.dataset.rmt){ const r=retStore(k), i=+b.dataset.rmt, name=r.T[i].name;
    if(!confirm(`Remove ${name||"this teacher"} from ${monthName(sel.ret.y,sel.ret.m)} and the later months? (Earlier months keep them.)`)) return;
    laterKeys(k).forEach(k2=>{ const r2=state.ret.months[k2], j=sameTeacher(r2,name,i); if(j>=0) r2.T.splice(j,1); });
    r.T.splice(i,1); save(); renderRetControls(); renderRet(); }
  else if(b.id==="retClear"){ if(!confirm(`Clear Monthly Return of ${monthName(sel.ret.y,sel.ret.m)}?`)) return;
    delete state.ret.months[k]; save(); renderRetControls(); renderRet(); }
});

/* ---------- the two A3 pages ---------- */
function retPages(y,m){
  const k=key(y,m), r=retRec(k), sc=state.ret.school, d1=retDate(y,m,1), d2=retDate(y,m,daysIn(y,m));
  const T=Array.from({length:MAX_T},(_,i)=>r.T[i]||null);
  const v=x=>esc(x??""), D=(x,n=6)=>`<span class="dots">${"…".repeat(n)}</span>`;
  const fld=(val,a=4,b=4)=>`${D("",a)}<span class="v">${v(val)}</span>${D("",b)}`;
  const house=[["pakka","পাকা"],["kacha","কাঁচা"],["semi","অর্দ্ধপাকা"]].map(([h,l])=>`<span class="${sc.house===h?"tick":""}">${l}</span>`).join(" / ");
  const one=(f)=>T.map(t=>`<td colspan="2" class="n">${t?v(typeof f==="function"?f(t):t[f]):""}</td>`).join("");
  // page 1: each teacher's signature under their own table column, as in the original form
  // (Dipen 4.49 x 1.24 cm, Ajmira 4.81 x 1.21 cm; the column starts 71 mm in, each teacher has 42.375 mm)
  // [image, height mm, width mm]; if a signature would run into the next one it moves left, keeping a 3 mm gap
  const sgs=T.map((t,i)=>{ const n=(t&&t.name||"").toLowerCase();
      const sg=n.includes("dipen")?[sigSrc(),12.4,44.9]:n.includes("ajmira")?[ajmiraSrc(),12.1,48.1]:null;
      return sg&&sg[0]?{src:sg[0],h:sg[1],w:sg[2],x:65+i*42.375}:null; });
  for(let i=MAX_T-2,next=null;i>=0;i--){ if(sgs[i+1]) next=sgs[i+1]; if(sgs[i]&&next) sgs[i].x=Math.min(sgs[i].x,next.x-3-sgs[i].w); }
  const tSigns=sgs.map(s=>s?`<img class="tsig" src="${s.src}" alt="" style="left:${s.x.toFixed(2)}mm;height:${s.h}mm">`:"").join("");
  const lv=l=>T.map((t,i)=>{ if(!t) return `<td class="n"></td><td class="n"></td>`;
      const m=t.lv[l].m, yy=leaveYear(k,i,l); return (has(m)||yy)?`<td class="n">${p2(N(m))}</td><td class="n">${p2(yy)}</td>`:`<td class="n"></td><td class="n"></td>`;}).join("");
  const P=T.map(t=>t?pay(r,t):null);
  const money=f=>T.map((t,i)=>`<td colspan="2" class="n">${!t?"":f==="da"||f==="gross"||f==="ded"||f==="net"?(P[i][f]??""):v(t[f])}</td>`).join("");
  const hraRef=r.T[0]&&has(r.T[0].basic)?` (${Math.round(N(r.T[0].basic)*0.12)})`:"";
  const page1=`<div class="ret">
    <div style="display:flex;align-items:flex-end;justify-content:flex-end;gap:4mm">
      <span class="ttl" style="margin-right:auto;margin-left:72mm">মুর্শিদাবাদ জেলা প্রাথমিক বিদ্যালয় সংসদ</span>
      <span class="b" style="font-size:12.5pt;white-space:nowrap">বিদ্যালয়ের মাসিক বিবরণী<span class="dots">…</span><span class="v dt" style="position:relative;top:-1.2mm">${d1}</span><span class="dots">……</span> তারিখ হতে<span class="dots">…</span><span class="v dt" style="position:relative;top:-1.2mm">${d2}</span><span class="dots">……</span> তারিখ পর্যন্ত</span></div>
    <div class="l"><span><b>মাসের মোট কার্য দিবস</b> ${fld(has(r.wd)?r.wd+" days":"",3,3)}</span><span><b>বিদ্যালয়ের নাম</b> ${fld(schoolTitle(),2,2)}</span><span><b>নং</b>${fld(sc.no,3,3)}</span><span><b>গ্রাম / শহর</b> ${fld(sc.village,3,3)}</span><span><b>ডাকঘর</b> ${fld(sc.po,3,3)}</span></div>
    <div class="l"><span><b>গ্রাম পঞ্চায়েত / পৌরসভা</b> ${fld(sc.gp,5,5)}</span><span><b>স্কুল কোড নং</b>${fld(sc.code,4,6)}</span><span><b>চক্রের নাম</b>${fld(sc.circle,4,4)}</span><span><b>পৌরসভা ও ওয়ার্ড নং</b> ${fld(sc.ward,4,4)}</span></div>
    <div class="l"><span><b>বিদ্যালয়ের জমির পরিমাণ</b> ${D("",10)} <span class="v">${v(sc.land)}</span> <span style="font-size:9pt">একর</span>${D("",10)}</span><span><b>বিদ্যালয়ের গৃহের অবস্থা : ${house}</b></span><span><b>ব্যবহার যোগ্য কক্ষের সংখ্যা</b> ${fld(sc.rooms,4,8)}</span></div>
    <div style="display:flex;align-items:baseline;margin:1mm 0 2mm"><span class="part" style="margin-left:145mm">‘ক’ অংশ : শিক্ষক / শিক্ষিকা সংক্রান্ত তথ্যাদি</span><span style="margin-left:auto;font-size:12.7pt"><b>পার্শ শিক্ষিকা/শিক্ষকের মোট সংখ্যা</b> ${fld(sc.para,3,5)}</span></div>
    <table class="tt"><colgroup><col style="width:71mm">${"<col><col>".repeat(MAX_T)}</colgroup>
      <tr class="nm"><td class="lab"><b>শিক্ষিকা/শিক্ষকের&nbsp; নাম</b></td>${one("name")}</tr>
      <tr><td class="lab">১)পদের নাম</td>${one("post")}</tr>
      <tr><td class="lab">২)শিক্ষাগত যোগ্যতা</td>${one("qual")}</tr>
      <tr><td class="lab">৩)জন্ম তারিখ</td>${one("dob")}</tr>
      <tr><td class="lab">৪)চাকুরীতে যোগদানের তারিখ</td>${one("join")}</tr>
      <tr><td class="lab">৫)চাকুরী হইতে অবসরের তারিখ</td>${one("retire")}</tr>
      <tr><td class="lab">৬)বেতন ক্রম</td>${one("scale")}</tr>
      <tr><td class="lab">৭)বারসরিক বেতন বৃদ্ধির তারিখ</td>${one("incr")}</tr>
      <tr><td class="lab">৮) ছুটির বিবরণ</td>${"<th class='sm c'>বর্তমান মাস</th><th class='sm c'>বর্তমান বর্ষে</th>".repeat(MAX_T)}</tr>
      ${LEAVES.map(([l,lab])=>`<tr><td class="lab in">${lab}</td>${lv(l)}</tr>`).join("")}
      <tr><td class="lab">৯) এইমাসে কদিন বেতন পাওয়ার যোগ্য</td>${one("days")}</tr>
      <tr><td class="lab">১০) বেতন সংক্রান্ত বিবরণ</td>${one(()=>"")}</tr>
      <tr><td class="lab in">ক) মূল বেতন <span class="en">(PB + GP)</span></td>${money("basic")}</tr>
      <tr><td class="lab in">খ) মহার্ঘ ভাতা&nbsp; <span class="en">(${v(r.da)}%)</span></td>${money("da")}</tr>
      <tr><td class="lab in">গ) স্পেশাল পে/ভাতা <span class="en">(H.T.)</span></td>${money("sp")}</tr>
      <tr><td class="lab"><span class="fx">Fixed</span> <span style="font-size:10.5pt">ঘ) বাড়ি ভাড়া ভাতা</span> <span class="en">(12%)</span><span class="fx" style="font-size:12pt">${hraRef}</span></td>${money("hra")}</tr>
      <tr><td class="lab in">ঙ) চিকিৎসা ভাতা</td>${money("med")}</tr>
      <tr><td class="lab in">চ) নৈমিত্তিক ভাতা</td>${money("ca")}</tr>
      <tr><td class="lab in2">মোট বেতন</td>${money("gross")}</tr>
      <tr><td class="lab">১১) প্রাপ্য বেতন থেকে বাদ</td>${one(()=>"")}</tr>
      <tr><td class="lab in">ক) ভবিষ্যনিধি</td>${money("gpf")}</tr>
      <tr><td class="lab in">খ) বৃত্তিকর</td>${money("ptax")}</tr>
      <tr><td class="lab in">গ) ভবিষ্যনিধি ঋণশোধ</td>${money("loan")}</tr>
      <tr><td class="lab in">ঘ) অন্যান্য বাদ <span class="fx">(IT)</span></td>${money("it")}</tr>
      <tr><td class="lab in2">মোট বাদ</td>${money("ded")}</tr>
      <tr><td class="lab in2">নিট&nbsp; বেতন</td>${money("net")}</tr>
      <tr><td class="lab in2">মোবাইল নং</td>${one("mobile")}</tr>
    </table>
    <div class="sigs">${"<div>শিক্ষক/শিক্ষিকার স্বাক্ষর</div>".repeat(MAX_T)}${tSigns}</div>
  </div>`;
  // ---- page 2 ----
  const S=r.S, sum=(a)=>a.reduce((x,y)=>x+y,0);
  const cnt=(s,c,g)=>N(s[c][g]), hasRow=s=>[...SCATS.map(([c])=>c),"min"].some(c=>has(s[c][0])||has(s[c][1]));
  const tot=(s,g)=>sum(SCATS.map(([c])=>cnt(s,c,g)));
  const emptyCat=c=>!S.some(s=>N(s[c][0])>0||N(s[c][1])>0);
  const cell=(val,cls="n")=>`<td class="${cls}">${val}</td>`;
  const catCells=(s,c,live)=>{ if(c==="gen") return [0,1].map(g=>cell(p2(cnt(s,c,g)))).join("")+cell(p2(cnt(s,c,0)+cnt(s,c,1)));
    if(c==="min") return (cnt(s,c,0)+cnt(s,c,1))?[0,1].map(g=>cell(p2(cnt(s,c,g)))).join("")+cell(p2(cnt(s,c,0)+cnt(s,c,1))):cell("-","n dsh").repeat(3);
    if(emptyCat(c)) return `<td class="e" data-dg="${c}"></td><td class="e" data-dg="${c}"></td><td class="e" data-dg="${c}"></td>`;
    return [0,1].map(g=>cell(p2(cnt(s,c,g)))).join("")+cell(p2(cnt(s,c,0)+cnt(s,c,1))); };
  const rows=S.map((s,j)=>{ const live=hasRow(s);
    if(!live) return `<tr class="r x"><td class="cl">${SCLASSES[j].replace("*","<sup>*</sup>")}</td>${'<td class="e"></td>'.repeat(18)}<td class="e"></td><td class="e"></td><td class="e"></td></tr>`;
    return `<tr class="r"><td class="cl">${SCLASSES[j].replace("*","<sup>*</sup>")}</td>${[0,1].map(g=>cell(p2(tot(s,g)))).join("")+cell(p2(tot(s,0)+tot(s,1)))}
      ${SCATS.map(([c])=>catCells(s,c,live)).join("")}${catCells(s,"min",live)}${cell(has(s.att)?N(s.att).toFixed(2):"")}${cell(v(s.half))}${cell(v(s.rem))}</tr>`; }).join("");
  const live=S.filter(hasRow), TT=(c,g)=>sum(live.map(s=>cnt(s,c,g)));
  const totCat=c=>{ if(c!=="gen"&&c!=="min"&&emptyCat(c)) return cell("","e").repeat(3);
    const a=TT(c,0),b=TT(c,1); if(c==="min"&&!(a+b)) return cell("-","n dsh").repeat(3); return cell(p2(a))+cell(p2(b))+cell(p2(a+b)); };
  const attSum=sum(live.map(s=>N(s.att))), attAny=live.some(s=>has(s.att));
  const totRow=`<tr class="r"><td class="cl">মোট</td>${cell(p2(sum(live.map(s=>tot(s,0)))))}${cell(p2(sum(live.map(s=>tot(s,1)))))}${cell(p2(sum(live.map(s=>tot(s,0)+tot(s,1)))))}
     ${SCATS.map(([c])=>totCat(c)).join("")}${totCat("min")}${cell(attAny?(attSum<10?"0":"")+attSum.toFixed(2):"")}${cell("")}${cell("")}</tr>`;
  const ins=(x,n)=>has(x)||String(x||"").trim()?`<span class="v en">&nbsp;${v(x)}&nbsp;</span>`:`<span class="dots">${".".repeat(n)}</span>`;
  const page2=`<div class="ret">
    <div class="ctr ttl" style="margin-top:2mm">মুর্শিদাবাদ জেলা প্রাথমিক বিদ্যালয় সংসদ</div>
    <div class="ctr" style="font-size:18pt;margin-top:1mm">বিদ্যালয়ের মাসিক বিবরণী<span class="dots">…</span><span class="dt" style="position:relative;top:-1mm">${d1}</span><span class="dots">……</span> তারিখ হতে<span class="dots">…</span><span class="dt" style="position:relative;top:-1mm">${d2}</span><span class="dots">……</span> তারিখ পর্যন্ত</div>
    <div class="part" style="margin-top:1mm">‘খ’ অংশ : নৈমিত্তিক বায়ের হিসাব</div>
    <table class="kh"><tr><td colspan="2">শুরুতে মজুত</td><td colspan="2">গত মাসে প্রাপ্তি</td><td colspan="2">মোট প্রাপ্তি</td><td colspan="2"></td><td colspan="2"></td></tr>
      <tr>${"<td>টাঃ</td><td>পঃ</td>".repeat(5)}</tr>
      <tr><td>ব্যাঙ্ক</td><td>হতে</td><td colspan="2"></td><td colspan="2"></td><td colspan="2"></td><td>ব্যাঙ্ক</td><td>হতে</td></tr>
      <tr class="dash">${"<td>–</td>".repeat(10)}</tr></table>
    <div style="width:330mm;margin:2mm auto 0;display:flex;font-size:12pt"><span>১)</span><span style="margin-left:95mm">উপযুক্ত বিবরণ আমার জ্ঞান ও বিশ্বাসমতে সত্য</span><span style="margin-left:auto;margin-top:5mm">পরিক্ষিত</span></div>
    <div style="width:330mm;margin:4mm auto 0;font-size:12pt">২)</div>
    <div class="p2sig"><div class="ctr b" style="line-height:1.5">সম্পাদক ও অপর একজন সদস্য/ সম্পাদকের<br>অবর্তমানে দুইজন সদস্যের স্বাক্ষর<br>(বিদ্যালয়ের শিক্ষক/শিক্ষিকা ছাড়া)</div>
      <div class="ctr b"><div class="ss">${imgTag(sigSrc(),"s1")}${imgTag(stampSrc(),"s2")}</div>প্রধান শিক্ষক / ভারপ্রাপ্ত শিক্ষক/শিক্ষিকা</div>
      <div class="ctr b" style="line-height:1.5">অবর বিদ্যালয় পরিদর্শক<br>(শীলমোহর)</div></div>
    <div class="ctr" style="margin-top:9mm;font-size:12pt">বিদ্যালয়ের পরিদর্শন সংক্রান্ত : বর্তমান মাসে বিদ্যালয়টি পরিদর্শিত হয়েছে কিনা ${ins(r.insp[0],31)} &nbsp;হয়ে থাকলে কার দ্বারা ${ins(r.insp[1],31)}বর্তমান বর্ষে পরিদর্শনের সংখ্যা ${ins(r.insp[2],31)}</div>
    <div class="part" style="margin-top:5mm">‘গ’ অংশ : ছাত্র-ছাত্রী সংক্রান্ত বিবরণ</div>
    <div class="stwrap" style="margin-top:2mm"><table class="stt">
      <colgroup><col style="width:38mm">${"<col>".repeat(18)}<col style="width:27mm"><col style="width:58mm"><col style="width:20mm"></colgroup>
      <tr style="height:9.5mm"><th rowspan="2">শ্রেণী</th><th colspan="3">মোট সংখ্যা</th>${SCATS.map(([,l])=>`<th colspan="3">${l}</th>`).join("")}<th colspan="3">সংখ্যালঘু</th>
        <th rowspan="2" class="s">মাসের গড়<br>উপস্থিতি</th><th rowspan="2" class="s">মাসের কার্যদিবসের অর্ধেক<br>বা তদুর্দ্ধ দিন অনুপস্থিত</th><th rowspan="2" class="s">মন্তব্য</th></tr>
      <tr style="height:6.8mm">${"<th class='s'>ছাত্র</th><th class='s'>ছাত্রী</th><th class='s'>মোট</th>".repeat(6)}</tr>
      ${rows}${totRow}</table></div>
    <div style="font-size:12pt;margin:1mm 0 0 14mm"><sup style="font-size:13.5pt">*</sup>যারা দ্বিতীয় শ্রেণীতে যাবে</div>
    <div style="display:flex;justify-content:space-between;width:330mm;margin:0 auto;flex:1;align-items:center">
      <div class="ctr b" style="line-height:1.5;font-size:10.5pt"><div class="ss1">${imgTag(sigSrc())}</div>স্বাক্ষর<br>প্রধান শিক্ষক / ভারপ্রাপ্ত শিক্ষক/শিক্ষিকা<br>(শীলমোহর)<div class="ss1 st">${imgTag(stampSrc())}</div></div>
      <div class="ctr b" style="line-height:1.5;font-size:10.5pt">স্বাক্ষর<br>অবর বিদ্যালয় পরিদর্শক<br>(শীলমোহর)</div></div>
  </div>`;
  return [page1,page2];
}
// one diagonal line across each empty caste column group (as in the printed form)
function drawDiagonals(root){
  root.querySelectorAll(".stwrap").forEach(w=>{
    w.querySelectorAll(".dg").forEach(s=>s.remove());
    const box=w.getBoundingClientRect(), z=parseFloat(getComputedStyle(w.closest(".zoomwrap")||w).zoom)||1;
    const groups={}; w.querySelectorAll("td[data-dg]").forEach(td=>(groups[td.dataset.dg]=groups[td.dataset.dg]||[]).push(td));
    let lines="";
    for(const g in groups){ const rs=groups[g].map(td=>td.getBoundingClientRect());
      const L=Math.min(...rs.map(r=>r.left)),R=Math.max(...rs.map(r=>r.right)),Tp=Math.min(...rs.map(r=>r.top)),B=Math.max(...rs.map(r=>r.bottom));
      const sx=v=>(v-box.left)/z, sy=v=>(v-box.top)/z;
      // a thin rotated line (no SVG: the PDF maker cannot draw inline SVG reliably)
      const x1=sx(L+(R-L)*0.15), y1=sy(B), x2=sx(R-(R-L)*0.1), y2=sy(Tp), len=Math.hypot(x2-x1,y2-y1), ang=Math.atan2(y2-y1,x2-x1)*180/Math.PI;
      lines+=`<div class="dg" style="left:${x1}px;top:${y1}px;width:${len}px;transform:rotate(${ang}deg)"></div>`; }
    if(lines) w.insertAdjacentHTML("beforeend",lines);
  });
}
function fitRetZoom(){
  const w=innerW($("retPreview")); if(!w) return;
  $("retPreview").style.setProperty("--rz",Math.min(1,(w-4)/(420*96/25.4)).toFixed(3));
}
function renderRet(){
  const {y,m}=sel.ret, [a,b]=retPages(y,m);
  $("retPreview").innerHTML=`<div class="pagebar wide noprint"><span>${monthName(y,m)} — Page 1 (‘ক’ অংশ)</span>
      <span><button class="btn" data-retprint>${ICON.print}Print (2 pages)</button> <button class="btn primary" data-retdl="0">${ICON.dl}Download page 1</button></span></div>
    <div class="zoomwrap"><div class="paper a3">${a}</div></div>
    <div class="pagebar wide noprint"><span>Page 2 (‘খ’ ও ‘গ’ অংশ)</span><span><button class="btn primary" data-retdl="1">${ICON.dl}Download page 2</button></span></div>
    <div class="zoomwrap"><div class="paper a3">${b}</div></div>`;
  fitRetZoom(); drawDiagonals($("retPreview"));
}
const A3={format:"a3",orientation:"landscape",w:"420mm",h:"296.5mm"};
const retFile=s=>`Monthly_Return_${MONTHS[sel.ret.m]}_${sel.ret.y}${s||""}.pdf`;
$("retPreview").addEventListener("click",e=>{
  if(e.target.closest("button[data-retprint]")){ window.print(); return; }   // both pages, A3 landscape
  const b=e.target.closest("button[data-retdl]"); if(!b) return;
  const i=+b.dataset.retdl; downloadPdf([$("retPreview").querySelectorAll(".paper")[i]],retFile("_page"+(i+1)),b,A3);});
$("retDl").onclick=e=>downloadPdf([...$("retPreview").querySelectorAll(".paper")],retFile(),e.currentTarget,A3);
window.addEventListener("resize",()=>{ if(activeTab()==="ret"){fitRetZoom();drawDiagonals($("retPreview"));} });
