/* ---------- PDF download (one file per page, like the original PDFs) ---------- */
function printOnly(papers){
  const all=[...document.querySelectorAll(".tab.active .paper")];
  all.forEach(p=>{if(!papers.includes(p))p.classList.add("skip");});
  const done=()=>{all.forEach(p=>p.classList.remove("skip"));window.removeEventListener("afterprint",done);};
  window.addEventListener("afterprint",done); window.print(); setTimeout(done,1500);
}
function downloadPdf(papers,filename,btn,size){
  size=size||{format:"a4",orientation:"portrait",w:"210mm",h:"296.5mm"};
  if(typeof window.html2pdf!=="function"){ // library not loaded (offline): fall back to printing only these pages
    alert("PDF tool could not load (no internet?). The print window will open — choose \"Save as PDF\".");
    printOnly(papers); return;
  }
  // each page is rendered on its own and added to one PDF (more reliable than one tall canvas)
  const clones=papers.map(p=>{const c=p.cloneNode(true);
    Object.assign(c.style,{boxShadow:"none",margin:"0",width:size.w,height:size.h,minHeight:"0",overflow:"hidden",zoom:"1"});return c;});
  const old=btn&&btn.textContent; if(btn){btn.disabled=true;btn.textContent="Making PDF…";}
  const opt={margin:0,filename,image:{type:"jpeg",quality:0.98},
      html2canvas:{scale:size.format==="a3"?2:2.5,useCORS:true,backgroundColor:"#ffffff",scrollX:0,scrollY:0},
      jsPDF:{unit:"mm",format:size.format,orientation:size.orientation}};
  let w=html2pdf().set(opt).from(clones[0]).toPdf();
  clones.slice(1).forEach(c=>{ w=w.get("pdf").then(pdf=>{pdf.addPage(size.format,size.orientation);}).from(c).toContainer().toCanvas().toPdf(); });
  w.save()
    .catch(()=>alert("Could not make the PDF. Use Print → Save as PDF instead."))
    .finally(()=>{if(btn){btn.disabled=false;btn.textContent=old;}});
}
