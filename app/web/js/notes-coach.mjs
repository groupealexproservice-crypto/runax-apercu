// Notes du coach (consigne avant une séance, retour après) côté athlète : chargement, affichage signé,
// lecture marquée. Les notes sont écrites par le coach du dossier actif uniquement (contrôlé par le serveur).

import { api } from './api.mjs';
import { esc } from './ui.mjs';
import * as F from '../../shared/format.mjs';
import { LIBELLES_NOTE, notesParSeance } from '../../shared/notes-coach.mjs';

let cache = null, chargeLe = 0;

/** Notes reçues par la personne connectée (mises en cache 30 s). */
export async function chargerNotesCoach({ forcer = false } = {}) {
  if (!forcer && cache && Date.now() - chargeLe < 30000) return cache;
  try { cache = (await api('/api/plan/notes-coach')).notes || []; chargeLe = Date.now(); } catch { cache ||= []; }
  return cache;
}
export const oublierNotesCoach = () => { cache = null; };

/** { consigne?, retour? } d'une séance du plan. */
export const notesDeSeance = (notes, seanceId) => notesParSeance(notes)[seanceId] || {};

const signature = (n) => `${n.coach.nom} · coach RUNAX · ${F.dateLongue(n.creeLe)}${n.majLe > n.creeLe ? ` (modifiée le ${F.dateLongue(n.majLe)})` : ''}`;

/** Une note signée et datée. */
export function noteHtml(n, { titre = true, seance = false } = {}) {
  return `<div class="note-coach ${n.genre === 'consigne' ? 'consigne' : 'retour'}">
    ${titre ? `<p class="tres-petit"><strong>${LIBELLES_NOTE[n.genre]}</strong>${seance ? ` · <a href="#/entrainement/seance/${encodeURIComponent(n.seanceId)}">${esc(n.libelle || 'séance')} du ${esc(F.jourIso(n.date))}</a>` : ''}${n.lu ? '' : ' <span class="etiquette info">Nouveau</span>'}</p>` : ''}
    <p class="petit">${esc(n.texte).replace(/\n/g, '<br>')}</p>
    <p class="tres-petit doux">${esc(signature(n))}</p></div>`;
}

/** Bloc « De ton coach » d'une séance : consigne puis retour ; '' s'il n'y en a pas. */
export function blocNotesSeance(notes, seanceId) {
  const ns = notesDeSeance(notes, seanceId);
  const l = ['consigne', 'retour'].map((g) => ns[g]).filter(Boolean);
  if (!l.length) return '';
  return `<section class="bloc pile" aria-labelledby="t-notes-coach" data-notes-coach><h2 class="section" id="t-notes-coach">De ton coach</h2>
    ${l.map((n) => noteHtml(n)).join('')}
    <p class="tres-petit doux">Une question ? <a href="#/coaching">Réponds dans ton fil privé avec ton coach</a>.</p></section>`;
}

/** Marque comme lues les notes affichées (sans bloquer l'écran en cas d'échec). */
export async function marquerLues(notes) {
  const ids = (notes || []).filter((n) => n && !n.lu).map((n) => n.id);
  if (!ids.length) return;
  try {
    await api('/api/plan/notes-coach/lues', { methode: 'POST', corps: { ids } });
    for (const n of cache || []) if (ids.includes(n.id)) n.lu = true;
  } catch { /* réessayé au prochain affichage */ }
}
