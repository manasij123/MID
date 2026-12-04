/* ---------- PDF download ---------- */
const A4={format:"a4",orientation:"portrait",w:"210mm",h:"296.5mm"};
function printOnly(papers){
  const all=[...document.querySelectorAll(".paper")];
  all.forEach(p=>{if(!papers.includes(p))p.classList.add("skip");});
  const done=()=>{all.forEach(p=>p.classList.remove("skip"));window.removeEventListener("afterprint",done);};
  window.addEventListener("afterprint",done); window.print(); setTimeout(done,1500);
}
// copy of a page at its exact paper size, without the on-screen shadow or zoom
function paperClone(p,size){ const c=p.cloneNode(true);
  Object.assign(c.style,{boxShadow:"none",margin:"0",width:size.w,height:size.h,minHeight:"0",overflow:"hidden",zoom:"1"}); return c; }
// pages: [{el, size}] — each page is drawn on its own and added to one PDF; sizes may differ (A3 and A4)
async function pagesToPdf(pages){
  let pdf=null;
  for(const {el,size} of pages){
    // the same settings for every page, with this page's own paper size (the drawing area depends on it)
    const opt={margin:0,image:{type:"jpeg",quality:0.98},
      html2canvas:{scale:size.format==="a3"?2:2.5,useCORS:true,backgroundColor:"#ffffff",scrollX:0,scrollY:0},
      jsPDF:{unit:"mm",format:size.format,orientation:size.orientation}};
    const clone=paperClone(el,size);
    if(!pdf){ pdf=await html2pdf().set(opt).from(clone).toPdf().get("pdf"); continue; }
    const canvas=await html2pdf().set(opt).from(clone).toContainer().toCanvas().get("canvas");
    pdf.addPage(size.format,size.orientation);
    const W=pdf.internal.pageSize.getWidth();
    pdf.addImage(canvas.toDataURL("image/jpeg",0.98),"JPEG",0,0,W,W*canvas.height/canvas.width);
  }
  return pdf;
}
async function makePdf(pages,filename,btn){
  if(typeof window.html2pdf!=="function"){ // library not loaded (offline): print only these pages instead
    alert("PDF tool could not load (no internet?). The print window will open — choose \"Save as PDF\".");
    printOnly(pages.map(p=>p.el)); return;
  }
  const old=btn&&btn.innerHTML; if(btn){btn.disabled=true;btn.textContent="Making PDF…";}
  try{ const pdf=await pagesToPdf(pages); pdf.save(filename); }
  catch(e){ alert("Could not make the PDF. Use Print → Save as PDF instead."); }
  finally{ if(btn){btn.disabled=false;btn.innerHTML=old;} }
}
function downloadPdf(papers,filename,btn,size){ return makePdf(papers.map(el=>({el,size:size||A4})),filename,btn); }

/* ---------- the whole month in one PDF ---------- */
$("btnAll").onclick=()=>{ $("allTitle").textContent=`Whole month in one PDF — ${monthName(cur.y,cur.m)}`; $("allDlg").showModal(); };
$("allDlg").addEventListener("close",async()=>{
  if($("allDlg").returnValue!=="go") return;
  const want={ret:$("allRet").checked,ifa:$("allIfa").checked,fwd:$("allFwd").checked};
  if(!want.ret&&!want.ifa&&!want.fwd) return;
  const back=activeTab(), pages=[];
  // the Return needs to be on screen once, so its diagonal lines are measured
  if(want.ret){ showTab("ret"); await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    $("retPreview").querySelectorAll(".paper").forEach(el=>pages.push({el:paperClone(el,A3),size:A3})); }
  if(want.ifa){ renderIfa(); pages.push({el:$("ifaPreview").querySelector(".paper"),size:A4}); }
  if(want.fwd){ renderFwd(); pages.push({el:$("fwdPreview").querySelector(".paper"),size:A4}); }
  showTab(back);
  await makePdf(pages,`MID_${MONTHS[cur.m]}_${cur.y}.pdf`,$("btnAll"));
});
