/* ================= FORWARDING ================= */
function fmtDate(iso){ if(!iso) return ""; const [y,m,d]=iso.split("-"); return `${d}/${m}/${y}`; }
function fill(t,y,m){return String(t).replace(/\{MONTH\}/g,MONTHS[m]).replace(/\{YEAR\}/g,y);}
function renderFwdControls(){
  yearOptions($("fwdYear"),sel.fwd.y);
  monthButtons($("fwdMonths"),"fwd",k=>!!state.fwd[k]);
  const d=state.fwd[key(sel.fwd.y,sel.fwd.m)]||{};
  $("fwdRef").value=d.ref||""; $("fwdDate").value=d.date||"";
  $("fwdEditTitle").textContent=`Letter details — ${MONTHS[sel.fwd.m]} ${sel.fwd.y}`;
  const s=state.settings;
  $("sName").value=s.name;$("sAddr").value=s.addr;$("sLine2").value=s.line2;$("sTo").value=s.to;
  $("sSub").value=s.sub;$("sBody").value=s.body;$("sEncl").value=s.encl;$("sSign").value=s.sign;
}
function renderFwd(){
  const {y,m}=sel.fwd, s=state.settings, d=state.fwd[key(y,m)]||{};
  const dots="……………………..";
  const paras=fill(s.body,y,m).split(/\n\s*\n/).map(p=>`<p>${esc(p.trim())}</p>`).join("");
  const toLines=s.to.split("\n").filter(Boolean).map(l=>`<p>${esc(l)}</p>`).join("");
  const sign=s.sign.split("\n").map(esc).join("<br>");
  $("fwdPreview").innerHTML=`
  <div class="paper"><div class="letter">
    <div class="lh"><div class="nm">${esc(s.name)}</div><div class="ad">${esc(s.addr).replace(/ {2,}/g,m=>"&nbsp;".repeat(m.length))}</div><div class="ad">${esc(s.line2).replace(/ {2,}/g,m=>"&nbsp;".repeat(m.length))}</div></div>
    <div class="refdate"><span>Ref No.- ${d.ref?esc(d.ref):dots}</span><span>Date- ${d.date?fmtDate(d.date):"………………….……"}</span></div>
    <div class="to"><p>To,</p><div style="height:6px"></div>${toLines}</div>
    <div class="sub">${esc(fill(s.sub,y,m))}</div>
    <p><b>Sir,</b></p>
    <div class="body">${paras}</div>
    <p><b>Enclosure:</b> ${esc(s.encl)}</p>
    <div class="sig">
      <div>Yours faithfully,</div>
      <div class="sigimg">${s.sigImg&&s.sigImg!=="none"?`<img src="${s.sigImg}" alt="">`:""}</div>
      <div class="line">${sign}</div>
      <div class="stamp">${s.stampImg&&s.stampImg!=="none"?`<img src="${s.stampImg}" alt="">`:""}</div>
    </div>
  </div></div>`;
}
function saveFwd(){
  const k=key(sel.fwd.y,sel.fwd.m);
  const ref=$("fwdRef").value.trim(), date=$("fwdDate").value;
  state.fwd[k]={ref,date,saved:true};
  save(); flash($("fwdSaved"),"✓ Saved "+MONTHS[sel.fwd.m]+" "+sel.fwd.y);
  monthButtons($("fwdMonths"),"fwd",k=>!!state.fwd[k]); renderFwd();
}
$("fwdRef").addEventListener("input",saveFwd);
$("fwdDate").addEventListener("change",saveFwd);
$("fwdYear").addEventListener("change",e=>{sel.fwd.y=+e.target.value;state.ui.fwdY=sel.fwd.y;save();renderFwdControls();renderFwd();});
$("fwdMonths").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;sel.fwd.m=+b.dataset.m;state.ui.fwdM=sel.fwd.m;save();renderFwdControls();renderFwd();});
[["sName","name"],["sAddr","addr"],["sLine2","line2"],["sTo","to"],["sSub","sub"],["sBody","body"],["sEncl","encl"],["sSign","sign"]].forEach(([id,f])=>{
  $(id).addEventListener("input",e=>{state.settings[f]=e.target.value;save();renderFwd();});
});
function imgInput(id,field){
  $(id).addEventListener("change",e=>{
    const f=e.target.files[0]; if(!f) return;
    const r=new FileReader();
    r.onload=()=>{ // downscale to keep storage small
      const img=new Image(); img.onload=()=>{
        const c=document.createElement("canvas"); const sc=Math.min(1,400/img.width);
        c.width=img.width*sc; c.height=img.height*sc; c.getContext("2d").drawImage(img,0,0,c.width,c.height);
        state.settings[field]=c.toDataURL("image/png"); save(); renderFwd();
      }; img.src=r.result;
    }; r.readAsDataURL(f);
  });
}
imgInput("sSigImg","sigImg"); imgInput("sStampImg","stampImg");
$("rmSig").onclick=()=>{state.settings.sigImg="none";$("sSigImg").value="";save();renderFwd();};
$("rmStamp").onclick=()=>{state.settings.stampImg="none";$("sStampImg").value="";save();renderFwd();};
$("fwdDl").onclick=e=>downloadPdf([$("fwdPreview").querySelector(".paper")],`MDM_UC_Forwarding_${MONTHS[sel.fwd.m]}_${sel.fwd.y}.pdf`,e.currentTarget);
