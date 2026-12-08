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
  if(document.fonts) await document.fonts.ready;   // uploaded fonts must be loaded before the pages are drawn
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
// share finished PDFs (phone: WhatsApp, email, …), one file per document. Sharing needs a fresh tap; making
// the PDFs can take longer than the browser allows, so then a "PDFs ready — Share" box asks for one more tap.
const canShareFiles=()=>{ try{ return !!(navigator.canShare&&navigator.canShare({files:[new File(["x"],"x.pdf",{type:"application/pdf"})]})); }catch(e){ return false; } };
async function sharePdfs(list){            // list: [{pdf, filename}]
  const files=list.map(x=>new File([x.pdf.output("blob")],x.filename,{type:"application/pdf"}));
  const saveAll=()=>{ alert("Could not share. The PDFs will be downloaded instead."); list.forEach(x=>x.pdf.save(x.filename)); };
  const go=async()=>{ try{ await navigator.share({files}); return true; }
    catch(e){ if(e&&e.name==="AbortError") return true; if(e&&e.name==="NotAllowedError") return false; throw e; } };
  try{ if(await go()) return; }catch(e){ saveAll(); return; }
  $("shareName").innerHTML=list.map(x=>esc(x.filename)).join("<br>");
  $("shareDlg").onclose=async()=>{ if($("shareDlg").returnValue==="share"){ try{ await go(); }catch(e){ saveAll(); } } };
  $("shareDlg").returnValue=""; $("shareDlg").showModal();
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
$("btnAll").onclick=()=>{ $("allTitle").textContent=`Whole month in one PDF — ${monthName(cur.y,cur.m)}`;
  $("allShare").hidden=!canShareFiles();
  $("allShareNote").hidden=window.isSecureContext!==false||!/Android|iPhone|iPad/i.test(navigator.userAgent);   // phones block sharing on http
  $("allDlg").showModal(); };
$("allDlg").addEventListener("close",async()=>{
  const how=$("allDlg").returnValue; if(how!=="go"&&how!=="share") return;
  const want={ret:$("allRet").checked,ifa:$("allIfa").checked,fwd:$("allFwd").checked};
  if(!want.ret&&!want.ifa&&!want.fwd) return;
  const back=activeTab(), pages=[];
  // the Return needs to be on screen once, so its diagonal lines are measured
  if(want.ret){ showTab("ret"); await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    $("retPreview").querySelectorAll(".paper").forEach(el=>pages.push({el:paperClone(el,A3),size:A3,doc:"ret"})); }
  if(want.ifa){ renderIfa(); pages.push({el:$("ifaPreview").querySelector(".paper"),size:A4,doc:"ifa"}); }
  if(want.fwd){ renderFwd(); pages.push({el:$("fwdPreview").querySelector(".paper"),size:A4,doc:"fwd"}); }
  showTab(back);
  if(how==="go") return makePdf(pages.map(x=>({el:x.el,size:x.size})),`MID_${MONTHS[cur.m]}_${cur.y}.pdf`,$("btnAll"));
  // share: a separate PDF for each document (Return with its 2 pages, IFA, Forwarding)
  if(typeof window.html2pdf!=="function"){ alert("PDF tool could not load (no internet?)."); return; }
  const btn=$("btnAll"), old=btn.innerHTML; btn.disabled=true; btn.textContent="Making PDFs…";
  let list;
  try{ list=[];
    for(const [doc,name] of [["ret",retFile()],["ifa",ifaFile()],["fwd",fwdFile()]]){
      const ps=pages.filter(x=>x.doc===doc); if(ps.length) list.push({pdf:await pagesToPdf(ps),filename:name}); } }
  catch(e){ alert("Could not make the PDFs."); return; }
  finally{ btn.disabled=false; btn.innerHTML=old; }
  await sharePdfs(list);
});
