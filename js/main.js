/* ---------- start-up ---------- */
applyTheme();
document.body.dataset.mview=state.ui.mview||"form";
renderAll();
showTab(activeTab());
applyFonts();
if(window.Cloud) Cloud.start();
// installable as an app on phones (PWA); only on the https site, not when the file is opened directly
if("serviceWorker" in navigator&&location.protocol==="https:") navigator.serviceWorker.register("sw.js").catch(()=>{});
