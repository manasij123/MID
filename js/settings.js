/* ================= SETTINGS: school & letter, signatures, fonts, backup, server ================= */
function showSetSec(s){
  const btns=[...document.querySelectorAll("#setNav button")].filter(b=>getComputedStyle(b).display!=="none");
  if(!btns.some(b=>b.dataset.sec===s)) s=btns.length?btns[0].dataset.sec:"fonts";
  document.querySelectorAll("#setNav button").forEach(b=>b.setAttribute("aria-current",b.dataset.sec===s?"page":"false"));
  document.querySelectorAll(".setsec").forEach(x=>x.classList.toggle("on",x.dataset.sec===s));
  state.ui.setSec=s; saveUi();
}
$("setNav").addEventListener("click",e=>{const b=e.target.closest("button"); if(b) showSetSec(b.dataset.sec);});
document.addEventListener("click",e=>{const a=e.target.closest("[data-goset]"); if(!a) return; e.preventDefault(); showTab("set"); showSetSec(a.dataset.goset);});
const SCHOOL_FIELDS=[["sName","name"],["sAddr","addr"],["sLine2","line2"],["sTo","to"],["sSub","sub"],["sBody","body"],["sEncl","encl"],["sSign","sign"]];
function renderSettings(){
  SCHOOL_FIELDS.forEach(([id,f])=>{ if(document.activeElement!==$(id)) $(id).value=state.settings[f]??""; });
  renderSigStatus();
  if(typeof renderServerInfo==="function") renderServerInfo();
  showSetSec(state.ui.setSec||"school");
}
SCHOOL_FIELDS.forEach(([id,f])=>{
  $(id).addEventListener("input",e=>{ if(READONLY) return; state.settings[f]=e.target.value; save(); });
});

/* ---- signature / stamp upload ----
   An SVG is cleaned, cropped to its ink, padded to the box ratio used on the pages (so it is never stretched)
   and, for signatures, recoloured. A picture (PNG/JPG) is kept as it is, scaled down only if very large.
   Without a server they stay only in this browser; with a server they are kept there, readable only by
   the people who can sign in. */
const SIGN_COLOR="#001CAB";
const IMG_SLOTS={  // h/w ratio of the box on the pages (cm), recolour?
  sigImg:{ratio:1.70/6.15,recolor:true,input:"sSigImg",status:"stSig",prev:"pvSig",builtin:"dipen"},
  stampImg:{ratio:1.70/6.06,recolor:false,input:"sStampImg",status:"stStamp",prev:"pvStamp",builtin:"stamp"},
  ajmiraImg:{ratio:1.21/4.81,recolor:true,input:"sAjmiraImg",status:"stAjmira",prev:"pvAjmira",builtin:"ajmira"}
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
function renderSigStatus(){
  Object.entries(IMG_SLOTS).forEach(([field,slot])=>{const v=state.settings[field], bi=BUILTIN[slot.builtin];
    const st=$(slot.status);
    st.className=v&&v!=="none"||(!v&&bi)?"okc":"warnc";
    st.textContent=v==="none"?"— removed":v?"— ✓ uploaded":bi?"— ✓ on this computer":"— not uploaded yet";
    $(slot.prev).innerHTML=imgTag(pickImg(v,bi))||'<span class="hint">no image</span>';});
  $("signWhere").textContent=CLOUD_ON
    ?"Server on: the signatures and stamp are kept on the server, readable only by people who can sign in. They are never in the website code or on GitHub."
    :"No server: the signatures and stamp stay only in this browser. Upload them again on another computer or browser.";
}
function renderAllSigned(){ renderSigStatus(); const t=activeTab(); if(t==="fwd") renderFwd(); if(t==="ifa") renderIfa(); if(t==="ret") renderRet(); }
Object.entries(IMG_SLOTS).forEach(([field,slot])=>{
  $(slot.input).addEventListener("change",async e=>{
    const f=e.target.files[0]; if(!f) return;
    try{
      const isSvg=f.type==="image/svg+xml"||/\.svg$/i.test(f.name);
      const val=isSvg?prepareSvg(await readFile(f,true),slot):await prepareRaster(await readFile(f,false));
      const old=state.settings[field]; state.settings[field]=val;
      if(!save()){state.settings[field]=old; return;}
      renderAllSigned();
    }catch(err){ alert("Could not use this file: "+err.message); }
    e.target.value="";
  });
});
[["rmSig","sigImg"],["rmStamp","stampImg"],["rmAjmira","ajmiraImg"]].forEach(([id,field])=>{
  $(id).onclick=()=>{state.settings[field]="none";save();renderAllSigned();};
});
