// État partagé de l'application : configuration, compte connecté, sorties.

import { api } from './api.mjs';
import * as stock from './stockage.mjs';
import { isoLocal } from '../../shared/dates.mjs';

export const etat = { config: null, moi: null, activites: null, plan: undefined, planMeta: null };
const abonnes = new Set();
export const surChangement = (fn) => (abonnes.add(fn), () => abonnes.delete(fn));
export const signaler = (quoi) => abonnes.forEach((f) => f(quoi));

export const unites = () => etat.moi?.profil?.unites || 'km';

export async function chargerConfig() {
  etat.config = await api('/api/config');
  await stock.ecrire('cache', 'config', etat.config).catch(() => {});
  return etat.config;
}

export async function chargerMoi() {
  try {
    const r = await api('/api/moi?optionnel=1');
    etat.moi = r.connecte ? r : null;
    if (etat.moi) await stock.ecrire('cache', 'moi', etat.moi).catch(() => {});
    else await stock.effacer('cache', 'moi').catch(() => {});
  } catch (e) {
    if (e.statut === 401) { etat.moi = null; await stock.effacer('cache', 'moi').catch(() => {}); }
    else if (e.code === 'hors_ligne') etat.moi = await stock.lire('cache', 'moi').catch(() => null) || null;
    else throw e;
  }
  return etat.moi;
}

/** Sorties du compte : celles du serveur et celles encore en attente d'envoi sur l'appareil. */
export async function chargerActivites({ forcer = false } = {}) {
  let serveur;
  if (!forcer && etat.activites) serveur = etat.activites.filter((a) => !a.enAttente);
  else {
    try {
      serveur = await api('/api/activites');
      await stock.ecrire('cache', `activites:${etat.moi?.id}`, serveur).catch(() => {});
    } catch (e) {
      if (e.code !== 'hors_ligne') throw e;
      serveur = await stock.lire('cache', `activites:${etat.moi?.id}`).catch(() => null) || [];
    }
  }
  const file = (await stock.tout('file').catch(() => [])).filter((f) => f.utilisateurId === etat.moi?.id);
  const ids = new Set(serveur.map((a) => a.id));
  const attente = file.filter((f) => !ids.has(f.id)).map((f) => ({
    ...f.liste, enAttente: true, erreurEnvoi: f.erreur || null,
    sync: f.definitive ? 'verifier' : f.tentatives > 0 || (typeof navigator !== 'undefined' && navigator.onLine === false) ? 'attente' : 'appareil',
  }));
  const photosRestantes = new Set(file.filter((f) => ids.has(f.id) && ((f.photos || []).length || f.photo)).map((f) => f.id));
  const synchro = serveur.map((a) => ({ ...a, sync: a.aVerifier ? 'verifier' : 'synchronisee', photosEnAttente: photosRestantes.has(a.id) }));
  etat.activites = [...attente, ...synchro].sort((a, b) => b.debut - a.debut);
  return etat.activites;
}

export async function chargerPlan({ forcer = false } = {}) {
  if (!forcer && etat.plan !== undefined) return etat.plan;
  try {
    const r = await api('/api/plan');
    etat.plan = r.plan;
    etat.planMeta = { enAttente: r.enAttente || [], coaching: r.coaching || { statut: 'gratuit' }, coachNom: r.coachNom || 'Coach BENEX ATHLETIC', aujourdhui: r.aujourdhui };
    await stock.ecrire('cache', `plan:${etat.moi?.id}`, r.plan).catch(() => {});
  } catch (e) {
    if (e.code !== 'hors_ligne') throw e;
    etat.plan = await stock.lire('cache', `plan:${etat.moi?.id}`).catch(() => null) || null;
  }
  return etat.plan;
}

export const aujourdhui = () => isoLocal();
export function urlPhotoMembre(auteur) { return auteur?.photo ? `/api/membres/${auteur.id}/photo` : null; }

/** États de synchronisation d'une sortie, affichés partout où elle apparaît. */
export const ETATS_SYNC = {
  appareil: ['Enregistrée sur cet appareil', 'info'],
  attente: ['En attente d’envoi', 'alerte'],
  synchronisee: ['Synchronisée', 'ok'],
  verifier: ['À vérifier', 'erreur'],
};
