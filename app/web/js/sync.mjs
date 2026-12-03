// File d'envoi : une sortie terminée est d'abord gardée sur l'appareil (IndexedDB),
// puis envoyée au serveur dès que possible. Le serveur ignore un double envoi identique.

import { api } from './api.mjs';
import * as stock from './stockage.mjs';
import { etat, signaler } from './etat.mjs';
import { envoyerEnAttente } from './consentements.mjs';

let enCours = null;

export async function mettreEnFile(element) {
  await stock.ecrire('file', element.id, { ...element, tentatives: 0, erreur: null, ajouteLe: Date.now() });
}

export async function retirerDeFile(id) {
  await stock.effacer('file', id);
}

/** Envoie tout ce qui attend. Renvoie le nombre de sorties envoyées. */
export function envoyerFile() {
  enCours ||= (async () => {
    let envoyees = 0;
    await envoyerEnAttente().catch(() => {});
    try {
      const file = (await stock.tout('file')).filter((f) => f.utilisateurId === etat.moi?.id);
      for (const f of file) {
        try {
          if (!f.sortieEnvoyee) {
            await api('/api/activites', { methode: 'POST', corps: f.corps });
            f.sortieEnvoyee = true;
            await stock.ecrire('file', f.id, f);
          }
          // Photos envoyées une par une ; celles déjà parties sont retirées de la file.
          const photos = [...(f.photos || []), ...(f.photo ? [f.photo] : [])];
          while (photos.length) {
            await api(`/api/activites/${f.id}/medias`, { methode: 'POST', brut: photos[0], type: 'image/jpeg' });
            photos.shift();
            await stock.ecrire('file', f.id, { ...f, photos, photo: null });
          }
          await stock.effacer('file', f.id);
          envoyees++;
        } catch (e) {
          if (e.code === 'hors_ligne' || e.statut === 401 || e.statut >= 500) {
            // Réseau ou serveur indisponible : la sortie reste sur l'appareil, en attente d'envoi.
            await stock.ecrire('file', f.id, { ...f, tentatives: f.tentatives + 1, erreur: null }).catch(() => {});
            break;
          }
          // Refus du serveur : les mesures restent sur l'appareil, la sortie est « à vérifier ».
          await stock.ecrire('file', f.id, { ...f, tentatives: f.tentatives + 1, erreur: e.message, definitive: true });
        }
      }
    } finally { enCours = null; }
    if (envoyees) { etat.activites = null; signaler('activites'); }
    return envoyees;
  })();
  return enCours;
}

export async function nombreEnAttente() {
  return (await stock.tout('file').catch(() => [])).filter((f) => f.utilisateurId === etat.moi?.id).length;
}

window.addEventListener('online', () => envoyerFile());
setInterval(() => { if (etat.moi && navigator.onLine) envoyerFile(); }, 60000);
