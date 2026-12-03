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
      <div class="sigimg">${imgTag(sigSrc())}</div>
      <div class="line">${sign}</div>
      <div class="stamp">${imgTag(stampSrc())}</div>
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
/* ---- signature / stamp upload: kept only in this browser (localStorage), never part of the website ----
   An SVG is cleaned, cropped to its ink, padded to the box ratio used on the pages (so it is never stretched)
   and, for signatures, recoloured. A picture (PNG/JPG) is kept as it is, scaled down only if very large. */
const SIGN_COLOR="#001CAB";
const IMG_SLOTS={  // h/w ratio of the box on the pages (cm), recolour?
  sigImg:{ratio:1.70/6.15,recolor:true,input:"sSigImg",status:"stSig"},
  stampImg:{ratio:1.70/6.06,recolor:false,input:"sStampImg",status:"stStamp"},
  ajmiraImg:{ratio:1.21/4.81,recolor:true,input:"sAjmiraImg",status:"stAjmira"}
};
const toDataUri=svg=>"data:image/svg+xml;base64,"+btoa(unescape(encodeURIComponent(svg)));
function prepareSvg(text,slot){
  const doc=new DOMParser().parseFromString(text,"image/svg+xml");
  const s=doc.documentElement;
  if(!s||s.nodeName.toLowerCase()!=="svg"||doc.querySelector("parsererror")) throw new Error("not a valid SVG file");
  // nothing that could run code
  s.querySelectorAll("script,foreignObject").forEach(n=>n.remove());
  s.querySelectorAll("*").forEach(n=>[...n.attributes].forEach(a=>{
    if(/^on/i.test(a.name)||(/href$/i.test(a.name)&&!/^(#|data:image\/)/i.test(a.value.trim()))) n.removeAttribute(a.name);}));
  [...s.attributes].forEach(a=>{if(/^on/i.test(a.name)) s.removeAttribute(a.name);});
  if(slot.recolor){  // every coloured fill/stroke becomes the signature colour; white and "none" stay
    const keep=v=>/^(none|transparent|white|#fff(fff)?|url\(.*\)|inherit|currentcolor)$/i.test(v.trim());
    s.querySelectorAll("*").forEach(n=>{
      ["fill","stroke"].forEach(k=>{const v=n.getAttribute(k); if(v&&!keep(v)) n.setAttribute(k,SIGN_COLOR);});
      const st=n.getAttribute("style");
      if(st) n.setAttribute("style",st.replace(/(fill|stroke)\s*:\s*([^;]+)/gi,(m,k,v)=>keep(v)?m:`${k}:${SIGN_COLOR}`));
    });
    s.querySelectorAll("style").forEach(n=>{n.textContent=n.textContent.replace(/(fill|stroke)\s*:\s*([^;}]+)/gi,(m,k,v)=>keep(v)?m:`${k}:${SIGN_COLOR}`);});
  }
  // measure the ink in the page (hidden), in the SVG's own units
  const host=document.createElement("div");
  host.style.cssText="position:fixed;left:-99999px;top:0;visibility:hidden";
  const live=document.importNode(s,true); host.appendChild(live); document.body.appendChild(host);
  let x0=1e15,y0=1e15,x1=-1e15,y1=-1e15;
  try{
    const inv=live.getCTM().inverse();
    live.querySelectorAll("path,rect,circle,ellipse,polygon,polyline,line,image,text,use").forEach(e=>{
      if(e.closest("clipPath,defs,mask,symbol,pattern,marker")) return;
      const q=e.getBBox(); if(!q.width&&!q.height) return;
      const t=inv.multiply(e.getCTM());
      [[q.x,q.y],[q.x+q.width,q.y],[q.x,q.y+q.height],[q.x+q.width,q.y+q.height]].forEach(([x,y])=>{
        const p=new DOMPoint(x,y).matrixTransform(t);
        x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y);});
    });
    const vb=live.viewBox.baseVal;  // keep inside the original canvas (drawings may be clipped to it)
    if(vb&&vb.width&&vb.height){x0=Math.max(vb.x,x0);y0=Math.max(vb.y,y0);x1=Math.min(vb.x+vb.width,x1);y1=Math.min(vb.y+vb.height,y1);}
  } finally { host.remove(); }
  if(!(x1>x0&&y1>y0)) throw new Error("the SVG has no drawing in it");
  let x=x0,y=y0,w=x1-x0,h=y1-y0;
  if(h/w<slot.ratio){const nh=w*slot.ratio;y-=(nh-h)/2;h=nh;}else{const nw=h/slot.ratio;x-=(nw-w)/2;w=nw;}
  const f=v=>String(+v.toFixed(2));
  s.setAttribute("width",f(w)); s.setAttribute("height",f(h));
  s.setAttribute("viewBox",[x,y,w,h].map(f).join(" "));
  s.setAttribute("preserveAspectRatio","xMidYMid meet");
  return toDataUri(new XMLSerializer().serializeToString(s));
}
function prepareRaster(dataUrl){
  return new Promise((ok,bad)=>{const img=new Image();
    img.onload=()=>{const sc=Math.min(1,1500/img.width);
      if(sc===1){ok(dataUrl);return;}
      const c=document.createElement("canvas"); c.width=Math.round(img.width*sc); c.height=Math.round(img.height*sc);
      c.getContext("2d").drawImage(img,0,0,c.width,c.height); ok(c.toDataURL("image/png"));};
    img.onerror=()=>bad(new Error("this picture could not be read")); img.src=dataUrl;});
}
const readFile=(f,asText)=>new Promise((ok,bad)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>bad(r.error);asText?r.readAsText(f):r.readAsDataURL(f);});
function renderAllSigned(){ renderFwd(); if(typeof renderIfa==="function") renderIfa(); if(typeof renderRet==="function") renderRet(); }
function renderSigStatus(){
  Object.entries(IMG_SLOTS).forEach(([field,slot])=>{const v=state.settings[field];
    $(slot.status).textContent=v==="none"?"— removed":v?"— ✓ uploaded":(field==="sigImg"?BUILTIN.dipen:field==="stampImg"?BUILTIN.stamp:BUILTIN.ajmira)?"— ✓ built in":"— not uploaded yet";});
}
Object.entries(IMG_SLOTS).forEach(([field,slot])=>{
  $(slot.input).addEventListener("change",async e=>{
    const f=e.target.files[0]; if(!f) return;
    try{
      const isSvg=f.type==="image/svg+xml"||/\.svg$/i.test(f.name);
      const val=isSvg?prepareSvg(await readFile(f,true),slot):await prepareRaster(await readFile(f,false));
      const old=state.settings[field]; state.settings[field]=val;
      if(!save()){state.settings[field]=old; return;}
      renderSigStatus(); renderAllSigned();
    }catch(err){ alert("Could not use this file: "+err.message); }
    e.target.value="";
  });
});
[["rmSig","sigImg"],["rmStamp","stampImg"],["rmAjmira","ajmiraImg"]].forEach(([id,field])=>{
  $(id).onclick=()=>{state.settings[field]="none";save();renderSigStatus();renderAllSigned();};
});
renderSigStatus();
$("fwdDl").onclick=e=>downloadPdf([$("fwdPreview").querySelector(".paper")],`MDM_UC_Forwarding_${MONTHS[sel.fwd.m]}_${sel.fwd.y}.pdf`,e.currentTarget);
