'use strict';

const catalog = (() => {
  const legacySite = 'principal';
  const legacyTargets = {Pinces: 98, Mesures: 97.55, Scies: 99.7, Niveaux: 99.6};
  const defaultCauses = ['Dimensionnel', 'Aspect visuel', 'Matière', 'Réglage machine', 'Erreur opérateur', 'Outillage', 'Autre'];
  const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id);
  const validTarget = target => Number.isFinite(target) && target >= 0 && target <= 100;
  const validCauses = causes => Array.isArray(causes) && causes.length > 0 &&
    causes.every(cause => typeof cause === 'string' && cause.trim()) &&
    new Set(causes.map(cause => cause.trim().toLowerCase())).size === causes.length;

  function cleanSites(sites) {
    if (!Array.isArray(sites) || !sites.length || !sites.some(site => site?.id === legacySite)) {
      throw Error('Le référentiel doit conserver le site des saisies historiques.');
    }
    const siteIds = new Set();
    const siteNames = new Set();
    return sites.map(site => {
      const archived = site?.archived === true;
      const name = typeof site?.name === 'string' ? site.name.trim() : '';
      if (!validId(site?.id) || siteIds.has(site.id) || !name || (!archived && siteNames.has(name.toLowerCase())) || !Array.isArray(site.vsms)) {
        throw Error('Donnez un nom distinct à chaque site.');
      }
      siteIds.add(site.id);
      if (!archived) siteNames.add(name.toLowerCase());
      const vsmIds = new Set();
      const vsmNames = new Set();
      const vsms = site.vsms.map(vsm => {
        const label = typeof vsm?.name === 'string' ? vsm.name.trim() : '';
        if (!validId(vsm?.id) || vsmIds.has(vsm.id) || !label || vsmNames.has(label.toLowerCase())) {
          throw Error('Donnez un nom distinct à chaque VSM du site « ' + name + ' ».');
        }
        if (!validTarget(vsm.target)) throw Error('Renseignez un objectif entre 0 et 100 % pour « ' + label + ' ».');
        if (!validCauses(vsm.causes)) throw Error('Renseignez des causes non vides et distinctes pour « ' + label + ' ».');
        vsmIds.add(vsm.id);
        vsmNames.add(label.toLowerCase());
        return {id: vsm.id, name: label, target: vsm.target, causes: vsm.causes.map(cause => cause.trim())};
      });
      if (site.id === legacySite && Object.keys(legacyTargets).some(id => !vsmIds.has(id))) {
        throw Error('Le référentiel doit conserver les quatre VSM historiques.');
      }
      return {id: site.id, name, vsms, ...(archived && {archived: true})};
    });
  }

  function readSites(config = {}) {
    if (config.sites !== undefined) return cleanSites(config.sites);
    return [{
      id: legacySite,
      name: 'Site principal',
      vsms: Object.entries(legacyTargets).map(([id, target]) => ({
        id, name: id, target,
        causes: [...(validCauses(config.causes?.[id]) ? config.causes[id] : defaultCauses)],
      })),
    }];
  }

  const activeSites = sites => sites.filter(site => !site.archived);

  function records(sites) {
    return new Map(sites.flatMap(site => site.vsms.map(vsm => [
      key(site.id, vsm.id), {...vsm, siteId: site.id, siteName: site.name, archived: Boolean(site.archived)},
    ])));
  }
  const key = (siteId, vsmId) => siteId + ':' + vsmId;
  const entryKey = entry => key(entry.site_id ?? legacySite, entry.vsm_id ?? entry.vsm);

  return {defaultCauses, legacySite, readSites, cleanSites, activeSites, records, key, entryKey};
})();

if (typeof module !== 'undefined') module.exports = catalog;
