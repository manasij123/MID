/* ---------- fonts of the paper pages ----------
   A font is used when it is installed on the device, or when its file was uploaded under Settings → Fonts.
   Uploaded files are kept in this browser (localStorage) and, with a server, in the members-only "signs" row,
   so a phone gets the same fonts as the computer. The font files are never part of the website. */
const FKEY="mid-fonts-v1";
// slot -> [label, font-family on the page, weight, size-adjust, how to recognise the file name]
const FONT_SLOTS={
  bn: ["SolaimanLipi (Bangla, Return)","MID Bangla",400,"117%",/solaiman/i],
  ap: ["Aparajita (English, Return)","MID Latin",400,"138%",/aparaj/i],
  cal:["Calibri (dates, Return)","MID Calibri",400,"",/calibri/i],
  cmb:["Cambria Bold (IFA)","MID Cambria",700,"",/cambria.*(bold|bd)|cambriab|cambriaz/i],
  cm: ["Cambria (IFA)","MID Cambria",400,"",/cambria/i]};
const FONT_LOCAL={bn:"SolaimanLipi",ap:"Aparajita",cal:"Calibri",cm:"Cambria",cmb:"Cambria"};
function loadFonts(){let f={};try{f=JSON.parse(localStorage.getItem(FKEY))||{};}catch(e){}return f;}
function saveFonts(f){ try{localStorage.setItem(FKEY,JSON.stringify(f||{}));return true;}catch(e){return false;} }
function fontAvail(fam,fb){ // true when the font is installed or uploaded (text width differs from the fallback)
  const c=document.createElement("canvas").getContext("2d"), t="বিদ্যালয়ের মাসিক বিবরণী 0123456789 Deshbandhu";
  c.font=`40px "${fam}",${fb}`; const a=c.measureText(t).width; c.font=`40px ${fb}`; return Math.abs(a-c.measureText(t).width)>0.5;}
// uploaded Aparajita, also used for the English characters inside Bangla text (see "MID Eng" in css/return.css).
// Its bold uses the same file, as css/return.css does on a computer that has only aparajita.ttf.
const engFace=(src,w)=>`@font-face{font-family:"MID Eng";font-weight:${w};src:url(${src});size-adjust:138%;unicode-range:U+0000-024F,U+2000-206F,U+20B9}`;
function fontCss(f){ let css="";
  for(const k in FONT_SLOTS){ if(!f[k]) continue; const [,fam,w,sz]=FONT_SLOTS[k];
    const face=wt=>`@font-face{font-family:"${fam}";font-weight:${wt};src:url(${f[k]})${sz?`;size-adjust:${sz}`:""}}`;
    css+=face(w);
    if(k==="ap") css+=face(700)+engFace(f[k],400)+engFace(f[k],700); }
  return css; }
function applyFonts(){
  const f=loadFonts();
  let st=$("fontUp"); if(!st){st=document.createElement("style");st.id="fontUp";document.head.appendChild(st);}
  st.textContent=fontCss(f);
  const show=()=>{ const el=$("fontStatus"); if(!el) return;
    el.innerHTML=Object.keys(FONT_SLOTS).map(k=>{ const up=!!f[k], inst=fontAvail(FONT_LOCAL[k],"monospace");
      return `${FONT_SLOTS[k][0]}: ${up?"✓ uploaded":inst?"✓ installed on this device only":"✗ missing"}`; }).join("<br>"); };
  const fams=[...new Set(Object.values(FONT_SLOTS).map(s=>s[1]))];
  (document.fonts?Promise.all(fams.map(x=>document.fonts.load(`12pt "${x}"`).catch(()=>{}))):Promise.resolve())
    .then(()=>{show(); if(activeTab()==="ret"){fitRetZoom();drawDiagonals($("retPreview"));}});
}
const readFontFile=file=>new Promise((ok,bad)=>{const rd=new FileReader();rd.onload=()=>ok(rd.result);rd.onerror=bad;rd.readAsDataURL(file);});
$("fontFiles").addEventListener("change",async e=>{
  const files=[...e.target.files]; e.target.value=""; if(!files.length) return;
  const f=loadFonts(), used=[], skipped=[];
  for(const file of files){
    const k=Object.keys(FONT_SLOTS).find(s=>FONT_SLOTS[s][4].test(file.name));
    if(!k){ skipped.push(file.name); continue; }
    f[k]=await readFontFile(file); used.push(FONT_SLOTS[k][0]); }
  if(!saveFonts(f)) alert("The fonts could not be kept in this browser (storage full).");
  applyFonts();
  if(window.Cloud&&Cloud.role==="admin") Cloud.queue();   // to the server, for every device
  if(skipped.length) alert("Not recognised (the file name must contain SolaimanLipi, Aparajita, Calibri or Cambria):\n"+skipped.join("\n"));
});
$("fontClear").onclick=()=>{
  if(!confirm(window.Cloud?"Remove the uploaded fonts here and on the server?":"Remove the uploaded fonts?")) return;
  saveFonts({}); applyFonts(); if(window.Cloud&&Cloud.role==="admin") Cloud.queue();
  alert("Uploaded fonts removed. Reload the page to see the change.");
};
