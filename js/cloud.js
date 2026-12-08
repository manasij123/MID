/* ================= server (Supabase): sign-in, data, live updates, editing permission =================
   Used only when js/config.js has a server. Each piece of data is one row in mid_docs:
     settings, signs (signature/stamp images), school, fwd:YYYY-MM, ifa:YYYY-MM, ret:YYYY-MM
   The database itself decides who may change what (supabase/setup.sql); this page only follows it. */
window.Cloud=(()=>{
  if(!CLOUD_ON){ return null; }
  const SDK="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
  let sb=null, user=null, role=null, myName="", canEdit=false, live=false;
  let snap={};            // id -> data as last seen on the server (stable JSON)
  // "NEW" badges: when and by whom each row was last changed on the server, and what this person has opened.
  // A document shows NEW when someone else changed it after this person last opened it (kept in this browser).
  let meta={}, seen=null, seenKey="";
  let timer=null, running=null, again=false, renderT=null;

  // JSON with sorted keys: the database does not keep key order, so compare this way
  const stable=v=>JSON.stringify(v,(k,x)=>x&&typeof x==="object"&&!Array.isArray(x)?Object.keys(x).sort().reduce((o,kk)=>(o[kk]=x[kk],o),{}):x);
  const SIGN_FIELDS=["sigImg","stampImg","ajmiraImg"];
  function toDocs(){
    const d={}, st=Object.assign({},state.settings), sg={};
    SIGN_FIELDS.forEach(f=>{sg[f]=st[f]||""; delete st[f];});
    sg.fonts=loadFonts();                // uploaded font files (js/fonts.js); kept outside the data and the backup
    d.settings=st; d.signs=sg; d.school=state.ret.school;
    for(const k in state.fwd) d["fwd:"+k]=state.fwd[k];
    for(const k in state.ifa) d["ifa:"+k]=state.ifa[k];
    for(const k in state.ret.months) d["ret:"+k]=state.ret.months[k];
    return d;
  }
  function applyDoc(id,data){            // data null = deleted on the server
    if(id==="settings"){ const sg={}; SIGN_FIELDS.forEach(f=>sg[f]=state.settings[f]); state.settings=Object.assign({},DEFAULT_SETTINGS,data||{},sg); }
    else if(id==="signs"){ SIGN_FIELDS.forEach(f=>state.settings[f]=(data&&data[f])||"");
      // the server's fonts win; a row from before fonts were kept there leaves the admin's own uploads, to be sent up
      if(data&&data.fonts) saveFonts(data.fonts); else if(role!=="admin") saveFonts({});
      applyFonts(); }
    else if(id==="school"){ state.ret.school=Object.assign({},DEFAULT_SCHOOL,data||{}); }
    else{ const [t,k]=id.split(":"), box=t==="fwd"?state.fwd:t==="ifa"?state.ifa:t==="ret"?state.ret.months:null;
      if(!box) return; if(data==null) delete box[k]; else box[k]=data; }
  }
  const saveLocal=()=>{ try{localStorage.setItem(STORE,JSON.stringify(state));}catch(e){} };
  const rerender=()=>{ clearTimeout(renderT); renderT=setTimeout(()=>{ renderAll(); if(typeof renderSigStatus==="function") renderSigStatus(); },120); };
  const docLabel=id=>{ if(id==="settings") return "School & letter settings"; if(id==="signs") return "Signature & stamp"; if(id==="school") return "School details";
    const [t,k]=id.split(":"); return `${{fwd:"Forwarding",ifa:"IFA",ret:"Return"}[t]||t} — ${MONTHS[+k.slice(5)-1]} ${k.slice(0,4)}`; };

  /* ---------- saving: send only what changed, shortly after the last keystroke ---------- */
  function queue(){
    if(!role||READONLY) return;
    setStatus("busy","Saving…");
    clearTimeout(timer); timer=setTimeout(()=>flush(),700);
  }
  async function flush(){
    clearTimeout(timer);
    if(running){ again=true; return running; }
    running=(async()=>{
      const docs=toDocs(), ups=[], dels=[], sent={};
      for(const id in docs){ if(id==="signs"&&role!=="admin") continue;
        const j=stable(docs[id]); if(snap[id]!==j){ ups.push({id,data:docs[id]}); sent[id]=j; } }
      for(const id in snap) if(!(id in docs)) dels.push(id);
      if(!ups.length&&!dels.length){ setStatus("ok","Saved on the server"); return; }
      let err=null;
      if(ups.length){ const r=await sb.from("mid_docs").upsert(ups); err=r.error; if(!err) Object.assign(snap,sent); }
      if(!err&&dels.length){ const r=await sb.from("mid_docs").delete().in("id",dels); err=r.error; if(!err) dels.forEach(id=>delete snap[id]); }
      if(!err){ setStatus("ok","Saved on the server"); return; }
      if(/row-level security|permission|42501/i.test(err.message+" "+err.code)){
        setStatus("err","Not saved: no permission to edit"); await loadAll(); }
      else{ setStatus("err","Could not reach the server — retrying"); setTimeout(queue,5000); }
    })();
    try{ await running; } finally{ running=null; }
    if(again){ again=false; return flush(); }
  }

  /* ---------- loading and live updates ---------- */
  async function loadAll(){
    setStatus("busy","Loading from the server…");
    const {data,error}=await sb.from("mid_docs").select("id,data,updated_at,updated_by");
    if(error){ setStatus("err","Could not load data from the server"); return false; }
    const ui=state.ui; state={ui}; normalizeCore(); normalizeRet(); snap={};
    meta={};
    data.forEach(r=>{ snap[r.id]=stable(r.data); meta[r.id]={at:r.updated_at,by:r.updated_by}; applyDoc(r.id,r.data); });
    if(!seen){ seen={}; for(const id in meta) seen[id]=meta[id].at; saveSeen(); }   // first time here: nothing is NEW yet
    saveLocal(); rerender(); seeCurrent(); setStatus("ok","Up to date");
    // fonts uploaded in this browser before the server kept them: send them up
    const fs=loadFonts();
    if(role==="admin"&&!READONLY&&Object.keys(fs).length&&!(data.find(r=>r.id==="signs")||{data:{}}).data.fonts) queue();
    return data.length;
  }
  async function onDoc(p){
    const id=(p.new&&p.new.id)||(p.old&&p.old.id); if(!id) return;
    let data=null;
    if(p.eventType!=="DELETE"){   // fetch the row: large rows (the signatures) may not fit in the live message
      const r=await sb.from("mid_docs").select("data,updated_at,updated_by").eq("id",id).maybeSingle(); if(r.error) return;
      data=r.data?r.data.data:null; if(r.data) meta[id]={at:r.data.updated_at,by:r.data.updated_by}; }
    else delete meta[id];
    newChanged();
    const j=data==null?null:stable(data), local=toDocs()[id], lj=local===undefined?null:stable(local);
    if(j===lj){ if(j==null) delete snap[id]; else snap[id]=j; return; }      // already the same here
    if((snap[id]??null)!==lj&&!READONLY) return;   // changed here and not saved yet: this browser's newer change will be saved over it
    if(j==null) delete snap[id]; else snap[id]=j;
    applyDoc(id,data); saveLocal(); rerender();
  }
  /* ---------- NEW badges ---------- */
  function saveSeen(){ try{ localStorage.setItem(seenKey,JSON.stringify(seen)); }catch(e){} }
  // only this calendar month's documents get a NEW badge
  function isNew(id){ const x=meta[id], d=new Date();
    if(!id.endsWith(":"+key(d.getFullYear(),d.getMonth()))) return false;
    return !!(x&&seen&&user&&x.by&&x.by!==user.id&&(!seen[id]||x.at>seen[id])); }
  function newChanged(){ seeCurrent(); if(typeof renderNewTabs==="function") renderNewTabs(); if(activeTab()==="dash") rerender(); }
  // the document open on screen counts as seen (also when it changes while it is open)
  function seeCurrent(){ const t=activeTab(); if(!seen||!["ret","ifa","fwd"].includes(t)) return;
    const id=t+":"+key(cur.y,cur.m), x=meta[id]; if(!x||seen[id]===x.at) return;
    seen[id]=x.at; saveSeen(); if(typeof renderNewTabs==="function") renderNewTabs(); }
  function onFlags(f){ if(!f) return; canEdit=!!f.client_can_edit; applyPermission(); }
  function applyPermission(){
    const ro=role==="client"&&!canEdit;
    if(ro&&!READONLY){ clearTimeout(timer); }
    setReadonly(ro); $("editSwitch").checked=canEdit;
    rerender(); renderServerInfo();
  }
  function subscribe(){
    sb.channel("mid-live")
      .on("postgres_changes",{event:"*",schema:"public",table:"mid_docs"},onDoc)
      .on("postgres_changes",{event:"*",schema:"public",table:"mid_flags"},p=>onFlags(p.new))
      .subscribe(s=>{ const was=live; live=s==="SUBSCRIBED"; renderServerInfo();
        if(live&&!was) loadFlags();                  // catch up on what changed while disconnected
        if(!live&&was) setStatus("err","Live connection lost — reconnecting"); });
  }
  async function loadFlags(){ const {data}=await sb.from("mid_flags").select("client_can_edit").eq("id",1).maybeSingle(); onFlags(data||{client_can_edit:false}); }

  /* ---------- a person's name, guessed from their email ----------
     "ramkumardas1970@example.com" -> "Ram Kumar Das". Digits are dropped, dots/underscores split words,
     and run-together words are cut where a known middle name or surname starts (the part before it is taken
     as the first name). It is a guess made here in the browser; nothing is sent anywhere. */
  const NAME_WORDS=new Set(("kumar kumari chandra nath prasad lal rani kanti ranjan bala devi dev deb kanta moni mohan "+
    "das dass mandal mondal mondol ghosh ghose bose basu roy ray rai sen sarkar sarker biswas chatterjee chattopadhyay "+
    "banerjee bandyopadhyay mukherjee mukhopadhyay chakraborty chakrabarty chakravarty bhattacharya bhattacharjee "+
    "dutta datta saha pal paul dey kar nandi halder haldar majumder majumdar mazumdar sinha singh sharma verma gupta "+
    "khan khatun begum ali ahmed ahmad hossain hussain islam rahman sheikh shaikh mallick mallik pramanik barman burman "+
    "maity maiti jana giri mahato mahata hazra ganguly goswami adhikari adhikary acharya bag bagchi bera bhowmik dhar "+
    "ghosal guha kundu laha mitra mishra misra naskar patra pradhan rakshit rana samanta santra seth shaw sikdar sil "+
    "som sur talukdar tudu murmu hembram soren mahanta mohanta sahoo sahu nayak naik panda behera jha yadav prasad "+
    "choudhury chowdhury chaudhuri roychowdhury sengupta dasgupta guhathakurta ghatak gayen mistri mistry sardar "+
    "molla mollah sk md mohammad mohammed debashis debasish debabrata debjit debojit debanjan debasree debashree").split(" "));
  function nameFromEmail(email){
    const local=String(email||"").split("@")[0].toLowerCase().replace(/[0-9]+/g," ");
    const cap=w=>w.charAt(0).toUpperCase()+w.slice(1);
    const words=[];
    local.split(/[._\-+\s]+/).filter(Boolean).forEach(part=>{
      // best cut of a run-together part: known words cost 1 (2 more if only 1-2 letters),
      // an unknown stretch costs 1 + half its length, so known names are preferred
      const n=part.length, best=[{c:0,cut:[]}];
      for(let i=1;i<=n;i++){ best[i]=null;
        for(let j=Math.max(0,i-20);j<i;j++){ if(!best[j]) continue;
          const w=part.slice(j,i), k=NAME_WORDS.has(w);
          const c=best[j].c+(k?1+(w.length<=2?2:0):1+w.length/2);
          if(!best[i]||c<best[i].c) best[i]={c,cut:best[j].cut.concat([[w,k]])};
        } }
      // join neighbouring unknown pieces back into one word
      const out=[]; best[n].cut.forEach(([w,k])=>{ const last=out[out.length-1];
        if(!k&&last&&!last.k) last.w+=w; else out.push({w,k}); });
      out.forEach(o=>words.push(o.w));
    });
    return words.length?words.map(cap).join(" "):String(email||"");
  }
  window.nameFromEmail=nameFromEmail;

  /* ---------- sign in / out ---------- */
  function showLogin(msg){ $("login").hidden=false; $("lErr").textContent=msg||""; setTimeout(()=>$("lEmail").focus(),0); }
  async function enter(u){
    user=u;
    const {data:m,error}=await sb.from("mid_members").select("role,name").eq("user_id",u.id).maybeSingle();
    if(error||!m){ await sb.auth.signOut(); showLogin("This account has no access here. Ask the admin."); return; }
    role=m.role;
    seenKey="mid-seen-"+u.id; try{ seen=JSON.parse(localStorage.getItem(seenKey)); }catch(e){ seen=null; }
    // the name kept on the server, unless it is only the role ("Admin", "Client"): then the name from the email
    myName=(m.name&&!/^(admin|client)$/i.test(m.name.trim()))?m.name:nameFromEmail(u.email);
    $("login").hidden=true;
    document.body.classList.remove("role-admin","role-client"); document.body.classList.add("role-"+role);
    const initials=myName.split(/\s+/).filter(Boolean).map(w=>w[0].toUpperCase()).join("")||"?";   // "Ram Kumar Das" -> "RKD"
    $("whoAmI").textContent=`${initials} · ${role==="admin"?"Admin":"Client"}`;
    $("whoAmI").title=`${myName} (${u.email})`;
    if(role!=="admin"&&activeTab()==="set") showTab("dash");
    await loadFlags();
    const n=await loadAll();
    subscribe();
    if(n===0&&role==="admin") offerMigrate(true);
  }
  $("loginForm").addEventListener("submit",async e=>{
    e.preventDefault(); $("lErr").textContent="";
    const btn=e.submitter||$("loginForm").querySelector("button"); btn.disabled=true;
    try{
      const {data,error}=await sb.auth.signInWithPassword({email:$("lEmail").value.trim(),password:$("lPass").value});
      if(error) $("lErr").textContent=/invalid/i.test(error.message)?"Wrong email or password.":"Could not sign in: "+error.message;
      else { $("lPass").value=""; await enter(data.user); }
    } finally{ btn.disabled=false; }
  });
  $("btnLogout").onclick=async()=>{
    if(running) await running;
    await sb.auth.signOut();
    try{ localStorage.removeItem(STORE); }catch(e){}   // leave no copy of the data on a shared computer
    location.reload();
  };
  $("editSwitch").addEventListener("change",async e=>{
    if(role!=="admin"){ e.target.checked=canEdit; return; }
    const want=e.target.checked;
    const {error}=await sb.from("mid_flags").update({client_can_edit:want}).eq("id",1);
    if(error){ e.target.checked=canEdit; setStatus("err","Could not change the switch"); return; }
    canEdit=want; setStatus("ok",want?"The client can edit now":"Client editing is off"); renderServerInfo();
  });

  /* ---------- the data that was kept in this browser before the server ---------- */
  async function offerMigrate(first){
    const old=load(KEY);
    const msg=first?"The server has no data yet. "+(old?"This browser has data from before — upload it to the server?":"Upload the starting data (IFA booklet and the sample Return months) to the server?")
                   :"The server data will be replaced by this browser's earlier data. Everyone will see it. Continue?";
    if(!confirm(msg)) return;
    let src=old;
    if(!src){ src={ifa:JSON.parse(JSON.stringify(SEED_IFA)),ret:{months:{}}};
      for(const k in SEED_MAX){ const d=src.ifa[k]; if(d&&d.cls) d.cls.forEach((c,i)=>{ if(!c.mx) c.mx=SEED_MAX[k][i]; }); } }
    const ui=state.ui; state=JSON.parse(JSON.stringify(src)); state.ui=ui; normalizeCore(); normalizeRet();
    saveLocal(); await flush(); rerender();
  }

  /* ---------- Settings → server ---------- */
  window.renderServerInfo=async function(){
    const el=$("serverInfo"); if(!el||activeTab()!=="set") return;
    const roleTxt=role==="admin"?"Admin — can change everything":role==="client"?(canEdit?"Client — may edit now":"Client — view only"):"not signed in";
    let h=`<dl class="kv"><dt>Account</dt><dd>${esc(user?user.email:"—")}</dd><dt>Role</dt><dd>${roleTxt}</dd>
      <dt>Live connection</dt><dd>${live?'<span class="okc">● on — changes by others appear right away</span>':'<span class="warnc">● off</span>'}</dd></dl>`;
    if(role==="admin"){
      h+=`<h3>Client editing</h3><p class="hint">Turn on "Client editing" in the top bar to open the edit parts on the client's page; turn it off to hide them again. The client can never change the signatures and stamp. Now: <b>${canEdit?"on":"off"}</b>.</p>
        <h3>Earlier data</h3><p class="hint">Upload the data this browser kept before the server. This replaces the data on the server.</p>
        <button class="btn" id="btnMigrate">Upload this browser's earlier data</button>
        <h3>Recent changes</h3><div id="histList" class="hint">Loading…</div>`;
    }
    el.innerHTML=h;
    if(role==="admin"){
      $("btnMigrate").onclick=()=>offerMigrate(false);
      const {data,error}=await sb.from("mid_history").select("doc_id,action,by_name,at").order("n",{ascending:false}).limit(25);
      const hl=$("histList"); if(!hl) return;
      hl.innerHTML=error?"Could not load the history.":!data.length?"Nothing yet.":`<ul class="hist">${data.map(r=>`<li><b>${esc(r.by_name||"?")}</b> ${r.action==="delete"?"deleted":"changed"}: ${esc(docLabel(r.doc_id))} <span>${new Date(r.at).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})}</span></li>`).join("")}</ul>`;
    }
  };

  /* ---------- start ---------- */
  async function start(){
    document.body.classList.add("cloud");
    setReadonly(true);                   // nothing can be changed until the server says who this is
    try{
      if(!(window.supabase&&window.supabase.createClient)) await new Promise((ok,bad)=>{const s=document.createElement("script");s.src=SDK;s.onload=ok;s.onerror=bad;document.head.appendChild(s);});
    }catch(e){ setStatus("err","Cannot reach the server (internet?) — showing the last copy"); return; }
    sb=window.supabase.createClient(MID_CLOUD.url,MID_CLOUD.anonKey);
    const {data:{session}}=await sb.auth.getSession();
    if(session&&session.user) await enter(session.user); else showLogin();
    sb.auth.onAuthStateChange((ev)=>{ if(ev==="SIGNED_OUT"){ role=null; setReadonly(true); showLogin(); } });
  }
  return {start,queue,flush,isNew,seeCurrent,get role(){return role;}};
})();
// without a server there is nothing to show here
if(!CLOUD_ON) window.renderServerInfo=()=>{ const el=$("serverInfo"); if(el) el.innerHTML=`<p>No server is set up. All data is kept <b>only in this browser</b>.</p>
  <p class="hint">With a server you get sign-in, live updates and a view-only client. To set it up, put the Supabase Project URL and anon key in <code>js/config.js</code> — the steps are in the README.</p>`; };
