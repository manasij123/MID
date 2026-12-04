/* ================= backup ================= */
$("btnExport").onclick=()=>{
  const copy=Object.assign({},state); delete copy.ui;
  const blob=new Blob([JSON.stringify(copy,null,2)],{type:"application/json"});
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob);
  a.download="MID-backup-"+new Date().toISOString().slice(0,10)+".json"; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$("btnImport").onclick=()=>{ if(!READONLY) $("importFile").click(); };
$("importFile").onchange=e=>{
  const f=e.target.files[0]; if(!f) return;
  f.text().then(async t=>{
    const d=JSON.parse(t);
    if(!d||typeof d!=="object"||!("fwd" in d||"ifa" in d)) throw new Error("bad");
    if(!confirm(CLOUD_ON?"Replace the data on the server with this backup? Everyone will see it.":"Replace current data with this backup?")) return;
    const ui=state.ui;
    state=d; state.ui=ui; normalizeCore(); normalizeRet();
    state.fwd=d.fwd||{}; state.ifa=d.ifa||{};
    save();
    if(CLOUD_ON&&window.Cloud) await Cloud.flush(true);
    location.reload();
  }).catch(()=>alert("That file is not a valid MID backup."));
  e.target.value="";
};
