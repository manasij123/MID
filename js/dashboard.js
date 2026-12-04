/* ================= DASHBOARD: which document is done in which month ================= */
const DOCS=[["ret","Monthly Return",k=>!!state.ret.months[k]],["ifa","IFA Report",k=>hasIfa(k)],["fwd","Forwarding letter",k=>!!state.fwd[k]]];
function renderDash(){
  const y=cur.y, thisK=key(now.getFullYear(),now.getMonth());
  const months=[...Array(12).keys()];
  const counts=DOCS.map(([,, done])=>months.filter(m=>done(key(y,m))).length);
  const cell=(t,m)=>{ const k=key(y,m), [,label,done]=DOCS.find(d=>d[0]===t), ok=done(k), future=k>thisK;
    const txt=ok?"✓ Done":future?"—":"Pending", cls=ok?"ok":future?"fut":"todo";
    return `<td><button class="cellbtn ${cls}" data-go="${t}" data-m="${m}" aria-label="${MONTHS[m]}: ${label} — ${txt}">${txt}</button></td>`; };
  $("dash").innerHTML=`<div class="dashwrap">
    <div class="dashhead"><h2>Work in ${y}</h2><p class="hint">Which document is done in which month. Click a cell to open that document for that month. Change the year in the bar at the top.</p></div>
    <div class="cards">${DOCS.map(([t,label],i)=>`<div class="card"><div class="cl">${label}</div><div class="cv">${counts[i]}<span>/12</span></div><div class="bar"><i style="width:${counts[i]/12*100}%"></i></div></div>`).join("")}</div>
    <div class="tablewrap"><table class="dash">
      <thead><tr><th>Month</th>${DOCS.map(([,l])=>`<th>${l}</th>`).join("")}</tr></thead>
      <tbody>${months.map(m=>`<tr class="${m===cur.m?"cur":""}"><th scope="row">${MONTHS[m]}</th>${DOCS.map(([t])=>cell(t,m)).join("")}</tr>`).join("")}</tbody>
    </table></div></div>`;
}
$("dash").addEventListener("click",e=>{const b=e.target.closest("button[data-go]"); if(!b) return;
  setMonth(cur.y,+b.dataset.m); showTab(b.dataset.go);});
