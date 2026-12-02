// Échelle d'effort ressenti (1 à 10), partagée par le résumé de sortie et la page de la sortie.

import { esc } from './ui.mjs';
import { ECHELLE_EFFORT, libelleEffort } from '../../shared/charge.mjs';

const COULEURS = ['#12b37a', '#12b37a', '#4cbf5a', '#8ac43f', '#ffb21a', '#ff9a1a', '#ff7a3d', '#ff5a4f', '#e5484d', '#c2185b'];
export const couleurEffort = (v) => COULEURS[(v || 1) - 1];

/** Champ « Effort ressenti » : 10 pastilles radio, facultatif. */
export function champEffort(valeur = null, { legende = 'Effort ressenti (facultatif)' } = {}) {
  return `<fieldset class="champ echelle-effort" data-champ="effort"><legend class="label">${esc(legende)}</legend>
    <div class="pastilles">${ECHELLE_EFFORT.map(({ v, l }) => `<label class="pastille-effort" style="--c:${COULEURS[v - 1]}" title="${v} · ${esc(l)}">
      <input type="radio" class="sr" name="effort" value="${v}" ${valeur === v ? 'checked' : ''} aria-label="${v} sur 10 : ${esc(l)}"><span aria-hidden="true">${v}</span></label>`).join('')}</div>
    <p class="aide" data-effort-lib aria-live="polite">${valeur ? `${valeur}/10 · ${esc(libelleEffort(valeur))}` : '1 = très facile · 10 = effort maximal. Sert à calculer ta charge d’entraînement.'}</p>
  </fieldset>`;
}

/** Met à jour le libellé sous l'échelle quand une valeur est choisie. */
export function brancherEffort(racine) {
  racine.querySelectorAll('.echelle-effort').forEach((fs) => fs.addEventListener('change', () => {
    const v = Number(fs.querySelector('input[name=effort]:checked')?.value) || null;
    fs.querySelector('[data-effort-lib]').textContent = v ? `${v}/10 · ${libelleEffort(v)}` : '';
  }));
}

export const lireEffort = (form) => Number(form.querySelector('input[name=effort]:checked')?.value) || null;
