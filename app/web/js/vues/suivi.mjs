// « Mon suivi » : le plan comparé à ce que la personne fait vraiment (assiduité, effort ressenti,
// jours réels, performance récente) et les ajustements qu'elle peut choisir : changer un jour
// d'entraînement, mettre à jour ses repères d'allure. Rien n'est appliqué sans confirmation ;
// pour un athlète suivi, les repères d'allure sont soumis à Alex.

import { api } from '../api.mjs';
import { etat, chargerPlan, chargerActivites, aujourdhui, unites } from '../etat.mjs';
import { entete, esc, icone, toast, dialogue, vide } from '../ui.mjs';
import { suiviPlan, MENTION_SUIVI } from '../../../shared/sur-mesure.mjs';
import { JOURS } from '../../../shared/dates.mjs';
import { blocAssiduite, blocRessenti, blocJours, blocAllures, tableauZones, maj } from '../suivi-blocs.mjs';
import * as F from '../../../shared/format.mjs';
import { chargerNotesCoach, noteHtml, marquerLues } from '../notes-coach.mjs';
import { chargerPointsForme, blocFormes } from '../point-forme.mjs';
import { ajouterJours } from '../../../shared/dates.mjs';

const nouvelleCle = (p) => `${p}-${crypto.randomUUID()}`;
const jourMois = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-CA', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export default async function vue() {
  const [plan, acts, notesCoach, formes] = await Promise.all([chargerPlan({ forcer: true }).catch(() => null), chargerActivites().catch(() => []), chargerNotesCoach({ forcer: true }), chargerPointsForme()]);
  const dernieresNotes = notesCoach.slice(0, 6);
  if (!plan) {
    return { html: `${entete('Mon suivi', { retour: '#/entrainement' })}<div class="contenu"><div class="bloc">${vide('progression', 'Pas encore de plan', 'Ton suivi compare ton plan à ce que tu fais vraiment : crée d’abord ton plan.', '<a class="btn" href="#/objectif" style="width:auto">Créer mon plan</a>')}</div></div>` };
  }
  const u = unites();
  const auj = aujourdhui();
  const s = suiviPlan(plan, acts, auj);
  const meta = etat.planMeta || {};
  const coachNom = meta.coachNom || 'Alex';
  const coaching = meta.coaching?.statut === 'actif';
  const jours = (plan.questionnaire?.jours || []).map(Number);
  const libres = [0, 1, 2, 3, 4, 5, 6].filter((j) => !jours.includes(j));
  const p = s.performance;
  const sug = s.jours.suggestion;
  const plusDur = s.ressenti.filter((g) => g.constat === 'plus-dur' && g.notees >= 2);
  const nbPropositions = (p ? 1 : 0) + (sug ? 1 : 0);
  // Points de forme (lot 11) : montrés si le journal des ressentis est actif ou s'il en reste d'avant.
  const profil = etat.moi.profil || {};
  const partageForme = coaching && profil.suiviCoach && formes?.consentement
    ? `<label class="interrupteur"><span>Montrer aussi mes points de forme à ${esc(coachNom)}</span><input type="checkbox" data-action="partage-forme" ${profil.formeCoach ? 'checked' : ''}></label>
      <p class="tres-petit doux">Choix séparé du partage du suivi, désactivé par défaut et révocable à tout moment.</p>` : '';
  const blocForme = formes && (formes.consentement || formes.points.length) ? blocFormes(formes.points, { depuis: ajouterJours(auj, -13), partage: partageForme }) : '';

  const carteperf = p ? `<li class="bloc pile proposition"><div class="ligne">${icone('progression')}<strong class="flex1">Nouvelle performance mesurée</strong></div>
    <p class="petit"><strong>${esc(p.libelle)} en ${F.duree(p.tempsS * 1000)}</strong> le ${F.jourIso(p.jour)}${p.titre ? ` (${esc(p.titre)})` : ''} : meilleur effort mesuré par GPS pendant une sortie.
      ${p.ancienIndice != null ? `Il dépasse tes repères actuels (indice ${String(p.ancienIndice).replace('.', ',')} → ${String(p.indice).replace('.', ',')}).` : 'Tu n’avais pas indiqué de performance : RUNAX peut en tirer des repères d’allure.'}</p>
    ${p.inhabituel ? '<p class="message alerte petit">Écart inhabituel avec tes repères : vérifie que cette sortie a bien été courue en entier (pas de trajet en transport, GPS correct) avant de mettre tes repères à jour.</p>' : ''}
    <button class="btn" data-action="allures" data-activite="${esc(p.activiteId)}">Voir les nouveaux repères</button></li>` : '';
  const carteJours = sug ? `<li class="bloc pile proposition"><div class="ligne">${icone('evenement')}<strong class="flex1">Changer le ${esc(JOURS[sug.de])} pour le ${esc(JOURS[sug.vers])} ?</strong></div>
    <p class="petit">${esc(sug.raison)}</p>
    <button class="btn" data-action="jours" data-de="${sug.de}" data-vers="${sug.vers}">Voir l’aperçu</button></li>` : '';

  return {
    html: `${entete('Mon suivi', { retour: '#/entrainement' })}<div class="contenu">
      <section class="bloc pile intro-suivi"><h2>Ton plan, ajusté à ce que tu fais vraiment</h2>
        <p class="petit">RUNAX compare chaque semaine ton plan à tes sorties enregistrées et à ton effort ressenti. Le bilan automatique en tient compte : des séances nettement plus dures que visé ou une charge en forte hausse mettent la progression en pause, sans jamais l’augmenter d’office.</p>
        ${plan.recalcul ? `<p class="petit doux">Dernier bilan (${F.jourIso(plan.recalcul.le)}) : ${esc(plan.recalcul.motif)}</p>` : ''}</section>

      ${nbPropositions ? `<section class="pile" aria-labelledby="t-propositions"><h2 class="section" id="t-propositions">Propositions pour toi</h2><ul class="pile">${carteperf}${carteJours}</ul></section>` : ''}
      ${plusDur.length ? `<p class="message alerte petit">${esc(plusDur[0].message)}</p>` : ''}

      ${dernieresNotes.length ? `<section class="bloc pile" aria-labelledby="t-notes"><div class="bloc-titre"><h2 id="t-notes">Notes de ton coach</h2></div>
        ${dernieresNotes.map((n) => noteHtml(n, { seance: true })).join('')}
        <p class="tres-petit doux">Consignes avant tes séances et retours après, écrits par ton coach. <a href="#/coaching">Lui répondre dans ton fil privé</a>.</p></section>` : ''}
      ${blocAssiduite(s.assiduite)}
      ${blocRessenti(s.ressenti, s.effortsNotes)}
      ${blocForme}
      ${blocAllures(s.allures, { u, coachNom, suspendu: !!etat.moi.profil?.effortSuspendu })}
      ${blocJours(s.jours)}

      <section class="bloc pile" aria-labelledby="t-changer"><div class="bloc-titre"><h2 id="t-changer">Changer un jour d’entraînement</h2></div>
        <p class="petit doux">Les séances à venir de ce jour passent au nouveau jour de la même semaine. Aucune séance ajoutée ni retirée ; le passé et les semaines de course ne bougent pas.</p>
        ${libres.length ? `<form class="ligne-champs" data-form-jours>
          <div class="champ"><label for="de">Au lieu du</label><select id="de" name="de">${jours.map((j) => `<option value="${j}">${maj(JOURS[j])}</option>`).join('')}</select></div>
          <div class="champ"><label for="vers">Je préfère le</label><select id="vers" name="vers">${libres.map((j) => `<option value="${j}">${maj(JOURS[j])}</option>`).join('')}</select></div>
          <button class="btn contour" type="submit">Voir l’aperçu</button></form>` : '<p class="petit">Tu t’entraînes déjà tous les jours de la semaine.</p>'}
      </section>

      ${coaching ? `<section class="bloc pile" aria-labelledby="t-partage"><div class="bloc-titre"><h2 id="t-partage">Partager mon suivi avec ${esc(coachNom)}</h2></div>
        <label class="interrupteur"><span>${esc(coachNom)} voit mon assiduité, mon effort ressenti, mes allures par type de séance et mes dix dernières séances</span><input type="checkbox" data-action="partage" ${etat.moi.profil?.suiviCoach ? 'checked' : ''}></label>
        <p class="tres-petit doux">Désactivé par défaut. Tu peux l’arrêter à tout moment : l’accès est coupé aussitôt. ${esc(coachNom)} ne voit ni tes tracés ni tes photos par ce partage.</p></section>` : ''}

      <p class="tres-petit doux">${esc(MENTION_SUIVI)} Les sorties importées de Strava et les doublons possibles ne comptent pas.</p>
    </div>`,
    apres(r) {
      marquerLues(dernieresNotes);
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-action]');
        if (!b || b.tagName === 'INPUT') return;
        if (b.dataset.action === 'jours') apercuJours(Number(b.dataset.de), Number(b.dataset.vers), b);
        if (b.dataset.action === 'allures') apercuAllures(b.dataset.activite, b);
      });
      r.querySelector('[data-form-jours]')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        apercuJours(Number(f.get('de')), Number(f.get('vers')), e.target.querySelector('[type=submit]'));
      });
      r.querySelector('[data-action=partage-forme]')?.addEventListener('change', async (e) => {
        const actif = e.target.checked;
        e.target.disabled = true;
        try {
          const res = await api('/api/profil', { methode: 'PUT', corps: { profil: { formeCoach: actif } } });
          etat.moi.profil = res.profil;
          toast(actif ? `${coachNom} voit tes points de forme.` : `${coachNom} ne voit plus tes points de forme.`);
        } catch (err) { e.target.checked = !actif; toast(err.message, 'erreur'); } finally { e.target.disabled = false; }
      });
      r.querySelector('[data-action=partage]')?.addEventListener('change', async (e) => {
        const actif = e.target.checked;
        e.target.disabled = true;
        try {
          const res = await api('/api/profil', { methode: 'PUT', corps: { profil: { suiviCoach: actif } } });
          etat.moi.profil = res.profil;
          toast(actif ? `Suivi partagé avec ${coachNom}.` : `Partage arrêté : ${coachNom} n’a plus accès à ton suivi.`);
        } catch (err) { e.target.checked = !actif; toast(err.message, 'erreur'); } finally { e.target.disabled = false; }
      });
    },
  };

  async function apercuJours(de, vers, bouton) {
    bouton.disabled = true;
    let ap;
    try { ap = await api('/api/plan/jours/apercu', { methode: 'POST', corps: { de, vers } }); } catch (err) { toast(err.message, 'erreur'); bouton.disabled = false; return; }
    bouton.disabled = false;
    const cle = nouvelleCle('jours'); // une clé par aperçu : un double clic n'applique qu'une fois
    const liste = ap.changements.slice(0, 6).map((c) => `<li>${esc(c.libelle)} · ${jourMois(c.ancienne)} → <strong>${jourMois(c.date)}</strong></li>`).join('');
    const v = await dialogue(`<h2>Du ${esc(JOURS[de])} au ${esc(JOURS[vers])}</h2>
      <p class="petit">${ap.changements.length ? `${ap.changements.length} séance${ap.changements.length > 1 ? 's' : ''} à venir passe${ap.changements.length > 1 ? 'nt' : ''} au ${esc(JOURS[vers])} :` : 'Aucune séance à venir ne bouge ; ton jour d’entraînement change pour la suite.'}</p>
      ${liste ? `<ul class="petit" style="margin:6px 0 6px 18px">${liste}${ap.changements.length > 6 ? `<li>et ${ap.changements.length - 6} autres</li>` : ''}</ul>` : ''}
      ${ap.alertes.map((a) => `<p class="message alerte petit">${esc(a)}</p>`).join('')}
      <p class="tres-petit doux">Aucune séance ajoutée ni retirée. Le changement est noté dans l’historique des versions de ton plan.</p>
      <div class="boutons"><button class="btn" data-valeur="ok">Confirmer</button><button class="btn contour" data-valeur="">Annuler</button></div>`);
    if (v !== 'ok') return;
    try {
      await api('/api/plan/jours', { methode: 'POST', corps: { de, vers, versionAttendue: ap.version, cle } });
      await chargerPlan({ forcer: true });
      toast(`Ton jour d’entraînement est maintenant le ${JOURS[vers]}.`);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } catch (err) { toast(err.message, 'erreur'); }
  }

  async function apercuAllures(activiteId, bouton) {
    bouton.disabled = true;
    let ap;
    try { ap = await api('/api/plan/allures/apercu', { methode: 'POST', corps: { activiteId } }); } catch (err) { toast(err.message, 'erreur'); bouton.disabled = false; return; }
    bouton.disabled = false;
    const cle = nouvelleCle('allures');
    const ev = ap.evaluation;
    const v = await dialogue(`<h2>Nouveaux repères d’allure</h2>
      <p class="petit">À partir de : <strong>${esc(ap.performance.libelle)} en ${F.duree(ap.performance.tempsS * 1000)}</strong> (${F.jourIso(ap.performance.jour)}).</p>
      <div class="defile-x">${tableauZones(ap.ancienne, ap.forme, u)}</div>
      ${ap.performance.inhabituel ? '<p class="message alerte petit">Écart inhabituel avec tes repères actuels : confirme seulement si cette sortie a bien été courue en entier.</p>' : ''}
      ${ev ? `<p class="petit"><strong>Ton objectif :</strong> ${esc(ev.message)}</p>` : ''}
      <p class="tres-petit doux">Estimation calculée par RUNAX à partir d’un meilleur effort mesuré par GPS, non validée par un coach. Une allure n’est confirmée que si ${esc(coachNom)} la valide.</p>
      ${ap.soumis ? `<p class="message petit">Tu es suivi par ${esc(coachNom)} : cette mise à jour lui est envoyée, rien ne change avant sa validation.</p>` : ''}
      <div class="boutons"><button class="btn" data-valeur="ok">${ap.soumis ? `Envoyer à ${esc(coachNom)}` : 'Mettre à jour mes repères'}</button><button class="btn contour" data-valeur="">Annuler</button></div>`);
    if (v !== 'ok') return;
    try {
      const res = await api('/api/plan/allures', { methode: 'POST', corps: { activiteId, versionAttendue: ap.version, cle } });
      await chargerPlan({ forcer: true });
      toast(res.enAttente ? `Envoyé à ${coachNom} pour validation.` : 'Repères d’allure mis à jour.');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } catch (err) { toast(err.message, 'erreur'); }
  }
}
