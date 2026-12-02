// Administration (comptes RUNAX_ADMINS) : sorties et événements, défis, modération.

import { api } from '../api.mjs';
import { etat } from '../etat.mjs';
import { entete, esc, toast, erreurBloc } from '../ui.mjs';
import { SPORTS } from '../../../shared/sports.mjs';
import { aujourdhui } from '../etat.mjs';
import * as F from '../../../shared/format.mjs';

export default async function vue() {
  if (etat.moi.role !== 'admin') return { redirection: '#/vous' };
  let signalements = [];
  let erreurSig = null;
  try { signalements = await api('/api/admin/signalements'); } catch (e) { erreurSig = e; }
  const dossiers = await api('/api/admin/dossiers').catch(() => []);
  const voirTest = new URLSearchParams(location.hash.split('?')[1] || '').get('test') === '1';
  const t = await api(`/api/admin/tableau${voirTest ? '?test=1' : ''}`).catch(() => null);
  const tuile = (v, l) => `<div class="stat"><div class="l">${l}</div><div class="v">${v}</div></div>`;
  const tableau = t ? `<section class="bloc pile"><div class="bloc-titre"><h2>Tableau de bord${voirTest ? ' · comptes de test' : ''}</h2><a href="#/admin${voirTest ? '' : '?test=1'}">${voirTest ? 'Comptes réels' : 'Comptes de test'}</a></div>
      <div class="stats vives">${tuile(t.membres.total, 'Membres')}${tuile(t.membres.nouveaux7j, 'Nouveaux (7 j)')}${tuile(t.membres.actifs7j, 'Actifs (7 j)')}</div>
      <div class="stats vives">${tuile(t.sorties.semaine, 'Sorties (7 j)')}${tuile(F.distance(t.sorties.distanceSemaineM), 'Distance (7 j)')}${tuile(t.sorties.publiees7j, 'Publiées (7 j)')}</div>
      <div class="stats vives">${tuile(t.coaching.actifs, 'Suivis actifs')}${tuile(t.coaching.payes, 'Dont payés')}${tuile(t.coaching.demandesEnAttente, 'Demandes au coach')}</div>
      <ul class="petit" style="margin-left:18px">
        <li>${t.membres.actifs30j} membre(s) actif(s) sur 30 jours · ${t.sorties.mois} sortie(s), ${F.distance(t.sorties.distanceMoisM)}</li>
        <li>${t.plans.actifs} plan(s) actif(s) · ${t.membres.courrielConfirme} courriel(s) confirmé(s) · ${t.membres.profilPublic} profil(s) public(s)</li>
        <li>Club RUNAX : ${t.club.membres} membre(s), <strong>${t.club.demandes} demande(s) à traiter</strong></li>
        <li>${t.communaute.evenementsAVenir} événement(s) à venir · ${t.communaute.segmentsPartages} segment(s) partagé(s) · ${t.communaute.notificationsTelephone} membre(s) avec notifications</li>
        ${t.coaching.sansCoach ? `<li><strong>${t.coaching.sansCoach} suivi(s) payé(s) sans coach assigné</strong> : à assigner ci-dessous.</li>` : ''}
        ${t.communaute.signalementsOuverts ? `<li><strong>${t.communaute.signalementsOuverts} signalement(s) à traiter</strong></li>` : ''}
      </ul><p class="tres-petit doux">Chiffres agrégés, sans donnée personnelle. Mis à jour à l’ouverture de la page.</p></section>` : '';
  return {
    html: `${entete('Administration', { retour: '#/vous' })}<div class="contenu">
      ${tableau}
      <p class="message petit">Tout ce qui est publié ici est visible par les membres. N’annonce que des sorties et défis réellement organisés.</p>
      <form class="bloc pile" data-evt novalidate><h3>Nouvelle sortie ou événement</h3>
        <div class="choix deux"><label class="option"><input type="radio" name="type" value="sortie" checked><span class="t">Sortie de groupe</span></label><label class="option"><input type="radio" name="type" value="evenement"><span class="t">Événement</span></label></div>
        <div class="champ"><label for="et">Titre</label><input id="et" name="titre" type="text" maxlength="80" required></div>
        <div class="champ"><label for="ed">Date et heure</label><input id="ed" name="debut" type="datetime-local" required></div>
        <div class="champ"><label for="el">Lieu de rendez-vous</label><input id="el" name="lieu" type="text" maxlength="120" required></div>
        <div class="grille-2"><div class="champ"><label for="ek">Distance (km)</label><input id="ek" name="distanceKm" type="number" min="0" step="0.1"></div>
          <div class="champ"><label for="ep">Places (vide = sans limite)</label><input id="ep" name="places" type="number" min="1"></div></div>
        <div class="champ"><label for="en">Niveau</label><input id="en" name="niveau" type="text" maxlength="60" placeholder="Tous niveaux, allure de conversation…"></div>
        <div class="champ"><label for="ex">Description</label><textarea id="ex" name="description" maxlength="1000"></textarea></div>
        <label class="interrupteur"><span>Inscription réservée aux membres du Club</span><input type="checkbox" name="reserveClub"></label>
        <div class="champ"><label for="eph">Photo de couverture (facultatif)</label><input id="eph" name="photo" type="file" accept="image/*"><p class="aide">Une photo dont RUNAX détient les droits. Réduite à 1600 px, métadonnées retirées.</p></div>
        <button class="btn" type="submit">Publier</button></form>
      <form class="bloc pile" data-defi novalidate><h3>Nouveau défi</h3>
        <div class="champ"><label for="dt">Titre</label><input id="dt" name="titre" type="text" maxlength="80"></div>
        <div class="champ"><label for="dx">Description</label><textarea id="dx" name="description" maxlength="600"></textarea></div>
        <div class="grille-2"><div class="champ"><label for="dm">Mode</label><select id="dm" name="mode"><option value="individuel">Individuel</option><option value="collectif">Collectif</option></select></div>
          <div class="champ"><label for="dz">Mesure</label><select id="dz" name="mesure"><option value="distance">Distance (km)</option><option value="duree">Durée (h)</option><option value="sorties">Nombre de sorties</option></select></div></div>
        <div class="champ"><label for="dc">Objectif</label><input id="dc" name="cible" type="number" min="1" step="0.1"></div>
        <div class="grille-2"><div class="champ"><label for="d1">Début</label><input id="d1" name="debut" type="date" value="${aujourdhui()}"></div><div class="champ"><label for="d2">Fin</label><input id="d2" name="fin" type="date"></div></div>
        <fieldset class="champ" style="border:0"><legend class="label">Sports comptés</legend><div class="puces">${SPORTS.map((s) => `<label class="puce"><input type="checkbox" name="sports" value="${s.id}" ${['course', 'trail'].includes(s.id) ? 'checked' : ''}>${s.libelle}</label>`).join('')}</div></fieldset>
        <button class="btn" type="submit">Publier le défi</button></form>
      <section class="bloc"><h3>Signalements</h3>${erreurSig ? erreurBloc(erreurSig, false) : signalements.length ? signalements.map((s) => `<div class="pile" style="padding:8px 0;border-bottom:1px solid var(--filet)">
          <span class="petit"><strong>${s.type === 'activite' ? 'Sortie' : 'Commentaire'}</strong> de ${esc(s.auteur?.nom || '?')} · ${F.dateCourte(s.creeLe)}</span>
          <span class="petit">« ${esc(s.contenu)} »</span><span class="doux petit">Motif : ${esc(s.motif)}</span>
          <div class="ligne"><button class="btn petit danger" data-sig="${s.id}" data-act="retirer">${s.type === 'activite' ? 'Rendre privée' : 'Supprimer'}</button><button class="btn petit contour" data-sig="${s.id}" data-act="ignorer">Ignorer</button></div></div>`).join('') : '<p class="doux petit">Aucun signalement en attente.</p>'}</section>
      <a class="btn secondaire" href="#/club/club">Demandes d’adhésion au Club</a>
      <section class="bloc pile"><h3>Dossiers de coaching</h3>
        <p class="petit doux">Mode test : le paiement n’est pas branché. Activer un dossier ouvre le suivi d’un athlète par un coach déclaré (RUNAX_COACHS) ; terminer le suivi retire l’accès du coach, sans toucher au plan ni à l’historique de l’athlète.</p>
        ${dossiers.length ? `<ul class="pile petit">${dossiers.map((d) => `<li class="ligne espace"><span><strong>${esc(d.athlete.nom)}</strong>${d.athlete.test ? ' <span class="etiquette test">Test</span>' : ''} · ${d.coach ? esc(d.coach.nom) : 'sans coach'} · ${esc(d.formule || 'formule à confirmer')}</span><span class="etiquette ${d.statut === 'actif' ? 'ok' : 'info'}">${d.statut === 'actif' ? 'Actif' : 'Terminé'} · ${esc(d.source)}</span></li>`).join('')}</ul>` : '<p class="petit doux">Aucun dossier.</p>'}
        <form class="pile" data-dossier novalidate><div class="champ"><label for="dos-athlete">Courriel de l’athlète</label><input id="dos-athlete" name="athlete" type="email" required></div>
          <div class="champ"><label for="dos-coach">Courriel du coach</label><input id="dos-coach" name="coach" type="email"></div>
          <div class="champ"><label for="dos-formule">Formule</label><select id="dos-formule" name="formule"><option value="formule1">Coaching · formule 1 (109 $ CA / mois)</option><option value="formule2">Coaching · formule 2 (199 $ CA / mois)</option></select></div>
          <div class="boutons"><button class="btn" type="submit" name="statut" value="actif">Activer (mode test)</button><button class="btn contour" type="submit" name="statut" value="termine">Terminer le suivi</button></div></form></section>
    </div>`,
    apres(r) {
      r.querySelector('[data-dossier]').addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        try {
          await api('/api/admin/dossiers', { methode: 'POST', corps: { athlete: f.get('athlete'), coach: f.get('coach'), formule: f.get('formule'), statut: e.submitter?.value || 'actif' } });
          toast('Dossier mis à jour.'); window.dispatchEvent(new HashChangeEvent('hashchange'));
        } catch (err) { toast(err.message, 'erreur'); }
      });
      r.querySelector('[data-evt]').addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        const debut = new Date(f.get('debut')).getTime();
        try {
          const { id } = await api('/api/evenements', { methode: 'POST', corps: { type: f.get('type'), titre: f.get('titre'), debut, lieu: f.get('lieu'), distanceKm: f.get('distanceKm') || null, places: f.get('places') || null, niveau: f.get('niveau'), description: f.get('description'), reserveClub: f.get('reserveClub') === 'on' } });
          const fichier = f.get('photo');
          if (fichier && fichier.size) {
            const { preparerPhoto } = await import('../photo.mjs');
            await api(`/api/evenements/${id}/photo`, { methode: 'PUT', brut: await preparerPhoto(fichier), type: 'image/jpeg' });
          }
          toast('Publié.'); location.hash = '#/club/evenements';
        } catch (err) { toast(err.message, 'erreur'); }
      });
      r.querySelector('[data-defi]').addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        try {
          await api('/api/defis', { methode: 'POST', corps: { titre: f.get('titre'), description: f.get('description'), mode: f.get('mode'), mesure: f.get('mesure'), cible: Number(f.get('cible')), debut: f.get('debut'), fin: f.get('fin'), sports: f.getAll('sports') } });
          toast('Défi publié.'); location.hash = '#/club/defis';
        } catch (err) { toast(err.message, 'erreur'); }
      });
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sig]');
        if (!b) return;
        try { await api(`/api/admin/signalements/${b.dataset.sig}`, { methode: 'POST', corps: { action: b.dataset.act } }); toast('Traité.'); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
