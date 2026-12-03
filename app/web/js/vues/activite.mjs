// Détail d'une sortie : carte, mesures, tours, album, état de publication, réactions et commentaires.

import { api, urlApi } from '../api.mjs';
import { etat, unites, chargerActivites, chargerPlan, urlPhotoMembre } from '../etat.mjs';
import { toutesSeances } from '../../../shared/plan.mjs';
import { typeSeance } from '../../../shared/seances.mjs';
import { entete, icone, toast, confirmer, dialogue, esc, avatar, erreurBloc, chargement } from '../ui.mjs';
import { creerCarte } from '../carte.mjs';
import { distanceM } from '../../../shared/geo.mjs';
import { preparerPhoto } from '../photo.mjs';
import * as stock from '../stockage.mjs';
import { retirerDeFile, envoyerFile } from '../sync.mjs';
import { resumer, LIBELLES_EFFORTS } from '../../../shared/track.mjs';
import { sport as sportDe } from '../../../shared/sports.mjs';
import * as F from '../../../shared/format.mjs';
import { champEffort, brancherEffort, lireEffort, couleurEffort } from '../effort.mjs';
import { libelleEffort } from '../../../shared/charge.mjs';
import { blocFractions } from '../fractions-bloc.mjs';
import { chargerNotesCoach, blocNotesSeance, notesDeSeance, marquerLues } from '../notes-coach.mjs';

export const VISIB = { prive: 'Privée', abonnes: 'Abonnés', club: 'Club RUNAX', membres: 'Tous les membres RUNAX' };
export const MAX_MEDIAS = 6;

async function charger(id) {
  const enFile = await stock.lire('file', id).catch(() => null);
  if (enFile && enFile.utilisateurId === etat.moi.id && !enFile.sortieEnvoyee) {
    const c = enFile.corps;
    return {
      id, titre: c.titre, sport: c.trace.sport, debut: c.trace.debut, jour: c.jour, visibilite: 'prive', masquage: 200,
      legende: c.legende, photosLocales: [...(enFile.photos || []), ...(enFile.photo ? [enFile.photo] : [])], medias: [], source: c.source, proprietaire: true,
      auteur: { ...etat.moi, initiale: etat.moi.nom[0] }, resume: resumer({ ...c.trace, candidats: [] }), trace: c.trace, enAttente: true, erreurEnvoi: enFile.erreur,
    };
  }
  return api(`/api/activites/${id}`);
}

export const urlMedia = (id) => urlApi(`/api/medias/${id}`);

export default async function vue({ id }) {
  let a;
  try { a = await charger(id); } catch (e) {
    return { html: `${entete('Sortie', { retour: '#/historique' })}<div class="contenu">${erreurBloc(e)}</div>` };
  }
  let carte = null;
  const r = a.resume;
  const sp = sportDe(a.sport);
  const u = unites();
  const photos = a.photosLocales ? a.photosLocales.map((b) => URL.createObjectURL(b)) : (a.medias || []).map(urlMedia);
  const valeurAllure = (s) => (sp?.mesure === 'vitesse' ? F.vitesse(s, u) : F.allure(s, u));
  const efforts = Object.entries(r.efforts || {});
  const retour = a.proprietaire ? '#/historique' : '#/club';
  const publiee = a.visibilite !== 'prive';

  const blocPublication = !a.proprietaire ? '' : a.enAttente
    ? '<p class="message alerte petit">Sortie gardée sur cet appareil : elle sera envoyée à ton compte dès que le serveur sera joignable. Tu pourras ensuite la publier.</p>'
    : publiee
      ? `<section class="bloc"><div class="ligne espace"><h3>${icone('globe')} Publiée</h3><span class="etiquette ok">${esc(VISIB[a.visibilite])}</span></div>
          <p class="petit doux">Dans le fil depuis le ${F.dateHeure(a.publieLe)}. ${a.carteVisible ? `Carte visible, début et fin masqués (${a.masquage ? `${a.masquage} m` : 'aucun masquage'}).` : 'Carte non affichée.'}</p>
          <div class="boutons cote"><a class="btn secondaire" href="#/publier/${a.id}">Modifier</a><button class="btn danger" data-action="depublier">Retirer du fil</button></div></section>`
      : `<section class="bloc"><div class="ligne espace"><h3>${icone('verrou')} Privée</h3><span class="etiquette">Toi seul</span></div>
          ${a.source === 'strava' ? '<p class="petit doux">Personne d’autre ne voit cette sortie. Une sortie importée de Strava ne se publie pas dans RUNAX.</p>' : `<p class="petit doux">Personne d’autre ne voit cette sortie. La publier la montrera dans le fil, selon la visibilité que tu choisiras.</p>
          <a class="btn" href="#/publier/${a.id}">${icone('partager')} Publier dans le fil</a>`}</section>`;

  const SOURCES_LIB = { gps: 'GPS RUNAX', 'sans-gps': 'Chrono sans GPS', gpx: 'Fichier GPX (montre ou autre application)', fit: 'Fichier FIT (montre)', strava: 'Importée de Strava', sante: 'Importée d’Apple Santé ou Health Connect' };
  let planDuJour = [], planEntrainement = null;
  if (a.proprietaire && !a.enAttente) {
    planEntrainement = await chargerPlan().catch(() => null);
    planDuJour = planEntrainement ? toutesSeances(planEntrainement).filter((x) => x.date === a.jour) : [];
  }
  // Fractions d'une séance guidée : comparées au repère seulement pour l'auteur et une séance de son plan.
  const seanceLiee = a.proprietaire && a.seanceId && planEntrainement ? toutesSeances(planEntrainement).find((x) => x.id === a.seanceId) : null;
  const notesCoach = seanceLiee ? await chargerNotesCoach() : [];
  const blocCoach = seanceLiee ? blocNotesSeance(notesCoach, seanceLiee.id) : '';
  const fractions = a.proprietaire ? blocFractions(r, { plan: planEntrainement, seance: seanceLiee ? { ...seanceLiee, duPlan: true } : null, u, suspendu: !!etat.moi?.profil?.effortSuspendu }) : '';
  const html = `${entete(a.titre, { retour, bordure: true, actions: a.proprietaire && !a.enAttente ? `<button class="btn-icone" data-action="modifier" aria-label="Modifier">${icone('modifier')}</button>` : '' })}
  <div class="contenu">
    <a class="ligne" href="${a.proprietaire ? '#/vous' : `#/membre/${a.auteur.id}`}" style="text-decoration:none;color:inherit">${avatar(a.auteur, '', urlPhotoMembre(a.auteur))}<div class="flex1"><strong>${esc(a.auteur?.nom)}</strong>${a.auteur?.test ? ' <span class="etiquette test">Compte de test</span>' : ''}
      <div class="doux petit">${esc(sp?.libelle || a.sport)} · ${F.dateHeure(a.debut)}</div></div></a>
    <div class="puces">
      ${a.proprietaire ? (a.enAttente ? `<span class="etiquette ${a.erreurEnvoi ? 'erreur' : 'alerte'}">${a.erreurEnvoi ? 'À vérifier' : 'Sur cet appareil · en attente d’envoi'}</span>` : a.aVerifier ? '<span class="etiquette erreur">À vérifier</span>' : '<span class="etiquette ok">Synchronisée</span>') : ''}
      ${r.complet ? '' : '<span class="etiquette alerte">Incomplète</span>'}
      ${a.source === 'gps' && a.proprietaire ? '<span class="etiquette">Source : GPS RUNAX</span>' : ''}
      ${a.source === 'gpx' ? '<span class="etiquette info">Importée d’un fichier GPX</span>' : ''}
      ${a.source === 'fit' ? '<span class="etiquette info">Importée d’une montre (fichier FIT)</span>' : ''}
      ${a.source === 'sans-gps' ? '<span class="etiquette">Sans GPS</span>' : ''}
      ${a.source === 'strava' ? '<span class="etiquette info">Importée de Strava · privée</span>' : ''}
      ${a.source === 'sante' ? `<span class="etiquette info">${esc(a.resume?.importeDe || 'Importée du téléphone')}</span>` : ''}
      ${a.masquee ? '<span class="etiquette info">Début et fin masqués</span>' : ''}
    </div>
    ${a.erreurEnvoi ? `<p class="message erreur">Le serveur a refusé cette sortie : ${esc(a.erreurEnvoi)}. Les mesures restent sur cet appareil.</p>` : ''}
    ${a.aVerifier && a.doublon ? `<section class="bloc pile" data-rapprochement><h2 class="section">Doublon possible</h2>
      <p class="petit">Cette sortie recouvre « ${esc(a.doublon.titre)} » (${esc(SOURCES_LIB[a.doublon.source] || a.doublon.source)}, ${F.dateHeure(a.doublon.debut)}${a.doublon.distanceM != null ? `, ${F.distance(a.doublon.distanceM, u)}` : ''}). Elle ne compte pas dans tes statistiques tant que tu n’as pas choisi.</p>
      <table class="tableau"><thead><tr><th></th><th>Celle-ci</th><th>L’autre</th></tr></thead><tbody>
        <tr><td>Source</td><td>${esc(SOURCES_LIB[a.source] || a.source)}</td><td>${esc(SOURCES_LIB[a.doublon.source] || a.doublon.source)}</td></tr>
        <tr><td>Distance</td><td>${r.distanceM != null ? F.distance(r.distanceM, u) : '—'}</td><td>${a.doublon.distanceM != null ? F.distance(a.doublon.distanceM, u) : '—'}</td></tr>
        <tr><td>Temps</td><td>${F.duree(r.dureeMs)}</td><td>${F.duree(a.doublon.dureeMs)}</td></tr></tbody></table>
      <div class="boutons"><button class="btn petit" data-rapprocher="garder_celle_ci">Garder celle-ci</button><button class="btn contour petit" data-rapprocher="garder_autre">Garder l’autre</button><button class="btn contour petit" data-rapprocher="distinctes">Ce sont deux sorties</button></div></section>` : ''}
    ${a.series?.length ? `<section class="bloc"><h2 class="section">Séries</h2><table class="tableau"><thead><tr><th>Exercice</th><th>Rép.</th><th>Charge</th></tr></thead><tbody>${a.series.map((x) => `<tr><td>${esc(x.exercice)}</td><td>${x.repetitions}</td><td>${x.chargeKg != null ? `${String(x.chargeKg).replace('.', ',')} kg` : '—'}</td></tr>`).join('')}</tbody></table></section>` : ''}
    ${a.proprietaire && !a.enAttente && planDuJour.length ? `<section class="bloc pile"><h2 class="section">Plan</h2>
      <label class="champ"><span class="label">Séance rattachée</span><select data-rattacher><option value="">Aucune</option>${planDuJour.map((x) => `<option value="${esc(x.id)}" ${a.seanceId === x.id ? 'selected' : ''}>${esc(x.libelle || typeSeance(x.type)?.libelle || x.type)}${x.type === 'competition' ? ' (course)' : ''}</option>`).join('')}</select></label>
      <p class="tres-petit doux">Une course n’est « réalisée » qu’une fois rattachée ou son résultat confirmé.</p></section>` : ''}
    ${photos.length ? `<div class="galerie ${photos.length > 1 ? 'grande' : ''}" style="${photos.length === 1 ? 'grid-auto-columns:100%' : ''}">${photos.map((p, i) => `<figure><img src="${p}" alt="Photo ${i + 1} de la sortie" loading="lazy">${a.proprietaire && !a.enAttente ? `<button class="btn-icone" data-retirer-media="${a.medias[i]}" aria-label="Retirer la photo ${i + 1}">${icone('fermer')}</button>` : ''}</figure>`).join('')}</div>` : ''}
    ${a.legende ? `<p>${esc(a.legende)}</p>` : ''}
    ${a.trace.segments?.some((s) => s.length) ? '<div data-carte class="carte haute"></div>' : a.carteMasquee ? '<p class="message petit">L’auteur a choisi de ne pas afficher la carte.</p>' : a.source === 'strava' ? '<p class="petit doux">Résumé importé de Strava (sans tracé). Cette sortie reste privée et ne compte ni pour ton plan, ni pour l’assistant IA, ni pour les défis.</p>' : sp?.gps && a.source !== 'sans-gps' ? '<p class="message">Aucun point GPS visible pour cette sortie.</p>' : ''}
    <div class="mesures">
      ${r.distanceM != null ? `<div class="stat"><div class="l">Distance</div><div class="v">${F.distanceValeur(r.distanceM, u)}<small>${F.uniteDistance(u)}</small></div></div>
      <div class="stat"><div class="l">${sp?.mesure === 'vitesse' ? 'Vitesse moyenne' : 'Allure moyenne'}</div><div class="v">${valeurAllure(r.allureSecKm)}</div></div>` : ''}
      <div class="stat"><div class="l">Temps en mouvement</div><div class="v">${F.duree(r.dureeMs)}</div></div>
      <div class="stat"><div class="l">Temps écoulé</div><div class="v">${F.duree(r.ecouleMs)}</div></div>
    </div>
    ${!r.complet ? `<div class="message alerte"><strong>Sortie incomplète</strong> : comptée dans le volume, pas dans les records.<ul style="margin:6px 0 0 18px">${r.raisons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    ${a.proprietaire && r.gps ? `<p class="tres-petit doux">Sources : distance et tracé mesurés par le GPS de l’appareil (${r.nbPoints} positions) ; temps mesuré par l’application. ${r.lacunes.nb ? `${r.lacunes.nb} perte(s) de signal non comptées (${Math.round(r.lacunes.dureeMs / 1000)} s).` : ''} Aucune fréquence cardiaque ni cadence : RUNAX ne les enregistre pas.</p>` : ''}
    ${blocPublication}
    ${!a.enAttente && r.gps ? '<section class="bloc pile" data-troncons hidden></section>' : ''}
    ${blocCoach}
    ${fractions}
    ${r.tours.length ? `<section class="bloc"><h2 class="section">Tours</h2><ul class="liste">${r.tours.map((t) => `<li class="ligne espace" style="padding:8px 0"><span>${t.fin ? 'Fin' : `Tour ${t.n}`}</span><span>${F.duree(t.dureeMs)}</span><span class="doux">${t.distanceM != null ? F.distance(t.distanceM, u) : ''}</span><span class="doux">${t.allureSecKm ? valeurAllure(t.allureSecKm) : ''}</span></li>`).join('')}</ul></section>` : ''}
    ${r.kilometres?.length ? `<section class="bloc"><h2 class="section">Par kilomètre</h2><ul class="liste">${r.kilometres.map((k) => `<li class="ligne espace" style="padding:8px 0"><span>${k.partiel ? `${F.distance(k.distanceM)} (partiel)` : `Km ${k.n}`}</span><span>${F.duree(k.dureeMs)}</span><span class="doux">${F.allure(k.dureeMs / 1000 / (k.distanceM / 1000))}</span></li>`).join('')}</ul></section>` : ''}
    ${efforts.length ? `<section class="bloc"><h2 class="section">Meilleurs efforts de la sortie</h2><div class="grille-2">${efforts.map(([d, ms]) => `<div class="record"><span class="d">${LIBELLES_EFFORTS[d]}</span><span class="v">${F.duree(ms)}</span></div>`).join('')}</div>
      ${r.complet ? '' : '<p class="tres-petit doux">Sortie incomplète : ces temps n’entrent pas dans tes records.</p>'}</section>` : ''}
    ${a.proprietaire ? `<section class="bloc">
      <h2 class="section">Gérer</h2>
      <ul class="liste">
        ${!a.enAttente ? `<li><button class="element lien-btn" style="width:100%;color:inherit" data-action="effort"><span class="ico">${icone('coeur')}</span><span class="flex1">${a.effort
          ? `Effort ressenti : <span class="effort-note" style="--c:${couleurEffort(a.effort)}">${a.effort}/10</span> <span class="doux petit">${esc(libelleEffort(a.effort))}</span>`
          : 'Noter l’effort ressenti<br><span class="doux petit">Pour suivre ta charge d’entraînement</span>'}</span>${icone('chevron')}</button></li>` : ''}
        ${!a.enAttente && sportDe(a.sport)?.gps ? `<li><button class="element lien-btn" style="width:100%;color:inherit" data-action="materiel"><span class="ico">${icone('courir')}</span><span class="flex1">${a.materiel ? `Matériel : <strong>${esc(a.materiel.nom)}</strong>` : 'Associer des chaussures'}<br><span class="doux petit">Compte les kilomètres de ta paire</span></span>${icone('chevron', 'chevron')}</button></li>` : ''}
        ${!a.enAttente && (a.medias?.length || 0) < MAX_MEDIAS ? `<li><label class="element"><span class="ico">${icone('photo')}</span><span class="flex1">Ajouter des photos <span class="doux petit">(${a.medias.length}/${MAX_MEDIAS})</span></span><input type="file" accept="image/*" multiple class="sr" data-photo></label></li>` : ''}
        ${!a.enAttente && r.gps ? `<li><a class="element" href="${urlApi(`/api/activites/${a.id}/gpx`)}" download><span class="ico">${icone('telecharger')}</span><span class="flex1">Exporter en GPX (tracé complet)</span></a></li>
        <li><button class="element lien-btn" style="width:100%;color:inherit" data-action="parcours"><span class="ico">${icone('route')}</span><span class="flex1">Enregistrer comme parcours</span></button></li>
        ${['gps', 'gpx', 'fit'].includes(a.source) ? `<li><button class="element lien-btn" style="width:100%;color:inherit" data-action="creer-segment"><span class="ico">${icone('drapeau')}</span><span class="flex1">Créer un segment</span></button></li>` : ''}` : ''}
        ${!a.enAttente ? `<li><button class="element lien-btn" style="width:100%;color:inherit" data-action="partager"><span class="ico">${icone('partager')}</span><span class="flex1">Partager une image de la sortie<br><span class="doux petit">Pour Instagram, Messenger… sans carte, début et fin masqués</span></span></button></li>` : ''}
        ${a.enAttente ? `<li><button class="element lien-btn" style="width:100%;color:inherit" data-action="envoyer"><span class="ico">${icone('partager')}</span><span class="flex1">Réessayer l’envoi</span></button></li>` : ''}
        <li><button class="element lien-btn" style="width:100%;color:var(--danger)" data-action="supprimer"><span class="ico">${icone('poubelle')}</span><span class="flex1">Supprimer la sortie</span></button></li>
      </ul></section>` : ''}
    ${!a.enAttente && (publiee || !a.proprietaire) ? `<section class="bloc" data-social>${chargement()}</section>` : ''}
    ${!a.proprietaire ? '<button class="lien-btn" data-action="signaler">Signaler cette publication</button>' : ''}
  </div>`;

  async function chargerSocial(racine) {
    const zone = racine.querySelector('[data-social]');
    if (!zone) return;
    try {
      const [com, bravos] = await Promise.all([api(`/api/activites/${a.id}/commentaires`), api(`/api/activites/${a.id}/bravos`)]);
      const aBravo = bravos.some((b) => b.id === etat.moi.id);
      const racines = com.filter((c) => !c.parentId);
      const rendreCom = (c) => `<div class="commentaire"><a href="#/membre/${c.auteur.id}">${avatar(c.auteur, '', urlPhotoMembre(c.auteur))}</a><div class="corps">
          <div class="ligne espace"><a class="petit" href="#/membre/${c.auteur.id}" style="color:inherit;text-decoration:none"><strong>${esc(c.auteur.nom)}</strong>${c.auteur.test ? ' <span class="etiquette test">Test</span>' : ''}</a><span class="tres-petit doux">${F.dateCourte(c.creeLe)} ${F.heure(c.creeLe)}</span></div>
          <p>${esc(c.texte)}</p>
          <div class="ligne">${!c.parentId ? `<button class="lien-btn petit" data-repondre="${c.id}">Répondre</button>` : ''}${c.peutSupprimer ? `<button class="lien-btn petit" data-suppr-com="${c.id}">Supprimer</button>` : ''}${c.auteur.id !== etat.moi.id ? `<button class="lien-btn petit" data-signaler-com="${c.id}">Signaler</button>` : ''}</div></div></div>`;
      zone.innerHTML = `<div class="ligne espace"><h2 class="section">Réactions et commentaires</h2>
          ${!a.proprietaire ? `<button class="btn petit ${aBravo ? '' : 'secondaire'}" data-action="bravo" aria-pressed="${aBravo}">${icone('bravo')} Bravo</button>` : ''}</div>
        <p class="petit doux">${bravos.length ? `${bravos.length} bravo${bravos.length > 1 ? 's' : ''} : ${bravos.slice(0, 5).map((b) => esc(b.nom)).join(', ')}${bravos.length > 5 ? '…' : ''}` : 'Aucune réaction pour l’instant.'}</p>
        <div>${racines.length ? racines.map((c) => `${rendreCom(c)}<div class="reponses">${com.filter((x) => x.parentId === c.id).map(rendreCom).join('')}</div>`).join('') : '<p class="doux petit">Aucun commentaire.</p>'}</div>
        <form class="pile" data-commenter><input type="hidden" name="parentId"><p class="petit doux" data-reponse-a hidden></p>
          <div class="champ"><label class="sr" for="com">Commentaire</label><textarea id="com" name="texte" maxlength="1000" placeholder="Écrire un commentaire" style="min-height:64px"></textarea></div>
          <button class="btn secondaire" type="submit">Publier le commentaire</button></form>
        <p class="tres-petit doux">Les commentaires sont visibles par les personnes qui voient cette sortie.</p>`;
    } catch (e) { zone.innerHTML = erreurBloc(e, false); }
  }

  async function signaler(type, cible) {
    const motif = await dialogue(`<h2>Signaler</h2><form class="pile"><div class="champ"><label for="motif">Raison</label><textarea id="motif" maxlength="300" required></textarea></div>
      <button class="btn" type="button" data-envoyer>Envoyer à l’équipe RUNAX</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
    { monter: (d, fermer) => d.querySelector('[data-envoyer]').addEventListener('click', () => fermer(d.querySelector('#motif').value.trim())) });
    if (!motif) return;
    await api('/api/signalements', { methode: 'POST', corps: { type, id: cible, motif } });
    toast('Merci, le signalement a été transmis à l’équipe RUNAX.');
  }
  const recharger = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
  /** Effort ressenti (1 à 10) : auto-évaluation privée, modifiable ou retirée à tout moment. */
  async function noterEffort() {
    const v = await dialogue(`<h2>Effort ressenti</h2><p class="petit doux">Comment as-tu ressenti cette sortie dans son ensemble ? Ta note reste privée.</p>
      <form class="pile" data-effort>${champEffort(a.effort, { legende: 'Ta note' })}
        <button class="btn" type="button" data-ok>Enregistrer</button>
        ${a.effort ? '<button class="btn contour" type="button" data-valeur="retirer">Retirer la note</button>' : ''}
        <button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
    { monter: (d, fermer) => { brancherEffort(d); d.querySelector('[data-ok]').addEventListener('click', () => fermer(String(lireEffort(d.querySelector('[data-effort]')) || ''))); } });
    if (!v) return;
    await api(`/api/activites/${a.id}`, { methode: 'PATCH', corps: { effort: v === 'retirer' ? null : Number(v) } });
    toast(v === 'retirer' ? 'Note retirée.' : 'Effort ressenti noté.');
    await chargerActivites({ forcer: true }).catch(() => {});
    recharger();
  }
  /** Chaussures de la sortie : une paire en service, celle déjà associée, ou aucune. */
  async function choisirMateriel() {
    const { materiel } = await api('/api/materiel');
    const choix = materiel.filter((m) => !m.retire || m.id === a.materiel?.id);
    const v = await dialogue(`<h2>Matériel de la sortie</h2>
      ${choix.length ? '' : '<p class="petit doux">Tu n’as pas encore de matériel. Ajoute ta paire dans Vous › Matériel.</p>'}
      <div class="choix" role="group" aria-label="Matériel">${choix.map((m) => `<button class="option" data-valeur="${m.id}" aria-pressed="${m.id === a.materiel?.id}"><span><span class="t">${esc(m.nom)}</span><br><span class="d">${F.distance(m.distanceM, unites())}${m.retire ? ' · retiré' : ''}</span></span></button>`).join('')}
        <button class="option" data-valeur="aucun" aria-pressed="${!a.materiel}"><span class="t">Aucun</span></button></div>
      <div class="boutons" style="margin-top:12px"><a class="btn contour" href="#/materiel" data-valeur="gerer">Gérer mon matériel</a></div>`);
    if (!v || v === 'gerer') return;
    await api(`/api/activites/${a.id}`, { methode: 'PATCH', corps: { materielId: v === 'aucun' ? null : v } });
    toast('Matériel de la sortie mis à jour.');
    recharger();
  }

  // Segments parcourus pendant cette sortie (les siens et ceux partagés).
  async function chargerTroncons(racine) {
    const zone = racine.querySelector('[data-troncons]');
    if (!zone) return;
    const liste = await api(`/api/activites/${a.id}/troncons`).catch(() => []);
    if (!liste.length) return;
    zone.hidden = false;
    zone.innerHTML = `<h2 class="section">Segments</h2><ul class="liste">${liste.map((x) => `<li><a class="element" href="#/segment/${x.tronconId}"><span class="ico">${icone('drapeau')}</span>
      <span class="flex1"><strong>${esc(x.nom)}</strong><br><span class="doux petit">${F.distance(x.distanceM, u)} · ${F.duree(x.dureeMs)}</span></span>${x.recordPersonnel && a.proprietaire ? '<span class="etiquette ok">Record perso</span>' : ''}${icone('chevron', 'chevron')}</a></li>`).join('')}</ul>`;
  }

  // Création d'un segment : choix du début et de la fin le long de la sortie, aperçu sur la carte.
  async function creerSegment() {
    const pts = []; let cumul = 0;
    for (const seg of a.trace.segments || []) seg.forEach((p, i) => { const prec = pts[pts.length - 1]; if (prec && i > 0) cumul += distanceM(prec, p); pts.push({ lat: p.lat, lon: p.lon, d: cumul }); });
    const total = pts.length ? pts[pts.length - 1].d : 0;
    if (total < 300) { toast('Sortie trop courte pour un segment.', 'erreur'); return; }
    const pas = Math.max(10, Math.round(total / 200));
    const res = await dialogue(`<h2>Créer un segment</h2><form class="pile" data-segment>
      <div class="carte" data-carte-segment style="height:200px"></div>
      <div class="champ"><label for="sd">Début : <strong data-lib-d></strong></label><input id="sd" type="range" min="0" max="${Math.round(total)}" step="${pas}" value="${Math.round(total * 0.25)}" data-d></div>
      <div class="champ"><label for="sf">Fin : <strong data-lib-f></strong></label><input id="sf" type="range" min="0" max="${Math.round(total)}" step="${pas}" value="${Math.round(total * 0.75)}" data-f></div>
      <p class="petit" data-longueur></p>
      <div class="champ"><label for="sn">Nom du segment</label><input id="sn" name="nom" type="text" maxlength="60" placeholder="Montée du parc" required></div>
      <label class="option"><input type="checkbox" name="public"><span><span class="t">Partager avec les membres RUNAX</span><br><span class="d">Les autres pourront le voir et s’y comparer. Il ne peut pas commencer ni finir près du départ ou de l’arrivée de ta sortie (zone masquée).</span></span></label>
      <p class="message erreur petit" data-err hidden></p>
      <button class="btn" type="button" data-ok>Créer le segment</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`, {
      monter: (d, fermer) => {
        const c = creerCarte(d.querySelector('[data-carte-segment]'), { boutons: false });
        c.tracer(a.trace.segments); c.ajuster(a.trace.segments);
        const maj = () => {
          const x = Number(d.querySelector('[data-d]').value), y = Number(d.querySelector('[data-f]').value);
          const [de, fi] = [Math.min(x, y), Math.max(x, y)];
          d.querySelector('[data-lib-d]').textContent = F.distance(de, u);
          d.querySelector('[data-lib-f]').textContent = F.distance(fi, u);
          d.querySelector('[data-longueur]').textContent = `Longueur : ${F.distance(fi - de, u)} (entre 200 m et 50 km)`;
          c.surligner(pts.filter((p) => p.d >= de && p.d <= fi));
        };
        d.addEventListener('input', maj); maj();
        setTimeout(() => { c.invalider(); c.ajuster(a.trace.segments); }, 150);
        d.querySelector('[data-ok]').addEventListener('click', async () => {
          const f = new FormData(d.querySelector('[data-segment]'));
          const x = Number(d.querySelector('[data-d]').value), y = Number(d.querySelector('[data-f]').value);
          try {
            const r2 = await api('/api/troncons', { methode: 'POST', corps: { activiteId: a.id, debutM: Math.min(x, y), finM: Math.max(x, y), nom: f.get('nom'), public: f.get('public') === 'on' } });
            c.detruire(); fermer(r2.troncon.id);
          } catch (err) { const e = d.querySelector('[data-err]'); e.textContent = err.message; e.hidden = false; }
        });
      },
    });
    if (res) { toast('Segment créé.'); location.hash = `#/segment/${res}`; }
  }

  return {
    html,
    async apres(racine) {
      if (seanceLiee) { const ns = notesDeSeance(notesCoach, seanceLiee.id); marquerLues([ns.consigne, ns.retour]); }
      const c = racine.querySelector('[data-carte]');
      if (c) {
        carte = creerCarte(c);
        carte.tracer(a.trace.segments);
        carte.marqueurs(a.trace.segments, { arrivee: true });
        carte.ajuster(a.trace.segments);
      }
      chargerSocial(racine);
      chargerTroncons(racine);
      racine.addEventListener('change', async (e) => {
        if (e.target.matches('[data-rattacher]')) {
          try {
            await api(`/api/activites/${a.id}`, { methode: 'PATCH', corps: { seanceId: e.target.value || null } });
            await Promise.all([chargerActivites({ forcer: true }), chargerPlan({ forcer: true })]).catch(() => {});
            toast(e.target.value ? 'Sortie rattachée à la séance du plan.' : 'Rattachement retiré.');
          } catch (err) { toast(err.message, 'erreur'); }
          return;
        }
        if (!e.target.matches('[data-photo]') || !e.target.files.length) return;
        const fichiers = [...e.target.files].slice(0, MAX_MEDIAS - a.medias.length);
        let n = 0;
        for (const f of fichiers) {
          try { await api(`/api/activites/${a.id}/medias`, { methode: 'POST', brut: await preparerPhoto(f), type: 'image/jpeg' }); n++; } catch (err) { toast(err.message, 'erreur'); }
        }
        if (n) { toast(`${n} photo${n > 1 ? 's' : ''} ajoutée${n > 1 ? 's' : ''}.`); recharger(); }
      });
      racine.addEventListener('submit', async (e) => {
        if (!e.target.matches('[data-commenter]')) return;
        e.preventDefault();
        const f = new FormData(e.target);
        try {
          await api(`/api/activites/${a.id}/commentaires`, { methode: 'POST', corps: { texte: f.get('texte'), parentId: f.get('parentId') || null } });
          chargerSocial(racine);
        } catch (err) { toast(err.message, 'erreur'); }
      });
      racine.addEventListener('click', async (e) => {
        try {
          const rep = e.target.closest('[data-repondre]');
          if (rep) {
            const form = racine.querySelector('[data-commenter]');
            form.parentId.value = rep.dataset.repondre;
            const p = form.querySelector('[data-reponse-a]'); p.hidden = false; p.textContent = 'Réponse à un commentaire';
            form.texte.focus(); return;
          }
          const sc = e.target.closest('[data-suppr-com]');
          if (sc) {
            if (await confirmer('Supprimer ce commentaire ?', 'Ses réponses seront aussi supprimées.', { oui: 'Supprimer', danger: true })) { await api(`/api/commentaires/${sc.dataset.supprCom}`, { methode: 'DELETE' }); chargerSocial(racine); }
            return;
          }
          const rm = e.target.closest('[data-retirer-media]');
          if (rm) {
            if (await confirmer('Retirer cette photo ?', 'Elle sera supprimée définitivement.', { oui: 'Retirer', danger: true })) { await api(`/api/activites/${a.id}/medias/${rm.dataset.retirerMedia}`, { methode: 'DELETE' }); recharger(); }
            return;
          }
          const rap = e.target.closest('[data-rapprocher]');
          if (rap) {
            const res = await api(`/api/activites/${a.id}/rapprochement`, { methode: 'POST', corps: { choix: rap.dataset.rapprocher } });
            await chargerActivites({ forcer: true }).catch(() => {});
            toast(rap.dataset.rapprocher === 'distinctes' ? 'Les deux sorties sont gardées.' : 'Sortie conservée : elle compte une seule fois.');
            if (!res.garde.includes(a.id)) { location.hash = `#/activite/${res.garde[0]}`; return; }
            return recharger();
          }
          const sig = e.target.closest('[data-signaler-com]');
          if (sig) return signaler('commentaire', sig.dataset.signalerCom);
          const b = e.target.closest('[data-action]');
        if (b?.dataset.action === 'creer-segment') { creerSegment(); return; }
          if (!b) return;
          switch (b.dataset.action) {
            case 'signaler': return signaler('activite', a.id);
            case 'materiel': return choisirMateriel();
            case 'effort': return noterEffort();
            case 'bravo':
              await api(`/api/activites/${a.id}/bravo`, { methode: b.getAttribute('aria-pressed') === 'true' ? 'DELETE' : 'POST' });
              return chargerSocial(racine);
            case 'depublier':
              if (!(await confirmer('Retirer du fil ?', 'La sortie redevient privée. Ses réactions et commentaires sont conservés mais plus personne ne les voit.', { oui: 'Retirer du fil' }))) return;
              await api(`/api/activites/${a.id}/publication`, { methode: 'DELETE' }); toast('Sortie retirée du fil.'); return recharger();
            case 'supprimer':
              if (!(await confirmer('Supprimer cette sortie ?', 'Elle disparaîtra de ton historique, de tes statistiques, de ton plan et du fil, avec ses photos. Action définitive.', { oui: 'Supprimer', danger: true }))) return;
              if (a.enAttente) await retirerDeFile(a.id); else await api(`/api/activites/${a.id}`, { methode: 'DELETE' });
              await chargerActivites({ forcer: true }).catch(() => {});
              toast('Sortie supprimée.'); location.hash = '#/historique'; return;
            case 'envoyer': {
              const n = await envoyerFile();
              toast(n ? 'Sortie envoyée.' : 'Envoi impossible pour l’instant.');
              if (n) recharger();
              return;
            }
            case 'parcours': {
              const res = await api('/api/parcours', { methode: 'POST', corps: { nom: a.titre, origine: 'activite', sport: a.sport, segments: a.trace.segments } });
              toast('Parcours enregistré dans Cartes et parcours.'); location.hash = `#/cartes/${res.id}`; return;
            }
            case 'partager': {
              const { creerImageSortie } = await import('../image-partage.mjs');
              const blob = await creerImageSortie(a, { unites: u });
              const url = URL.createObjectURL(blob);
              const fichier = new File([blob], `runax-${a.jour || 'sortie'}.png`, { type: 'image/png' });
              const peutPartager = !!navigator.canShare?.({ files: [fichier] });
              await dialogue(`<h2>Partager la sortie</h2><img src="${url}" alt="Image de partage de la sortie" style="width:100%;border-radius:16px;margin:8px 0">
                <p class="tres-petit doux">Image créée sur ton téléphone : forme du tracé sans carte, début et fin masqués. Rien n’est publié dans RUNAX.</p>
                <div class="boutons">${peutPartager ? '<button class="btn" data-partager-image>Partager</button>' : ''}<a class="btn ${peutPartager ? 'contour' : ''}" href="${url}" download="${fichier.name}">Enregistrer l’image</a><button class="btn contour" data-valeur="">Fermer</button></div>`, {
                monter: (d) => d.querySelector('[data-partager-image]')?.addEventListener('click', () => navigator.share({ files: [fichier], title: a.titre }).catch(() => {})),
              });
              setTimeout(() => URL.revokeObjectURL(url), 60000);
              return;
            }
            case 'modifier': {
              const v = await dialogue(`<h2>Modifier la sortie</h2><form class="pile" data-modif>
                <div class="champ"><label for="t">Titre</label><input id="t" name="titre" type="text" maxlength="80" value="${esc(a.titre)}"></div>
                <div class="champ"><label for="l">Description</label><textarea id="l" name="legende" maxlength="2000">${esc(a.legende || '')}</textarea></div>
                <button class="btn" type="button" data-ok>Enregistrer</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
              { monter: (d, fermer) => d.querySelector('[data-ok]').addEventListener('click', () => fermer(Object.fromEntries(new FormData(d.querySelector('[data-modif]'))))) });
              if (v) { await api(`/api/activites/${a.id}`, { methode: 'PATCH', corps: v }); toast('Sortie modifiée.'); recharger(); }
              return;
            }
            default: return;
          }
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
    quitter() { carte?.detruire(); },
  };
}
