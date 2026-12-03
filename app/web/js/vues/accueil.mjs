// Accueil : séance du jour, semaine en cours, raccourcis, dernières sorties, fil récent.

import { ETATS_SYNC } from '../etat.mjs';
import { api, urlApi } from '../api.mjs';
import { etat, unites, chargerActivites, chargerPlan, aujourdhui, urlPhotoMembre } from '../etat.mjs';
import { entete, icone, esc, vide, avatar, visuel, COULEURS_SEANCE, banniere, urlCouverture } from '../ui.mjs';
import { apercuTrace } from '../graph.mjs';
import { toutesSeances, statutSeance, objectif } from '../../../shared/plan.mjs';
import { typeSeance } from '../../../shared/seances.mjs';
import { periodes } from '../../../shared/stats.mjs';
import { bilanSemaine } from '../../../shared/reussites.mjs';
import { bilanAnnee } from '../../../shared/bilan-annee.mjs';
import { avancementVolume } from '../../../shared/materiel.mjs';
import { jaugeVolume } from './progression.mjs';
import { lundiDe, ajouterJours, JOURS_COURTS } from '../../../shared/dates.mjs';
import { sport as sportDe } from '../../../shared/sports.mjs';
import * as F from '../../../shared/format.mjs';
import { chargerNotesCoach, notesDeSeance } from '../notes-coach.mjs';

export function carteActivite(a, { auteur, social } = {}) {
  const u = unites();
  const sp = sportDe(a.sport);
  const trace = a.apercu?.length ? apercuTrace(a.apercu) : '';
  return `<article class="carte-activite">
    <div class="haut">
      ${auteur ? `<a class="ligne" href="#/membre/${auteur.id}" style="text-decoration:none;color:inherit">${avatar(auteur, '', urlPhotoMembre(auteur))}<div class="flex1"><strong>${esc(auteur.nom)}</strong>${auteur.test ? ' <span class="etiquette test">Compte de test</span>' : ''}<div class="tres-petit doux">${esc(sp?.libelle || a.sport)} · ${F.dateHeure(a.debut)}</div></div></a>`
        : `<div class="tres-petit doux">${esc(sp?.libelle || a.sport)} · ${F.dateHeure(a.debut)}</div>`}
      <a class="titre" href="#/activite/${a.id}">${esc(a.titre)}</a>
      <div class="stats">
        ${a.distanceM != null ? `<div class="stat"><div class="l">Distance</div><div class="v">${F.distanceValeur(a.distanceM, u)}<small>${F.uniteDistance(u)}</small></div></div>` : ''}
        <div class="stat"><div class="l">Temps</div><div class="v">${F.duree(a.dureeMs)}</div></div>
        ${a.allureSecKm ? `<div class="stat"><div class="l">${sp?.mesure === 'vitesse' ? 'Vitesse' : 'Allure'}</div><div class="v">${sp?.mesure === 'vitesse' ? F.vitesse(a.allureSecKm, u) : `${F.allureValeur(a.allureSecKm, u)}<small>/${F.uniteDistance(u)}</small>`}</div></div>` : ''}
      </div>
      <div class="puces">${!auteur && a.sync ? `<span class="etiquette ${ETATS_SYNC[a.sync][1]}" title="${esc(a.erreurEnvoi || (a.aVerifier ? 'Doublon possible : choisis la sortie conservée.' : ''))}">${ETATS_SYNC[a.sync][0]}</span>` : ''}${a.photosEnAttente ? '<span class="etiquette alerte">Photos en attente d’envoi</span>' : ''}${a.complet === false ? '<span class="etiquette alerte">Incomplète</span>' : ''}${!auteur && !a.enAttente ? (a.visibilite === 'prive' ? '<span class="etiquette">Privée</span>' : '<span class="etiquette ok">Publiée</span>') : ''}</div>
    </div>
    ${(a.medias?.length) || trace ? `<a class="visuel ${a.medias?.length && trace ? 'double' : ''}" href="#/activite/${a.id}" aria-label="Voir la sortie">
      ${trace ? `<div style="background:#eef2ff">${trace}</div>` : ''}${a.medias?.length ? `<div style="position:relative"><img src="${urlApi(`/api/medias/${a.medias[0]}`)}" alt="Photo de la sortie" loading="lazy">${a.medias.length > 1 ? `<span class="etiquette" style="position:absolute;right:8px;bottom:8px">${icone('photo')} ${a.medias.length}</span>` : ''}</div>` : ''}</a>` : ''}
    ${a.legende ? `<p class="legende">${esc(a.legende)}</p>` : ''}
    ${social ? `<div class="actions">
      ${!a.proprietaire ? `<button data-bravo="${a.id}" aria-pressed="${a.aBravo}">${icone('bravo')} ${a.bravos || ''}</button>` : `<span class="petit doux" style="padding:0 10px">${icone('bravo')} ${a.bravos}</span>`}
      <a href="#/activite/${a.id}">${icone('commentaire')} ${a.commentaires || ''}</a></div>` : ''}
  </article>`;
}

export default async function vue() {
  const u = unites();
  const [acts, plan, notesCoach] = await Promise.all([chargerActivites().catch(() => []), chargerPlan().catch(() => null), chargerNotesCoach()]);
  const auj = aujourdhui();
  const semaine = periodes(acts, 'semaine', 1, auj)[0];
  const seances = toutesSeances(plan);
  const prochaine = seances.find((s) => s.date >= auj && statutSeance(s, acts, auj).statut !== 'realisee');
  const lundi = lundiDe(auj);
  const joursSemaine = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const d = ajouterJours(lundi, i);
    const s = seances.find((x) => x.date === d);
    const fait = acts.some((a) => a.jour === d);
    return { d, s, fait, auj: d === auj };
  });
  const prevuesSemaine = joursSemaine.filter((j) => j.s).length;
  const faitesSemaine = joursSemaine.filter((j) => j.s && statutSeance(j.s, acts, auj).statut === 'realisee').length;
  const nonLues = etat.moi.notificationsNonLues || 0;
  const t = prochaine ? typeSeance(prochaine.type) : null;
  const consigne = prochaine ? notesDeSeance(notesCoach, prochaine.id).consigne : null;
  const volume = avancementVolume(acts, etat.moi.profil?.objectifVolume || null, auj);

  return {
    html: `${banniere({ photo: 'groupe', image: etat.moi.couverture ? urlApi(urlCouverture(etat.moi.id, etat.moi.couverture)) : null, alt: 'Ta photo de couverture', teinte: 'aube', surtitre: F.dateLongue(Date.now()), titre: `Bonjour ${esc(etat.moi.nom.split(' ')[0])}`,
      texte: plan && prochaine ? (prochaine.date === auj ? 'Ta séance du jour t’attend.' : 'Ta prochaine séance est prête.') : plan ? 'Ton plan est terminé : choisis la suite.' : 'Ta prochaine sortie commence ici.',
      actions: `<a class="btn-icone" href="#/boutique" aria-label="Boutique RUNAX">${icone('boutique')}</a>
      <a class="btn-icone" href="#/notifications" aria-label="Notifications">${icone('cloche')}${nonLues ? `<span class="pastille">${nonLues}</span>` : ''}</a>` })}
    <div class="contenu">
      ${!etat.moi.courrielVerifie ? `<p class="message alerte petit">Confirme ton courriel pour sécuriser ton compte. <a href="#/reglages/compte">Renvoyer le lien</a></p>` : ''}
      ${plan && prochaine ? `<a class="vedette" href="#/entrainement/seance/${encodeURIComponent(prochaine.id)}" style="--couleur:${COULEURS_SEANCE[prochaine.type]}">
          <span class="tres-petit" style="letter-spacing:.1em;text-transform:uppercase;font-weight:800">${prochaine.date === auj ? 'Séance du jour' : `Prochaine séance · ${F.jourIso(prochaine.date)}`}</span>
          <h3 style="font-size:28px;letter-spacing:-.02em">${esc(prochaine.libelle || t?.libelle)}</h3>
          <div class="puces"><span class="etiquette">${prochaine.dureeMin ? `${prochaine.dureeMin} min` : 'Course'}</span><span class="etiquette">Effort ${esc(t?.effort)}</span>
            <span class="etiquette">${plan.validation?.statut === 'validee' ? `✓ Validé par ${esc(plan.validation.par)}` : 'Plan IA actif'}</span>
            ${consigne ? `<span class="etiquette info">Consigne ${esc(F.deNom(consigne.coach.nom))}${consigne.lu ? '' : ' · nouvelle'}</span>` : ''}</div>
          <span class="btn" style="margin-top:4px">${icone('lecture')} Voir et démarrer</span></a>`
        : plan ? `<div class="bloc"><h3>Plan terminé</h3><p class="doux">Aucune séance à venir dans ton plan « ${esc(objectif(plan.objectif)?.libelle)} ».</p><a class="btn secondaire" href="#/objectif">Choisir un nouvel objectif</a></div>`
          : visuel('objectif-accueil', '<h3>Choisis ton objectif</h3><p>Reprise, premier 5 km, 10 km, semi, marathon, piste ou trail : RUNAX te propose un plan semaine par semaine.</p><a class="btn" href="#/objectif">Choisir un objectif</a>', { hauteur: 300 })}
      <div data-premiers-pas></div>
      ${carteAnnee(acts, auj, u)}
      <div data-bilan></div>
      <section class="bloc">
        <div class="bloc-titre"><h2>Cette semaine</h2><a href="#/progression">Progression</a></div>
        <div class="jours">${joursSemaine.map((j, i) => `<span class="jour ${j.auj ? 'aujourdhui' : ''}"><span>${JOURS_COURTS[i]}</span><span class="n">${Number(j.d.slice(8))}</span>
          <span class="p" style="background:${j.fait ? 'var(--succes)' : j.s ? COULEURS_SEANCE[j.s.type] : 'var(--surface-3)'};opacity:${j.fait || !j.s ? 1 : .55}"></span></span>`).join('')}</div>
        <div class="stats vives">
          <div class="stat"><div class="l">Distance</div><div class="v">${semaine.distanceM != null ? F.distanceValeur(semaine.distanceM, u) : '—'}<small>${semaine.distanceM != null ? F.uniteDistance(u) : ''}</small></div></div>
          <div class="stat"><div class="l">Temps</div><div class="v">${semaine.nb ? F.dureeCourte(semaine.dureeMs) : '—'}</div></div>
          <div class="stat"><div class="l">${plan ? 'Séances du plan' : 'Sorties'}</div><div class="v">${plan ? `${faitesSemaine}<small>/ ${prevuesSemaine}</small>` : semaine.nb}</div></div>
        </div>
        ${volume ? jaugeVolume(volume, u, { pause: !!etat.moi.profil?.effortSuspendu }) : ''}
      </section>
      <nav class="raccourcis" aria-label="Raccourcis">
        <a class="raccourci" href="#/cartes">${icone('carte')}Cartes et parcours</a>
        <a class="raccourci" href="#/progression">${icone('progression')}Progression</a>
        <a class="raccourci" href="#/seances">${icone('courir')}Séances guidées</a>
        <a class="raccourci" href="#/recuperation">${icone('sante')}Récupération</a>
      </nav>
      <a class="bloc compact ligne espace" href="#/decouvrir" style="text-decoration:none;color:inherit"><span><strong>Découvrir des athlètes</strong><br><span class="petit doux">Coureurs et groupes qui ont choisi d’être visibles</span></span>${icone('chevron')}</a>
      <section class="pile">
        <div class="bloc-titre"><h2>Dernières sorties</h2><a href="#/historique">Historique</a></div>
        ${acts.length ? acts.slice(0, 3).map((a) => carteActivite(a)).join('')
          : `<div class="bloc">${vide('courir', 'Aucune sortie pour l’instant', 'Ta première sortie enregistrée apparaîtra ici, avec sa carte.', '<a class="btn" href="#/enregistrer" style="width:auto">Enregistrer une sortie</a>')}</div>`}
      </section>
      <section class="pile" data-fil-recent></section>
    </div>`,
    async apres(r) {
      premiersPas(r.querySelector('[data-premiers-pas]'), { plan, acts }).catch(() => {});
      bilan(r.querySelector('[data-bilan]'), { acts, auj, u });
      const zone = r.querySelector('[data-fil-recent]');
      try {
        const fil = await api('/api/fil');
        const autres = fil.elements.filter((x) => !x.proprietaire).slice(0, 2);
        zone.innerHTML = `<div class="bloc-titre"><h2>Club et communauté</h2><a href="#/club">Tout voir</a></div>
          <a href="#/club/club" style="text-decoration:none;color:inherit">${visuel('communaute', '<h3>Club RUNAX</h3><p class="petit">Sorties encadrées, événements, défis et échanges entre membres.</p>', { hauteur: 190 })}</a>${autres.length ? autres.map((a) => carteActivite(a, { auteur: a.auteur, social: true })).join('')
          : '<div class="bloc"><p class="doux petit">Aucune sortie partagée par les membres pour l’instant.</p></div>'}`;
      } catch { zone.innerHTML = ''; }
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-bravo]');
        if (!b) return;
        try {
          await api(`/api/activites/${b.dataset.bravo}/bravo`, { methode: b.getAttribute('aria-pressed') === 'true' ? 'DELETE' : 'POST' });
          b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
        } catch (err) { (await import('../ui.mjs')).toast(err.message, 'erreur'); }
      });
    },
  };
}

// « Premiers pas » : une liste courte pour bien démarrer, qui disparaît une fois faite ou masquée.
async function premiersPas(zone, { plan, acts }) {
  if (!zone) return;
  try { if (localStorage.getItem(`runax-premiers-pas-${etat.moi.id}`) === 'masque') return; } catch { /* stockage indisponible */ }
  const { etatPush } = await import('../push.mjs');
  const push = await etatPush().catch(() => ({ serveur: false }));
  const etapes = [
    ['Ajouter ta photo de profil', !!etat.moi.photo, '#/vous'],
    ['Choisir ton objectif', !!plan, '#/objectif'],
    ['Enregistrer ta première sortie', acts.length > 0, '#/enregistrer'],
    ...(push.serveur && push.pris ? [['Activer les notifications', !!push.abonne, '#/reglages/notifications']] : []),
    ['Rejoindre le Club RUNAX', ['membre', 'en_attente'].includes(etat.moi.club), '#/club/club'],
  ];
  const faites = etapes.filter((x) => x[1]).length;
  if (faites === etapes.length) return;
  zone.innerHTML = `<section class="bloc pile premiers-pas"><div class="bloc-titre"><h2>Premiers pas · ${faites}/${etapes.length}</h2><button class="lien-btn" data-masquer>Masquer</button></div>
    <div class="progres" role="progressbar" aria-label="Premiers pas terminés" aria-valuemin="0" aria-valuemax="${etapes.length}" aria-valuenow="${faites}"><i style="width:${Math.round((faites / etapes.length) * 100)}%"></i></div>
    <ul class="liste">${etapes.map(([lib, ok, lien]) => `<li><a class="element${ok ? ' fait' : ''}" href="${lien}"><span class="coche" aria-hidden="true">${ok ? '✓' : ''}</span><span class="flex1">${lib}</span>${ok ? '<span class="etiquette ok">Fait</span>' : icone('chevron', 'chevron')}</a></li>`).join('')}</ul></section>`;
  zone.querySelector('[data-masquer]').addEventListener('click', () => {
    try { localStorage.setItem(`runax-premiers-pas-${etat.moi.id}`, 'masque'); } catch { /* stockage indisponible */ }
    zone.innerHTML = '';
  });
}

// « Ton année en chiffres » : proposée en décembre (année en cours) et en janvier (année écoulée).
function carteAnnee(acts, auj, u) {
  const mois = Number(auj.slice(5, 7));
  if (mois !== 12 && mois !== 1) return '';
  const annee = Number(auj.slice(0, 4)) - (mois === 1 ? 1 : 0);
  const b = bilanAnnee(acts, annee);
  if (!b) return '';
  return `<a class="carte-annee" href="#/bilan/${annee}">${icone('progression')}<span class="flex1"><strong>Ton année ${annee} en chiffres</strong><br>
    <span class="petit">${b.distanceM != null ? `${F.distance(b.distanceM, u)} · ` : ''}${b.nb} sortie${b.nb > 1 ? 's' : ''} · meilleur mois, records, habitudes</span></span>${icone('chevron')}</a>`;
}

// « Bilan de la semaine » : la semaine passée comparée à la précédente, avec ses records et réussites.
// Affiché seulement s'il y a eu au moins une sortie ; masquable jusqu'à la semaine suivante.
function bilan(zone, { acts, auj, u }) {
  if (!zone) return;
  const lundi = ajouterJours(lundiDe(auj), -7);
  const cle = `runax-bilan-${etat.moi.id}-${lundi}`;
  try { if (localStorage.getItem(cle) === 'masque') return; } catch { /* stockage indisponible */ }
  const b = bilanSemaine(acts, lundi);
  if (!b.nb) return;
  const ecart = b.precedente.nb ? b.ecartDistanceM : null;
  const faits = [...b.records.map((e) => `Record ${e.libelle} : ${F.duree(e.dureeMs)}`), ...b.reussites.map((x) => `Réussite : ${x.titre}`)];
  zone.innerHTML = `<section class="bloc bilan" aria-labelledby="titre-bilan"><div class="bloc-titre"><h2 id="titre-bilan">Ta semaine du ${esc(F.jourIso(lundi))}</h2><button class="lien-btn" data-masquer>Masquer</button></div>
    <div class="stats vives">
      <div class="stat"><div class="l">Sorties</div><div class="v">${b.nb}</div></div>
      <div class="stat"><div class="l">Distance</div><div class="v">${F.distanceValeur(b.distanceM, u)}<small>${F.uniteDistance(u)}</small></div></div>
      <div class="stat"><div class="l">Temps</div><div class="v">${F.dureeCourte(b.dureeMs)}</div></div>
    </div>
    <p class="petit">${ecart == null ? 'Aucune sortie la semaine d’avant : pas de comparaison.' : `${ecart >= 0 ? '+' : '−'}${F.distance(Math.abs(ecart), u)} par rapport à la semaine d’avant (${F.distance(b.precedente.distanceM, u)}).`}
      Série : ${b.serie} semaine${b.serie > 1 ? 's' : ''} d’affilée avec au moins une sortie.</p>
    ${faits.length ? `<ul class="puces" aria-label="Records et réussites de la semaine">${faits.map((f) => `<li class="etiquette ok">${icone('defi')} ${esc(f)}</li>`).join('')}</ul>` : ''}
    <a class="petit" href="#/progression">Voir ma progression</a></section>`;
  zone.querySelector('[data-masquer]').addEventListener('click', () => {
    try { localStorage.setItem(cle, 'masque'); } catch { /* stockage indisponible */ }
    zone.innerHTML = '';
  });
}
