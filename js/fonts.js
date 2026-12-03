/* ---------- fonts (installed locally or uploaded once, kept in localStorage) ---------- */
const FKEY="mid-fonts-v1";
function loadFonts(){let f={};try{f=JSON.parse(localStorage.getItem(FKEY))||{};}catch(e){}return f;}
function fontAvail(fam,fb){ // true when the font is installed or uploaded (text width differs from the fallback)
  const c=document.createElement("canvas").getContext("2d"), t="বিদ্যালয়ের মাসিক বিবরণী 0123456789 Deshbandhu";
  c.font=`40px "${fam}",${fb}`; const a=c.measureText(t).width; c.font=`40px ${fb}`; return Math.abs(a-c.measureText(t).width)>0.5;}
function applyFonts(){
  const f=loadFonts(); let css="";
  if(f.bn) css+=`@font-face{font-family:"MID Bangla";src:url(${f.bn});size-adjust:133.3%}`;
  if(f.ap) css+=`@font-face{font-family:"MID Latin";src:url(${f.ap});size-adjust:133.3%}`;
  let st=$("fontUp"); if(!st){st=document.createElement("style");st.id="fontUp";document.head.appendChild(st);}
  st.textContent=css;
  const show=()=>{ const bn=fontAvail("SolaimanLipi","monospace")||!!f.bn, ap=fontAvail("Aparajita","monospace")||!!f.ap;
    $("fontStatus").innerHTML=`SolaimanLipi: ${bn?"✓ আছে":"✗ নেই (Noto Sans Bengali দিয়ে দেখাচ্ছে)"}<br>Aparajita: ${ap?"✓ আছে":"✗ নেই (Times দিয়ে দেখাচ্ছে)"}`;};
  (document.fonts?document.fonts.load('12pt "MID Bangla"').then(()=>document.fonts.load('12pt "MID Latin"')):Promise.resolve())
    .catch(()=>{}).then(()=>{show(); if(state.ui.tab==="ret"){fitRetZoom();drawDiagonals($("retPreview"));}});
}
[["fontBn","bn"],["fontAp","ap"]].forEach(([id,k])=>$(id).addEventListener("change",e=>{
  const file=e.target.files[0]; if(!file) return; const rd=new FileReader();
  rd.onload=()=>{const f=loadFonts(); f[k]=rd.result;
    try{localStorage.setItem(FKEY,JSON.stringify(f));}catch(err){alert("ফন্ট সেভ করা গেল না (storage full)। এই সেশনে ব্যবহার হবে।");}
    const st=document.createElement("style");st.textContent=`@font-face{font-family:"${k==="bn"?"MID Bangla":"MID Latin"}";src:url(${rd.result});size-adjust:133.3%}`;document.head.appendChild(st);
    applyFonts(); e.target.value="";};
  rd.readAsDataURL(file);}));
$("fontClear").onclick=()=>{try{localStorage.removeItem(FKEY);}catch(e){} applyFonts(); alert("Uploaded fonts removed. Reload the page to see the change.");};
