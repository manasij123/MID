/* ================= backup ================= */
$("btnExport").onclick=()=>{
  const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob);
  a.download="MID-backup-"+new Date().toISOString().slice(0,10)+".json"; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$("btnImport").onclick=()=>$("importFile").click();
$("importFile").onchange=e=>{
  const f=e.target.files[0]; if(!f) return;
  f.text().then(t=>{
    const d=JSON.parse(t);
    if(!d||typeof d!=="object"||!("fwd" in d||"ifa" in d)) throw new Error("bad");
    if(!confirm("Replace current data with this backup?")) return;
    state=d; state.settings=Object.assign({},DEFAULT_SETTINGS,d.settings||{});
    state.fwd=d.fwd||{}; state.ifa=d.ifa||{}; state.ui=d.ui||{};
    save(); location.reload();
  }).catch(()=>alert("That file is not a valid MID backup."));
  e.target.value="";
};
