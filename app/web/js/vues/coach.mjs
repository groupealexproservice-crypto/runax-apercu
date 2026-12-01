// Espace coach : relire les plans et les valider, avec des allures cibles facultatives.
// Réservé aux comptes déclarés coach (RUNAX_COACHS) ou administrateurs sur le serveur.

import { api } from '../api.mjs';
import { etat } from '../etat.mjs';
import { entete, esc, toast, erreurBloc, vide, dialogue } from '../ui.mjs';
import { objectif, NIVEAUX } from '../../../shared/plan.mjs';
import { TYPES_SEANCE } from '../../../shared/seances.mjs';
import { JOURS } from '../../../shared/dates.mjs';
import * as F from '../../../shared/format.mjs';

const versSec = (t) => { const m = /^(\d{1,2}):([0-5]\d)$/.exec(String(t).trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

export default async function vue() {
  if (!['coach', 'admin'].includes(etat.moi.role)) return { redirection: '#/vous' };
  let plans;
  try { plans = await api('/api/coach/plans'); } catch (e) { return { html: `${entete('Espace coach', { retour: '#/vous' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
  const attente = plans.filter((p) => p.validation?.statut !== 'validee');
  const ligne = (p) => `<div class="bloc compact"><div class="ligne espace"><strong>${esc(p.athlete.nom)}</strong>${p.athlete.test ? '<span class="etiquette test">Test</span>' : ''}
      <span class="etiquette ${p.validation?.statut === 'validee' ? 'ok' : 'alerte'}">${p.validation?.statut === 'validee' ? `Validé par ${esc(p.validation.par)}` : 'En attente'}</span></div>
    <p class="petit">${esc(objectif(p.objectif)?.libelle)} · ${F.jourIso(p.debut)} → ${F.jourIso(p.fin)}</p>
    <p class="doux petit">${esc(NIVEAUX.find((n) => n.id === p.questionnaire.niveau)?.libelle)} · sorties récentes ${esc(p.questionnaire.frequence)}/sem. · plus longue ${p.questionnaire.plusLongueMin} min · jours : ${p.questionnaire.jours.map((j) => JOURS[j].slice(0, 3)).join(', ')}${p.questionnaire.dateObjectif ? ` · course le ${F.jourIso(p.questionnaire.dateObjectif)}` : ''}</p>
    ${p.athlete.id !== etat.moi.id ? `<button class="btn petit" data-valider="${p.id}">${p.validation?.statut === 'validee' ? 'Revoir la validation' : 'Valider ce plan'}</button>` : '<p class="tres-petit doux">Ton propre plan : un autre coach doit le valider.</p>'}</div>`;
  return {
    html: `${entete('Espace coach', { retour: '#/vous' })}<div class="contenu">
      <p class="doux petit">Valider un plan affiche « Validé par » chez l’athlète. Les allures cibles sont facultatives : n’en saisis que si tu les as fixées toi-même.</p>
      <h2 class="section">En attente (${attente.length})</h2>${attente.length ? attente.map(ligne).join('') : vide('coach', 'Aucun plan en attente', '')}
      <h2 class="section">Validés</h2>${plans.filter((p) => p.validation?.statut === 'validee').map(ligne).join('') || '<p class="doux petit">Aucun.</p>'}
    </div>`,
    apres(r) {
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-valider]');
        if (!b) return;
        const types = TYPES_SEANCE.filter((t) => !['renforcement', 'mobilite'].includes(t.id));
        const res = await dialogue(`<h2>Valider le plan</h2><form class="pile" data-v>
          <p class="petit doux">Allures cibles en min:s par km (facultatif). Laisse vide pour ne pas fixer de cible.</p>
          ${types.map((t) => `<div class="grille-2"><div class="champ"><label for="${t.id}-min">${esc(t.libelle)} : de</label><input id="${t.id}-min" name="${t.id}-min" placeholder="5:30" inputmode="numeric"></div><div class="champ"><label for="${t.id}-max">à</label><input id="${t.id}-max" name="${t.id}-max" placeholder="6:00" inputmode="numeric"></div></div>`).join('')}
          <div class="champ"><label for="c">Commentaire pour l’athlète</label><textarea id="c" name="commentaire" maxlength="600"></textarea></div>
          <p class="message erreur" data-err hidden></p>
          <button class="btn" type="button" data-ok>Valider</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
        {
          monter: (d, fermer) => d.querySelector('[data-ok]').addEventListener('click', async () => {
            const f = new FormData(d.querySelector('[data-v]'));
            const cibles = {};
            for (const t of types) {
              const a = f.get(`${t.id}-min`), z = f.get(`${t.id}-max`);
              if (!a && !z) continue;
              const min = versSec(a), max = versSec(z);
              if (min == null || max == null) { const er = d.querySelector('[data-err]'); er.textContent = `Format min:s attendu pour ${t.libelle}.`; er.hidden = false; return; }
              cibles[t.id] = { minSecKm: min, maxSecKm: max };
            }
            try { await api(`/api/coach/plans/${b.dataset.valider}/validation`, { methode: 'POST', corps: { cibles, commentaire: f.get('commentaire') } }); fermer('ok'); }
            catch (x) { const er = d.querySelector('[data-err]'); er.textContent = x.message; er.hidden = false; }
          }),
        });
        if (res === 'ok') { toast('Plan validé.'); window.dispatchEvent(new HashChangeEvent('hashchange')); }
      });
    },
  };
}
