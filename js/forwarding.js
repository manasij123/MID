/* ================= FORWARDING ================= */
function fmtDate(iso){ if(!iso) return ""; const [y,m,d]=iso.split("-"); return `${d}/${m}/${y}`; }
function fill(t,y,m){return String(t).replace(/\{MONTH\}/g,MONTHS[m]).replace(/\{YEAR\}/g,y);}
function renderFwdControls(){
  const d=state.fwd[key(sel.fwd.y,sel.fwd.m)]||{};
  if(document.activeElement!==$("fwdRef")) $("fwdRef").value=d.ref||"";
  if(document.activeElement!==$("fwdDate")) $("fwdDate").value=d.date||"";
  $("fwdEditTitle").textContent=`Letter details — ${monthName(sel.fwd.y,sel.fwd.m)}`;
}
function renderFwd(){
  const {y,m}=sel.fwd, s=state.settings, d=state.fwd[key(y,m)]||{};
  const dots="……………………..";
  const paras=fill(s.body,y,m).split(/\n\s*\n/).map(p=>`<p>${esc(p.trim())}</p>`).join("");
  const toLines=s.to.split("\n").filter(Boolean).map(l=>`<p>${esc(l)}</p>`).join("");
  const sign=s.sign.split("\n").map(esc).join("<br>");
  $("fwdPreview").innerHTML=`<div class="pagebar noprint"><span>${monthName(y,m)}</span>
      <span><button class="btn" data-fwdprint>${ICON.print}Print</button> <button class="btn primary" data-fwddl>${ICON.dl}Download PDF</button></span></div>
  <div class="paper"><div class="letter">
    <div class="lh"><div class="nm">${esc(s.name)}</div><div class="ad">${esc(s.addr).replace(/ {2,}/g,m=>"&nbsp;".repeat(m.length))}</div><div class="ad">${esc(s.line2).replace(/ {2,}/g,m=>"&nbsp;".repeat(m.length))}</div></div>
    <div class="refdate"><span>Ref No.- ${d.ref?esc(d.ref):dots}</span><span>Date- ${d.date?`…………${fmtDate(d.date)}…………`:"………………….……"}</span></div>
    <div class="to"><p>To,</p><div style="height:6px"></div>${toLines}</div>
    <div class="sub">${esc(fill(s.sub,y,m))}</div>
    <p><b>Sir,</b></p>
    <div class="body">${paras}</div>
    <p><b>Enclosure:</b> ${esc(s.encl)}</p>
    <div class="sig">
      <div>Yours faithfully,</div>
      <div class="sigimg">${imgTag(sigSrc())}</div>
      <div class="line">${sign}</div>
      <div class="stamp">${imgTag(stampSrc())}</div>
    </div>
  </div></div>`;
  fitPaperZoom();
}
function saveFwd(){
  if(READONLY) return;
  const k=key(sel.fwd.y,sel.fwd.m);
  const ref=$("fwdRef").value.trim(), date=$("fwdDate").value;
  state.fwd[k]={ref,date,saved:true};
  save(); flash($("fwdSaved"),"✓ Saved "+monthName(sel.fwd.y,sel.fwd.m));
  renderFwd();
}
$("fwdRef").addEventListener("input",saveFwd);
$("fwdDate").addEventListener("change",saveFwd);
const fwdFile=()=>`MDM_UC_Forwarding_${MONTHS[sel.fwd.m]}_${sel.fwd.y}.pdf`;
$("fwdDl").onclick=e=>downloadPdf([$("fwdPreview").querySelector(".paper")],fwdFile(),e.currentTarget);
$("fwdPreview").addEventListener("click",e=>{
  const b=e.target.closest("button"); if(!b) return;
  if("fwddl" in b.dataset) downloadPdf([$("fwdPreview").querySelector(".paper")],fwdFile(),b);
  else if("fwdprint" in b.dataset) window.print();
});
