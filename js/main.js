/* ---------- start-up ---------- */
applyTheme();
document.body.dataset.mview=state.ui.mview||"form";
// opened from a notification: ./?m=YYYY-MM shows that month on the Dashboard
{ const m=/^(\d{4})-(\d{2})$/.exec(new URLSearchParams(location.search).get("m")||"");
  if(m&&+m[2]>=1&&+m[2]<=12){ cur.y=state.ui.y=+m[1]; cur.m=state.ui.m=+m[2]-1; state.ui.tab="dash"; }
  if(location.search) history.replaceState(null,"",location.pathname+location.hash); }
renderAll();
showTab(activeTab());
applyFonts();
if(window.Cloud) Cloud.start();
// installable as an app on phones (PWA), and phone notifications; only on the https site, not when the file is opened directly
if("serviceWorker" in navigator&&window.isSecureContext&&location.protocol!=="file:") navigator.serviceWorker.register("sw.js").catch(()=>{});
