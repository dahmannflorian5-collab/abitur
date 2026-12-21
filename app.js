(()=>{
'use strict';
const SB_URL='https://waxijjoxvsswxjwykrpx.supabase.co';
const SB_KEY='sb_publishable_gOVyxC517sZPaXL3kU5UoQ_l1kJ3akY';
const sb=supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
const $=s=>document.querySelector(s);
const app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MIN_PRO_BE=3;
const AMP=['neu','rot','gelb','gruen'];
const AMPT={neu:'noch nicht bewertet',rot:'muss ich lernen',gelb:'unsicher',gruen:'sitzt'};
let user=null,FACH=[],D={},S=null;           // D[fach]=Daten, S=Zustand des aktuellen Fachs
let F={teil:'all',jahr:'all',block:null,status:'all',lb:0,q:''};

function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2600)}
const tmin=t=>t.min??t.be*MIN_PRO_BE;
const durM=m=>m>=120?`${Math.floor(m/60)} h ${m%60?(m%60)+' min':''}`.trim():m+' min';
const teilName=(d,p)=>((d.teile||[['A','Teil A'],['B','Teil B']]).find(x=>x[0]===p)||[0,p])[1];
const beTxt=(d,t)=>d.unit==='min'?`${t.min} min`:`${t.be} BE`;
const dur=be=>{const m=be*MIN_PRO_BE;return m>=120?`${Math.floor(m/60)} h ${m%60?(m%60)+' min':''}`.trim():m+' min'};

/* ---------- Daten ---------- */
async function getJSON(u){const r=await fetch(u,{cache:'no-cache'});if(!r.ok)throw new Error(u+' '+r.status);return r.json()}
async function loadFach(id){
  if(D[id])return D[id];
  const d=await getJSON('data/'+id+'.json');
  try{d.att=await getJSON('data/anhang-'+id+'.json')}catch(e){d.att={}}
  try{d.ref=await getJSON('data/nachschlagen-'+id+'.json')}catch(e){d.ref=null}
  try{d.lern=await getJSON('data/lernen-'+id+'.json')}catch(e){d.lern={}}
  d.T=d.tasks.filter(t=>t.part!=='M');
  d.byId=Object.fromEntries(d.tasks.map(t=>[t.id,t]));
  d.lbOf=t=>[...new Set((t.blocks||[]).map(b=>b[0]))];
  d.lbT={};d.blkN={};
  d.T.forEach(t=>{d.lbOf(t).forEach(n=>(d.lbT[n]=d.lbT[n]||[]).push(t));(t.blocks||[]).forEach(([l,b])=>{const k=l+'.'+b;d.blkN[k]=(d.blkN[k]||0)+1})});
  d.lb=n=>d.lbs.find(l=>l.n===n);
  return D[id]=d;
}
/* ---------- Unterrichtsmaterial (privat im Supabase-Bucket vbwl, nur mit Login) ---------- */
const UM={idx:undefined,p:null,url:{}};
function loadUM(fach){
  if(fach!=='wirtschaft')return Promise.resolve(null);
  if(UM.idx!==undefined)return Promise.resolve(UM.idx);
  if(!UM.p)UM.p=sb.storage.from('vbwl').download('index.json').then(async r=>{if(r.error)throw r.error;return JSON.parse(await r.data.text())})
    .then(j=>UM.idx=j,()=>UM.idx=null).finally(()=>{UM.p=null});
  return UM.p;
}
async function umUrl(f){
  const c=UM.url[f];if(c&&c.t>Date.now())return c.u;
  const {data,error}=await sb.storage.from('vbwl').createSignedUrl(f,3600);if(error)throw error;
  UM.url[f]={u:data.signedUrl,t:Date.now()+50*60e3};return data.signedUrl;
}
const umDoc=id=>UM.idx&&UM.idx.docs&&UM.idx.docs[id];
function umLink(r,cls){const doc=umDoc(r.d);if(!doc)return'';
  return `<a class="${cls||'umlink'}" href="#" data-um="${esc(r.d)}" data-pg="${+r.p||1}" title="${esc(r.h||doc.inh||'')}">${esc(doc.t)}<span>S. ${+r.p||1}</span></a>`}
function umRefsHTML(list,label){
  if(!list||!list.length)return'';const ok=list.filter(r=>umDoc(r.d));if(!ok.length)return'';
  const a=ok.slice(0,2),b=ok.slice(2);
  return `<div class="umrefs"><span class="uml">${esc(label||'Im Unterricht')}:</span>${a.map(r=>umLink(r)).join('')}${b.length?`<details><summary>${b.length} weitere</summary>${b.map(r=>umLink(r)).join('')}</details>`:''}</div>`;
}
function umDocRow(id){const doc=umDoc(id);if(!doc)return'';
  return `<a class="umdoc" href="#" data-um="${esc(id)}" data-pg="1"><b>${esc(doc.t)}</b><span class="pill">${esc(doc.art||'')}</span>${doc.s?`<span class="pill">${doc.s} S.</span>`:''}${doc.inh?`<small>${esc(doc.inh)}</small>`:''}</a>`}
async function umUpload(inp){
  const fs=[...inp.files].filter(f=>/\.(pdf|json)$/i.test(f.name));if(!fs.length)return toast('Keine PDFs gefunden.');
  const st=$('#umst');let ok=0,bad=0;
  for(const f of fs){
    let rel=(f.webkitRelativePath||f.name).split('/');if(rel.length>1)rel=rel.slice(1);const key=rel.join('/');
    if(!/^(index\.json|pdf\/[a-z0-9-]+\.pdf)$/.test(key)){bad++;continue}
    if(st)st.textContent=`Lade ${ok+1} von ${fs.length} hoch: ${key}`;
    const {error}=await sb.storage.from('vbwl').upload(key,f,{upsert:true,contentType:key.endsWith('.json')?'application/json':'application/pdf'});
    if(error){bad++;toast('Fehler bei '+key+': '+error.message)}else ok++;
  }
  UM.idx=undefined;UM.url={};if(st)st.textContent=`${ok} Dateien hochgeladen${bad?`, ${bad} übersprungen`:''}.`;
}
async function loadState(fach){
  if(S&&S.fach===fach)return S;
  const q=t=>sb.from(t).select('*').eq('fach',fach);
  const [p,e,n,a,f]=await Promise.all([q('abi_fortschritt'),q('abi_eigene').order('created_at'),q('abi_lb_notizen'),q('abi_ampel'),q('abi_dateien').order('created_at')]);
  for(const r of [p,e,n,a,f])if(r.error)throw r.error;
  S={fach,prog:{},eigene:e.data,lbn:{},ampel:{},files:f.data};
  p.data.forEach(r=>S.prog[r.aufgabe]=r);
  n.data.forEach(r=>S.lbn[r.lb]=r);
  a.data.forEach(r=>S.ampel[r.thema]=r.status);
  S.tags={};
  if(fach==='wirtschaft'){const g=await sb.from('abi_aufgaben_tags').select('task_id,key,quelle').eq('fach',fach);
    if(!g.error)(g.data||[]).forEach(r=>(S.tags[r.task_id]=S.tags[r.task_id]||[]).push({key:r.key,quelle:r.quelle}))}
  return S;
}
const pr=id=>S.prog[id]||{done:false,note:''};
async function setProg(id,patch){
  const cur={...pr(id),...patch};S.prog[id]=cur;
  const {error}=await sb.from('abi_fortschritt').upsert({user_id:user.id,fach:S.fach,aufgabe:id,done:!!cur.done,note:cur.note||'',updated_at:new Date().toISOString()},{onConflict:'user_id,fach,aufgabe'});
  if(error)toast('Speichern fehlgeschlagen: '+error.message);
}
const timers={};
function debounce(key,fn,ms=700){clearTimeout(timers[key]);timers[key]=setTimeout(fn,ms)}

/* ---------- Hilfen ---------- */
const taskLabel=t=>t.part==='A'?(t.label||'Teil A'):'Aufgabe '+t.label;
const taskTitle=(d,t)=>{
  if(t.ttl)return t.ttl;
  if(t.part==='A')return t.title||t.text.split('\n')[0].slice(0,90);
  const m=d.byId[t.main];const first=t.text.split('\n').find(x=>x.trim()&&!/^Aufgabe\s+[\d.]+/.test(x.trim()))||t.text;
  return (m&&m.title?m.title+': ':'')+first.trim().slice(0,110);
};
const enc=encodeURIComponent;
const href=(...p)=>'#/'+p.join('/');
const stats=(d,lbN)=>{const L=lbN?d.lbT[lbN]||[]:d.T;const done=L.filter(t=>pr(t.id).done).length;return {n:L.length,done,pct:L.length?Math.round(done/L.length*100):0}};

function filesFor(typ,ref){return S.files.filter(f=>f.typ===typ&&f.ref===ref)}
function filesHTML(typ,ref){
  const fl=filesFor(typ,ref);
  return `<div class="files" data-typ="${esc(typ)}" data-ref="${esc(ref)}">${fl.map(f=>`<div class="file"><span title="${esc(f.name)}">${esc(f.name)}</span><button class="btn" data-act="openfile" data-id="${esc(f.id)}" type="button">Öffnen</button><button class="btn danger" data-act="delfile" data-id="${esc(f.id)}" type="button">Löschen</button></div>`).join('')}</div>
  <div class="row" style="margin-top:10px"><label class="btn"><input type="file" multiple accept="application/pdf,image/*,.txt,.md" data-act="upload" data-typ="${esc(typ)}" data-ref="${esc(ref)}" hidden>Lösung hochladen</label></div>`;
}
async function uploadFiles(inp){
  const typ=inp.dataset.typ,ref=inp.dataset.ref;let ok=0;
  for(const f of inp.files){
    const safe=f.name.replace(/[^\w.\-]+/g,'_').slice(-80);
    const path=`${user.id}/${S.fach}/${typ}/${crypto.randomUUID()}-${safe}`;
    const up=await sb.storage.from('abi').upload(path,f,{contentType:f.type||'application/octet-stream'});
    if(up.error){toast('Upload fehlgeschlagen: '+up.error.message);continue}
    const ins=await sb.from('abi_dateien').insert({fach:S.fach,typ,ref,pfad:path,name:f.name,groesse:f.size}).select().single();
    if(ins.error){toast('Eintrag fehlgeschlagen: '+ins.error.message);await sb.storage.from('abi').remove([path]);continue}
    S.files.push(ins.data);ok++;
  }
  inp.value='';
  if(ok){toast(ok+(ok>1?' Dateien':' Datei')+' gespeichert');render()}
}
async function openFile(id){
  const f=S.files.find(x=>x.id===id);if(!f)return;
  const {data,error}=await sb.storage.from('abi').createSignedUrl(f.pfad,3600);
  if(error)return toast('Öffnen fehlgeschlagen');
  window.open(data.signedUrl,'_blank','noopener');
}
async function delFile(id){
  const f=S.files.find(x=>x.id===id);if(!f||!confirm('„'+f.name+'“ löschen?'))return;
  await sb.storage.from('abi').remove([f.pfad]);
  const {error}=await sb.from('abi_dateien').delete().eq('id',id);
  if(error)return toast('Löschen fehlgeschlagen');
  S.files=S.files.filter(x=>x.id!==id);render();
}

/* ---------- Ansichten ---------- */
function login(msg){
  $('#logout').hidden=true;$('#who').textContent='';
  app.innerHTML=`<div class="login"><div class="panel"><h1 style="font-size:26px">Road to Abitur</h1><p class="lead" style="margin-bottom:14px">Bitte anmelden. Es ist dasselbe Konto wie beim Klausurplaner.</p>
  <form id="lf" method="post" onsubmit="return false"><label class="f" for="em">E-Mail</label><input id="em" type="email" autocomplete="username" required>
  <label class="f" for="pw">Passwort</label><input id="pw" type="password" autocomplete="current-password" required>
  <p class="err" id="er">${esc(msg||'')}</p><button class="btn pri" type="submit">Anmelden</button></form></div></div>`;
  $('#lf').onsubmit=async e=>{e.preventDefault();$('#er').textContent='';
    const {error}=await sb.auth.signInWithPassword({email:$('#em').value.trim(),password:$('#pw').value});
    if(error){$('#er').textContent='Anmeldung fehlgeschlagen: '+error.message;return}
    await boot();};
}
const cdText=p=>{if(!p||!p.von)return null;const t=new Date(p.von+'T08:00:00+01:00').getTime()-Date.now();const t2=p.bis?new Date(p.bis+'T16:00:00+02:00').getTime()-Date.now():t;
  if(t2<0)return {big:'Prüfung vorbei',small:''};
  const ab=t<0&&p.bis;const ms=ab?t2:t;const d=Math.floor(ms/864e5),h=Math.floor(ms%864e5/36e5),m=Math.floor(ms%36e5/6e4);
  return {big:`${d} Tage ${h} Std ${m} Min`,small:ab?'bis zum Ende des Zeitraums':(p.bis?'bis zum Beginn des Zeitraums':'bis zur Prüfung (ab 08:00 Uhr)')}};
const cdHTML=(p,cls)=>{if(!p)return'';const c=cdText(p);return `<div class="cd ${cls||''}" ${p.von?`data-cd="${p.von}|${p.bis||''}"`:''}>${c?`<b>${c.big}</b><span>${esc(c.small)}</span>`:`<b>${esc(p.txt)}</b>`}${c?`<small>${esc(p.txt)}</small>`:''}</div>`};
setInterval(()=>{document.querySelectorAll('[data-cd]').forEach(e=>{const [v,b]=e.dataset.cd.split('|');const c=cdText({von:v,bis:b||undefined});if(c){e.querySelector('b').textContent=c.big;e.querySelector('span').textContent=c.small}})},30000);
async function viewHome(){
  FACH=FACH.length?FACH:await getJSON('data/faecher.json');
  app.innerHTML=`<section class="hero"><h1>Road to Abitur</h1><p class="lead">Wähle ein Prüfungsfach. Wirtschaft, Deutsch und Mathe sind aufgebaut, Englisch und Chemie folgen.</p></section>
  <div class="grid fgrid">${FACH.map(f=>`<${f.aktiv?'a':'div'} class="card ${f.aktiv?'':'off'}" style="--c:${f.farbe}" ${f.aktiv?`href="${href('f',f.id)}"`:''}>
    ${f.aktiv?'':'<span class="pill soon">in Vorbereitung</span>'}
    <div class="ic">${esc(f.name.slice(0,2))}</div><h3>${esc(f.name)}</h3><p>${esc(f.sub)}</p>
    ${cdHTML(f.pruefung,'sm')}<div class="foot"><span>${esc(f.art)}</span></div></${f.aktiv?'a':'div'}>`).join('')}</div>`;
}
function umFachHTML(um){
  const up=`<details class="umup"><summary>Unterrichtsmaterial hochladen oder aktualisieren</summary><p class="anl">Ordner VBWL_app auswählen (darin index.json und der Ordner pdf). Die Dateien landen privat in deinem Konto, nur mit Login sichtbar.</p><label class="btn">Ordner auswählen<input type="file" webkitdirectory directory multiple data-act="umupload" hidden></label><p class="anl" id="umst"></p></details>`;
  if(!um)return `<h2>Unterrichtsmaterial</h2><div class="panel"><p style="margin:0 0 8px">Noch keine Unterlagen deines Lehrers hinterlegt.</p>${up}</div>`;
  const n=Object.keys(um.docs||{}).length,P=(um.lbdocs||{}).P||[];
  return `<h2>Unterrichtsmaterial</h2><div class="panel"><p style="margin:0 0 6px">${n} Unterlagen deines Lehrers, privat in deinem Konto. Du findest sie in jedem Lernbereich unter den Themen und bei den Abi-Aufgaben unter „Im Unterricht nachlesen“.</p>${P.length?`<details><summary style="cursor:pointer;font-weight:700;margin:8px 0">Prüfungen und Erwartungshorizonte (${P.length})</summary><div class="umlist">${P.map(umDocRow).join('')}</div></details>`:''}${up}</div>`;
}
async function viewFach(id){
  const d=await loadFach(id);await loadState(id);
  const f=FACH.find(x=>x.id===id);const all=stats(d);const eig=S.eigene.length;
  const amp={neu:0,rot:0,gelb:0,gruen:0};
  d.lbs.forEach(l=>l.blocks.forEach((b,bi)=>b.items.forEach((it,ii)=>amp[S.ampel[`${l.n}.${bi}.${ii}`]||'neu']++)));
  app.innerHTML=`<div class="crumbs"><a href="#/">Fächer</a> › ${esc(f.name)}</div>
  ${cdHTML(f.pruefung,'tr')}<h1>${esc(f.name)}</h1><p class="lead">${d.intro?esc(d.intro):`${esc(f.sub)}. Sechs Lernbereiche, ${d.T.length} Aufgaben aus den Abiturprüfungen ${Object.keys(d.pdfs)[0]} bis 2024-25.`}</p>
  <h2>${esc(d.lbword||'Lernbereiche')}</h2>
  <div class="grid">${d.lbs.map(l=>{const s=stats(d,l.n);return `<a class="card" style="--c:${l.col}" href="${href('f',id,'lb',l.n)}"><div class="ic">LB ${l.n}</div><h3>${esc(l.title)}</h3><p>${l.blocks.length} Themenblöcke, ${l.note?esc(l.note):`kam in ${l.b} von 30 langen Aufgaben vor`}</p><div class="bar"><b style="width:${s.pct}%"></b></div><div class="foot"><span>${s.n} Aufgaben</span><span>${s.done} gelöst</span></div></a>`}).join('')}</div>
  <h2>Extras</h2>
  <div class="extras"><a href="${href('f',id,'check')}">Wissens-Check<small>Fragen je Thema, danach Selbsteinschätzung</small></a><button type="button" data-act="random">Zufallsaufgabe<small>zieht eine offene Aufgabe</small></button>
  <a href="${href('f',id,'alle')}">Alle Aufgaben<small>${d.T.length} Stück, mit Filter und Suche</small></a>
  <a href="${href('f',id,'rahmen')}">Prüfungsrahmen 2027<small>Aufbau, Hilfsmittel, Zeit</small></a></div>
  ${id==='wirtschaft'?umFachHTML(await loadUM(id)):''}
  <h2>Dein Stand</h2>
  <div class="stand"><div class="ring" style="--p:${all.pct}"><span>${all.pct} %</span></div><div>
  <p style="margin:0 0 10px">${all.done} von ${all.n} Aufgaben gelöst${eig?`, ${eig} eigene Aufgaben`:''}. Lernampel: ${amp.gruen} sitzt, ${amp.gelb} unsicher, ${amp.rot} muss ich lernen, ${amp.neu} noch offen.</p>
  <div class="lbbars">${d.lbs.map(l=>{const s=stats(d,l.n);return `<div><span>LB ${l.n}</span><i><b style="width:${s.pct}%;background:${l.col}"></b></i><span>${s.done}/${s.n}</span></div>`}).join('')}</div></div></div>`;
}
function viewRahmen(id){
  const d=D[id];
  app.innerHTML=`<div class="crumbs"><a href="#/">Fächer</a> › <a href="${href('f',id)}">${esc(d.name)}</a> › Prüfungsrahmen</div><h1>Prüfungsrahmen 2027</h1>
  <p class="lead">Stand deiner Angaben. Ob die Formelsammlung 2027 beiliegt, ist noch offen.</p>
  ${d.rahmen.map(([k,v])=>`<div class="panel"><b>${esc(k)}</b><br><span style="color:var(--mut)">${esc(v)}</span></div>`).join('')}`;
}
function taskRow(d,t){
  const l=d.lb(d.lbOf(t)[0]);const done=pr(t.id).done;
  return `<a class="task ${done?'done':''}" style="--c:${l?l.col:'#6a8dff'}" href="${href('f',S.fach,'a',enc(t.id))}"><span class="ck"></span><div><div class="tt">${esc(taskTitle(d,t))}</div><div class="tm"><span class="pill">${esc(t.y)}</span><span class="pill">${esc(teilName(d,t.part))}</span><span class="pill">${esc(taskLabel(t))}</span>${d.lbOf(t).map(n=>`<span class="pill c" style="--c:${d.lb(n).col}">LB ${n}</span>`).join('')}</div></div><div class="tz">${beTxt(d,t)}${d.unit==='min'?'':'<br>'+durM(tmin(t))}</div></a>`;
}
function filterTasks(d,L){
  const q=F.q.trim().toLowerCase();
  return L.filter(t=>(F.teil==='all'||t.part===F.teil)&&(F.jahr==='all'||t.y===F.jahr)&&(F.status==='all'||(F.status==='done')===!!pr(t.id).done)
    &&(F.block==null||(t.blocks||[]).some(b=>b[0]+'.'+b[1]===F.block))&&(!F.lb||d.lbOf(t).includes(F.lb))&&(!q||(taskTitle(d,t)+' '+t.text).toLowerCase().includes(q)));
}
function filterBar(d,withLb){
  const years=[...new Set(d.T.map(t=>t.y))].sort();
  const ch=(k,v,t)=>`<button class="chip ${F[k]===v?'on':''}" data-act="flt" data-k="${k}" data-v="${esc(v)}" type="button">${esc(t)}</button>`;
  return `<div class="chips">${ch('teil','all','Alle')}${(d.teile||[['A','Teil A'],['B','Teil B']]).map(x=>ch('teil',x[0],x[1])).join('')}<span style="width:10px"></span>${ch('status','all','Alle Stände')}${ch('status','open','Offen')}${ch('status','done','Gelöst')}</div>
  <div class="chips">${ch('jahr','all','Alle Jahre')}${years.map(y=>ch('jahr',y,y)).join('')}</div>
  ${withLb?`<div class="chips">${ch('lb',0,'Alle LB')}${d.lbs.map(l=>ch('lb',l.n,'LB '+l.n)).join('')}</div>`:''}`;
}
function listHTML(d,L,eigene){
  const f=filterTasks(d,L);
  const eg=(eigene||[]).filter(e=>F.teil==='all'&&F.jahr==='all'&&(F.status==='all'||(F.status==='done')===!!e.done)&&(F.block==null||F.block===e.lb+'.'+e.block));
  return `<p style="color:var(--mut);font-size:13px">${f.length} Aufgaben${eg.length?` und ${eg.length} eigene`:''}</p><div class="tasks">${f.map(t=>taskRow(d,t)).join('')}${eg.map(e=>`<a class="task ${e.done?'done':''}" style="--c:${d.lb(e.lb)?.col||'#6a8dff'}" href="${href('f',S.fach,'e',e.id)}"><span class="ck"></span><div><div class="tt">${esc(e.titel||'Eigene Aufgabe')}</div><div class="tm"><span class="pill">eigene</span></div></div><div class="tz">${e.be?e.be+' BE<br>'+dur(e.be):''}</div></a>`).join('')}</div>`;
}
async function viewLB(id,n){
  const d=await loadFach(id);await loadState(id);const l=d.lb(n);if(!l)return await viewHome();const um=await loadUM(id);
  const s=stats(d,n);
  app.innerHTML=`<div class="crumbs"><a href="#/">Fächer</a> › <a href="${href('f',id)}">${esc(d.name)}</a> › LB ${n}</div>
  <div class="lbhead" style="--c:${l.col}"><div class="ic">LB ${n}</div><div><h1 style="margin:0;font-size:clamp(22px,4vw,32px)">${esc(l.title)}</h1>
  <div class="row" style="margin-top:6px"><span class="pill">${s.n} Aufgaben</span><span class="pill">${s.done} gelöst</span><span class="pill">kam in ${l.b} von 30 langen Aufgaben vor</span><span class="pill">Teil A: ${esc(l.a)}</span></div></div></div>
  <h2>Themen</h2>
  ${l.blocks.map((b,bi)=>`<details class="blk" style="--c:${l.col}" ${bi===0?'open':''}><summary><span>${esc(b.name)}</span><span class="sp"></span><button class="act" data-act="blockfilter" data-k="${n}.${bi}" type="button">passt zu ${d.blkN[n+'.'+bi]||0} Aufgaben</button></summary>
   <div class="items">${b.items.map((it,ii)=>{const k=`${n}.${bi}.${ii}`,st=S.ampel[k]||'neu';return `<div class="it"><button class="dot ${st}" data-act="ampel" data-k="${k}" title="${AMPT[st]}" aria-label="Lernampel: ${AMPT[st]}" type="button"></button><div><b>${esc(it.n)}</b>${it.tags.map(t=>`<span class="tag">${esc(t)}</span>`).join('')}<small>${esc(it.t)}${it.abi.length?' · Abi: '+esc(it.abi.join(', ')):''}</small>${d.lern&&d.lern[k]?`<a class="lernlink" href="${esc(d.lern[k])}">Lernseite öffnen</a>`:''}${um?umRefsHTML((um.themen||{})[k]):''}</div></div>`}).join('')}</div></details>`).join('')}
  ${um&&(um.lbdocs||{})[n]&&um.lbdocs[n].length?`<h2>Unterrichtsmaterial</h2><details class="blk" style="--c:${l.col}"><summary><span>${um.lbdocs[n].length} Unterlagen deines Lehrers zu LB ${n}</span></summary><div class="umlist">${um.lbdocs[n].map(umDocRow).join('')}</div></details>`:''}
  <h2 id="aufg">Aufgaben</h2>
  ${F.block&&F.block.startsWith(n+'.')?`<div class="chips"><button class="chip on" data-act="flt" data-k="block" data-v="" type="button">Themenblock: ${esc(l.blocks[+F.block.split('.')[1]].name)} ✕</button></div>`:''}
  ${filterBar(d,false)}
  <div id="tl">${listHTML(d,d.lbT[n]||[],S.eigene.filter(e=>e.lb===n))}</div>
  <div class="row" style="margin-top:14px"><a class="btn pri" href="${href('f',id,'check',n)}">Wissens-Check zu diesem LB</a><button class="btn" data-act="random" data-lb="${n}" type="button">Zufallsaufgabe aus diesem LB</button><button class="btn" data-act="neweigene" data-lb="${n}" type="button">+ Eigene Aufgabe</button></div>
  <h2>Notizen und Lösungen zum Lernbereich</h2>
  <div class="panel"><textarea id="lbn" data-lb="${n}" placeholder="Notizen zum Lernbereich">${esc((S.lbn[n]||{}).note||'')}</textarea>${filesHTML('lb',String(n))}</div>`;
}
async function viewAlle(id){
  const d=await loadFach(id);await loadState(id);
  app.innerHTML=`<div class="crumbs"><a href="#/">Fächer</a> › <a href="${href('f',id)}">${esc(d.name)}</a> › Alle Aufgaben</div><h1>Alle Aufgaben</h1>
  <input id="sq" type="search" placeholder="Suchen, zum Beispiel Gewinnschwelle" value="${esc(F.q)}" style="margin:12px 0">${filterBar(d,true)}<div id="tl">${listHTML(d,d.T,S.eigene)}</div>`;
  $('#sq').oninput=e=>{F.q=e.target.value;$('#tl').innerHTML=listHTML(d,d.T,S.eigene)};
}
function nachHTML(d,t){
  const r=d.ref;if(!r)return'';
  const m=d.byId[t.main];const txt=t.text+' '+(m&&m.text||'');
  const hit=(r.gesetze||[]).filter(g=>new RegExp(g.kw,'i').test(txt));
  const chip=g=>`<a class="chip" target="_blank" rel="noopener" href="${esc(g.u)}" title="${esc(g.n)}">${esc(g.k)} <span style="color:var(--mut)">${esc(g.n)}</span></a>`;
  const rest=(r.gesetze||[]).filter(g=>!hit.includes(g));
  return `<div class="panel anh"><h3>Zum Nachschlagen</h3>
  <div class="row" style="margin:8px 0"><a class="btn pri" target="_blank" rel="noopener" data-pv="${esc(r.formel.f)}" href="${esc(r.formel.f)}">${esc(r.formel.btn||'Formelsammlung öffnen')}</a><a class="btn ghost" href="${esc(r.formel.f)}" download="${esc(r.formel.dl||'Formelsammlung Wirtschaft.pdf')}">herunterladen</a></div>
  <p class="anl" style="margin-top:2px">${esc(r.formel.l)}</p>
  ${(r.extra||[]).length?`<div class="chips">${r.extra.map(e=>`<a class="chip" target="_blank" rel="noopener" data-pv="${esc(e.f)}" href="${esc(e.f)}">${esc(e.n)}</a>`).join('')}</div>`:''}
  ${hit.length?`<p class="anl"><b>Passende Gesetze zu dieser Aufgabe</b> (nach Stichwörtern im Aufgabentext, also nur ein Vorschlag):</p><div class="chips">${hit.map(chip).join('')}</div>`:''}
  ${rest.length?`<details style="margin-top:10px"><summary style="cursor:pointer;color:var(--mut);font-size:13.5px">Alle Gesetze</summary><div class="chips" style="margin-top:8px">${rest.map(chip).join('')}<a class="chip" target="_blank" rel="noopener" href="${esc(r.portal)}">Weitere Gesetze auf gesetze-im-internet.de</a></div></details>`:''}</div>`;
}
function anhangHTML(d,t){
  const a=(d.att||{})[t.id];if(!a)return'';
  const nm=(x,y)=>`${x} ${t.y}`.replace(/[\\/:*?"<>|]/g,'')+'.pdf';
  const pg=x=>x.a===x.b?`Seite ${x.a}`:`Seite ${x.a} bis ${x.b}`;
  let h='<div class="panel anh"><h3>Anhang zur Aufgabe</h3>';
  if(a.ws)h+=a.ws.map(w=>`<p class="anl"><b>${esc(w.l)}</b>: ${w.k==='Arbeitsblatt'?'zum Ausfüllen, nur diese eine Seite.':'nur diese eine Seite.'}</p><div class="row"><a class="btn pri" href="${esc(w.f)}" download="${esc(nm(w.l.replace(/ \(.*\)$/,'')+' (einzeln)'))}">${w.k==='Arbeitsblatt'?'Arbeitsblatt':'Anlage'} einzeln als PDF</a><a class="btn ghost" target="_blank" rel="noopener" data-pv="${esc(w.f)}" href="${esc(w.f)}">ansehen</a></div>`).join('');
  if(a.full)h+=`<p class="anl"><b>Aufgabe mit Anhang</b>: Aufgabenseite (${pg(a.full)}) und dahinter ${a.ws.length>1?'die Anhänge':a.ws[0].k==='Arbeitsblatt'?'das Arbeitsblatt':'die Anlage'}, in einer Datei.</p><div class="row"><a class="btn" href="${esc(a.full.f)}" download="${esc(nm(taskLabel(t)+' mit Anhang'))}">Aufgabe mit Anhang als PDF</a><a class="btn ghost" target="_blank" rel="noopener" data-pv="${esc(a.full.f)}" href="${esc(a.full.f)}">ansehen</a></div>`;
  if(a.own)h+=`<p class="anl"><b>${a.ws?'Diese Aufgabe':'Aufgabe einzeln'}</b>: nur ${pg(a.own)} aus der Prüfung, ohne den Rest.</p><div class="row"><a class="btn pri" href="${esc(a.own.f)}" download="${esc(nm(taskLabel(t)))}">Aufgabenseite als PDF</a><a class="btn ghost" target="_blank" rel="noopener" data-pv="${esc(a.own.f)}" href="${esc(a.own.f)}">ansehen</a></div>`;
  return h+'</div>';
}
function umTaskHTML(d,t,um){
  if(!um)return'';
  let own=((um.aufgaben||{})[t.id]||[]).filter(r=>umDoc(r.d)),lab='Passt genau zu dieser Aufgabe';
  if(!own.length&&t.main)own=((um.aufgaben||{})[t.main]||[]).filter(r=>umDoc(r.d));
  if(!own.length){const seen=new Set();own=[];(t.blocks||[]).forEach(([l,b])=>{const B=(d.lb(l)||{}).blocks;if(!B||!B[b])return;B[b].items.forEach((_,ii)=>((um.themen||{})[`${l}.${b}.${ii}`]||[]).forEach(r=>{const k=r.d+'|'+r.p;if(!seen.has(k)&&umDoc(r.d)){seen.add(k);own.push(r)}}))});own=own.slice(0,4);lab='Zum Themenblock dieser Aufgabe'}
  const lsg=(um.lsg||{})[t.y];
  if(!own.length&&!lsg)return'';
  return `<div class="panel umt"><h3>Im Unterricht nachlesen</h3><p class="anl">${own.length?lab+'. Öffnet direkt auf der passenden Seite.':''}</p>${own.map(r=>`<div class="umrow">${umLink(r,'umlink big')}${r.h?`<small>${esc(r.h)}</small>`:''}</div>`).join('')}${lsg&&umDoc(lsg)?`<div class="row" style="margin-top:10px"><a class="btn" href="#" data-um="${esc(lsg)}" data-pg="1">${esc(umDoc(lsg).t)}</a></div>`:''}</div>`;
}
/* Themen-Tags je Abituraufgabe (Vorschläge aus aufgaben_tags.json, korrigierbar; Tabelle abi_aufgaben_tags) */
function themaOf(d,k){const [l,b,i]=k.split('.').map(Number);const B=((d.lb(l)||{}).blocks||[])[b];return B&&B.items[i]?{l,it:B.items[i],lbn:(d.lb(l)||{}).name}:null}
function tagsHTML(d,t,um,id){
  if(id!=='wirtschaft'||!S.tags)return'';
  const own=(S.tags[t.id]||[]).map(x=>({...x,th:themaOf(d,x.key)})).filter(x=>x.th);
  const have=new Set(own.map(x=>x.key));
  let opts='';(d.lbs||[]).forEach(L=>{const o=(L.blocks||[]).map((B,bi)=>B.items.map((it,ii)=>{const k=`${L.n}.${bi}.${ii}`;return have.has(k)?'':`<option value="${k}">${esc(k)} ${esc(it.n)}</option>`}).join('')).join('');if(o)opts+=`<optgroup label="LB ${L.n}">${o}</optgroup>`});
  return `<div class="panel tagp"><h3>Themen dieser Aufgabe</h3><p class="anl">Automatisch vorgeschlagen, nicht geprüft. Falsche Tags kannst du entfernen und eigene ergänzen.</p>
  ${own.length?own.map(x=>`<div class="tagrow"><a class="pill c" style="--c:${(d.lb(x.th.l)||{}).col||'#6a8dff'};text-decoration:none" href="${href('f',id,'lb',x.th.l)}" title="Zur Themenliste in LB ${x.th.l}">${esc(x.key)} · ${esc(x.th.it.n)}</a><span class="pill">${x.quelle==='auto'?'Vorschlag':'eigen'}</span><button class="btn" data-act="tagdel" data-t="${esc(t.id)}" data-k="${esc(x.key)}" type="button" aria-label="Tag entfernen">Entfernen</button>${um?umRefsHTML((um.themen||{})[x.key],'Verweise'):''}</div>`).join(''):'<p style="color:var(--mut);margin:6px 0">Noch keine Themen zugeordnet.</p>'}
  <div class="row" style="margin-top:10px"><select id="tagsel" aria-label="Thema ergänzen"><option value="">Thema ergänzen …</option>${opts}</select><button class="btn" data-act="tagadd" data-t="${esc(t.id)}" type="button">Hinzufügen</button></div></div>`;
}
async function viewTask(id,tid){
  const d=await loadFach(id);await loadState(id);const t=d.byId[tid];if(!t)return await viewFach(id);const um=await loadUM(id);
  const m=d.byId[t.main];const p=pr(t.id);const lbs=d.lbOf(t);const c=(d.lb(lbs[0])||{}).col||'#6a8dff';
  app.innerHTML=`<div class="crumbs"><a href="#/">Fächer</a> › <a href="${href('f',id)}">${esc(d.name)}</a> › ${lbs.map(n=>`<a href="${href('f',id,'lb',n)}">LB ${n}</a>`).join(', ')} › ${esc(t.y)} ${esc(taskLabel(t))}</div>
  <h1 style="font-size:clamp(22px,4vw,32px)">${esc(t.part==='A'||!(m&&m.title)?taskTitle(d,t):taskLabel(t)+' · '+m.title)}</h1>
  <div class="row" style="margin:10px 0 16px"><span class="pill">${esc(t.y)}</span><span class="pill">${esc(teilName(d,t.part))} · ${esc(taskLabel(t))}</span>${d.unit==='min'?'':`<span class="pill">${t.be} BE</span>`}<span class="pill">${d.unit==='min'?'Arbeitszeit':'Richtzeit'} ${durM(tmin(t))}</span>${(t.blocks||[]).map(([l,b])=>`<a class="pill c" style="--c:${d.lb(l).col};text-decoration:none" href="${href('f',id,'lb',l)}">LB ${l} · ${esc(d.lb(l).blocks[b].name)}</a>`).join('')}</div>
  ${m&&m.text&&m.id!==t.id?`<details class="aus"${m.text.length<1100?' open':''}><summary>Ausgangslage der Gesamtaufgabe</summary><div class="ft" style="margin-top:8px">${fmtText(m.text)}</div></details>`:''}
  <div class="panel"><div class="ft">${fmtText(t.text)}</div>${d.pdfonly?'<p style="color:var(--warn);font-size:13px;margin:12px 0 0">Formeln, Grafiken und Tabellen fehlen in diesem Text. Die vollständige Aufgabe steht im PDF.</p>':t.ws?'<p style="color:var(--warn);font-size:13px;margin:12px 0 0">Zu dieser Aufgabe gehört eine Grafik oder Tabelle. Sie steht nur im PDF.</p>':''}</div>
  ${anhangHTML(d,t)}
  ${umTaskHTML(d,t,um)}
  ${tagsHTML(d,t,um,id)}
  ${nachHTML(d,t)}
  <div class="row"><a class="btn pri" target="_blank" rel="noopener" data-pv="${esc(d.pdfs[t.y])}" data-pg="${t.page}" href="${esc(d.pdfs[t.y])}#page=${t.page}">Prüfung als PDF öffnen (Seite ${t.page})</a>${(d.lsg||{})[t.y]?`<a class="btn" target="_blank" rel="noopener" data-pv="${esc(d.lsg[t.y])}" href="${esc(d.lsg[t.y])}">${esc(d.lsgname||'Lösung')} als PDF</a>`:''}<button class="btn" data-act="toggledone" data-id="${esc(t.id)}" type="button">${p.done?'Als offen markieren':'Als gelöst markieren'}</button>
  <span class="grow"></span><span class="timer" id="tm" data-sec="${tmin(t)*60}">${tmin(t)}:00</span><button class="btn" id="tmb" type="button">Zeit starten</button></div>
  <h2>Notizen</h2><div class="panel"><textarea id="tn" data-id="${esc(t.id)}" placeholder="Eigener Ansatz, Fehler, Merksätze">${esc(p.note||'')}</textarea></div>
  <h2>Deine Lösung</h2><div class="panel">${filesHTML('aufgabe',t.id)}<p style="color:var(--mut);font-size:12.5px;margin:12px 0 0">PDF, Foto oder Textdatei. Die Dateien sind privat und nur mit deinem Login sichtbar.</p></div>`;
  let iv=null;$('#tmb').onclick=()=>{const el=$('#tm');if(iv){clearInterval(iv);iv=null;$('#tmb').textContent='Zeit starten';return}
    let s=+el.dataset.sec;$('#tmb').textContent='Stopp';iv=setInterval(()=>{s--;const a=Math.abs(s);el.textContent=(s<0?'-':'')+Math.floor(a/60)+':'+String(a%60).padStart(2,'0');el.classList.toggle('over',s<0)},1000);window.addEventListener('hashchange',()=>clearInterval(iv),{once:true})};
}
async function viewEigene(id,eid){
  const d=await loadFach(id);await loadState(id);const e=S.eigene.find(x=>x.id===eid);if(!e)return await viewFach(id);
  app.innerHTML=`<div class="crumbs"><a href="#/">Fächer</a> › <a href="${href('f',id)}">${esc(d.name)}</a> › <a href="${href('f',id,'lb',e.lb)}">LB ${e.lb}</a> › Eigene Aufgabe</div><h1 style="font-size:28px">Eigene Aufgabe</h1>
  <div class="panel"><label class="f">Titel</label><input type="text" data-e="${e.id}" data-fld="titel" value="${esc(e.titel)}"><label class="f">Aufgabentext</label><textarea data-e="${e.id}" data-fld="text">${esc(e.text)}</textarea><label class="f">BE (Punkte)</label><input type="number" min="0" max="90" data-e="${e.id}" data-fld="be" value="${e.be??''}"></div>
  <div class="row"><button class="btn" data-act="eigdone" data-id="${e.id}" type="button">${e.done?'Als offen markieren':'Als gelöst markieren'}</button><button class="btn danger" data-act="eigdel" data-id="${e.id}" type="button">Aufgabe löschen</button></div>
  <h2>Notizen</h2><div class="panel"><textarea data-e="${e.id}" data-fld="note">${esc(e.note)}</textarea></div>
  <h2>Deine Lösung</h2><div class="panel">${filesHTML('eigene',e.id)}</div>`;
}


/* ---------- PDF-Betrachter (pdf.js, läuft in der Seite, ohne Browser-PDF-Anzeige) ---------- */
let pdfjsP=null;
function loadPdfjs(){
  if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);
  if(!pdfjsP)pdfjsP=new Promise((ok,no)=>{const sc=document.createElement('script');sc.src='vendor/pdf.min.js';
    sc.onload=()=>{pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdf.worker.min.js';ok(pdfjsLib)};sc.onerror=()=>{pdfjsP=null;no(new Error('pdf.js'))};document.head.appendChild(sc)});
  return pdfjsP;
}
async function openPdf(url,page,nm){
  document.getElementById('pvw')?.remove();
  const name=nm||decodeURIComponent(url.split('/').pop().split('#')[0].split('?')[0]);
  const w=document.createElement('div');w.id='pvw';
  w.innerHTML=`<div class="pvb"><button type="button" class="btn" data-pv-x="prev" aria-label="Vorherige Seite">‹</button><span class="pvn" id="pvn">…</span><button type="button" class="btn" data-pv-x="next" aria-label="Nächste Seite">›</button><span class="sp"></span><button type="button" class="btn" data-pv-x="zo" aria-label="Verkleinern">−</button><button type="button" class="btn" data-pv-x="zi" aria-label="Vergrößern">+</button><a class="btn" href="${esc(url)}" download="${esc(name)}">Laden</a><button type="button" class="btn pri" data-pv-x="close">Schließen</button></div><div class="pvs" id="pvs"><div class="pvl" id="pvl">PDF wird geladen …</div><canvas id="pvc"></canvas></div>`;
  document.body.appendChild(w);document.body.style.overflow='hidden';
  let doc=null,pg=Math.max(1,+page||1),zoom=1,busy=false,again=false;
  const close=()=>{w.remove();document.body.style.overflow='';document.removeEventListener('keydown',kd);try{doc&&doc.destroy()}catch(e){}};
  const kd=e=>{if(e.key==='Escape')close();else if(e.key==='ArrowRight')go(1);else if(e.key==='ArrowLeft')go(-1)};
  document.addEventListener('keydown',kd);
  const fail=()=>{const l=document.getElementById('pvl');if(l){l.style.display='';l.innerHTML=`Das PDF lässt sich hier nicht anzeigen.<br><a class="btn pri" style="margin-top:12px" href="${esc(url)}" target="_blank" rel="noopener">Im Browser öffnen</a> <a class="btn" style="margin-top:12px" href="${esc(url)}" download="${esc(name)}">Herunterladen</a>`}};
  async function draw(){
    if(busy){again=true;return}busy=true;
    try{
      const p=await doc.getPage(pg),sc=document.getElementById('pvs'),cv=document.getElementById('pvc');if(!cv)return;
      const v0=p.getViewport({scale:1}),fit=(sc.clientWidth-16)/v0.width,dpr=Math.min(window.devicePixelRatio||1,3);
      const vp=p.getViewport({scale:fit*zoom*dpr});
      cv.width=Math.floor(vp.width);cv.height=Math.floor(vp.height);cv.style.width=Math.floor(vp.width/dpr)+'px';cv.style.height=Math.floor(vp.height/dpr)+'px';
      await p.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;
      document.getElementById('pvl').style.display='none';
      document.getElementById('pvn').textContent=`Seite ${pg} von ${doc.numPages}`;
    }catch(e){fail()}
    busy=false;if(again){again=false;draw()}
  }
  function go(dp){if(!doc)return;const n=Math.min(doc.numPages,Math.max(1,pg+dp));if(n!==pg){pg=n;document.getElementById('pvs').scrollTop=0;draw()}}
  w.addEventListener('click',e=>{const x=e.target.closest('[data-pv-x]');if(!x)return;const k=x.dataset.pvX;
    if(k==='close')close();else if(k==='prev')go(-1);else if(k==='next')go(1);
    else if(k==='zi'){zoom=Math.min(4,zoom*1.25);draw()}else if(k==='zo'){zoom=Math.max(.6,zoom/1.25);draw()}});
  let tx=null;w.addEventListener('touchstart',e=>{tx=e.touches.length===1&&zoom<=1.05?e.touches[0].clientX:null},{passive:true});
  w.addEventListener('touchend',e=>{if(tx==null)return;const dx=e.changedTouches[0].clientX-tx;tx=null;if(Math.abs(dx)>80)go(dx<0?1:-1)},{passive:true});
  try{
    const lib=await loadPdfjs();
    doc=await lib.getDocument({url:url,withCredentials:false}).promise;
    if(pg>doc.numPages)pg=doc.numPages;
    draw();
  }catch(e){fail()}
}
document.addEventListener('click',ev=>{
  const a=ev.target.closest&&ev.target.closest('a[data-pv]');
  if(!a||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.button)return;
  ev.preventDefault();openPdf(a.dataset.pv,a.dataset.pg);
});
document.addEventListener('click',async ev=>{
  const a=ev.target.closest&&ev.target.closest('[data-um]');if(!a)return;ev.preventDefault();
  const doc=umDoc(a.dataset.um);if(!doc)return;
  try{const u=await umUrl(doc.f);openPdf(u,a.dataset.pg,doc.t.replace(/[\\/:*?"<>|]/g,'')+'.pdf')}catch(e){toast('Unterlage lässt sich gerade nicht laden.')}
});

/* ---------- Ereignisse ---------- */
document.addEventListener('click',async ev=>{
  const b=ev.target.closest('[data-act]');if(!b||b.tagName==='INPUT')return;const a=b.dataset.act;
  if(a==='ck-rate'&&CK){const x=CK.queue[CK.i],v=b.dataset.v;S.ampel[x.k]=v;CK.done++;CK.i++;drawCheck();window.scrollTo(0,0);
    const {error}=await sb.from('abi_ampel').upsert({user_id:user.id,fach:S.fach,thema:x.k,status:v,updated_at:new Date().toISOString()},{onConflict:'user_id,fach,thema'});if(error)toast('Speichern fehlgeschlagen');return}
  if(a==='ck-skip'&&CK){CK.i++;drawCheck();window.scrollTo(0,0);return}
  if(a==='ck-again'&&CK){document.body.dataset.ckall=CK.queue.length?document.body.dataset.ckall:'1';return viewCheck(CK.id,CK.lb)}
  if(a==='ck-all'&&CK){document.body.dataset.ckall=CK.alle?'0':'1';return viewCheck(CK.id,CK.lb)}
  if(a==='flt'){const k=b.dataset.k;let v=b.dataset.v;if(k==='lb')v=+v;if(k==='block'&&!v)v=null;F[k]=v;render();return}
  if(a==='blockfilter'){ev.preventDefault();F.block=b.dataset.k;render();setTimeout(()=>$('#aufg')?.scrollIntoView(),30);return}
  if(a==='ampel'){const k=b.dataset.k;const nx=AMP[(AMP.indexOf(S.ampel[k]||'neu')+1)%4];S.ampel[k]=nx;b.className='dot '+nx;b.title=AMPT[nx];
    const {error}=await sb.from('abi_ampel').upsert({user_id:user.id,fach:S.fach,thema:k,status:nx,updated_at:new Date().toISOString()},{onConflict:'user_id,fach,thema'});if(error)toast('Speichern fehlgeschlagen');return}
  if(a==='toggledone'){await setProg(b.dataset.id,{done:!pr(b.dataset.id).done});render();return}
  if(a==='random'){const d=D[S.fach];const n=+b.dataset.lb||0;const L=(n?d.lbT[n]:d.T).filter(t=>!pr(t.id).done);
    if(!L.length)return toast('Alles gelöst, stark.');const t=L[Math.floor(Math.random()*L.length)];location.hash=href('f',S.fach,'a',enc(t.id));return}
  if(a==='tagdel'){const {error}=await sb.from('abi_aufgaben_tags').delete().eq('fach',S.fach).eq('task_id',b.dataset.t).eq('key',b.dataset.k);
    if(error)return toast('Entfernen fehlgeschlagen');S.tags[b.dataset.t]=(S.tags[b.dataset.t]||[]).filter(x=>x.key!==b.dataset.k);render();return}
  if(a==='tagadd'){const k=($('#tagsel')||{}).value;if(!k)return toast('Erst ein Thema wählen.');
    const {error}=await sb.from('abi_aufgaben_tags').upsert({user_id:user.id,fach:S.fach,task_id:b.dataset.t,key:k,quelle:'manuell'},{onConflict:'user_id,fach,task_id,key'});
    if(error)return toast('Speichern fehlgeschlagen');(S.tags[b.dataset.t]=S.tags[b.dataset.t]||[]).push({key:k,quelle:'manuell'});render();return}
  if(a==='neweigene'){const {data,error}=await sb.from('abi_eigene').insert({fach:S.fach,lb:+b.dataset.lb,titel:'Neue Aufgabe'}).select().single();
    if(error)return toast('Anlegen fehlgeschlagen');S.eigene.push(data);location.hash=href('f',S.fach,'e',data.id);return}
  if(a==='eigdone'){const e=S.eigene.find(x=>x.id===b.dataset.id);e.done=!e.done;await sb.from('abi_eigene').update({done:e.done}).eq('id',e.id);render();return}
  if(a==='eigdel'){if(!confirm('Diese Aufgabe samt Notizen löschen?'))return;const id=b.dataset.id;
    for(const f of S.files.filter(x=>x.typ==='eigene'&&x.ref===id))await sb.storage.from('abi').remove([f.pfad]);
    await sb.from('abi_dateien').delete().eq('typ','eigene').eq('ref',id);await sb.from('abi_eigene').delete().eq('id',id);
    S.files=S.files.filter(x=>!(x.typ==='eigene'&&x.ref===id));const lb=S.eigene.find(x=>x.id===id).lb;S.eigene=S.eigene.filter(x=>x.id!==id);location.hash=href('f',S.fach,'lb',lb);return}
  if(a==='openfile'){openFile(b.dataset.id);return}
  if(a==='delfile'){delFile(b.dataset.id);return}
});
document.addEventListener('change',ev=>{const i=ev.target;if(i.dataset&&i.dataset.act==='upload')uploadFiles(i);else if(i.dataset&&i.dataset.act==='umupload')umUpload(i)});
document.addEventListener('input',ev=>{
  const t=ev.target;
  if(t.id==='tn')debounce('tn',()=>setProg(t.dataset.id,{note:t.value}));
  else if(t.id==='lbn')debounce('lbn',async()=>{const n=+t.dataset.lb;S.lbn[n]={note:t.value};
    const {error}=await sb.from('abi_lb_notizen').upsert({user_id:user.id,fach:S.fach,lb:n,note:t.value,updated_at:new Date().toISOString()},{onConflict:'user_id,fach,lb'});if(error)toast('Speichern fehlgeschlagen')});
  else if(t.dataset&&t.dataset.e){const e=S.eigene.find(x=>x.id===t.dataset.e),f=t.dataset.fld;e[f]=f==='be'?(t.value===''?null:+t.value):t.value;
    debounce('e'+f,async()=>{const {error}=await sb.from('abi_eigene').update({[f]:e[f]}).eq('id',e.id);if(error)toast('Speichern fehlgeschlagen')})}
});
$('#logout').onclick=async()=>{await sb.auth.signOut();user=null;S=null;login()};

/* ---------- Routing ---------- */
let lastKey='';

/* ---------- Wissens-Check (Fragenliste je Thema, Selbsteinschätzung setzt die Lernampel) ---------- */
let CK=null;
async function viewCheck(id,lb){
  const d=await loadFach(id);await loadState(id);
  let Q;try{Q=await getJSON('data/fragen-'+id+'.json')}catch(e){Q=null}
  const f=FACH.find(x=>x.id===id);
  if(!Q){app.innerHTML=`<div class="crumbs"><a href="#/">Fächer</a> › <a href="${href('f',id)}">${esc(f.name)}</a> › Wissens-Check</div><h1>Wissens-Check</h1><p class="lead">Für dieses Fach gibt es noch keine Fragen.</p>`;return}
  const all=[];
  d.lbs.forEach(l=>{if(lb&&l.n!==lb)return;l.blocks.forEach((b,bi)=>b.items.forEach((it,ii)=>{const k=`${l.n}.${bi}.${ii}`;if(Q[k])all.push({k,lb:l,blk:b.name,it,q:Q[k]})}))});
  const alle=document.body.dataset.ckall==='1';
  let queue=all.filter(x=>alle||(S.ampel[x.k]||'neu')!=='gruen');
  CK={id,lb:lb||0,all,queue,i:0,done:0,alle,Q,f};
  drawCheck();
}
function drawCheck(){
  const c=CK,f=c.f,back=c.lb?href('f',c.id,'lb',c.lb):href('f',c.id);
  const crumbs=`<div class="crumbs"><a href="#/">Fächer</a> › <a href="${href('f',c.id)}">${esc(f.name)}</a> › Wissens-Check</div>`;
  const cnt={neu:0,rot:0,gelb:0,gruen:0};c.all.forEach(x=>cnt[S.ampel[x.k]||'neu']++);
  const stand=`<p class="anl">Lernampel in dieser Auswahl: ${cnt.gruen} sitzt, ${cnt.gelb} unsicher, ${cnt.rot} muss ich lernen, ${cnt.neu} noch nicht bewertet.</p>`;
  if(!c.queue.length||c.i>=c.queue.length){
    app.innerHTML=`${crumbs}<h1>Wissens-Check</h1><div class="panel"><h3>${c.queue.length?'Durchgang fertig':'Nichts mehr offen'}</h3><p>${c.queue.length?`Du hast ${c.done} Themen bewertet.`:'Alle Themen in dieser Auswahl stehen auf grün.'}</p>${stand}
    <div class="row"><button class="btn pri" type="button" data-act="ck-again">${c.queue.length?'Noch einmal von vorn':'Alle Themen trotzdem abfragen'}</button><a class="btn" href="${back}">Zurück</a></div></div>`;return}
  const x=c.queue[c.i],st=S.ampel[x.k]||'neu';
  app.innerHTML=`${crumbs}<h1>Wissens-Check</h1>
  <p class="lead">Beantworte die Fragen erst im Kopf, dann deckst du die Antwort auf. Danach schätzt du dich ein, die Lernampel passt sich an.</p>
  <div class="panel" style="--c:${x.lb.col}"><p class="anl" style="margin-top:0">Thema ${c.i+1} von ${c.queue.length} · LB ${x.lb.n} ${esc(x.lb.title)} · ${esc(x.blk)}</p>
  <h3>${esc(x.it.n)} <span class="dot ${st}" style="display:inline-block;vertical-align:middle;margin-left:6px" title="${AMPT[st]}"></span></h3>
  ${x.q.map((qa,qi)=>`<details class="ckq"><summary>${qi+1}. ${esc(qa[0])}</summary><p>${esc(qa[1])}</p></details>`).join('')}
  <p class="anl">Wie sicher warst du bei diesem Thema?</p>
  <div class="row"><button class="btn" type="button" data-act="ck-rate" data-v="gruen">Sitzt</button><button class="btn" type="button" data-act="ck-rate" data-v="gelb">Unsicher</button><button class="btn" type="button" data-act="ck-rate" data-v="rot">Muss ich lernen</button><button class="btn ghost" type="button" data-act="ck-skip">Überspringen</button></div></div>
  ${stand}<div class="row"><a class="btn ghost" href="${back}">Beenden</a><button class="btn ghost" type="button" data-act="ck-all">${c.alle?'Nur offene Themen':'Auch grüne Themen abfragen'}</button></div>`;
}

async function render(){
  if(!user)return;
  const p=location.hash.replace(/^#\/?/,'').split('/').map(decodeURIComponent);
  const key=p.slice(0,3).join('/');
  if(key!==lastKey){F={teil:'all',jahr:'all',block:null,status:'all',lb:0,q:''};lastKey=key}
  try{
    FACH=FACH.length?FACH:await getJSON('data/faecher.json');
    if(p[0]==='f'&&p[1]){
      const id=p[1],r=p[2];
      if(!FACH.find(f=>f.id===id&&f.aktiv))return await viewHome();
      if(!r)return await viewFach(id);
      if(r==='lb')return await viewLB(id,+p[3]);
      if(r==='alle')return await viewAlle(id);
      if(r==='check')return await viewCheck(id,+p[3]||0);
      if(r==='rahmen'){await loadFach(id);return await viewRahmen(id)}
      if(r==='a')return await viewTask(id,p[3]);
      if(r==='e')return await viewEigene(id,p[3]);
      return await viewFach(id);
    }
    return await viewHome();
  }catch(e){console.error(e);app.innerHTML=`<p class="err">Fehler beim Laden: ${esc(e.message||e)}</p>`}
}
window.addEventListener('hashchange',()=>{window.scrollTo(0,0);render()});
async function boot(){
  const {data}=await sb.auth.getSession();
  if(!data.session){user=null;return login()}
  user=data.session.user;S=null;
  const ok=await sb.rpc('abi_ok');
  if(ok.error||ok.data!==true){await sb.auth.signOut();return login('Dieses Konto hat keinen Zugriff auf Road to Abitur.')}
  $('#logout').hidden=false;$('#who').textContent=user.email;
  lastKey='';render();
}
boot();
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
})();
