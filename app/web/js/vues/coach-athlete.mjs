// Fiche d'un athlète pour son coach : fil privé (réponses signées) et plan en cours.
// Accessible seulement pour un dossier actif assigné à ce coach (contrôlé par le serveur).

import { api } from '../api.mjs';
import { etat } from '../etat.mjs';
import { entete, esc, toast, erreurBloc } from '../ui.mjs';
import { objectif, toutesSeances } from '../../../shared/plan.mjs';
import * as F from '../../../shared/format.mjs';
import { blocAssiduite, blocRessenti, blocJours, blocAllures } from '../suivi-blocs.mjs';

export default async function vue({ id }) {
  if (!['coach', 'admin'].includes(etat.moi.role)) return { redirection: '#/vous' };
  let fil, plan;
  let suivi = null, suiviErreur = null;
  try {
    [fil, plan, suivi] = await Promise.all([api(`/api/coach/athletes/${id}/fil`), api(`/api/coach/athletes/${id}/plan`).catch(() => null),
      api(`/api/coach/athletes/${id}/suivi`).catch((e) => { suiviErreur = e; return null; })]);
  }
  catch (e) { return { html: `${entete('Athlète', { retour: '#/coach' })}<div class="contenu">${erreurBloc(e, false)}</div>` }; }
  const bulles = () => fil.messages.map((m) => `<div class="bulle ${m.role === 'coach' ? 'coach' : 'athlete'}"><span class="auteur">${esc(m.signature || fil.athlete.nom)}</span>${esc(m.texte).replace(/\n/g, '<br>')}<br><span class="tres-petit" style="opacity:.7">${F.dateHeure(m.creeLe)}</span></div>`).join('') || '<p class="petit doux">Aucun message.</p>';
  const p = plan?.plan;
  const prochaines = p ? toutesSeances(p).filter((s) => s.date >= new Date().toISOString().slice(0, 10)).slice(0, 5) : [];
  return {
    html: `${entete(fil.athlete.nom, { retour: '#/coach' })}<div class="contenu pile">
      ${p ? `<section class="bloc pile"><h2 class="section">Plan</h2><p class="petit">${esc(objectif(p.objectif)?.libelle)} · version ${p.version} · ${p.validation?.statut === 'validee' ? `validé (v${p.validation.version})` : 'à valider'}</p>
        <ul class="petit" style="margin-left:18px">${prochaines.map((s) => `<li>${F.jourIso(s.date)} · ${esc(s.libelle || s.type)}${s.dureeMin ? ` · ${s.dureeMin} min` : ''}</li>`).join('')}</ul></section>` : '<p class="message info petit">Pas de plan actif.</p>'}
      ${suivi ? `<h2 class="section">Suivi partagé par ${esc(fil.athlete.nom)}</h2>
        ${blocAssiduite(suivi.suivi.assiduite)}
        <section class="bloc pile"><div class="bloc-titre"><h2>Dix dernières séances</h2></div><ul class="liste">${suivi.recentes.map((x) => `<li class="element"><span class="flex1">${F.jourIso(x.date)} · ${esc(x.libelle || x.type)}<br>
          <span class="tres-petit doux">${x.realise ? `${F.duree(x.realise.dureeMs)}${x.realise.distanceM ? ` · ${F.distance(x.realise.distanceM)}` : ''}${x.realise.jour !== x.date ? ` · faite le ${F.jourIso(x.realise.jour)}` : ''}` : x.statut === 'manquee' ? 'Manquée' : esc(x.statut)}</span></span>
          ${x.realise?.effort ? `<span class="etiquette ${x.realise.ecart === 'plus-dur' ? 'alerte' : x.realise.ecart === 'plus-facile' ? 'info' : 'ok'}">${x.realise.effort}/10</span>` : x.realise ? '<span class="tres-petit doux">non notée</span>' : ''}</li>`).join('') || '<li class="petit doux">Aucune séance passée.</li>'}</ul></section>
        ${blocRessenti(suivi.suivi.ressenti, suivi.suivi.effortsNotes, { vous: false })}
        ${blocAllures(suivi.suivi.allures, { vous: false })}
        ${blocJours(suivi.suivi.jours, { vous: false })}
        ${suivi.suivi.performance ? `<p class="message petit">Performance récente mesurée : ${esc(suivi.suivi.performance.libelle)} en ${F.duree(suivi.suivi.performance.tempsS * 1000)} le ${F.jourIso(suivi.suivi.performance.jour)} (indice ${String(suivi.suivi.performance.indice).replace('.', ',')}). L’athlète peut proposer la mise à jour de ses repères : elle t’est alors soumise.</p>` : ''}
        <p class="tres-petit doux">Partagé par l’athlète depuis le ${F.dateLongue(suivi.partageDepuis)} ; il peut l’arrêter à tout moment. Effort ressenti : auto-évaluation, pas une mesure.</p>`
      : `<p class="petit doux bloc">${suiviErreur?.code === 'suivi_non_partage' ? `${esc(fil.athlete.nom)} ne partage pas son suivi (assiduité, effort ressenti). Il peut l’activer dans « Mon suivi ».` : 'Suivi indisponible.'}</p>`}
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
