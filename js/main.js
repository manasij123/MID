/* ---------- start-up ---------- */
applyTheme();
document.body.dataset.mview=state.ui.mview||"form";
renderAll();
showTab(activeTab());
applyFonts();
if(window.Cloud) Cloud.start();
