const {app,BrowserWindow,ipcMain,dialog}=require('electron');const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');let win,conf={};const configPath=()=>path.join(app.getPath('userData'),'settings.json');const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));const save=async(p,o)=>{const t=p+'.'+crypto.randomUUID()+'.tmp';await fs.writeFile(t,JSON.stringify(o));await fs.rename(t,p)};const folder=()=>{if(!conf.destination||!path.isAbsolute(conf.destination))throw Error('Configurez le dossier réseau');return conf.destination};
app.whenReady().then(async()=>{try{conf=await read(configPath())}catch{try{conf=await read(path.join(app.getPath('appData'),'QualiTrack Report','settings.json'))}catch{try{conf=await read(path.join(process.env.LOCALAPPDATA||app.getPath('appData'),'QualityReport','config.json'))}catch{}}}win=new BrowserWindow({width:1050,height:850,minWidth:700,minHeight:600,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());win.removeMenu();win.maximize();await win.loadFile(path.join(__dirname,'index.html'))});app.on('window-all-closed',()=>app.quit());
ipcMain.handle('settings',()=>conf);ipcMain.handle('configure',async(e,c)=>{conf={nom:String(c.nom),prenom:String(c.prenom),matricule:String(c.matricule),destination:String(c.destination),siteId:String(c.siteId||''),logo:String(c.logo||'')};await fs.mkdir(path.dirname(configPath()),{recursive:true});await save(configPath(),conf);return conf});ipcMain.handle('folder',async()=>{const r=await dialog.showOpenDialog(win,{properties:['openDirectory']});return r.filePaths[0]||''});ipcMain.handle('logo',async()=>{const r=await dialog.showOpenDialog(win,{filters:[{name:'Images',extensions:['png','jpg','jpeg']}],properties:['openFile']});if(r.canceled)return '';const b=await fs.readFile(r.filePaths[0]);if(b.length>400000)throw Error('Logo : maximum 400 Ko');return 'data:image/'+(r.filePaths[0].toLowerCase().endsWith('.png')?'png':'jpeg')+';base64,'+b.toString('base64')});

const catalog = require('./catalog');
const siteCache = new Map();
async function shared(directory) {
  try { return await read(path.join(directory, 'config.json')); }
  catch (error) { if (error.code === 'ENOENT') return {}; throw error; }
}
async function loadSites(directory) {
  await fs.access(directory);
  const sites = catalog.readSites(await shared(directory));
  siteCache.set(directory, sites);
  return sites;
}
function selectedSite(sites, siteId) {
  const active = catalog.activeSites(sites);
  return siteId ? active.find(site => site.id === siteId) : active.length === 1 ? active[0] : undefined;
}
function valid() {
  return !!(conf.nom && conf.prenom && conf.matricule && conf.destination && path.isAbsolute(conf.destination));
}
ipcMain.handle('catalog', async (_event, directory) => {
  if (typeof directory !== 'string' || !path.isAbsolute(directory)) throw Error('Configurez le dossier réseau.');
  return catalog.activeSites(await loadSites(directory));
});
function validDate(date) {
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
}
async function activeEntries(directory) {
  const names = await fs.readdir(directory);
  const entries = [];
  const replaced = new Set();
  for (const name of names.filter(name => /^saisie_.*\.json$/.test(name))) {
    try {
      const entry = await read(path.join(directory, name));
      if (entry.remplace_id) replaced.add(entry.remplace_id);
      const date = entry.date_production || entry.date;
      const rate = entry.taux_qualite ?? entry.rate;
      if (!entry.deleted && validDate(date) && typeof entry.vsm === 'string' &&
          Number.isFinite(rate) && rate >= 0 && rate <= 100) {
        entries.push({...entry, sourceFile: name, date_production: date, taux_qualite: rate});
      }
    } catch {}
  }
  return entries.filter(entry => !replaced.has(entry.id || entry.sourceFile));
}
async function ownEntry(directory, filename, matricule) {
  const entry = (await activeEntries(directory)).find(entry => entry.sourceFile === filename);
  if (!entry || !belongsTo(entry, matricule)) {
    throw Error('Cette saisie n’est plus disponible pour votre matricule. Actualisez la liste.');
  }
  return entry;
}
function belongsTo(entry, matricule) {
  return Boolean(matricule) && String(entry.collaborateur?.matricule ?? '').trim() === matricule;
}
async function readPrefixed(directory, prefix) {
  const out = [];
  for (const name of (await fs.readdir(directory)).filter(name => name.startsWith(prefix) && name.endsWith('.json'))) {
    try { out.push(await read(path.join(directory, name))); } catch {}
  }
  return out;
}
async function siteActions(directory, site, entries) {
  if (!site) return [];
  const responses = await readPrefixed(directory, 'reponse_');
  const latest = new Map();
  for (const entry of entries) {
    const key = entry.date_production + '_' + catalog.entryKey(entry);
    const previous = latest.get(key);
    if (!previous || String(previous.date_saisie) < String(entry.date_saisie)) latest.set(key, entry);
  }
  return (await readPrefixed(directory, 'action_'))
    .filter(action => typeof action.id === 'string' && (action.site_id ?? catalog.legacySite) === site.id)
    .map(action => {
      const key = catalog.entryKey(action);
      const vsm = site.vsms.find(item => catalog.key(site.id, item.id) === key);
      return {
        id: action.id, done: Boolean(action.done), key, text: String(action.text || ''), owner: String(action.owner || ''), due: String(action.due || ''),
        vsm: vsm?.name || action.vsm || '',
        saisies: (Array.isArray(action.saisies) ? action.saisies : []).map(link => {
          const current = latest.get(link.date + '_' + key);
          return {date: link.date, taux_qualite: current ? current.taux_qualite : link.taux_qualite,
            objectif: vsm?.target ?? link.objectif};
        }).sort((a, b) => String(a.date).localeCompare(String(b.date))),
        reponses: responses.filter(response => response.action_id === action.id)
          .sort((a, b) => String(a.date_reponse).localeCompare(String(b.date_reponse))),
      };
    })
    .sort((a, b) => a.due.localeCompare(b.due));
}
ipcMain.handle('state', async () => {
  const {destination, matricule, siteId} = conf;
  let sites = siteCache.get(destination) || catalog.readSites();
  const out = {network: false, recent: [], actions: []};
  try {
    const directory = folder();
    sites = await loadSites(directory);
    const entries = await activeEntries(directory);
    const known = catalog.records(sites);
    out.network = true;
    out.recent = entries.filter(entry => belongsTo(entry, matricule)).map(entry => {
      const vsm = known.get(catalog.entryKey(entry));
      return {...entry, key: catalog.entryKey(entry), site_id: entry.site_id ?? catalog.legacySite, vsm_id: entry.vsm_id ?? entry.vsm,
        site: vsm?.siteName || entry.site || '', vsm: vsm?.name || entry.vsm};
    }).sort((a, b) => String(b.date_saisie || b.date_production).localeCompare(String(a.date_saisie || a.date_production)));
    out.actions = await siteActions(directory, selectedSite(sites, siteId), entries);
    // Plans d'action rattachés à chaque saisie (même VSM, même date de production).
    for (const entry of out.recent) {
      entry.plans = out.actions.filter(action => action.key === entry.key &&
        action.saisies.some(link => link.date === entry.date_production)).map(({id, text, done}) => ({id, text, done}));
    }
  } catch (error) {
    out.error = error.message;
  }
  const site = selectedSite(sites, siteId);
  return {...out, sites, siteId: site?.id || '', valid: valid() && Boolean(site)};
});
let pendingWrite = Promise.resolve();
function queueWrite(write) {
  const result = pendingWrite.then(write);
  pendingWrite = result.catch(() => {});
  return result;
}
async function writeEntry(directory, fields, previous) {
  const id = crypto.randomUUID();
  const {date_production: date} = fields;
  await save(path.join(directory, `saisie_${date}_${id}.json`), {
    ...fields,
    schema_version: 1,
    id,
    date_saisie: new Date().toISOString(),
    revision: previous ? (Number(previous.revision) || 1) + 1 : 1,
    remplace_id: previous ? previous.id || previous.sourceFile : null,
  });
  return id;
}
ipcMain.handle('submit', (_event, input) => queueWrite(async () => {
  if (!valid()) throw Error('Configuration incomplète');
  const directory = folder();
  const {nom, prenom, matricule, siteId: configuredSite} = conf;
  const {vsm: vsmId, siteId, date, rate, comment, sourceFile} = input;
  if (!validDate(date) || !Number.isFinite(rate) || rate < 0 || rate > 100) {
    throw Error('Saisie invalide');
  }
  const sites = await loadSites(directory);
  const previous = sourceFile ? await ownEntry(directory, sourceFile, matricule) : null;
  const site = previous
    ? sites.find(site => site.id === (previous.site_id ?? catalog.legacySite))
    : selectedSite(sites, configuredSite);
  if (!site || site.id !== siteId) throw Error('Sélectionnez votre site dans les paramètres et actualisez le référentiel.');
  const vsm = site.vsms.find(vsm => vsm.id === vsmId);
  if (!vsm) throw Error('Sélectionnez une VSM publiée pour ce site.');
  const objective = vsm.target;
  const reached = rate >= objective;
  const causes = reached || !Array.isArray(input.causes) ? [] : [...new Set(input.causes)];
  if (!reached && (!causes.length || causes.some(cause => !vsm.causes.includes(cause)))) {
    throw Error('Sélectionnez les causes du référentiel actuel.');
  }
  return writeEntry(directory, {
    date_production: date,
    site_id: site.id,
    site: site.name,
    vsm_id: vsm.id,
    vsm: vsm.name,
    taux_qualite: rate,
    objectif: objective,
    objectif_atteint: reached,
    causes,
    commentaire: String(comment || ''),
    collaborateur: previous?.collaborateur || {nom, prenom, matricule},
    ...(previous && {modifie_par: {nom, prenom, matricule}}),
  }, previous);
}));
ipcMain.handle('deleteEntry', (_event, sourceFile) => queueWrite(async () => {
  if (!valid()) throw Error('Configuration incomplète');
  const directory = folder();
  const {nom, prenom, matricule} = conf;
  const entry = await ownEntry(directory, sourceFile, matricule);
  return writeEntry(directory, {
    date_production: entry.date_production,
    site_id: entry.site_id ?? catalog.legacySite,
    site: entry.site,
    vsm_id: entry.vsm_id ?? entry.vsm,
    vsm: entry.vsm,
    taux_qualite: entry.taux_qualite,
    collaborateur: entry.collaborateur,
    modifie_par: {nom, prenom, matricule},
    deleted: true,
  }, entry);
}));

ipcMain.handle('respond', (_event, input) => queueWrite(async () => {
  if (!valid()) throw Error('Configuration incomplète');
  const directory = folder();
  const {nom, prenom, matricule, siteId} = conf;
  const actionId = String(input?.actionId || '');
  const answer = input?.answer;
  const comment = String(input?.comment || '').trim();
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(actionId) || !['oui', 'non'].includes(answer)) throw Error('Réponse invalide');
  if (answer === 'non' && !comment) throw Error('Indiquez pourquoi l’action n’a pas été mise en place.');
  let action;
  try { action = await read(path.join(directory, `action_${actionId}.json`)); }
  catch { throw Error('Ce plan d’action n’existe plus. Actualisez la liste.'); }
  const site = selectedSite(await loadSites(directory), siteId);
  if (action.done || !site || (action.site_id ?? catalog.legacySite) !== site.id) {
    throw Error('Ce plan d’action est clôturé ou concerne un autre site. Actualisez la liste.');
  }
  const id = crypto.randomUUID();
  await save(path.join(directory, `reponse_${actionId}_${id}.json`), {
    schema_version: 1, id, action_id: actionId, reponse: answer, commentaire: comment,
    date_reponse: new Date().toISOString(), collaborateur: {nom, prenom, matricule},
  });
  return id;
}));
