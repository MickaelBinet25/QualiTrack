
let sites = catalog.readSites();
let definitions = catalog.records(sites);
let VSM = Object.fromEntries([...definitions].map(([id, vsm]) => [id, vsm.target]));
let dashboardSite = '';
let formSite = catalog.legacySite;
const vsmName = id => definitions.get(id)?.name || '';
const vsmLabel = id => {
  const vsm = definitions.get(id);
  return vsm ? vsm.siteName + ' · ' + vsm.name : '';
};
const dashboardKeys = () => [...definitions].filter(([, vsm]) => !vsm.archived && (!dashboardSite || vsm.siteId === dashboardSite)).map(([id]) => id);
const dashboardEntries = () => entries.filter(entry => !definitions.get(entry.vsm).archived && (!dashboardSite || entry.siteId === dashboardSite));
const dashboardLabel = id => dashboardSite ? vsmName(id) : vsmLabel(id);
const formKeys = () => [...definitions].filter(([, vsm]) => vsm.siteId === formSite).map(([id]) => id);

function renderSiteMenu() {
  $('#siteFilters').innerHTML = [{id: '', name: 'Tous les sites'}, ...catalog.activeSites(sites)].map(site =>
    `<button type="button" class="${site.id === dashboardSite ? 'on' : ''}" aria-pressed="${site.id === dashboardSite}" onclick="selectDashboardSite('${site.id}')">${esc(site.name)}</button>`
  ).join('');
}
function selectDashboardSite(id) {
  dashboardSite = id;
  renderSiteMenu();
  if (['summary', 'trend', 'quality', 'actions'].includes(view)) renderDash();
  else setView('summary');
}
function applyCatalog(nextSites) {
  sites = nextSites;
  definitions = catalog.records(sites);
  VSM = Object.fromEntries([...definitions].map(([id, vsm]) => [id, vsm.target]));
  const active = catalog.activeSites(sites);
  if (!active.some(site => site.id === dashboardSite)) dashboardSite = '';
  if (!editSource && !active.some(site => site.id === formSite)) formSite = active[0]?.id || '';
  renderSiteMenu();
}
function selectFormSite(id) {
  formSite = id;
  fVsm = formKeys()[0] || '';
  editSource = null;
  renderForm();
}
const MOIS=["jan","fév","mar","avr","mai","juin","juil","août","sep","oct","nov","déc"];
const GL={week:"Semaine",month:"Mois",year:"Année",range:"Période"};
const PL={week:"Semaine en cours",month:"Mois en cours",year:"Année en cours",range:"Période choisie"};
const $=s=>document.querySelector(s);
const pad=n=>String(n).padStart(2,"0");
const ds=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const pd=s=>{const[a,b,c]=s.split("-").map(Number);return new Date(a,b-1,c)};
const wk=d=>{const x=new Date(d);x.setDate(x.getDate()-((x.getDay()+6)%7));return x};
const isoW=d=>{const x=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));x.setUTCDate(x.getUTCDate()+4-(x.getUTCDay()||7));const y=new Date(Date.UTC(x.getUTCFullYear(),0,1));return Math.ceil(((x-y)/864e5+1)/7)};
const key=(s,g)=>g==="day"?s:g==="week"?ds(wk(pd(s))):g==="month"?s.slice(0,7):s.slice(0,4);
const fmt=n=>n.toFixed(2).replace(".",",");
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const agg=l=>{const v=l.filter(e=>typeof e.rate==="number");return{n:v.length,rate:v.length?v.reduce((a,e)=>a+e.rate,0)/v.length:null}};

let db=null,entries=[],tab="month",vsm=catalog.key(catalog.legacySite,"Mesures"),view="dash",fDate=ds(new Date()),fVsm=catalog.key(catalog.legacySite,"Pinces"),dirty=false,delArm=false;
const fid=()=>fDate+"_"+fVsm;

function buckets(g){const t=new Date(),o=[];
 if(g==="day"){const b=pd(rg.t);for(let a=pd(rg.f),i=0;a<=b&&i<62;i++,a.setDate(a.getDate()+1))o.push({k:ds(a),l:String(a.getDate())})}
 else if(g==="week"){const w=wk(t);for(let i=11;i>=0;i--){const x=new Date(w);x.setDate(w.getDate()-7*i);o.push({k:ds(x),l:"S"+isoW(x)})}}
 else if(g==="month"){for(let i=11;i>=0;i--){const x=new Date(t.getFullYear(),t.getMonth()-i,1);o.push({k:x.getFullYear()+"-"+pad(x.getMonth()+1),l:MOIS[x.getMonth()]})}}
 else{for(let i=4;i>=0;i--){const y=String(t.getFullYear()-i);o.push({k:y,l:y})}}
 return o}

function oldSetView(v){view=v;for(const x of["dash","inp","adm"]){$("#"+x).hidden=x!==v;$("#v-"+x).className=x===v?"on":""}
 if(v==="inp"){renderForm();renderRecent()}else if(v==="adm")renderAdm();else renderDash()}
function setTab(g){tab=g;renderDash()}
function setVsm(v){vsm=v;renderDash()}

function renderDash(){
 const keys=dashboardKeys(), daily=dashboardEntries();
 if(!keys.includes(vsm))vsm=keys[0]||'';
 document.querySelectorAll(".vselect").forEach(e=>e.innerHTML=keys.map(n=>`<button class="${n===vsm?"on":""}" onclick="setVsm('${n}')">${esc(dashboardLabel(n))}</button>`).join(""));
 $("#tabs").innerHTML=Object.keys(GL).map(g=>`<button class="${g===tab?"on":""}" onclick="setTab('${g}')">${GL[g]}</button>`).join("");
 const today=ds(new Date()),ck=key(today,tab);
 const gk=tab==="range"?"day":tab,cur=tab==="range"?daily.filter(e=>e.date>=rg.f&&e.date<=rg.t):daily.filter(e=>key(e.date,tab)===ck);applyBrand();
 $("#rgbox").innerHTML=tab==="range"?`<div class="row"><input type="date" style="width:100%" value="${rg.f}" onchange="rg.f=this.value;renderDash()"><input type="date" style="width:100%" value="${rg.t}" onchange="rg.t=this.value;renderDash()"></div>`:"";
 let okN=0,withData=0;
 $("#cards").innerHTML=keys.map(n=>{
  const a=agg(cur.filter(e=>e.vsm===n)),o=VSM[n];
  const has=a.rate!==null,ok=has&&a.rate>=o-1e-9;
  if(has){withData++;if(ok)okN++}
  const done=daily.some(e=>e.vsm===n&&e.date===today);
  const gap=has?(a.rate-o):0;
  return `<button class="k ${has?(ok?"ok":"ko"):""} ${n===vsm?"sel":""}" onclick="setVsm('${n}')">
   <b>${esc(vsmName(n))}</b>${dashboardSite ? '' : `<small>${esc(definitions.get(n).siteName)}</small>`}<div class="v ${has?(ok?"txt-ok":"txt-ko"):""}">${has?fmt(a.rate)+" %":"–"}</div>
   <small>Objectif ${fmt(o)} %${has?` · ${gap>=0?"+":""}${fmt(gap)} pt`:""}</small>
   <span class="badge ${has?(ok?"ok":"ko"):"na"}">${has?(ok?"✓ Objectif atteint":"✗ Sous l’objectif"):"Pas de données"}</span>
   <div class="mini">${chart(cur.filter(e=>e.vsm===n).sort((a,b)=>a.date.localeCompare(b.date)).slice(-12).map(e=>({l:e.date.slice(8),a:{rate:e.rate,n:1}})),o)}</div><small>${a.n} jours renseignés</small><small>Aujourd’hui : ${done?"saisi ✓":"non saisi"}</small></button>`}).join("");
 const summary = keys.length ? `${PL[tab]} (moyenne des taux journaliers) : ${okN}/${keys.length} VSM à l’objectif${withData<keys.length ? ` · ${keys.length-withData} sans données` : ''}` : 'Aucune VSM pour ce site.';
 $("#ban").innerHTML=`<div class="ban">${summary}</div>`;
 $("#alerts").innerHTML=keys.length?alertsHtml():"";
 renderActions();
 if(!vsm){
  $("#ct").textContent="Évolution";
  $("#pt").textContent="Causes de non-qualité";
  $("#chart").textContent=$("#pareto").textContent="Aucune VSM pour ce site.";
  return;
 }
 // chart
 const o=VSM[vsm],bs=buckets(gk).map(b=>({...b,a:agg(daily.filter(e=>e.vsm===vsm&&key(e.date,gk)===b.k))}));
 $("#ct").textContent=`Évolution ${dashboardLabel(vsm)} – par ${tab==="range"?"jour":GL[tab].toLowerCase()}`;
 $("#chart").innerHTML=chart(bs,o);
 // pareto
 const cs=Object.create(null);let tot=0;cur.filter(e=>pAll||e.vsm===vsm).forEach(e=>(e.causes||[]).forEach(k=>{cs[k]=(cs[k]||0)+1;tot++}));
 const list=Object.entries(cs).sort((a,b)=>b[1]-a[1]),mx=list.length?list[0][1]:1,cum=[];let cu=0;list.forEach(([k,v],i)=>{cu+=v;cum[i]=Math.round(cu/tot*100)});
 $("#pt").textContent=`Causes de non‑qualité – ${pAll?"toutes les VSM":dashboardLabel(vsm)} (${PL[tab].toLowerCase()})`;
 $("#pareto").innerHTML=`<div class="chips"><button class="${pAll?"":"on"}" onclick="pAll=false;renderDash()">${esc(dashboardLabel(vsm))}</button><button class="${pAll?"on":""}" onclick="pAll=true;renderDash()">Toutes les VSM</button></div>`+(list.length?paretoSvg(list,tot)+list.map(([k,v],i)=>`<div class="bar"><div class="t"><span>${esc(k)}</span><span>${v} jour${v>1?"s":""} · ${Math.round(v/tot*100)} % · cumul ${cum[i]} %</span></div><div class="r"><i style="width:${v/mx*100}%"></i></div></div>`).join(""):`<div class="mu">Aucune cause saisie sur la période.</div>`)}

function paretoSvg(list,tot){const W=340,H=210,L=30,R=34,T=10,B=56,n=list.length,mx=list[0][1],w=(W-L-R)/n,ph=H-T-B;let cu=0,pts="",s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Pareto des causes">`;
 s+=`<line x1="${L}" x2="${W-R}" y1="${T+ph*.2}" y2="${T+ph*.2}" stroke="var(--bd)" stroke-dasharray="4 3"/><text x="${W-R+3}" y="${T+ph*.2+3}" font-size="9" fill="var(--mu)">80 %</text><text x="${W-R+3}" y="${T+3}" font-size="9" fill="var(--mu)">100 %</text><text x="${L-3}" y="${T+ph+3}" font-size="9" text-anchor="end" fill="var(--mu)">0</text><text x="${L-3}" y="${T+8}" font-size="9" text-anchor="end" fill="var(--mu)">${mx}</text>`;
 list.forEach(([k,v],i)=>{cu+=v;const x=L+i*w,h=v/mx*ph,cx=x+w/2,cy=T+ph*(1-cu/tot);pts+=(i?"L":"M")+cx+" "+cy;
  s+=`<rect x="${x+3}" y="${T+ph-h}" width="${w-6}" height="${h}" fill="var(--ko)" rx="2"/><circle cx="${cx}" cy="${cy}" r="3" fill="var(--obj)"/><text transform="rotate(-30 ${cx} ${T+ph+10})" x="${cx}" y="${T+ph+10}" font-size="8.5" text-anchor="end" fill="var(--mu)">${esc(k.length>14?k.slice(0,13)+"…":k)}</text>`});
 return s+`<path d="${pts}" fill="none" stroke="var(--obj)" stroke-width="1.5"/></svg>`}
function chart(bs,o){
 const W=340,H=200,L=44,R=10,T=12,B=26,n=bs.length;
 const vals=bs.filter(b=>b.a.rate!==null).map(b=>b.a.rate);
 let lo=Math.min(o,...vals),hi=Math.max(o,...vals);const pd_=(hi-lo)*.25||.5;lo-=pd_;hi=Math.min(100.05,hi+pd_);
 const X=i=>L+i*(W-L-R)/Math.max(n-1,1),Y=v=>T+(hi-v)/(hi-lo)*(H-T-B);
 let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution du taux de qualité">`;
 for(let i=0;i<=3;i++){const v=lo+(hi-lo)*i/3,y=Y(v);s+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="var(--bd)"/><text x="${L-4}" y="${y+3}" font-size="9" text-anchor="end" fill="var(--mu)">${fmt(v)}</text>`}
 s+=`<line x1="${L}" x2="${W-R}" y1="${Y(o)}" y2="${Y(o)}" stroke="var(--obj)" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${W-R}" y="${Y(o)-4}" font-size="9" text-anchor="end" fill="var(--obj)">Obj. ${fmt(o)}</text>`;
 let d="";bs.forEach((b,i)=>{if(b.a.rate!==null)d+=(d?"L":"M")+X(i)+" "+Y(b.a.rate)});
 if(d)s+=`<path d="${d}" fill="none" stroke="var(--tx)" stroke-width="1.5" opacity=".6"/>`;
 bs.forEach((b,i)=>{s+=`<text x="${X(i)}" y="${H-8}" font-size="9" text-anchor="middle" fill="var(--mu)">${i%Math.ceil(n/12)===0?b.l:""}</text>`;
  if(b.a.rate!==null)s+=`<circle cx="${X(i)}" cy="${Y(b.a.rate)}" r="4" fill="${b.a.rate>=o-1e-9?"var(--ok)":"var(--ko)"}"/>`});
 if(!vals.length)s+=`<text x="${W/2}" y="${H/2}" font-size="12" text-anchor="middle" fill="var(--mu)">Pas encore de données</text>`;
 return s+"</svg>"}

// ---- Saisie
function renderForm(){
 const available = catalog.activeSites(sites);
 if(!editSource&&!available.some(site=>site.id===formSite))formSite=available[0]?.id||'';
 const formSites=editSource?sites.filter(site=>site.id===formSite):available;
 const keys=formKeys();
 if(!keys.includes(fVsm))fVsm=keys[0]||'';
 const siteField=`<label>Site<select onchange="selectFormSite(this.value)" ${editSource?'disabled':''}>${formSites.map(site=>`<option value="${site.id}" ${site.id===formSite?"selected":""}>${esc(site.name)}</option>`).join("")}</select></label>`;
 if(!fVsm){$("#form").innerHTML=`<h2>Saisie quotidienne</h2><div class="qt-filters">${siteField}</div><p class="mu">Aucune VSM pour ce site.</p>`;dirty=false;return}
 const ex=selectedEntry(),sel=(ex&&ex.causes)||[];
 let by=[local.prenom,local.nom].filter(Boolean).join(" ");try{by=by||localStorage.getItem("qby")||""}catch(e){}
 $("#form").innerHTML=`<h2>Saisie quotidienne</h2>
 <div class="qt-filters">${siteField}</div>
 <div class="chips">${keys.map(n=>`<button class="${n===fVsm?"on":""}" onclick="fVsm='${n}';renderForm()" ${editSource&&n!==fVsm?'disabled':''}>${esc(vsmName(n))}</button>`).join("")}</div>
 <label>Date</label><input type="date" id="fd" value="${fDate}" onchange="if(this.value){fDate=this.value;if(!editSource)renderForm()}">
 <label>Taux de qualité du jour (%)</label><input id="fr" type="text" inputmode="decimal" placeholder="ex. 98,50" value="${ex?String(ex.rate).replace(".",","):""}" oninput="live()">
 <div id="live" class="m"></div>
 <div id="cz" hidden><label>Causes du taux sous l’objectif (au moins une)</label>
  <div class="chips">${causesOf(fVsm).map(k=>`<button type="button" class="cz ${sel.includes(k)?"on":""}" data-c="${esc(k)}" onclick="this.classList.toggle('on');dirty=true">${esc(k)}</button>`).join("")}</div>
  <label>Commentaire (facultatif)</label><input id="fc" value="${esc(ex&&ex.comment||"")}" placeholder="Détail, n° de lot…"></div>
 <label>Saisi par</label><input id="fby" value="${esc(ex&&ex.by||by)}" placeholder="Prénom">
 <button class="btn" onclick="save()">${ex?"Mettre à jour":"Enregistrer"}</button>${editSource ? '<button class="sm" onclick="editSource=null;renderForm()">Annuler la modification</button>' : ''}
 ${ex&&isMgr()?`<button class="btn s" id="del" onclick="del()">Supprimer cette saisie</button>`:""}
 <div id="msg" class="m"></div>${ex&&ex.hist?`<div class="mu" style="margin-top:10px">Historique : ${ex.hist.map(h=>new Date(h.ts).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"})+" "+esc(h.by||"?")+" ("+fmt(h.rate)+" %)").join(" → ")}</div>`:""}`;
 live();dirty=false}

const num=()=>{const v=parseFloat($("#fr").value.replace(",","."));return isFinite(v)?v:null};
function live(){dirty=true;const v=num(),o=VSM[fVsm],z=$("#cz");
 if(v===null){$("#live").innerHTML=`<span class="mu">Objectif ${fmt(o)} %</span>`;z.hidden=true;return}
 const ok=v>=o-1e-9;
 $("#live").innerHTML=`<span class="${ok?"txt-ok":"txt-ko"}">${ok?"✓ Objectif atteint":"✗ Sous l’objectif"}</span> <span class="mu">(obj. ${fmt(o)} %)</span>`;z.hidden=ok}

function msg(t,c){const m=$("#msg");if(m){m.textContent=t;m.className="m "+(c?"txt-"+c:"")}}

async function save(){
 if(!fVsm){msg("Choisissez une VSM.","ko");return}if(!dir){msg("Choisissez d’abord le dossier partagé.","ko");return}
 const ex=selectedEntry();if(ex&&fDate<ds(new Date())&&!isMgr()){msg("Modifier une saisie passée est réservé au responsable (onglet Gestion).","ko");return}
 const v=num();if(v===null||v<0||v>100){msg("Indiquez un taux entre 0 et 100.","ko");return}
 const ok=v>=VSM[fVsm]-1e-9,causes=ok?[]:[...document.querySelectorAll(".cz.on")].map(b=>b.dataset.c);
 if(!ok&&!causes.length){msg("Taux sous l’objectif : sélectionnez au moins une cause.","ko");return}
 const comment=ok?"":$("#fc").value.trim(),by=$("#fby").value.trim();try{localStorage.setItem("qby",by)}catch(e){}
 try{await writeEntry({date:fDate,vsm:fVsm,rate:v,causes,comment,by,ts:Date.now(),hist:[...((ex&&ex.hist)||[]),{by,ts:Date.now(),rate:v}].slice(-15)});editSource=null;dirty=false;renderForm();msg("Enregistré ✓","ok")}
 catch(e){msg("Échec de l’enregistrement ("+(e.code||e.message)+"). Vérifiez vos droits d’écriture sur le dossier.","ko")}}

async function del(){
 if(!delArm){delArm=true;$("#del").textContent="Confirmer la suppression";return}
 delArm=false;try{await tombstone();editSource=null;await refresh();renderForm();msg("Supprimé","ok")}catch(e){msg("Échec de la suppression","ko")}}

function renderRecent(){
 const l=entries.filter(entry=>!definitions.get(entry.vsm).archived).sort((a,b)=>b.date.localeCompare(a.date)||(b.ts||0)-(a.ts||0)).slice(0,10);
 $("#recent").innerHTML=l.length?l.map(e=>`<button class="rec" onclick="editSource=null;fDate='${e.date}';fVsm='${e.vsm}';formSite='${e.siteId}';renderForm();scrollTo(0,0)">${e.date.split("-").reverse().join("/")} · <b>${esc(vsmLabel(e.vsm))}</b> · <span class="${e.rate>=VSM[e.vsm]-1e-9?"txt-ok":"txt-ko"}">${fmt(e.rate)} %</span><br><small>${(e.causes||[]).length?esc(e.causes.join(", ")):"Objectif atteint"}${e.by?" · "+esc(e.by):""}</small></button>`).join(""):`<div class="mu">Aucune saisie.</div>`}

// ---- Stockage : dossier réseau partagé (1 fichier JSON par date + VSM)
let dir=null,timer=null,pAll=false,cfg={causes:{},pin:"",logo:""},actions=[],unl=false,lastSig="",rg={f:ds(new Date(new Date().getFullYear(),new Date().getMonth(),1)),t:ds(new Date())};
const fname=(d,v)=>"saisie_"+d+"_"+v+".json";
const idb=()=>new Promise((res,rej)=>{const q=indexedDB.open("qualite",1);q.onupgradeneeded=()=>q.result.createObjectStore("h");q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});
async function hGet(){const d=await idb();return new Promise(r=>{const q=d.transaction("h").objectStore("h").get("dir");q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)})}
async function hSet(h){const d=await idb();return new Promise(r=>{const t=d.transaction("h","readwrite");t.objectStore("h").put(h,"dir");t.oncomplete=()=>r()})}
function setStatus(t,b){$("#status").innerHTML=esc(t)+(b?` <button class="btn" onclick="${b[1]}">${b[0]}</button>`:"")}
let local={};
let activity=[],reponses=[],lastRefresh='',refreshing=false;
function normalizeFiles(files) {
  const config = files.find(file => file.name === 'config.json')?.data || {};
  const siteList = catalog.readSites(config);
  const known = catalog.records(siteList);
  const all = [], actions = [], reponses = [], replaced = new Set();
  for (const {name, data: record} of files) {
    if (!record || typeof record !== 'object' || name === 'config.json') continue;
    if (name.startsWith('action_')) {
      actions.push(record);
      continue;
    }
    if (name.startsWith('reponse_')) {
      if (typeof record.action_id === 'string' && ['oui', 'non'].includes(record.reponse)) reponses.push(record);
      continue;
    }
    if (record.remplace_id) replaced.add(record.remplace_id);
    if (record.deleted) continue;
    const vsm = catalog.entryKey(record);
    const date = record.date_production || record.date;
    const rate = record.taux_qualite ?? record.rate;
    if (!known.has(vsm) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(rate) || rate < 0 || rate > 100) continue;
    all.push({...record, id: date + '_' + vsm, vsm, siteId: known.get(vsm).siteId, date, rate,
      ts: Date.parse(record.date_saisie) || Number(record.ts) || 0,
      sourceId: record.id || name,
      by: record.by || [record.collaborateur?.prenom, record.collaborateur?.nom].filter(Boolean).join(' '),
      comment: record.commentaire || record.comment || ''});
  }
  const active = all.filter(entry => !replaced.has(entry.sourceId));
  const daily = new Map();
  for (const entry of active) {
    if (!daily.has(entry.id) || daily.get(entry.id).ts < entry.ts) daily.set(entry.id, entry);
  }
  return {activity: active, entries: [...daily.values()], actions, reponses, cfg: config, sites: siteList};
}
async function refresh(auto=false, preserveDraft=false){if(refreshing)return false;refreshing=true;$('#refreshButton').disabled=true;try{const r=normalizeFiles(await window.qt.read());activity=r.activity;entries=r.entries;actions=r.actions;reponses=r.reponses;cfg=r.cfg;applyCatalog(r.sites);dir=true;lastRefresh=new Date().toLocaleTimeString('fr-FR');$('#lastRefresh').textContent='Actualisé à '+lastRefresh;setStatus('Réseau accessible');if(['summary','trend','quality','actions'].includes(view))renderDash();else if(view==='people')renderPeople();else if(view==='history')renderHistory();else if(view==='inp'){renderRecent();if(!dirty)renderForm()}else if(view==='settings'){if(!preserveDraft)draft=null;renderReferentials()}applyBrand();return true}catch(e){dir=null;setStatus('Réseau inaccessible : '+e.message);$('#lastRefresh').textContent='Échec · dernière lecture '+(lastRefresh||'—');return false}finally{refreshing=false;$('#refreshButton').disabled=false}}
async function wfile(n,o){await window.qt.write(n,o)}
function storageFields(id) {
  const vsm = definitions.get(id);
  return {site_id: vsm.siteId, site: vsm.siteName, vsm_id: vsm.id, vsm: vsm.name};
}
async function writeEntry(o) {
  const old = selectedEntry();
  const id = crypto.randomUUID();
  await wfile('saisie_' + o.date + '_' + id + '.json', {
    schema_version: 1, id, date_production: o.date, date_saisie: new Date().toISOString(),
    ...storageFields(o.vsm), taux_qualite: o.rate, objectif: VSM[o.vsm],
    objectif_atteint: o.rate >= VSM[o.vsm], causes: o.causes, commentaire: o.comment,
    collaborateur: old?.collaborateur || {nom: local.nom, prenom: local.prenom, matricule: local.matricule},
    revision: (old?.revision || 0) + 1, remplace_id: old?.sourceId || null, hist: o.hist,
    modifie_par: old ? {nom: local.nom, prenom: local.prenom, matricule: local.matricule} : null,
  });
  await refresh();
}
const JOURS=["dim","lun","mar","mer","jeu","ven","sam"];
const causesOf = id => definitions.get(id)?.causes || catalog.defaultCauses;
const isMgr=()=>true;
function applyBrand(){$("#logo").innerHTML=(local.logo||cfg.logo)?`<img src="${esc(local.logo||cfg.logo)}" alt="">`:""}
function missing(){const t=new Date(),w=wk(t),td=ds(t),o={};for(const n of dashboardKeys()){const m=[];for(let d=new Date(w);d<=t;d.setDate(d.getDate()+1)){const g=d.getDay();if(g===0||g===6)continue;const k=ds(d);if(!entries.some(e=>e.vsm===n&&e.date===k))m.push(k===td?"aujourd’hui":JOURS[g]+" "+d.getDate())}if(m.length)o[n]=m}return o}
function trends(){const o=[];for(const n of dashboardKeys()){const r=entries.filter(e=>e.vsm===n).sort((a,b)=>a.date.localeCompare(b.date)).map(e=>e.rate);let k=0;for(let i=r.length-1;i>=0&&r[i]<VSM[n]-1e-9;i--)k++;if(k>=3)o.push(`🔴 ${dashboardLabel(n)} : ${k} saisies rouges d’affilée`);const z=r.slice(-3);if(k<3&&z.length===3&&z[0]>z[1]&&z[1]>z[2])o.push(`📉 ${dashboardLabel(n)} : taux en baisse sur 3 saisies`)}return o}
function actionAlerts(){const keys=dashboardKeys(),o=[];for(const a of actions){if(a.done||!keys.includes(catalog.entryKey(a)))continue;const r=actionResponses(a).at(-1);if(r?.reponse==='non')o.push(`<div class="txt-ko">✗ <b>${esc(dashboardLabel(catalog.entryKey(a)))}</b> : « ${esc(a.text)} » non mis en place – ${esc(personName(r.collaborateur))} : ${esc(r.commentaire||'')}</div>`);else if(r?.reponse==='oui')o.push(`<div>✓ <b>${esc(dashboardLabel(catalog.entryKey(a)))}</b> : « ${esc(a.text)} » mis en place selon ${esc(personName(r.collaborateur))} – à clôturer</div>`)}return o.join('')}
function alertsHtml(){const m=missing(),t=trends(),mk=Object.keys(m);return `<div class="card"><h2>Alertes</h2>${mk.length?mk.map(n=>`<div>⚠ <b>${esc(dashboardLabel(n))}</b> : saisie manquante – ${m[n].join(", ")}</div>`).join(""):`<div class="txt-ok">✓ Toutes les saisies de la semaine sont faites</div>`}${t.map(x=>`<div>${esc(x)}</div>`).join("")}${actionAlerts()}</div>`}
// Plans d'action : liés à des saisies sous l'objectif, confirmés (oui/non) par les collaborateurs dans QualiTrack Collaborateur.
let linkVsm='',linkDates=new Set();
const frDate=d=>String(d||'').slice(0,10).split('-').reverse().join('/');
const personName=p=>[p?.prenom,p?.nom].filter(Boolean).join(' ')||'Collaborateur';
function actionResponses(a){return reponses.filter(r=>r.action_id===a.id).sort((x,y)=>String(x.date_reponse).localeCompare(String(y.date_reponse)))}
function responseHtml(r){if(!r)return '<span class="mu">En attente de confirmation par les collaborateurs</span>';const when=frDate(r.date_reponse);return r.reponse==='oui'?`<span class="txt-ok">✓ Mis en place</span> · ${esc(personName(r.collaborateur))} le ${when}${r.commentaire?' : '+esc(r.commentaire):''}`:`<span class="txt-ko">✗ Non mis en place</span> · ${esc(personName(r.collaborateur))} le ${when} : ${esc(r.commentaire||'')}`}
function linkedHtml(a,edit){const key=catalog.entryKey(a),l=(a.saisies||[]).slice().sort((x,y)=>String(x.date).localeCompare(String(y.date)));if(!l.length)return edit?'<small class="mu">Aucune saisie rattachée.</small><br>':'';const item=s=>{const e=entries.find(x=>x.id===s.date+'_'+key),rate=e?e.rate:s.taux_qualite,target=e?VSM[key]:s.objectif;return `${frDate(s.date)} · <span class="txt-ko">${fmt(Number(rate))} %</span> (objectif ${fmt(Number(target))} %)`};return edit?'<small>Saisies concernées :</small>'+l.map(s=>`<div class="qt-linked"><small>${item(s)}</small>${a.done?'':` <button class="sm" onclick="detachEntry('${a.id}','${s.date}')">Détacher</button>`}</div>`).join(''):'<small>Saisies concernées : '+l.map(item).join(' ; ')+'</small><br>'}
function attachableEntries(a){const key=catalog.entryKey(a),linked=linkedDates(key);return redEntries(key).filter(e=>!linked.has(e.date))}
function attachHtml(a){if(a.done)return '';const l=attachableEntries(a);if(!l.length)return '';return `<details class="qt-attach"><summary class="mu">Rattacher d’autres saisies sous l’objectif (${l.length})</summary><div class="qt-links" id="att_${a.id}">${l.map(e=>`<label><input type="checkbox" value="${e.date}"> ${frDate(e.date)} · ${fmt(e.rate)} % (objectif ${fmt(VSM[e.vsm])} %) · ${esc(e.by||'')}</label>`).join('')}</div><button class="sm" onclick="attachChecked('${a.id}')">Rattacher la sélection</button></details>`}
async function saveLinks(id,dates){const a=actions.find(x=>x.id===id);if(!a||!dir)return;const key=catalog.entryKey(a),old=new Map((a.saisies||[]).map(s=>[s.date,s]));const saisies=[...new Set(dates)].sort().map(d=>{if(old.has(d))return old.get(d);const e=entries.find(x=>x.id===d+'_'+key);return e?{date:d,taux_qualite:e.rate,objectif:VSM[key]}:null}).filter(Boolean);openActs.add(id);await wfile("action_"+id+".json",{...a,saisies});await refresh()}
function attachChecked(id){const a=actions.find(x=>x.id===id);const picked=[...document.querySelectorAll('#att_'+id+' input:checked')].map(i=>i.value);if(!a||!picked.length)return;saveLinks(id,[...(a.saisies||[]).map(s=>s.date),...picked])}
function detachEntry(id,date){const a=actions.find(x=>x.id===id);if(!a||!confirm('Détacher la saisie du '+frDate(date)+' de cette action ?'))return;saveLinks(id,(a.saisies||[]).map(s=>s.date).filter(d=>d!==date))}
function planLabel(e){const l=actionsForEntry(e),open=l.filter(a=>!a.done).length;return !l.length?'+ Plan d’action':open?'☷ Plan d’action en cours'+(l.length>1?' ('+l.length+')':''):'☑ Plan d’action clôturé'+(l.length>1?' ('+l.length+')':'')}
function actionsForEntry(e){return actions.filter(a=>catalog.entryKey(a)===e.vsm&&(a.saisies||[]).some(s=>s.date===e.date))}
function linkedDates(v){return new Set(actions.filter(a=>catalog.entryKey(a)===v).flatMap(a=>(a.saisies||[]).map(s=>s.date)))}
function redEntries(v){const o=VSM[v];return entries.filter(e=>e.vsm===v&&e.rate<o-1e-9).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,20)}
function toggleLink(date,on){if(linkVsm!==vsm){linkVsm=vsm;linkDates=new Set()}on?linkDates.add(date):linkDates.delete(date)}
let actFilter='open',openActs=new Set();
function actionStatus(a){if(a.done)return '<span class="badge na">Clôturée</span>';const r=actionResponses(a).at(-1);if(r?.reponse==='non')return '<span class="badge ko">✗ Non mis en place</span>';if(r?.reponse==='oui')return '<span class="badge ok">✓ Mis en place · à clôturer</span>';return '<span class="badge na">En attente</span>'}
function toggleActDetail(id,open){open?openActs.add(id):openActs.delete(id)}
function expandActs(open){const l=filteredActions();openActs=open?new Set(l.map(a=>a.id)):new Set();renderActions()}
function filteredActions(){return actions.filter(a=>catalog.entryKey(a)===vsm&&(actFilter==='all'||(actFilter==='open'?!a.done:a.done))).sort((a,b)=>(a.done-b.done)||a.due.localeCompare(b.due))}
function renderActions(){if(!vsm){$("#acts").textContent="Aucune VSM pour ce site.";return}if(linkVsm!==vsm){linkVsm=vsm;linkDates=new Set()}const td=ds(new Date()),all=actions.filter(a=>catalog.entryKey(a)===vsm),nOpen=all.filter(a=>!a.done).length,l=filteredActions(),taken=linkedDates(vsm),allRed=redEntries(vsm),red=allRed.filter(e=>!taken.has(e.date)||linkDates.has(e.date)),hiddenRed=allRed.length-red.length;
 const form=`<div class="qt-newact"><label for="at">Nouvelle action (${esc(dashboardLabel(vsm))})</label><input id="at" placeholder="Action corrective"><div class="qt-filters"><label>Pilote<input id="ao" placeholder="Nom du pilote"></label><label>Date d’échéance<input id="ad" type="date"></label></div><p class="mu">Sans date d’échéance, l’action est due aujourd’hui.</p><label>Saisies sous l’objectif concernées (facultatif)</label>${red.length?`<div class="qt-links">${red.map(e=>`<label><input type="checkbox" value="${e.date}" ${linkDates.has(e.date)?"checked":""} onchange="toggleLink(this.value,this.checked)"> ${frDate(e.date)} · ${fmt(e.rate)} % (objectif ${fmt(VSM[vsm])} %) · ${esc(e.by||"")}</label>`).join("")}</div>`:`<p class="mu">${hiddenRed?'Toutes les saisies sous l’objectif de cette VSM sont déjà liées à un plan d’action.':'Aucune saisie sous l’objectif pour cette VSM.'}</p>`}${red.length&&hiddenRed?`<p class="mu">${hiddenRed>1?hiddenRed+' saisies déjà liées à un plan d’action ne sont pas listées.':'1 saisie déjà liée à un plan d’action n’est pas listée.'}</p>`:''}<button class="btn" onclick="addAct()">Ajouter l’action</button></div>`;
 const filters=`<div class="qt-actbar"><div class="chips">${[['open','En cours',nOpen],['done','Clôturées',all.length-nOpen],['all','Toutes',all.length]].map(([k,t,n])=>`<button class="${actFilter===k?'on':''}" onclick="actFilter='${k}';renderActions()">${t} (${n})</button>`).join('')}</div>${l.length?`<span><button class="sm" onclick="expandActs(true)">Tout déplier</button> <button class="sm" onclick="expandActs(false)">Tout réduire</button></span>`:''}</div>`;
 const list=l.map(a=>{const rs=actionResponses(a),last=rs.at(-1),late=!a.done&&a.due<td;return `<details class="qt-act${a.done?' done':''}" ${openActs.has(a.id)?'open':''} ontoggle="toggleActDetail('${a.id}',this.open)"><summary><span class="qt-act-title">${esc(a.text)}</span><small>${esc(a.owner||'')}${a.owner?' · ':''}échéance le ${frDate(a.due)}${late?" · <span class='txt-ko'>en retard</span>":""}</small>${actionStatus(a)}</summary><div class="qt-act-body">${linkedHtml(a,true)}${attachHtml(a)}<small>${responseHtml(last)}</small>${rs.length>1?`<details><summary class="mu">Historique des réponses (${rs.length})</summary>${rs.map(r=>`<div><small>${responseHtml(r)}</small></div>`).join("")}</details>`:""}<br><button class="sm" onclick="toggleAct('${a.id}')">${a.done?"Rouvrir":"Clôturer"}</button></div></details>`}).join("")||`<div class="mu">${actFilter==='open'?'Aucune action en cours.':actFilter==='done'?'Aucune action clôturée.':'Aucune action.'}</div>`;
 $("#acts").innerHTML=pendingHtml()+form+`<h2 style="margin-top:24px">Actions</h2>`+filters+list}
async function addAct(){const t=$("#at").value.trim();if(!t||!dir||!vsm)return;const id=String(Date.now());const dates=linkVsm===vsm?[...linkDates]:[];const saisies=dates.map(d=>{const e=entries.find(x=>x.id===d+'_'+vsm);return e?{date:d,taux_qualite:e.rate,objectif:VSM[vsm]}:null}).filter(Boolean);await wfile("action_"+id+".json",{id,...storageFields(vsm),text:t,owner:$("#ao").value.trim(),due:$("#ad").value||ds(new Date()),done:false,saisies,cree_le:new Date().toISOString()});linkDates=new Set();pendingAttach=null;await refresh()}
async function toggleAct(id){const a=actions.find(x=>x.id===id);if(!a||!dir)return;await wfile("action_"+id+".json",{...a,done:!a.done});await refresh()}
let pendingAttach=null;
function planForEntry(i){const e=historyRows[i];if(!e)return;if(dashboardSite&&dashboardSite!==e.siteId){dashboardSite='';renderSiteMenu()}vsm=e.vsm;linkVsm=e.vsm;linkDates=new Set([e.date]);pendingAttach={vsm:e.vsm,date:e.date,rate:e.rate};actFilter='open';setView('actions');$('#at')?.focus()}
function showAction(id){const a=actions.find(x=>x.id===id);if(!a)return;actFilter=a.done?'done':'open';openActs.add(id);pendingAttach=null;linkDates=new Set();renderActions();document.querySelector('details.qt-act[open]')?.scrollIntoView({block:'center'})}
function pendingHtml(){const p=pendingAttach;if(!p||p.vsm!==vsm)return '';const linked=actions.filter(a=>catalog.entryKey(a)===vsm&&(a.saisies||[]).some(s=>s.date===p.date)),l=actions.filter(a=>!a.done&&catalog.entryKey(a)===vsm&&!(a.saisies||[]).some(s=>s.date===p.date));const linkedHtml=linked.length?`<p style="margin:8px 0 4px">Déjà rattachée à :</p>${linked.map(a=>`<div class="qt-linked">${actionStatus(a)} <span>${esc(a.text)}</span> <button class="sm" onclick="showAction('${a.id}')">Voir</button></div>`).join('')}`:'';return `<div class="qt-pending"><b>Saisie du ${frDate(p.date)} · ${fmt(p.rate)} % (objectif ${fmt(VSM[vsm])} %)</b>${linkedHtml}${l.length?`<div class="qt-filters"><label>Rattacher à une action en cours<select id="pendingAct">${l.map(a=>`<option value="${a.id}">${esc(a.text)} · échéance ${frDate(a.due)}</option>`).join('')}</select></label><button class="sm" onclick="attachPending()">Rattacher</button></div><p class="mu">… ou créez une nouvelle action ci-dessous : la saisie y est déjà cochée.</p>`:`<p class="mu">${linked.length?'Pas d’autre action en cours sur cette VSM. Si besoin, créez-en une ci-dessous : la saisie y est déjà cochée.':'Aucune action en cours sur cette VSM : créez-en une ci-dessous, la saisie y est déjà cochée.'}</p>`}<button class="sm" onclick="pendingAttach=null;linkDates=new Set();renderActions()">Annuler</button></div>`}
async function attachPending(){const p=pendingAttach,id=$('#pendingAct')?.value,a=actions.find(x=>x.id===id);if(!p||!a)return;pendingAttach=null;linkDates=new Set();await saveLinks(id,[...(a.saisies||[]).map(s=>s.date),p.date])}
let draft = null;
let draftBase = null;
let draftSiteId = catalog.legacySite;
let admVsm = '';
let publishing = false;

function draftSite() {
  if (!draft) {
    draftBase = sites;
    draft = structuredClone(sites);
  }
  const active = catalog.activeSites(draft);
  return active.find(site => site.id === draftSiteId) || active[0];
}

function draftSiteOptions(current) {
  return catalog.activeSites(draft).map(site => `<option value="${site.id}" ${site.id === current.id ? 'selected' : ''}>${esc(site.name || 'Nouveau site')}</option>`).join('');
}

function selectDraftSite(id) {
  draftSiteId = id;
  renderReferentials();
}

function renderReferentials() {
  renderCatalog();
  renderAdm();
}

function renderCatalog() {
  const site = draftSite();
  $('#catalogue').innerHTML = `<div class="card">
    <h2>Sites et VSM</h2>
    <div class="qt-filters">${site ? `<label>Site<select onchange="selectDraftSite(this.value)">${draftSiteOptions(site)}</select></label>` : ''}
    <button type="button" class="sm" onclick="addSite()">Ajouter un site</button></div>
    ${site ? `
    <label>Nom du site<input id="siteName" value="${esc(site.name)}" oninput="draftSite().name=this.value"></label>
    <h2 style="margin-top:20px">VSM du site</h2>
    ${site.vsms.map((vsm, index) => `<div class="qt-filters">
      <label>Nom de la VSM<input value="${esc(vsm.name)}" oninput="draftSite().vsms[${index}].name=this.value"></label>
      <label>Objectif (%)<input inputmode="decimal" value="${String(vsm.target ?? '').replace('.', ',')}" oninput="setDraftTarget(${index},this.value)"></label>
    </div>`).join('') || '<p class="mu">Aucune VSM pour ce site.</p>'}
    <button type="button" class="sm" onclick="addVsm()">Ajouter une VSM</button>
    <button type="button" class="sm txt-ko" onclick="removeSite()">Supprimer ce site</button>` : '<p class="mu">Aucun site actif.</p>'}
    <button type="button" class="btn publish-catalog" onclick="publishCatalog('#catalogue')">Enregistrer et publier</button>
    <div class="m catalog-message" role="status"></div></div>`;
}

function addSite() {
  if (publishing) return;
  draftSiteId = crypto.randomUUID();
  draft.push({id: draftSiteId, name: '', vsms: []});
  renderReferentials();
  $('#siteName').focus();
}

function addVsm() {
  if (publishing) return;
  draftSite().vsms.push({id: crypto.randomUUID(), name: '', target: null, causes: [...catalog.defaultCauses]});
  renderReferentials();
  [...document.querySelectorAll('#catalogue input')].at(-2).focus();
}

function removeSite() {
  const site = draftSite();
  if (publishing || !site) return;
  const previous = draftBase.find(item => item.id === site.id);
  if (previous && !confirm(`Supprimer le site « ${previous.name} » et ses VSM des sélections ? Les saisies restent dans l’historique.`)) return;
  const index = draft.indexOf(site);
  if (previous) draft[index] = {...structuredClone(previous), archived: true};
  else draft.splice(index, 1);
  draftSiteId = '';
  renderReferentials();
  if (previous) $('#catalogue .catalog-message').textContent = 'Enregistrez et publiez pour appliquer la suppression.';
}

function setDraftTarget(index, input) {
  const value = input.trim().replace(',', '.');
  draftSite().vsms[index].target = /^\d+(?:\.\d+)?$/.test(value) ? Number(value) : null;
}

function renderAdm() {
  const site = draftSite();
  if (!site) {
    $('#adm').innerHTML = '<div class="card"><p class="mu">Aucun site actif. Ajoutez un site ci-dessus.</p></div>';
    return;
  }
  if (!site.vsms.some(vsm => vsm.id === admVsm)) admVsm = site.vsms[0]?.id || '';
  const causes = site.vsms.find(vsm => vsm.id === admVsm)?.causes;
  $('#adm').innerHTML = `<div class="card">
    <h2>Référentiel des causes</h2>
    <div class="qt-filters"><label>Site<select onchange="selectDraftSite(this.value)">${draftSiteOptions(site)}</select></label>
    ${causes ? `<label>VSM<select onchange="admVsm=this.value;renderAdm()">${site.vsms.map(vsm => `<option value="${vsm.id}" ${vsm.id === admVsm ? 'selected' : ''}>${esc(vsm.name || 'Nouvelle VSM')}</option>`).join('')}</select></label>` : ''}</div>
    ${causes ? causes.map((cause, index) => `<div class="row"><input style="width:100%;text-align:left" aria-label="Cause ${index + 1}" value="${esc(cause)}" oninput="draftCauses()[${index}]=this.value"><button type="button" class="sm" onclick="draftCauses().splice(${index},1);renderAdm()">Supprimer</button></div>`).join('') : '<p class="mu">Aucune VSM pour ce site.</p>'}
    ${causes ? '<button type="button" class="sm" onclick="draftCauses().push(\'\');renderAdm()">Ajouter une cause</button>' : ''}
    <button type="button" class="btn publish-catalog" onclick="publishCatalog('#adm')">Enregistrer et publier</button>
    <div class="m catalog-message" role="status"></div></div>`;
}

function draftCauses() {
  return draftSite().vsms.find(vsm => vsm.id === admVsm).causes;
}

async function publishCatalog(area = '#catalogue') {
  if (publishing) return;
  publishing = true;
  const button = $(area + ' .publish-catalog');
  button.disabled = true;
  try {
    const next = await window.qt.publish({sites: draft, previousSites: draftBase});
    applyCatalog(next);
    draft = null;
    if (view === 'settings') renderReferentials();
    if ($(area + ' .catalog-message')) $(area + ' .catalog-message').textContent = 'Référentiel publié.';
  } catch (error) {
    if ($(area + ' .catalog-message')) $(area + ' .catalog-message').textContent = error.message;
  } finally {
    publishing = false;
    if ($(area + ' .publish-catalog')) $(area + ' .publish-catalog').disabled = false;
  }
}
function oldKiosk(){const k=document.body.classList.toggle("kiosk");if(k)document.documentElement.requestFullscreen?.().catch(()=>{});else if(document.fullscreenElement)document.exitFullscreen()}
function exportCsv(){const q=v=>'"'+String(v==null?"":v).replace(/"/g,'""')+'"';const rows=[["Date","Site","VSM","Taux (%)","Objectif (%)","Atteint","Causes","Commentaire","Saisi par"]].concat(dashboardEntries().sort((a,b)=>a.date.localeCompare(b.date)).map(e=>[e.date,definitions.get(e.vsm).siteName,vsmName(e.vsm),fmt(e.rate),fmt(VSM[e.vsm]),e.rate>=VSM[e.vsm]-1e-9?"Oui":"Non",(e.causes||[]).join(", "),e.comment||"",e.by||""]));
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+rows.map(r=>r.map(q).join(";")).join("\r\n")],{type:"text/csv"}));a.download="qualite_"+ds(new Date())+".csv";a.click()}


async function tombstone(entry = selectedEntry()) {
  if (!entry) return;
  const id = crypto.randomUUID();
  await wfile('saisie_' + entry.date + '_' + id + '.json', {
    schema_version: 1, id, date_production: entry.date, date_saisie: new Date().toISOString(),
    ...storageFields(entry.vsm), taux_qualite: entry.rate, deleted: true,
    remplace_id: entry.sourceId, revision: (entry.revision || 1) + 1, collaborateur: entry.collaborateur,
  });
}
function kiosk(){window.qt.fullscreen()}
function setView(v){view=v;document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('on',b.dataset.page===v));for(const id of ['dash','inp','settings','people','history'])document.getElementById(id).hidden=!(id===v||id==='dash'&&['summary','trend','quality','actions'].includes(v));document.querySelectorAll('[data-section]').forEach(e=>e.hidden=e.dataset.section!==v);$('#heading').textContent=({people:'Collaborateurs',history:'Historique des saisies',summary:'Synthèse qualité',trend:'Évolution qualité',quality:'Non-qualité',actions:'Plans d’action',inp:'Saisie',adm:'Référentiel des causes',settings:'Paramètres'})[v];if(v==='inp'){renderForm();renderRecent()}else if(v==='settings')settings();else if(v==='people')renderPeople();else if(v==='history')renderHistory();else renderDash()}
function settings(){ $('#settings').innerHTML=`<div class="card"><h2>Identité du responsable</h2>${['nom','prenom','matricule','destination'].map(k=>`<label>${({nom:'Nom',prenom:'Prénom',matricule:'Matricule',destination:'Dossier réseau'})[k]}</label><input id="s_${k}" value="${esc(local[k]||'')}">`).join('')}<button class="btn" onclick="chooseFolder()">Choisir un dossier</button><button class="btn" onclick="storeSettings()">Enregistrer et tester</button></div><div class="card"><h2>Logo société</h2>${local.logo?.startsWith('data:image/')?`<img style="max-width:240px" src="${esc(local.logo)}">`:''}<button class="btn" onclick="chooseLogo()">Importer un logo</button><button class="btn s" onclick="local.logo='';storeSettings()">Supprimer</button></div><section id="catalogue"></section><section id="adm"></section>`;renderReferentials()}
async function chooseFolder(){const p=await window.qt.folder();if(p)$('#s_destination').value=p}
async function chooseLogo(){try{const p=await window.qt.logo();if(p){local.logo=p;await storeSettings()}}catch(e){alert(e.message)}}
async function storeSettings() {
  const next = {...local};
  for (const key of ['nom', 'prenom', 'matricule', 'destination']) next[key] = $('#s_' + key).value.trim();
  const changedDirectory = next.destination !== local.destination;
  local = await window.qt.configure(next);
  if (changedDirectory) draft = null;
  applyBrand();
  $('#identity').textContent = [local.prenom, local.nom].join(' ');
  await refresh(false, !changedDirectory);
  if (view === 'settings') settings();
}
let editSource=null;
function selectedEntry(){return editSource?activity.find(e=>e.sourceId===editSource):entries.find(e=>e.id===fid())}
const vsmColor = i => 'hsl(' + (i * 137.5 % 360) + ' 65% 42%)';
const who=e=>e.collaborateur?.matricule? 'm:'+String(e.collaborateur.matricule).trim():'n:'+(e.by||'Non identifié').trim().toLowerCase();
const whoLabel=e=>(e.by||'Non identifié')+(e.collaborateur?.matricule?' · '+e.collaborateur.matricule:'');
let pp='week',pf=ds(wk(new Date())),pt=ds(new Date()),person='',hf='',ht='',hv='',hp='';
function bounds(){const t=new Date();return pp==='day'?[ds(t),ds(t)]:pp==='week'?[ds(wk(t)),ds(t)]:pp==='month'?[ds(new Date(t.getFullYear(),t.getMonth(),1)),ds(t)]:pp==='year'?[t.getFullYear()+'-01-01',ds(t)]:[pf,pt]}
function peopleOptions(value){const m=new Map(activity.map(e=>[who(e),whoLabel(e)]));return '<option value="">Tous les collaborateurs</option>'+[...m].sort((a,b)=>a[1].localeCompare(b[1])).map(([k,n])=>`<option value="${esc(k)}" ${value===k?'selected':''}>${esc(n)}</option>`).join('')}
function renderPeople(){const vnames=[...definitions.keys()];const [f,t]=bounds(),l=activity.filter(e=>e.date>=f&&e.date<=t&&(!person||who(e)===person)),m=new Map();for(const e of l){const k=who(e);if(!m.has(k))m.set(k,{name:whoLabel(e),n:vnames.map(()=>0),rows:[]});const r=m.get(k);r.n[vnames.indexOf(e.vsm)]++;r.rows.push(e)}const rows=[...m.values()].sort((a,b)=>a.name.localeCompare(b.name)),sum=r=>r.n.reduce((a,b)=>a+b,0),max=Math.max(1,...rows.map(sum));$('#people').innerHTML=`<div class="chips">${Object.entries({day:'Jour',week:'Semaine',month:'Mois',year:'Année',range:'Période libre'}).map(([k,v])=>`<button class="${pp===k?'on':''}" onclick="pp='${k}';renderPeople()">${v}</button>`).join('')}</div><div class="qt-filters">${pp==='range'?`<label>Du<input type="date" value="${pf}" onchange="pf=this.value;renderPeople()"></label><label>Au<input type="date" value="${pt}" onchange="pt=this.value;renderPeople()"></label>`:''}<label>Collaborateur<select onchange="person=this.value;renderPeople()">${peopleOptions(person)}</select></label></div><p class="mu">${f} au ${t} · Date de production · Saisies actives, hors corrections remplacées et suppressions.</p><div class="qt-kpis">${[['Total des saisies',l.length],['Contributeurs actifs',rows.length],['Moyenne par personne',rows.length?(l.length/rows.length).toFixed(1):'—']].map(([a,b])=>`<div class="card"><span class="mu">${a}</span><b>${b}</b></div>`).join('')}</div><div class="card"><h2>Répartition par VSM</h2><div class="qt-legend">${vnames.map((v,i)=>`<span style="color:${vsmColor(i)}">■ ${esc(vsmLabel(v))}</span>`).join('')}</div>${rows.map(r=>`<p>${esc(r.name)} <b style="float:right">${sum(r)}</b></p><div class="qt-bar">${r.n.map((n,i)=>n?`<span style="width:${100*n/max}%;background:${vsmColor(i)};color:${i===0?'#111':'white'}">${n}</span>`:'').join('')}</div>`).join('')||'Aucune saisie'}</div><div class="card qt-scroll"><h2>Détail par collaborateur</h2><table class="qt-table"><thead><tr><th>Collaborateur</th>${vnames.map(v=>`<th>${esc(vsmLabel(v))}</th>`).join('')}<th>Total</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.name)}</td>${r.n.map(n=>`<td>${n}</td>`).join('')}<td><b>${sum(r)}</b></td></tr>`).join('')}<tr><th>Total</th>${vnames.map((v,i)=>`<th>${rows.reduce((a,r)=>a+r.n[i],0)}</th>`).join('')}<th>${l.length}</th></tr></tbody></table></div><div class="card"><h2>Évolution des saisies</h2>${activityChart(rows,f,t)}</div>`}
function activityChart(rows,f,t){if(!rows.length||!f||!t||f>t)return '<p class="mu">Aucune donnée sur cette période.</p>';const days=Math.round((pd(t)-pd(f))/864e5)+1,g=days>93?'month':'day',keys=[];for(let d=pd(f),i=0;d<=pd(t)&&i<1200;i++){keys.push(key(ds(d),g));if(g==='month'){d.setDate(1);d.setMonth(d.getMonth()+1)}else d.setDate(d.getDate()+1)}const series=rows.map(r=>keys.map(k=>r.rows.filter(e=>key(e.date,g)===k).length)),max=Math.max(1,...series.flat()),x=i=>45+i*850/Math.max(1,keys.length-1),y=n=>210-n*180/max;return `<svg viewBox="0 0 930 250">${[0,1,2,3].map(i=>{const n=Math.round(max*i/3);return `<line x1="45" x2="895" y1="${y(n)}" y2="${y(n)}" stroke="var(--bd)"/><text x="38" y="${y(n)+4}" text-anchor="end" font-size="12">${n}</text>`}).join('')}${keys.map((k,i)=>i%Math.ceil(keys.length/10)===0?`<text x="${x(i)}" y="235" text-anchor="middle" font-size="11">${k.slice(5)}</text>`:'').join('')}${series.map((r,i)=>`<polyline fill="none" stroke="hsl(${i*137.5%360} 65% 42%)" stroke-width="2" points="${r.map((n,j)=>x(j)+','+y(n)).join(' ')}"/>${r.map((n,j)=>`<circle cx="${x(j)}" cy="${y(n)}" r="3" fill="hsl(${i*137.5%360} 65% 42%)"><title>${esc(rows[i].name)} : ${n} · ${keys[j]}</title></circle>`).join('')}`).join('')}</svg><div class="qt-legend">${rows.map((r,i)=>`<span style="color:hsl(${i*137.5%360} 65% 42%)">● ${esc(r.name)}</span>`).join('')}</div>`}
let historyRows=[];
function renderHistory(){const vnames=[...definitions.keys()];historyRows=activity.filter(e=>(!hf||e.date>=hf)&&(!ht||e.date<=ht)&&(!hv||e.vsm===hv)&&(!hp||who(e)===hp)).sort((a,b)=>b.date.localeCompare(a.date)||b.ts-a.ts);$('#history').innerHTML=`<div class="card"><div class="qt-filters"><label>Du<input type="date" value="${hf}" onchange="hf=this.value;renderHistory()"></label><label>Au<input type="date" value="${ht}" onchange="ht=this.value;renderHistory()"></label><label>VSM<select onchange="hv=this.value;renderHistory()"><option value="">Toutes</option>${vnames.map(v=>`<option value="${v}" ${hv===v?'selected':''}>${esc(vsmLabel(v))}</option>`).join('')}</select></label><label>Collaborateur<select onchange="hp=this.value;renderHistory()">${peopleOptions(hp)}</select></label></div><p class="mu">${historyRows.length} saisies actives</p><div class="qt-scroll"><table class="qt-table"><thead><tr><th>Date</th><th>Collaborateur</th><th>VSM</th><th>Taux</th><th>Causes / commentaire</th><th>Actions</th></tr></thead><tbody>${historyRows.map((e,i)=>`<tr><td>${e.date.split('-').reverse().join('/')}</td><td>${esc(whoLabel(e))}</td><td>${esc(vsmLabel(e.vsm))}</td><td>${fmt(e.rate)} %</td><td>${esc((e.causes||[]).join(', '))}<br><small>${esc(e.comment)}</small></td><td><button class="sm" onclick="editHistory(${i})">Modifier</button> <button class="sm txt-ko" onclick="deleteHistory(${i})">Supprimer</button>${e.rate<VSM[e.vsm]-1e-9?` <button class="sm" onclick="planForEntry(${i})">${planLabel(e)}</button>`:''}</td></tr>`).join('')}</tbody></table></div></div>`}
function editHistory(i){const e=historyRows[i];if(!e)return;editSource=e.sourceId;fDate=e.date;fVsm=e.vsm;formSite=e.siteId;setView('inp')}
async function deleteHistory(i) {
  const entry = historyRows[i];
  if (!entry || !dir || !confirm('Supprimer la saisie de ' + entry.by + ' du ' + entry.date + ' (' + vsmLabel(entry.vsm) + ') ? Le fichier original sera conservé.')) return;
  try { await tombstone(entry); await refresh(); } catch (error) { alert('Suppression impossible : ' + error.message); }
}
renderSiteMenu();
setView('summary');
(async()=>{try{local=await window.qt.settings();$('#identity').textContent=[local.prenom,local.nom].filter(Boolean).join(' ');await refresh()}catch(e){setStatus('Initialisation : '+e.message)}})();

setInterval(()=>{if(!refreshing&&!dirty&&["summary","trend","quality","people","history"].includes(view))refresh(true)},60000);
