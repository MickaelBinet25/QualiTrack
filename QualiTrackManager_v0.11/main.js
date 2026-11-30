const {app,BrowserWindow,ipcMain,dialog}=require('electron');const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');let win,conf={};const configPath=()=>path.join(app.getPath('userData'),'settings.json');const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));const save=async(p,o)=>{const t=p+'.'+crypto.randomUUID()+'.tmp';await fs.writeFile(t,JSON.stringify(o));await fs.rename(t,p)};const folder=()=>{if(!conf.destination||!path.isAbsolute(conf.destination))throw Error('Configurez le dossier réseau');return conf.destination};
app.whenReady().then(async()=>{try{conf=await read(configPath())}catch{try{conf=await read(path.join(process.env.LOCALAPPDATA||app.getPath('appData'),'QualityManager','config.json'))}catch{}}win=new BrowserWindow({width:1440,height:900,minWidth:1000,minHeight:650,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());win.removeMenu();win.maximize();await win.loadFile(path.join(__dirname,'index.html'))});app.on('window-all-closed',()=>app.quit());
ipcMain.handle('settings',()=>conf);ipcMain.handle('configure',async(e,c)=>{conf={nom:String(c.nom),prenom:String(c.prenom),matricule:String(c.matricule),destination:String(c.destination),logo:String(c.logo||'')};await fs.mkdir(path.dirname(configPath()),{recursive:true});await save(configPath(),conf);return conf});ipcMain.handle('folder',async()=>{const r=await dialog.showOpenDialog(win,{properties:['openDirectory']});return r.filePaths[0]||''});ipcMain.handle('logo',async()=>{const r=await dialog.showOpenDialog(win,{filters:[{name:'Images',extensions:['png','jpg','jpeg']}],properties:['openFile']});if(r.canceled)return '';const b=await fs.readFile(r.filePaths[0]);if(b.length>400000)throw Error('Logo : maximum 400 Ko');return 'data:image/'+(r.filePaths[0].toLowerCase().endsWith('.png')?'png':'jpeg')+';base64,'+b.toString('base64')});
ipcMain.handle('read',async()=>{const d=folder(),names=await fs.readdir(d),out=[];for(const n of names.filter(n=>/^(saisie_|action_|reponse_|config\.json$)/.test(n)&&n.endsWith('.json'))){try{out.push({name:n,data:await read(path.join(d,n))})}catch(error){if(n==='config.json'&&error.code!=='ENOENT')throw error}}return out});ipcMain.handle('write',async(e,n,o)=>{if(!/^(config\.json|action_[a-zA-Z0-9-]+\.json|saisie_[a-zA-Z0-9_-]+\.json)$/.test(n))throw Error('Nom invalide');await save(path.join(folder(),n),o)});ipcMain.handle('fullscreen',()=>win.setFullScreen(!win.isFullScreen()));ipcMain.handle('pdf',async()=>{const r=await dialog.showSaveDialog(win,{defaultPath:'qualite.pdf'});if(!r.canceled)await fs.writeFile(r.filePath,await win.webContents.printToPDF({landscape:true,printBackground:true}))});

const catalog = require('./catalog');
ipcMain.handle('publish', async (_event, {sites, previousSites}) => {
  const file = path.join(folder(), 'config.json');
  let config = {};
  try { config = await read(file); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const currentSites = catalog.readSites(config);
  if (JSON.stringify(currentSites) !== JSON.stringify(previousSites)) {
    throw Error('Le référentiel a changé. Actualisez avant de publier vos modifications.');
  }
  const nextSites = catalog.cleanSites(sites);
  if (currentSites.some(site => !nextSites.some(next => next.id === site.id))) {
    throw Error('Les sites supprimés doivent être conservés dans l’historique.');
  }
  const principal = nextSites.find(site => site.id === catalog.legacySite);
  const causes = {...config.causes, ...Object.fromEntries(principal.vsms.map(vsm => [vsm.id, vsm.causes]))};
  delete config.pin;
  await save(file, {...config, causes, sites: nextSites});
  return nextSites;
});
