// Fiche d'un athlète pour son coach : fil privé (réponses signées) et plan en cours.
// Accessible seulement pour un dossier actif assigné à ce coach (contrôlé par le serveur).

import { api } from '../api.mjs';
import { etat } from '../etat.mjs';
import { entete, esc, toast, erreurBloc } from '../ui.mjs';
import { objectif, toutesSeances } from '../../../shared/plan.mjs';
import * as F from '../../../shared/format.mjs';

export default async function vue({ id }) {
  if (!['coach', 'admin'].includes(etat.moi.role)) return { redirection: '#/vous' };
  let fil, plan;
  try { [fil, plan] = await Promise.all([api(`/api/coach/athletes/${id}/fil`), api(`/api/coach/athletes/${id}/plan`).catch(() => null)]); }
  catch (e) { return { html: `${entete('Athlète', { retour: '#/coach' })}<div class="contenu">${erreurBloc(e, false)}</div>` }; }
  const bulles = () => fil.messages.map((m) => `<div class="bulle ${m.role === 'coach' ? 'coach' : 'athlete'}"><span class="auteur">${esc(m.signature || fil.athlete.nom)}</span>${esc(m.texte).replace(/\n/g, '<br>')}<br><span class="tres-petit" style="opacity:.7">${F.dateHeure(m.creeLe)}</span></div>`).join('') || '<p class="petit doux">Aucun message.</p>';
  const p = plan?.plan;
  const prochaines = p ? toutesSeances(p).filter((s) => s.date >= new Date().toISOString().slice(0, 10)).slice(0, 5) : [];
  return {
    html: `${entete(fil.athlete.nom, { retour: '#/coach' })}<div class="contenu pile">
      ${p ? `<section class="bloc pile"><h2 class="section">Plan</h2><p class="petit">${esc(objectif(p.objectif)?.libelle)} · version ${p.version} · ${p.validation?.statut === 'validee' ? `validé (v${p.validation.version})` : 'à valider'}</p>
        <ul class="petit" style="margin-left:18px">${prochaines.map((s) => `<li>${F.jourIso(s.date)} · ${esc(s.libelle || s.type)}${s.dureeMin ? ` · ${s.dureeMin} min` : ''}</li>`).join('')}</ul></section>` : '<p class="message info petit">Pas de plan actif.</p>'}
      <section class="bloc pile"><h2 class="section">Fil privé</h2><div class="fil-discussion" data-bulles>${bulles()}</div>
        <form class="pile" data-repondre><textarea name="texte" rows="3" maxlength="2000" required aria-label="Ta réponse" placeholder="Ta réponse, signée ${esc(etat.moi.nom)} · coach"></textarea><button class="btn" type="submit">Répondre</button></form></section>
    </div>`,
    apres(r) {
      r.querySelector('[data-repondre]').addEventListener('submit', async (e) => {
        e.preventDefault();
        const b = e.target.querySelector('[type=submit]');
        b.disabled = true;
        try {
          await api(`/api/coach/athletes/${id}/fil`, { methode: 'POST', corps: { texte: new FormData(e.target).get('texte'), cle: `rep-${crypto.randomUUID()}` } });
          fil = await api(`/api/coach/athletes/${id}/fil`);
          r.querySelector('[data-bulles]').innerHTML = bulles();
          e.target.reset();
          toast('Réponse envoyée : l’athlète est prévenu.');
        } catch (err) { toast(err.message, 'erreur'); } finally { b.disabled = false; }
      });
    },
  };
}
