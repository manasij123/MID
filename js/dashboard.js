/* ================= DASHBOARD: which document is done in which month ================= */
const DOCS=[
  ["ret","Monthly Return",k=>!!state.ret.months[k],"2 pages · A3","M3 5h18v14H3zM3 10h18M9 10v9M15 10v9"],
  ["ifa","IFA Report",k=>hasIfa(k),"1 page · A4","M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7zM8.5 8.5l7 7"],
  ["fwd","Forwarding letter",k=>!!state.fwd[k],"1 page · A4","M4 6h16v12H4zM4 7l8 6 8-6"]];
const NEWTAG='<span class="newtag" title="Changed since you last opened it">NEW</span>';
// NEW on the Return / IFA / Forwarding tabs for the selected month
function renderNewTabs(){ const k=key(cur.y,cur.m);
  document.querySelectorAll("nav.tabs button[data-tab]").forEach(b=>{ const t=b.dataset.tab; if(!["ret","ifa","fwd"].includes(t)) return;
    const on=newMark(t+":"+k), tag=b.querySelector(".newtag");
    if(on&&!tag) b.insertAdjacentHTML("beforeend",NEWTAG); else if(!on&&tag) tag.remove(); }); }
const dIcon=d=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
function renderDash(){
  const y=cur.y, thisK=key(now.getFullYear(),now.getMonth()), selK=key(cur.y,cur.m);
  const months=[...Array(12).keys()];
  const counts=DOCS.map(([,, done])=>months.filter(m=>done(key(y,m))).length);
  const doneNow=DOCS.filter(d=>d[2](selK)).length, pct=Math.round(doneNow/DOCS.length*100);
  const cell=(t,m)=>{ const k=key(y,m), [,label,done]=DOCS.find(d=>d[0]===t), ok=done(k), future=k>thisK;
    const txt=ok?"✓ Done":future?"—":"Pending", cls=ok?"ok":future?"fut":"todo";
    const nw=newMark(t+":"+k);
    return `<td><button class="cellbtn ${cls}" data-go="${t}" data-m="${m}" aria-label="${MONTHS[m]}: ${label} — ${txt}${nw?" (new)":""}">${txt}</button>${nw?NEWTAG:""}</td>`; };
  $("dash").innerHTML=`<div class="dashwrap">
    <section class="hero">
      <div class="hero-main">
        <p class="eyebrow">Selected month</p>
        <h2>${monthName(cur.y,cur.m)}</h2>
        <p class="hero-sub">${doneNow===DOCS.length?"All documents are ready. 🎉":`${doneNow} of ${DOCS.length} documents ready — open one to finish it.`}</p>
        <button class="notifybtn admin-only cloud-only" data-act="notify" title="Send a phone notification to the client"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/></svg>Notify client</button>
      </div>
      <div class="ring" style="--p:${pct}" role="img" aria-label="${doneNow} of ${DOCS.length} ready"><span><b>${doneNow}</b>/${DOCS.length}</span></div>
      <div class="quick">${DOCS.map(([t,label,done,size,ic])=>{const ok=done(selK);
        return `<button class="qdoc d-${t} ${ok?"ok":""}" data-go="${t}" data-m="${cur.m}">
          <span class="qic">${dIcon(ic)}</span><span class="qtx"><b>${label}</b><small>${size}</small></span>
          ${newMark(t+":"+selK)?NEWTAG:""}<span class="qst">${ok?"✓ Ready":"Open →"}</span></button>`;}).join("")}</div>
    </section>
    <div class="dashhead"><h2>Work in ${y}</h2><p class="hint">Click a cell to open that document for that month. Change the year in the bar at the top.</p></div>
    <div class="cards">${DOCS.map(([t,label,,,ic],i)=>`<div class="card d-${t}"><div class="cardtop"><span class="qic">${dIcon(ic)}</span><span class="cl">${label}</span></div><div class="cv">${counts[i]}<span>/12 months</span></div><div class="bar"><i style="width:${counts[i]/12*100}%"></i></div></div>`).join("")}</div>
    <div class="tablewrap"><table class="dash">
      <thead><tr><th>Month</th>${DOCS.map(([,l])=>`<th>${l}</th>`).join("")}</tr></thead>
      <tbody>${months.map(m=>`<tr class="${m===cur.m?"cur":""}"><th scope="row">${MONTHS[m]}</th>${DOCS.map(([t])=>cell(t,m)).join("")}</tr>`).join("")}</tbody>
    </table></div></div>`;
}
$("dash").addEventListener("click",e=>{
  if(e.target.closest("button[data-act=notify]")){ if(window.Cloud) Cloud.openNotify(); return; }
  const b=e.target.closest("button[data-go]"); if(!b) return;
  setMonth(cur.y,+b.dataset.m); showTab(b.dataset.go);});
