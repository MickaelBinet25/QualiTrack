const $=id=>document.getElementById(id),api=window.qt;let local={},state={},vsm='',busy=false,editing=null;const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const fmt=x=>Number(x).toFixed(2).replace('.',',');
function rate() {
  const value = $('rate').value.trim().replace(/%$/, '').trimEnd();
  return /^\d+(?:[,.]\d+)?$/.test(value) ? Number(value.replace(',', '.')) : NaN;
}
const selected = () => [...$('causes').querySelectorAll('input:checked')].map(e => e.value);
function logo(){for(const id of ['logo','preview'])$(id).innerHTML=/^data:image\/(png|jpeg);base64,/.test(local.logo||'')?`<img style="max-width:240px;max-height:65px" src="${esc(local.logo)}">`:''}
const siteForForm = () => state.sites?.find(site => site.id === (editing?.site_id || state.siteId));
const activeVsm = () => siteForForm()?.vsms.find(item => item.id === vsm);
function live() {
  const n = rate(), o = activeVsm()?.target;
  const site = siteForForm();
  $('objective').textContent = o !== undefined ? `Objectif : ${fmt(o)} %${Number.isFinite(n) ? ' · Écart : '+fmt(n-o)+' pt' : ''}` : site ? 'Sélectionnez une VSM' : sitePrompt();
  $('objective').className = 'm '+(Number.isFinite(n) && o !== undefined ? (n >= o ? 'txt-ok' : 'txt-ko') : '');
  $('causebox').hidden = !(o !== undefined && Number.isFinite(n) && n < o);
}
function sitePrompt() {
  return state.network && !state.sites.some(site => !site.archived)
    ? 'Aucun site de fabrication disponible.'
    : 'Sélectionnez votre site dans les paramètres.';
}
function renderCauses(old = selected()) {
  $('causes').innerHTML = (activeVsm()?.causes || []).map(c =>
    `<label><input type="checkbox" value="${esc(c)}" ${old.includes(c) ? 'checked' : ''}>${esc(c)}</label>`
  ).join('');
  live();
}
let refreshId = 0;
async function refresh() {
  const id = ++refreshId;
  const next = await api.state();
  if (id !== refreshId) return;
  state = next;
  renderChoices();
  $('status').innerHTML = `<span class="${state.valid?'txt-ok':'txt-ko'}">${state.valid?'✓ Configuration valide':'Configuration incomplète'}</span>　<span class="${state.network?'txt-ok':'txt-ko'}">${state.network?'✓ Réseau accessible':'Réseau indisponible'}</span><br>Collaborateur : ${esc([local.prenom,local.nom].filter(Boolean).join(' '))} · Site : ${esc(state.sites.find(site => site.id === state.siteId)?.name || 'à sélectionner')}`;
  renderEntries();
  renderActions();
}
const shortDate = iso => displayDate(String(iso || '').slice(0, 10));
const who = person => [person?.prenom, person?.nom].filter(Boolean).join(' ') || 'Collaborateur';
function responseText(response) {
  if (!response) return '<span class="mu">Pas encore de réponse</span>';
  return (response.reponse === 'oui' ? '<span class="txt-ok">✓ Mis en place</span>' : '<span class="txt-ko">✗ Non mis en place</span>') +
    ` · ${esc(who(response.collaborateur))} le ${shortDate(response.date_reponse)}${response.commentaire ? ' : ' + esc(response.commentaire) : ''}`;
}
function renderActions() {
  const box = $('actions');
  // Conserver les commentaires en cours de frappe lors de l'actualisation automatique.
  const drafts = Object.fromEntries([...box.querySelectorAll('textarea')].map(t => [t.dataset.action, t.value]));
  const focused = document.activeElement?.closest?.('#actions') ? document.activeElement.dataset.action : null;
  const actions = (state.actions || []).filter(action => !action.done);
  box.innerHTML = actions.map(action => `
    <div class="rec">
      <b>${esc(action.vsm)}</b> · ${esc(action.text)}<br>
      <small>${action.owner ? 'Pilote : ' + esc(action.owner) + ' · ' : ''}échéance ${displayDate(action.due)}</small>
      ${action.saisies.length ? `<br><small>Saisies concernées : ${action.saisies.map(s => `${displayDate(s.date)} · <span class="txt-ko">${fmt(s.taux_qualite)} %</span> (objectif ${fmt(s.objectif)} %)`).join(' ; ')}</small>` : ''}
      <div><small>${responseText(action.reponses.at(-1))}</small></div>
      <textarea rows="2" data-action="${esc(action.id)}" placeholder="Commentaire (obligatoire si l’action n’a pas été mise en place)"></textarea>
      <div class="answer">
        <button type="button" class="sm" data-answer="oui" data-id="${esc(action.id)}">✓ Oui, mis en place</button>
        <button type="button" class="sm txt-ko" data-answer="non" data-id="${esc(action.id)}">✗ Non</button>
      </div>
      <div class="m" data-msg="${esc(action.id)}" role="status"></div>
    </div>`).join('') || `<p class="mu">${state.network ? 'Aucun plan d’action en cours pour votre site.' : 'Plans d’action indisponibles.'}</p>`;
  for (const area of box.querySelectorAll('textarea')) {
    if (drafts[area.dataset.action]) area.value = drafts[area.dataset.action];
    if (area.dataset.action === focused) area.focus();
  }
  for (const button of box.querySelectorAll('[data-answer]')) button.onclick = () => respond(button.dataset.id, button.dataset.answer);
}
async function respond(actionId, answer) {
  if (busy) return;
  const area = [...$('actions').querySelectorAll('textarea')].find(t => t.dataset.action === actionId);
  const msg = [...$('actions').querySelectorAll('[data-msg]')].find(m => m.dataset.msg === actionId);
  const comment = area?.value.trim() || '';
  if (answer === 'non' && !comment) {
    msg.textContent = 'Indiquez pourquoi l’action n’a pas été mise en place.';
    msg.className = 'm txt-ko';
    area?.focus();
    return;
  }
  busy = true;
  try {
    await api.respond({actionId, answer, comment});
    if (area) area.value = '';
    await refresh();
    showMessage('✓ Réponse enregistrée', true);
  } catch (error) {
    msg.textContent = error.message;
    msg.className = 'm txt-ko';
  } finally {
    busy = false;
  }
}
const displayDate = date => date.split('-').reverse().join('-');
function renderEntries() {
  const entries = state.recent || [];
  $('recent').innerHTML = entries.map((entry, index) => `
    <div class="rec">
      ${displayDate(entry.date_production)} · <b>${esc(entry.vsm)}</b> · ${esc(entry.site)} · ${fmt(entry.taux_qualite)} %
      ${(entry.plans || []).map(plan => `<div><span class="badge ${plan.done ? 'na' : 'ko'}" title="${esc(plan.text)}">${plan.done ? '☑ Plan d’action clôturé' : '☷ Plan d’action ouvert'}</span> <small>${esc(plan.text)}</small>${plan.done ? '' : ` <button type="button" class="sm" data-goto="${esc(plan.id)}">Voir</button>`}</div>`).join('')}
      <div class="entry-actions">
        <button type="button" class="sm" data-edit="${index}">Modifier</button>
        <button type="button" class="sm txt-ko" data-delete="${index}">Supprimer</button>
      </div>
    </div>`).join('') || `<p class="mu">${state.network ? 'Aucune saisie.' : 'Historique indisponible.'}</p>`;
  for (const button of $('recent').querySelectorAll('[data-edit]')) {
    button.onclick = () => editEntry(entries[button.dataset.edit]);
  }
  for (const button of $('recent').querySelectorAll('[data-delete]')) {
    button.onclick = () => deleteEntry(entries[button.dataset.delete]);
  }
  for (const button of $('recent').querySelectorAll('[data-goto]')) {
    button.onclick = () => {
      const area = [...$('actions').querySelectorAll('textarea')].find(t => t.dataset.action === button.dataset.goto);
      area?.closest('.rec').scrollIntoView({behavior: 'smooth', block: 'center'});
      area?.focus({preventScroll: true});
    };
  }
}
function renderChoices(causes = selected()) {
  const choices = $('choices');
  const site = siteForForm();
  if (!activeVsm()) vsm = '';
  choices.replaceChildren();
  for (const item of site?.vsms || []) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = item.name;
    button.classList.toggle('on', item.id === vsm);
    button.onclick = () => {
      if (busy || vsm === item.id) return;
      vsm = item.id;
      renderChoices([]);
    };
    choices.append(button);
  }
  if (site && !site.vsms.length) choices.textContent = 'Aucune VSM publiée pour ce site.';
  renderCauses(causes);
}
const today = () => new Date().toLocaleDateString('fr-FR').replaceAll('/', '-');
function showMessage(text, success) {
  $('message').textContent = text;
  $('message').className = success ? 'm txt-ok' : 'm txt-ko';
}
function editEntry(entry) {
  if (busy) return;
  editing = entry;
  $('date').value = displayDate(entry.date_production);
  $('rate').value = String(entry.taux_qualite).replace('.', ',');
  $('comment').value = entry.commentaire ?? entry.comment ?? '';
  $('editmode').hidden = false;
  $('editmode').textContent = `Modification de la saisie du ${displayDate(entry.date_production)} · ${entry.site} · ${entry.vsm}`;
  $('submit').textContent = 'Enregistrer la modification';
  $('cancelEdit').hidden = false;
  showMessage('');
  vsm = entry.vsm_id;
  renderChoices(Array.isArray(entry.causes) ? entry.causes : []);
  $('rate').focus();
}
function resetForm() {
  if (editing) { $('date').value = today(); vsm = ''; }
  editing = null;
  $('editmode').hidden = true;
  $('submit').textContent = 'Enregistrer';
  $('cancelEdit').hidden = true;
  $('rate').value = '';
  $('comment').value = '';
  renderChoices([]);
}
async function saveChange(action, success) {
  busy = true;
  $('submit').disabled = true;
  try {
    await action();
    showMessage(success, true);
    try {
      await refresh();
    } catch {
      showMessage(success + ' · Actualisation de la liste impossible.');
    }
  } catch (error) {
    showMessage(error.message);
  } finally {
    busy = false;
    $('submit').disabled = false;
  }
}
async function deleteEntry(entry) {
  if (busy || !window.confirm(`Supprimer votre saisie du ${displayDate(entry.date_production)} pour ${entry.vsm} ?`)) return;
  await saveChange(async () => {
    await api.deleteEntry(entry.sourceFile);
    if (editing?.sourceFile === entry.sourceFile) resetForm();
  }, '✓ Saisie supprimée');
}
$('date').value = today();
$('rate').oninput = live;
$('cancelEdit').onclick = () => {
  if (busy) return;
  resetForm();
  showMessage('');
};
$('refreshEntries').onclick = async () => {
  if (busy) return;
  try {
    await refresh();
  } catch (error) {
    showMessage(error.message);
  }
};
$('submit').onclick = async () => {
  if (busy) return;
  const raw = $('date').value.trim();
  const date = displayDate(raw);
  const n = rate();
  const sourceFile = editing?.sourceFile;
  const input = {siteId: siteForForm()?.id, vsm, date, rate: n, causes: selected(), comment: $('comment').value, sourceFile};
  if (!/^\d{2}-\d{2}-\d{4}$/.test(raw) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date) {
    showMessage('Date invalide');
    return;
  }
  if (!input.siteId) {
    showMessage(sitePrompt());
    return;
  }
  if (!activeVsm() || !Number.isFinite(n) || n < 0 || n > 100) {
    showMessage('Choisissez une VSM et un taux entre 0 et 100.');
    return;
  }
  await saveChange(async () => {
    await refresh();
    if (!state.network) throw Error('Réseau inaccessible');
    const site = siteForForm();
    const current = site?.vsms.find(item => item.id === input.vsm);
    if (site?.id !== input.siteId || !current) throw Error('Sélectionnez une VSM dans le référentiel actualisé.');
    if (n < current.target && (!input.causes.length || input.causes.some(cause => !current.causes.includes(cause)))) {
      throw Error('Vérifiez les causes actualisées avant de valider.');
    }
    await api.submit(input);
    resetForm();
  }, sourceFile ? '✓ Saisie modifiée' : '✓ Saisie enregistrée');
};
const keys = ['nom', 'prenom', 'matricule', 'destination'];
let siteRequest = 0;
function renderSitePicker(sites, value) {
  $('site').innerHTML = '<option value="">Choisir un site</option>' + sites.map(site =>
    `<option value="${esc(site.id)}">${esc(site.name)}</option>`
  ).join('');
  $('site').value = sites.some(site => site.id === value) ? value : sites.length === 1 ? sites[0].id : '';
}
async function loadSitePicker(value = '') {
  const request = ++siteRequest;
  $('settingmsg').textContent = '';
  renderSitePicker([], '');
  $('site').disabled = true;
  $('store').disabled = true;
  try {
    const sites = await api.catalog($('destination').value.trim());
    if (request === siteRequest) {
      renderSitePicker(sites, value);
      if (!sites.length) $('settingmsg').textContent = 'Aucun site de fabrication disponible.';
    }
  } catch (error) {
    if (request === siteRequest) $('settingmsg').textContent = 'Sites indisponibles : ' + error.message;
  } finally {
    if (request === siteRequest) {
      $('site').disabled = false;
      $('store').disabled = false;
    }
  }
}
$('gear').onclick = () => {
  if (busy) return;
  for (const key of keys) $(key).value = local[key] || '';
  $('layout').hidden = true;
  $('settings').hidden = false;
  logo();
  loadSitePicker(local.siteId || state.siteId);
};
$('back').onclick = () => {
  $('settings').hidden = true;
  $('layout').hidden = false;
};
$('destination').onchange = () => loadSitePicker(
  $('destination').value.trim() === local.destination ? local.siteId : ''
);
$('folder').onclick = async () => {
  const directory = await api.folder();
  if (directory) {
    $('destination').value = directory;
    await loadSitePicker(directory === local.destination ? local.siteId : '');
  }
};
$('import').onclick = async () => {
  try {
    const image = await api.logo();
    if (image) { local.logo = image; logo(); }
  } catch (error) { $('settingmsg').textContent = error.message; }
};
$('remove').onclick = () => { local.logo = ''; logo(); };
$('store').onclick = async () => {
  try {
    const settings = {...local, siteId: $('site').value};
    for (const key of keys) settings[key] = $(key).value.trim();
    if (!settings.siteId && settings.destination === local.destination && $('site').options.length === 1) {
      settings.siteId = local.siteId || '';
    }
    const changed = ['siteId', 'matricule', 'destination'].some(key => settings[key] !== local[key]);
    local = await api.configure(settings);
    if (changed) {
      vsm = '';
      resetForm();
      showMessage('');
    }
    await refresh();
    logo();
    $('settingmsg').textContent = !state.network ? 'Paramètres enregistrés · Réseau indisponible' :
      state.siteId ? 'Paramètres enregistrés · Réseau accessible' : sitePrompt();
  } catch (error) {
    $('settingmsg').textContent = error.message;
  }
};
(async () => {
  try { local = await api.settings(); logo(); await refresh(); }
  catch (error) { $('status').textContent = 'Initialisation : ' + error.message; }
})();

setInterval(() => {
  if (!busy && $('settings').hidden) refresh().catch(error => showMessage(error.message));
}, 60000);
