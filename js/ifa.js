/* ================= IFA ================= */
const n=v=>(v===""||v==null||isNaN(+v))?null:+v;
const pad=v=>v==null?"":String(v).padStart(2,"0");
function hasEnroll(d){return d&&d.cls&&d.cls.some(c=>c.g!==""||c.b!=="");}
function hasTabs(c){return ["g4","b4"].some(f=>c[f]!==""&&c[f]!=null);}
function hasIfa(k){const d=state.ifa[k];return !!(d&&(d.mode||(d.cls&&d.cls.some(hasTabs))));}
const modeOf=k=>(state.ifa[k]&&state.ifa[k].mode)||"";
// enrolment for a month: its own, else latest earlier month that has one, else default
function enrollFor(k){
  if(hasEnroll(state.ifa[k])) return state.ifa[k].cls.map(c=>({g:c.g,b:c.b}));
  const earlier=Object.keys(state.ifa).filter(x=>x<k&&hasEnroll(state.ifa[x])).sort();
  if(earlier.length) return state.ifa[earlier.at(-1)].cls.map(c=>({g:c.g,b:c.b}));
  return DEFAULT_ENROLL.map(c=>({...c}));
}
function monthData(k){
  const e=enrollFor(k), d=state.ifa[k];
  return CLASSES.map((_,i)=>{
    const c=(d&&d.cls&&d.cls[i])||{};
    return {g:e[i].g,b:e[i].b,g4:c.g4??"",b4:c.b4??"",g13:c.g13??"",b13:c.b13??"",mx:c.mx??""};
  });
}
function calc(c){
  const g=n(c.g)||0,b=n(c.b)||0, entered=hasTabs(c);
  // ≥4 is typed in; 1-3 is always 0 (old booklet months may keep their recorded 1-3);
  // 0 tablet = enrolled − ≥4 − 1-3
  const g4=n(c.g4)||0, b4=n(c.b4)||0, g13=n(c.g13)||0, b13=n(c.b13)||0;
  return {g,b,entered,
    g4:entered?g4:null, b4:entered?b4:null, g13:entered?g13:null, b13:entered?b13:null,
    g0:entered? g-g4-g13:null,
    b0:entered? b-b4-b13:null};
}
function renderIfaControls(){
  yearOptions($("ifaYear"),sel.ifa.y);
  monthButtons($("ifaMonths"),"ifa",hasIfa);
  $("ifaEditTitle").textContent=`Data — ${MONTHS[sel.ifa.m]} ${sel.ifa.y}`;
  const rows=monthData(key(sel.ifa.y,sel.ifa.m));
  const inp=(i,f,v)=>`<td><input inputmode="numeric" data-i="${i}" data-f="${f}" value="${esc(v)}"></td>`;
  $("ifaEntry").innerHTML=rows.map((c,i)=>{
    const r=calc(c);
    return `<tr><td class="cls">${CLASSES[i].replace("Class ","")}</td>${inp(i,"g",c.g)}${inp(i,"b",c.b)}${inp(i,"mx",c.mx)}
      <td class="calc ${r.g0<0?"neg":""}" id="g0-${i}">${r.g0??"–"}</td><td class="fixed">${n(c.g13)||0}</td>${inp(i,"g4",c.g4)}
      <td class="calc ${r.b0<0?"neg":""}" id="b0-${i}">${r.b0??"–"}</td><td class="fixed">${n(c.b13)||0}</td>${inp(i,"b4",c.b4)}</tr>`;
  }).join("");
  $("ifaMode").value=modeOf(key(sel.ifa.y,sel.ifa.m));
}
$("ifaEntry").addEventListener("input",e=>{
  const t=e.target; if(!t.dataset.f) return;
  t.value=t.value.replace(/[^0-9]/g,"");
  const k=key(sel.ifa.y,sel.ifa.m);
  const rows=monthData(k);
  // collect all inputs of the month (so inherited enrolment gets stored with it)
  $("ifaEntry").querySelectorAll("input").forEach(x=>{rows[+x.dataset.i][x.dataset.f]=x.value;});
  state.ifa[k]={...(state.ifa[k]||{}),cls:rows};
  save(); flash($("ifaSaved"),"✓ Saved "+MONTHS[sel.ifa.m]+" "+sel.ifa.y);
  rows.forEach((c,i)=>{const r=calc(c);
    $("g0-"+i).textContent=r.g0??"–";$("g0-"+i).classList.toggle("neg",r.g0<0);
    $("b0-"+i).textContent=r.b0??"–";$("b0-"+i).classList.toggle("neg",r.b0<0);});
  monthButtons($("ifaMonths"),"ifa",hasIfa);
  renderIfa();
});
$("ifaYear").addEventListener("change",e=>{sel.ifa.y=+e.target.value;state.ui.ifaY=sel.ifa.y;save();renderIfaControls();renderIfa();});
$("ifaMonths").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;sel.ifa.m=+b.dataset.m;state.ui.ifaM=sel.ifa.m;save();renderIfaControls();renderIfa();});
$("ifaMode").addEventListener("change",e=>{
  const k=key(sel.ifa.y,sel.ifa.m), v=e.target.value;
  const d=state.ifa[k]||{cls:monthData(k)};
  if(v) d.mode=v; else delete d.mode;
  state.ifa[k]=d; save(); flash($("ifaSaved"),"✓ Saved "+MONTHS[sel.ifa.m]+" "+sel.ifa.y);
  monthButtons($("ifaMonths"),"ifa",hasIfa); renderIfa();
});
$("ifaPreview").addEventListener("click",e=>{
  const b=e.target.closest("button"); if(!b) return;
  const paper=$("ifaPreview").querySelector(".paper");
  if("ifadl" in b.dataset) downloadPdf([paper],ifaFile(),b);
  else if("ifaprint" in b.dataset) window.print();
});
$("ifaDlMonth").onclick=e=>downloadPdf([$("ifaPreview").querySelector(".paper")],ifaFile(),e.currentTarget);
$("ifaClear").onclick=()=>{
  const k=key(sel.ifa.y,sel.ifa.m);
  if(!state.ifa[k]||!confirm(`Clear IFA data of ${MONTHS[sel.ifa.m]} ${sel.ifa.y}?`)) return;
  delete state.ifa[k]; save(); renderIfaControls(); renderIfa();
};
$("ifaCopyEnroll").onclick=()=>{
  const {y,m}=sel.ifa, src=enrollFor(key(y,m));
  if(!confirm(`Copy this enrolment to ${MONTHS[m]}–December ${y}? (Tablet numbers stay as they are.)`)) return;
  for(let i=m;i<12;i++){
    const k=key(y,i), rows=monthData(k);
    rows.forEach((c,j)=>{c.g=src[j].g;c.b=src[j].b;});
    state.ifa[k]={...(state.ifa[k]||{}),cls:rows};
  }
  save(); renderIfaControls(); renderIfa(); flash($("ifaSaved"),"✓ Enrolment copied");
};
// one month per A4 page, like the IFA booklet docx; only the selected month is shown / printed / downloaded
function ifaPage(y,m){
  const k=key(y,m), md=modeOf(k);
  const rows=monthData(k).map((c,i)=>Object.assign(calc(c),{mx:c.mx}));
  const T={g0:0,g13:0,g4:0,b0:0,b13:0,b4:0}, any=rows.some(r=>r.entered);
  rows.forEach(r=>{if(r.entered){for(const f in T)T[f]+=(r[f]||0);}});
  const cells=v=>v.map((x,j)=>`<td class="v${j===2?" gb":""}">${x==null?"":pad(x)}</td>`).join("");
  const six=(a,b,c,d,e,f)=>cells([a,b,c,d,e,f]), blank=cells([null,null,null,null,null,null]), zero=cells([0,0,0,0,0,0]);
  const mxs=v=>v?`...${pad(+v)}.....`:"............";
  const lab=(name,g,b,tot,mx)=>`<td class="lb">${name}<br>Girls …${g}…<br>Boys …${b}…<br>Total no. of student enrolled……${tot}……….<br>Maximum attendance&nbsp; in the reporting month ${mx}</td>`;
  const vac=md==="vac";
  let body=rows.map((r,i)=>`<tr class="cr">${lab(CLASSES[i],pad(r.g),pad(r.b),pad(r.g+r.b),mxs(r.mx))}
      ${vac?(i===0?`<td class="vac" colspan="6" rowspan="6">V A C A T I O N</td>`:""):md==="nil"?zero:r.entered?six(r.g0,r.g13,r.g4,r.b0,r.b13,r.b4):blank}</tr>`).join("");
  body+=`<tr class="cr">${lab("Class V","……","……","……………","............")}${vac?"":(md==="nil"||any)?zero:blank}</tr>`;
  const s=state.settings, sig=s.sigImg&&s.sigImg!=="none"?`<img src="${s.sigImg}" alt="">`:"", st=s.stampImg&&s.stampImg!=="none"?`<img src="${s.stampImg}" alt="">`:"";
  return `<div class="ifa1">
    <div class="t">Monthly Compliance Report of&nbsp; IFA Supplementation under Junior Weekly Iron Folic Acid Supplementation Programme</div>
    <div class="sch">Name of the school: ${esc(schoolTitle())}</div>
    <div class="rep">Report for the month of <span class="u">${MONTHS[m]}</span> year <span class="u">${y}</span></div>
    <table>
      <colgroup><col style="width:29.1%"><col style="width:12.9%"><col style="width:11.3%"><col style="width:11.7%"><col style="width:9.9%"><col style="width:12.3%"><col style="width:12.8%"></colgroup>
      <tr class="h1"><th rowspan="3" class="lb">Total no. of student enrolled in each class</th><th colspan="3" class="c gb">Girls</th><th colspan="3" class="c">Boys</th></tr>
      <tr class="h2"><th colspan="3" class="gb">No. of tablets consumed in a month</th><th colspan="3">No. of tablets consumed in a month</th></tr>
      <tr class="h3"><th>0&nbsp; tablet</th><th>1-3 tablet</th><th class="gb">≥ 4 tablet</th><th>0&nbsp; tablet</th><th>1-3 tablet</th><th>≥ 4 tablet</th></tr>
      ${body}
      <tr class="tr"><td class="lb">Total</td>${vac?"":md==="nil"?zero:any?six(T.g0,T.g13,T.g4,T.b0,T.b13,T.b4):blank}</tr>
    </table>
    <div class="note">This will a perforated booklet of 100 pages. One part to be kept with school and the other part to be submitted to the SI for Block level compilation.</div>
    <div class="sig"><div class="sg">${sig}</div><div class="st">${st}</div></div>
  </div>`;
}
// "DESHBANDHU PRATHAMIK VIDYALAYA" -> "Deshbandhu Prathamik Vidyalaya"
const schoolTitle=()=>String(state.settings.name||"").toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
function renderIfa(){
  const {y,m}=sel.ifa;
  $("ifaPreview").innerHTML=`<div class="pagebar noprint"><span>${MONTHS[m]} ${y}</span>
      <span><button class="btn" data-ifaprint>🖨 Print</button> <button class="btn primary" data-ifadl>⬇ Download PDF</button></span></div>
    <div class="paper">${ifaPage(y,m)}</div>`;
}
const ifaFile=()=>`IFA_Report_${MONTHS[sel.ifa.m]}_${sel.ifa.y}.pdf`;
