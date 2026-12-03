// Fiche d'un athlète pour son coach : fil privé (réponses signées) et plan en cours.
// Accessible seulement pour un dossier actif assigné à ce coach (contrôlé par le serveur).

import { api } from '../api.mjs';
import { etat, aujourdhui } from '../etat.mjs';
import { entete, esc, toast, erreurBloc, dialogue } from '../ui.mjs';
import { notesParSeance, LONGUEUR_NOTE } from '../../../shared/notes-coach.mjs';
import { modelesPour } from '../../../shared/modeles-coach.mjs';
import { objectif, toutesSeances } from '../../../shared/plan.mjs';
import * as F from '../../../shared/format.mjs';
import { blocAssiduite, blocRessenti, blocJours, blocAllures } from '../suivi-blocs.mjs';
import { blocFormes } from '../point-forme.mjs';
import { blocAttention } from '../attention-coach.mjs';

export default async function vue({ id }) {
  if (!['coach', 'admin'].includes(etat.moi.role)) return { redirection: '#/vous' };
  let fil, plan, notes = [], modeles = [];
  let suivi = null, suiviErreur = null;
  const chargerNotes = async () => (await api(`/api/coach/athletes/${id}/notes`).catch(() => ({ notes: [] }))).notes;
  const chargerModeles = async () => (await api('/api/coach/modeles').catch(() => ({ modeles: [] }))).modeles;
  try {
    [fil, plan, suivi, notes, modeles] = await Promise.all([api(`/api/coach/athletes/${id}/fil`), api(`/api/coach/athletes/${id}/plan`).catch(() => null),
      api(`/api/coach/athletes/${id}/suivi`).catch((e) => { suiviErreur = e; return null; }), chargerNotes(), chargerModeles()]);
  }
  catch (e) { return { html: `${entete('Athlète', { retour: '#/coach' })}<div class="contenu">${erreurBloc(e, false)}</div>` }; }
  const bulles = () => fil.messages.map((m) => `<div class="bulle ${m.role === 'coach' ? 'coach' : 'athlete'}"><span class="auteur">${esc(m.signature || fil.athlete.nom)}</span>${esc(m.texte).replace(/\n/g, '<br>')}<br><span class="tres-petit" style="opacity:.7">${F.dateHeure(m.creeLe)}</span></div>`).join('') || '<p class="petit doux">Aucun message.</p>';
  const p = plan?.plan;
  const auj = suivi?.aujourdhui || aujourdhui();
  const prochaines = p ? toutesSeances(p).filter((s) => s.date >= auj && !s.retiree && s.type !== 'competition').slice(0, 6) : [];
  let idx = notesParSeance(notes);
  // Notes du coach : consigne sur une séance à venir, retour sur une séance passée (suivi partagé).
  const noteCoach = (n) => (n ? `<div class="note-coach ${n.genre}"><p class="petit">${esc(n.texte).replace(/\n/g, '<br>')}</p><p class="tres-petit doux">Écrite le ${F.dateLongue(n.majLe)}</p></div>` : '');
  const boutonNote = (s, genre) => {
    const n = idx[s.id]?.[genre];
    const quoi = genre === 'consigne' ? 'consigne' : 'retour';
    return `<button class="btn contour petit" data-note="${genre}" data-seance="${esc(s.id)}" aria-label="${n ? `Modifier ${genre === 'consigne' ? 'la' : 'le'} ${quoi}` : `Écrire ${genre === 'consigne' ? 'une' : 'un'} ${quoi}`} : séance du ${esc(F.jourIso(s.date))}">${n ? 'Modifier' : genre === 'consigne' ? 'Consigne' : 'Retour'}</button>`;
  };
  const listeProchaines = () => prochaines.map((s) => `<li class="element"><span class="flex1">${F.jourIso(s.date)} · ${esc(s.libelle || s.type)}${s.dureeMin ? ` · ${s.dureeMin} min` : ''}${noteCoach(idx[s.id]?.consigne)}</span>${boutonNote(s, 'consigne')}</li>`).join('') || '<li class="petit doux">Aucune séance à venir.</li>';
  const listeRecentes = () => suivi.recentes.map((x) => `<li class="element"><span class="flex1">${F.jourIso(x.date)} · ${esc(x.libelle || x.type)}<br>
          <span class="tres-petit doux">${x.realise ? `${F.duree(x.realise.dureeMs)}${x.realise.distanceM ? ` · ${F.distance(x.realise.distanceM)}` : ''}${x.realise.jour !== x.date ? ` · faite le ${F.jourIso(x.realise.jour)}` : ''}` : x.statut === 'manquee' ? 'Manquée' : esc(x.statut)}</span>
          ${noteCoach(idx[x.id]?.retour)}</span>
          <span class="pile" style="justify-items:end;gap:6px">${x.realise?.effort ? `<span class="etiquette ${x.realise.ecart === 'plus-dur' ? 'alerte' : x.realise.ecart === 'plus-facile' ? 'info' : 'ok'}">${x.realise.effort}/10</span>` : x.realise ? '<span class="tres-petit doux">non notée</span>' : ''}
          ${boutonNote(x, 'retour')}</span></li>`).join('') || '<li class="petit doux">Aucune séance passée.</li>';
  return {
    html: `${entete(fil.athlete.nom, { retour: '#/coach' })}<div class="contenu pile">
      ${p ? `<section class="bloc pile"><h2 class="section">Plan</h2><p class="petit">${esc(objectif(p.objectif)?.libelle)} · version ${p.version} · ${p.validation?.statut === 'validee' ? `validé (v${p.validation.version})` : 'à valider'}</p>
        <h3 class="petit">Prochaines séances</h3>
        <ul class="liste notes-seances" data-prochaines>${listeProchaines()}</ul>
        <p class="tres-petit doux">Une consigne est lue par l’athlète avant de partir (fiche de la séance et préparation de la sortie), signée de ton nom. Elle ne change pas le plan.</p></section>` : '<p class="message info petit">Pas de plan actif.</p>'}
      ${suivi ? `<h2 class="section">Suivi partagé par ${esc(fil.athlete.nom)}</h2>
        <section class="bloc pile" aria-labelledby="t-attention"><div class="bloc-titre"><h2 id="t-attention">Points d’attention</h2></div>${blocAttention({ suiviPartage: true, attention: suivi.attention, formePartagee: !!suivi.formes }, { titre: false })}</section>
        ${blocAssiduite(suivi.suivi.assiduite)}
        <section class="bloc pile"><div class="bloc-titre"><h2>Dix dernières séances</h2></div><ul class="liste notes-seances" data-recentes>${listeRecentes()}</ul>
          <p class="tres-petit doux">Ton retour apparaît avec la séance et la sortie de l’athlète, signé de ton nom.</p></section>
        ${blocRessenti(suivi.suivi.ressenti, suivi.suivi.effortsNotes, { vous: false })}
        ${suivi.formes ? blocFormes(suivi.formes, { vous: false }) : ''}
        ${blocAllures(suivi.suivi.allures, { vous: false })}
        ${blocJours(suivi.suivi.jours, { vous: false })}
        ${suivi.suivi.performance ? `<p class="message petit">Performance récente mesurée : ${esc(suivi.suivi.performance.libelle)} en ${F.duree(suivi.suivi.performance.tempsS * 1000)} le ${F.jourIso(suivi.suivi.performance.jour)} (indice ${String(suivi.suivi.performance.indice).replace('.', ',')}). L’athlète peut proposer la mise à jour de ses repères : elle t’est alors soumise.</p>` : ''}
        <p class="tres-petit doux">Partagé par l’athlète depuis le ${F.dateLongue(suivi.partageDepuis)} ; il peut l’arrêter à tout moment. Effort ressenti : auto-évaluation, pas une mesure.</p>`
      : `<p class="petit doux bloc">${suiviErreur?.code === 'suivi_non_partage' ? `${esc(fil.athlete.nom)} ne partage pas son suivi (assiduité, effort ressenti). Il peut l’activer dans « Mon suivi ».` : 'Suivi indisponible.'}</p>`}
      <section class="bloc pile"><h2 class="section">Fil privé</h2><div class="fil-discussion" data-bulles>${bulles()}</div>
        <form class="pile" data-repondre><textarea name="texte" rows="3" maxlength="2000" required aria-label="Ta réponse" placeholder="Ta réponse, signée ${esc(etat.moi.nom)} · coach"></textarea><button class="btn" type="submit">Répondre</button></form></section>
    </div>`,
    apres(r) {
      const seanceDe = (sid) => prochaines.find((x) => x.id === sid) || suivi?.recentes.find((x) => x.id === sid);
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-note]');
        if (!b) return;
        const genre = b.dataset.note, s = seanceDe(b.dataset.seance);
        if (!s) return;
        const ex = idx[s.id]?.[genre];
        const utiles = modelesPour(modeles, genre);
        const v = await dialogue(`<h2>${genre === 'consigne' ? 'Consigne' : 'Retour'} · ${esc(s.libelle || s.type)}</h2>
          <p class="petit doux">Séance du ${esc(F.jourIso(s.date))}. Signée ${esc(etat.moi.nom)} · coach RUNAX. ${genre === 'consigne' ? 'L’athlète la lit avant de partir ; le plan ne change pas.' : 'L’athlète le lit avec sa séance et sa sortie.'}</p>
          <form class="pile" data-form-note>
            ${utiles.length ? `<div class="champ"><label for="note-modele">Partir d’un de tes modèles</label><select id="note-modele"><option value="">Aucun</option>${utiles.map((m) => `<option value="${esc(m.id)}">${esc(m.titre)}</option>`).join('')}</select>
              <p class="aide">Le texte du modèle remplace celui de la note : relis-le et adapte-le à ${esc(fil.athlete.nom)} avant d’enregistrer.</p></div>` : ''}
            <div class="champ"><label for="note-texte">${genre === 'consigne' ? 'Ta consigne' : 'Ton retour'}</label>
            <textarea id="note-texte" name="texte" rows="4" maxlength="${LONGUEUR_NOTE}" required>${esc(ex?.texte || '')}</textarea></div>
            <label class="option"><input type="checkbox" name="garder"><span class="t">Garder ce texte comme modèle</span></label>
            <div class="boutons"><button class="btn" type="submit">Enregistrer</button>${ex ? '<button class="btn contour" type="button" data-valeur="retirer">Retirer</button>' : ''}<button class="btn contour" type="button" data-valeur="">Annuler</button></div></form>`,
        {
          monter: (d, fermer) => {
            let modeleId = null;
            d.querySelector('#note-modele')?.addEventListener('change', (ev) => {
              const m = utiles.find((x) => x.id === ev.target.value);
              modeleId = m?.id || null;
              if (m) { const t = d.querySelector('#note-texte'); t.value = m.texte; t.focus(); }
            });
            d.querySelector('[data-form-note]').addEventListener('submit', (ev) => {
              ev.preventDefault();
              const texte = d.querySelector('#note-texte').value;
              // Modèle compté seulement si le texte enregistré en part encore (même début).
              const m = utiles.find((x) => x.id === modeleId);
              fermer({ texte, modeleId: m && texte.trim().startsWith(m.texte.slice(0, 20)) ? m.id : null, garder: d.querySelector('[name=garder]').checked });
            });
          },
        });
        if (!v) return;
        const url = `/api/coach/athletes/${id}/notes/${encodeURIComponent(s.id)}/${genre}`;
        try {
          if (v === 'retirer') { await api(url, { methode: 'DELETE' }); toast('Note retirée.'); }
          else {
            await api(url, { methode: 'PUT', corps: { texte: v.texte, modeleId: v.modeleId } });
            if (v.garder) { await api('/api/coach/modeles', { methode: 'POST', corps: { genre, texte: v.texte } }); modeles = await chargerModeles(); }
            toast(`${genre === 'consigne' ? 'Consigne enregistrée' : 'Retour enregistré'} : l’athlète est prévenu.${v.garder ? ' Texte gardé dans tes modèles.' : ''}`);
          }
          notes = await chargerNotes();
          idx = notesParSeance(notes);
          const lp = r.querySelector('[data-prochaines]'); if (lp) lp.innerHTML = listeProchaines();
          const lr = r.querySelector('[data-recentes]'); if (lr) lr.innerHTML = listeRecentes();
        } catch (err) { toast(err.message, 'erreur'); }
      });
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
