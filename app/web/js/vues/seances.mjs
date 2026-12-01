// Bibliothèque de séances guidées : choix visuel, réglages, déroulé, démarrage.

import { unites } from '../etat.mjs';
import { entete, icone, esc, intensite, visuel, COULEURS_SEANCE } from '../ui.mjs';
import { TYPES_SEANCE, GROUPES_SEANCE, typeSeance, construireEtapes, PARAMETRES_DEFAUT, totalEtapes, MENTION_PROPOSITION } from '../../../shared/seances.mjs';
import { listeEtapes } from './seance.mjs';
import * as F from '../../../shared/format.mjs';

const REGLAGES = {
  dureeMin: ['Durée', 'min', 5, 300], repetitions: ['Répétitions', '', 1, 30], effortS: ['Effort', 's', 10, 1200],
  recupS: ['Récupération', 's', 10, 600], effortM: ['Distance d’effort', 'm', 100, 5000], distanceM: ['Distance de course', 'm', 400, 100000], tours: ['Tours du circuit', '', 1, 5],
};

export default async function vue({ type }) {
  if (!type) {
    return {
      html: `${entete('Séances guidées', { retour: '#/entrainement' })}<div class="contenu">
        ${visuel('piste', '<h3>Séances guidées</h3><p>RUNAX te guide étape par étape sur la carte, avec annonces vocales si tu les actives.</p>', { hauteur: 200 })}
        ${GROUPES_SEANCE.map((g) => `<section class="pile"><h2 class="section">${g.libelle}</h2><div class="tuiles-seances">
          ${TYPES_SEANCE.filter((t) => t.groupe === g.id).map((t) => `<a class="tuile-seance" style="--couleur:${COULEURS_SEANCE[t.id]}" href="#/seances/${t.id}">
            ${icone(t.groupe === 'hors-course' ? 'sante' : 'courir', 'fond')}<span class="n">${esc(t.libelle)}</span><span class="d">Effort ${esc(t.effort)}</span></a>`).join('')}
        </div></section>`).join('')}
        <p class="tres-petit doux">${MENTION_PROPOSITION} Aucune allure cible n’est fixée hors d’un plan validé par un coach.</p>
      </div>`,
    };
  }
  const t = typeSeance(type);
  if (!t) return { redirection: '#/seances' };
  const params = { ...PARAMETRES_DEFAUT[type] };
  const u = unites();
  return {
    html: `${entete(t.libelle, { retour: '#/seances' })}<div class="contenu">
      <section class="heros" style="border-left:4px solid ${COULEURS_SEANCE[type]}"><h3 style="font-size:24px">${esc(t.libelle)}</h3>
        <div class="ligne">${intensite(t.intensite, COULEURS_SEANCE[type])}<span class="doux petit">Effort ${esc(t.effort)}</span></div><p>${esc(t.conseil)}</p></section>
      <form class="grille-2" data-params>${Object.keys(params).map((k) => `<div class="champ"><label for="${k}">${REGLAGES[k][0]}${REGLAGES[k][1] ? ` (${REGLAGES[k][1]})` : ''}</label>
        <input id="${k}" name="${k}" type="number" inputmode="numeric" min="${REGLAGES[k][2]}" max="${REGLAGES[k][3]}" value="${params[k]}"></div>`).join('')}</form>
      <div data-deroule></div>
      <button class="btn" data-action="demarrer">${icone('lecture')} Démarrer la séance</button>
      <p class="tres-petit doux">${MENTION_PROPOSITION}</p>
    </div>`,
    apres(r) {
      const maj = () => {
        const f = new FormData(r.querySelector('[data-params]'));
        for (const k of Object.keys(params)) {
          const [, , min, max] = REGLAGES[k];
          const v = Number(f.get(k));
          if (Number.isFinite(v)) params[k] = Math.max(min, Math.min(max, Math.round(v)));
        }
        const etapes = construireEtapes(type, params);
        const tot = totalEtapes(etapes);
        r.querySelector('[data-deroule]').innerHTML = `<h2 class="section">Déroulé · ${tot.dureeS ? `environ ${Math.round(tot.dureeS / 60)} min` : ''}${tot.distanceM ? ` ${F.distance(tot.distanceM, u)}` : ''}</h2>${listeEtapes(etapes, u)}`;
        return etapes;
      };
      maj();
      r.querySelector('[data-params]').addEventListener('input', maj);
      r.querySelector('[data-action=demarrer]').addEventListener('click', async () => {
        const etapes = maj();
        sessionStorage.setItem('runax:seance-choisie', JSON.stringify({ source: 'bibliotheque', type, libelle: t.libelle, etapes, params }));
        const { E, abandonner } = await import('../enregistreur.mjs');
        if (E.phase === 'preparation') await abandonner();
        location.hash = '#/enregistrer';
      });
    },
  };
}
