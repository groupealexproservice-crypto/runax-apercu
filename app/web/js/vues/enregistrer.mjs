// Enregistrer une sortie : préparation → décompte → sortie en direct → résumé.

import * as R from '../enregistreur.mjs';
import { E } from '../enregistreur.mjs';
import { creerCarte } from '../carte.mjs';
import { etat, unites, chargerPlan, aujourdhui } from '../etat.mjs';
import { entete, icone, toast, confirmer, dialogue, esc, COULEURS_SEANCE } from '../ui.mjs';
import { etatPermission, MESSAGES_ERREUR, contexteSecurise, sourceGps } from '../gps.mjs';
import { voixDisponible, voixFrancaise, dire } from '../voix.mjs';
import { isoLocal } from '../../../shared/dates.mjs';
import { preparerPhoto } from '../photo.mjs';
import { SPORTS, sport as sportDe, titreParDefaut } from '../../../shared/sports.mjs';
import { LIBELLES_SIGNAL } from '../../../shared/track.mjs';
import { masquer } from '../../../shared/confidentialite.mjs';

const MAX_PHOTOS = 6;
import { typeSeance, totalEtapes, MENTION_PROPOSITION } from '../../../shared/seances.mjs';
import { toutesSeances, allureReference } from '../../../shared/plan.mjs';
import * as F from '../../../shared/format.mjs';
import { arme as essaiArme } from '../essai-terrain.mjs';


function signalHtml(s, precision) {
  if (s === 'sans') return '<span class="signal">Sans GPS : durée seulement</span>';
  const lib = LIBELLES_SIGNAL[s] || s;
  return `<span class="signal ${s}" role="status"><span class="barres"><i></i><i></i><i></i></span>${lib}${precision != null && ['excellent', 'bon', 'faible', 'insuffisant'].includes(s) ? ` · ±${Math.round(precision)} m` : ''}</span>`;
}

function valeurAllure(secKm, sp) {
  if (sportDe(sp)?.mesure === 'vitesse') return F.vitesse(secKm, unites());
  return F.allureValeur(secKm, unites());
}
const uniteAllure = (sp) => (sportDe(sp)?.mesure === 'vitesse' ? '' : `/${F.uniteDistance(unites())}`);

function libelleCible(seance) {
  if (!seance?.type) return '';
  if (etat.moi?.profil?.effortSuspendu) return 'Recommandations d’effort suspendues : reste très facile';
  const c = seance.source === 'plan' ? allureReference(etat.plan, seance) : null;
  if (!c) return 'Pas de repère d’allure : suis la durée et l’effort perçu';
  return c.statut === 'validee' ? `${c.libelle} : ${F.allureValeur(c.minSecKm, unites())} à ${F.allure(c.maxSecKm, unites())}` : `Repère indicatif (non validé) : ${F.allureValeur(c.minSecKm, unites())} à ${F.allure(c.maxSecKm, unites())}`;
}

export default async function vue() {
  let carte = null, desabonner = null, phaseAffichee = null, racine = null, apercuAutres = false, minuteurDecompte = null;
  const photosChoisies = [];
  function majPhotos() {
    const z = racine.querySelector('[data-photo-apercu]');
    if (!z) return;
    z.innerHTML = photosChoisies.map((p, i) => `<figure><img src="${URL.createObjectURL(p)}" alt="Photo ${i + 1}"><button type="button" class="btn-icone" data-retirer-photo="${i}" aria-label="Retirer la photo ${i + 1}">${icone('fermer')}</button></figure>`).join('');
    racine.querySelector('[data-photo-lib]').textContent = photosChoisies.length ? `Ajouter des photos (${photosChoisies.length}/${MAX_PHOTOS})` : 'Ajouter des photos';
  }
  let actif = true, enregistree = false;

  async function seanceDuJour() {
    try {
      const plan = await chargerPlan();
      const s = toutesSeances(plan).find((x) => x.date === aujourdhui());
      return s ? { ...s, source: 'plan' } : null;
    } catch { return null; }
  }

  // ---------------- Préparation ----------------
  async function rendrePreparation() {
    if (E.phase === 'inactif') {
      const choix = sessionStorage.getItem('runax:seance-choisie');
      let seance = null;
      if (choix) { try { seance = JSON.parse(choix); } catch { /* ignoré */ } sessionStorage.removeItem('runax:seance-choisie'); }
      const sportPrefere = etat.moi.profil?.sports?.find((s) => sportDe(s)?.gps) || 'course';
      R.preparer({ sport: seance ? (typeSeance(seance.type)?.sport || 'course') : sportPrefere, seance });
    }
    const permission = await etatPermission();
    const suggestion = !E.seance ? await seanceDuJour() : null;
    if (!actif) return;
    const sp = sportDe(E.sport);
    const t = E.seance ? typeSeance(E.seance.type) : null;
    const tot = E.seance ? totalEtapes(E.seance.etapes || []) : null;
    racine.innerHTML = `${entete('Préparation', { retour: '#/accueil' })}
    <div class="ecran-sortie">
      <section class="pile"><h2 class="section">Sport</h2><div class="puces" role="radiogroup" aria-label="Sport">
        ${SPORTS.map((s) => `<button type="button" class="puce${s.id === E.sport ? ' actif' : ''}" role="radio" aria-checked="${s.id === E.sport}" data-sport="${s.id}">${s.libelle}</button>`).join('')}
      </div></section>
      ${E.seance ? `<section class="bloc" style="border-left:4px solid ${COULEURS_SEANCE[E.seance.type] || '#a7b09f'}">
          <div class="ligne espace"><h3>${esc(E.seance.libelle || t?.libelle || 'Séance')}</h3><button class="lien-btn" data-action="retirer-seance">Retirer</button></div>
          <p class="doux petit">${E.seance.etapes.length} étape${E.seance.etapes.length > 1 ? 's' : ''}${tot.dureeS ? ` · environ ${Math.round(tot.dureeS / 60)} min` : ''}${tot.distanceM ? ` · ${F.distance(tot.distanceM, unites())}` : ''} · effort ${esc(t?.effort || '')}</p>
          <p class="petit">${esc(libelleCible(E.seance))}</p>
          <p class="tres-petit doux">${MENTION_PROPOSITION}</p>
        </section>`
        : `<section class="bloc compact"><div class="ligne espace"><span><strong>Sortie libre</strong><br><span class="doux petit">Sans consigne, tout est mesuré.</span></span>
          <a class="btn secondaire petit" href="#/seances">Séance guidée</a></div>
          ${suggestion ? `<div class="separateur"></div><div class="ligne espace"><span class="petit">Séance du jour : <strong>${esc(typeSeance(suggestion.type)?.libelle)}</strong></span><button class="btn petit" data-action="seance-jour">Utiliser</button></div>` : ''}
        </section>`}
      ${sp?.gps ? `<section class="bloc">
        <div class="ligne espace"><h3>Ta position, pendant la sortie seulement</h3></div>
        <p class="doux petit">BENEX ATHLETIC utilise le GPS de ton téléphone pour mesurer la distance, l’allure et dessiner ton parcours. La position n’est lue qu’entre « Démarrer » et « Terminer », gardée sur l’appareil puis envoyée à ton compte. Elle n’est partagée que si tu le choisis à la fin ; le début et la fin du tracé sont alors masqués.</p>
        <label class="interrupteur"><span>Continuer sans GPS <span class="doux petit">(seule la durée sera mesurée)</span></span><input type="checkbox" data-action="sans-gps" ${E.avecGps ? '' : 'checked'}></label>
        ${E.avecGps ? `<div data-gps-etat></div><div data-carte-prep class="carte" style="height:200px" ${E.position ? '' : 'hidden'}></div>
          ${!E.gpsActif ? `<button class="btn secondaire" data-action="autoriser">${icone('position')} ${permission === 'accordee' ? 'Activer le GPS' : 'Autoriser la position'}</button>` : ''}` : ''}
      </section>` : `<p class="message">${esc(sp.libelle)} : séance mesurée en durée, sans GPS.</p>`}
      <section class="bloc compact">
        <label class="interrupteur"><span>${icone('voix')} Annonces vocales</span><input type="checkbox" data-action="voix" ${E.voix.active ? 'checked' : ''} ${voixDisponible() ? '' : 'disabled'}></label>
        ${!voixDisponible() ? '<p class="doux petit">La synthèse vocale n’est pas disponible sur cet appareil.</p>' : E.voix.active && !voixFrancaise() ? '<p class="doux petit">Aucune voix française trouvée sur l’appareil : les annonces utiliseront la voix par défaut.</p>' : ''}
        ${E.voix.active ? `<div class="puces"><label class="puce"><input type="checkbox" data-voix="etapes" ${E.voix.etapes ? 'checked' : ''}>Étapes et intervalles</label>
          <label class="puce"><input type="checkbox" data-voix="km" ${E.voix.km ? 'checked' : ''}>Chaque kilomètre</label></div>` : ''}
        <label class="interrupteur"><span>Vibrations aux changements d’étape</span><input type="checkbox" data-voix="vibrations" ${E.voix.vibrations !== false ? 'checked' : ''}></label>
        <p class="doux petit">${!E.voix.active && E.voix.vibrations === false ? '<strong>Mode silencieux</strong> : ni voix ni vibrations, les consignes restent affichées à l’écran.' : 'Les consignes restent toujours affichées à l’écran.'}</p>
      </section>
      <div class="boutons" style="padding-bottom:12px">
        <button class="btn" data-action="demarrer">${icone('lecture')} Démarrer</button>
        <a class="btn contour" href="#/accueil" data-action="annuler">Annuler</a>
      </div>
    </div>`;
    majGpsPreparation();
  }

  function majGpsPreparation() {
    const zone = racine.querySelector('[data-gps-etat]');
    if (!zone) return;
    let h = '';
    if (!contexteSecurise()) h = `<p class="message erreur">${MESSAGES_ERREUR['non-securise']}</p>`;
    else if (E.erreurGps) h = `<p class="message erreur">${esc(MESSAGES_ERREUR[E.erreurGps.code] || E.erreurGps.message)}</p>`;
    else if (E.gpsActif && !E.position) h = `<p>${signalHtml('aucun')}</p>`;
    else if (E.position) {
      const age = Date.now() - E.position.t;
      const q = age > 10000 ? 'perdu' : E.position.acc <= 10 ? 'excellent' : E.position.acc <= 20 ? 'bon' : E.position.acc <= 50 ? 'faible' : 'insuffisant';
      h = `<p>${signalHtml(q, E.position.acc)}</p>${q === 'faible' || q === 'insuffisant' ? '<p class="doux petit">Signal faible : attends quelques secondes à découvert pour une distance plus juste.</p>' : ''}`;
      const c = racine.querySelector('[data-carte-prep]');
      if (c) {
        c.hidden = false;
        if (!carte) carte = creerCarte(c, { suivreParDefaut: true });
        carte.position(E.position.lat, E.position.lon, E.position.acc);
      }
    }
    if (zone.innerHTML !== h) zone.innerHTML = h;
    const btn = racine.querySelector('[data-action=autoriser]');
    if (btn && E.gpsActif) btn.remove();
  }

  function decompte() {
    const d = document.createElement('div');
    d.className = 'decompte';
    let n = 3;
    d.innerHTML = `<div class="n" aria-live="assertive">${n}</div><button class="btn contour" style="width:auto" data-annuler>Annuler le départ</button>`;
    document.body.append(d);
    d.querySelector('[data-annuler]').addEventListener('click', () => { clearInterval(minuteurDecompte); d.remove(); });
    minuteurDecompte = setInterval(() => {
      n--;
      if (n <= 0) { clearInterval(minuteurDecompte); d.remove(); R.demarrer(); return; }
      d.querySelector('.n').textContent = n;
    }, 1000);
  }

  // ---------------- En direct ----------------
  // Carnet de séries (musculation) et minuteur de repos.
  let minuteurRepos = null;
  function exercicesProposes() {
    const ex = (E.seance?.etapes || []).filter((e) => e.nature === 'exercice').map((e) => e.libelle);
    return [...new Set([...ex, 'Squat', 'Fente', 'Pont fessier', 'Gainage', 'Montée sur les mollets', 'Pompes', 'Tirage'])];
  }
  function listeSeries() {
    return E.series?.length ? `<table class="tableau"><thead><tr><th>Exercice</th><th>Rép.</th><th>Charge</th><th></th></tr></thead><tbody>${E.series.map((x, i) => `<tr><td>${esc(x.exercice)}</td><td>${x.repetitions}</td><td>${x.chargeKg != null ? `${String(x.chargeKg).replace('.', ',')} kg` : '—'}</td><td><button class="lien-btn" type="button" data-action="retirer-serie" data-i="${i}" aria-label="Retirer la série ${i + 1}">Retirer</button></td></tr>`).join('')}</tbody></table>` : '<p class="petit doux">Aucune série notée.</p>';
  }
  function carnetHtml() {
    return `<h2 class="section">Séries</h2>
      <form class="pile" data-serie novalidate>
        <div class="champ"><label for="se-ex">Exercice</label><input id="se-ex" name="exercice" type="text" list="se-liste" maxlength="60" value="${esc(E.series?.at(-1)?.exercice || exercicesProposes()[0])}"><datalist id="se-liste">${exercicesProposes().map((x) => `<option value="${esc(x)}">`).join('')}</datalist></div>
        <div class="ligne" style="gap:10px"><div class="champ flex1"><label for="se-rep">Répétitions</label><input id="se-rep" name="repetitions" type="number" inputmode="numeric" min="1" max="500" value="${E.series?.at(-1)?.repetitions || 8}"></div>
          <div class="champ flex1"><label for="se-kg">Charge (kg, facultatif)</label><input id="se-kg" name="chargeKg" type="text" inputmode="decimal" value="${E.series?.at(-1)?.chargeKg ?? ''}"></div></div>
        <button class="btn secondaire" type="submit">Noter la série</button></form>
      <div data-series>${listeSeries()}</div>
      <div class="ligne" style="gap:8px;flex-wrap:wrap"><span class="petit">Repos :</span>${[45, 60, 90, 120].map((s) => `<button class="puce" type="button" data-action="repos" data-s="${s}">${s} s</button>`).join('')}<strong data-repos aria-live="polite"></strong></div>`;
  }
  function demarrerRepos(sec) {
    clearInterval(minuteurRepos);
    const fin = Date.now() + sec * 1000;
    const zone = racine.querySelector('[data-repos]');
    const maj = () => {
      const reste = Math.max(0, Math.round((fin - Date.now()) / 1000));
      if (zone) zone.textContent = reste ? `${Math.floor(reste / 60)}:${String(reste % 60).padStart(2, '0')}` : 'Repos terminé';
      if (!reste) { clearInterval(minuteurRepos); if (E.voix.vibrations !== false) R.vibrer(); if (E.voix.active) dire('Repos terminé.'); }
    };
    maj();
    minuteurRepos = setInterval(maj, 500);
  }

  function blocDirect() {
    if (!E.direct) return `<div class="ligne espace"><span class="petit"><strong>Suivi en direct</strong><br><span class="doux">Partage un lien temporaire avec tes proches. Position approximative par défaut.</span></span><button class="btn petit secondaire" data-action="direct" style="width:auto">Partager</button></div>`;
    return `<div class="ligne espace"><span class="petit"><strong>Suivi en direct actif</strong>${E.direct.precis ? ' · position précise' : ' · position approximative (≈ 1 km)'}<br><span class="doux">Jusqu’à ${F.heure(E.direct.expireLe)}${E.direct.erreur ? ` · dernier envoi en échec : ${esc(E.direct.erreur)}` : ''}</span></span><span class="etiquette ok">En direct</span></div>
      <div class="boutons"><button class="btn petit secondaire" data-action="direct-copier">Copier le lien</button><button class="btn petit danger" data-action="direct-arreter">Arrêter le partage</button></div>`;
  }

  function rendreDirect() {
    const sp = sportDe(E.sport);
    racine.innerHTML = `<header class="entete"><span data-signal></span><h1 class="sr">Sortie en cours</h1><span class="flex1"></span>
        <span class="etiquette" data-etat-sortie></span>
        <button class="btn-icone" data-action="voix-rapide" aria-pressed="${E.voix.active}" aria-label="Annonces vocales">${icone(E.voix.active ? 'voix' : 'muet')}</button></header>
      <div class="ecran-sortie">
        ${E.avecGps ? '<div data-carte class="carte direct"></div>' : ''}
        <div data-guidage></div>
        <p class="pause-auto" data-pause-auto role="status" hidden>${icone('pause')}<span data-m="pauseAuto">Pause automatique</span></p>
        <div class="chrono"><div class="v" data-m="duree">0:00</div><div class="l">Temps en mouvement</div></div>
        ${E.avecGps ? `<div class="mesures-cles">
          <div class="stat cle"><div class="l">Distance</div><div class="v"><span data-m="distance">—</span><small>${F.uniteDistance(unites())}</small></div></div>
          <div class="stat cle"><div class="l">${sp.mesure === 'vitesse' ? 'Vitesse instantanée' : 'Allure instantanée'}</div><div class="v"><span data-m="allureInst">—</span><small>${uniteAllure(E.sport)}</small></div></div>
        </div>` : ''}
        <div class="mesures">
          ${E.avecGps ? `<div class="stat"><div class="l">${sp.mesure === 'vitesse' ? 'Vitesse moyenne' : 'Allure moyenne'}</div><div class="v"><span data-m="allureMoy">—</span><small>${uniteAllure(E.sport)}</small></div></div>
          <div class="stat"><div class="l">${sp.mesure === 'vitesse' ? 'Vitesse du tour' : 'Allure du tour'}</div><div class="v"><span data-m="allureTour">—</span><small>${uniteAllure(E.sport)}</small></div></div>
          <div class="stat"><div class="l">${sp.mesure === 'vitesse' ? 'Vitesse (dernière minute)' : 'Allure (dernière minute)'}</div><div class="v"><span data-m="allureRec">—</span><small>${uniteAllure(E.sport)}</small></div></div>` : ''}
          <div class="stat fc" data-tuile-fc hidden><div class="l">${icone('coeur')} Fréquence cardiaque</div><div class="v"><span data-m="fc">—</span><small>bpm</small></div><div class="tres-petit doux" data-m="fcEtat"></div></div>
          <div class="stat"><div class="l">Temps écoulé</div><div class="v" data-m="ecoule">—</div></div>
          <div class="stat"><div class="l" data-m="tourLib">Tour 1</div><div class="v" data-m="tour">—</div></div>
          <div class="stat"><div class="l">Dernier tour</div><div class="v" data-m="dernierTour">—</div></div>
        </div>
        <p class="tres-petit doux" data-m="note"></p>
        ${E.avecGps ? `<div class="bloc pile" data-direct>${blocDirect()}</div>` : ''}
        ${['renforcement', 'mobilite'].includes(E.sport) ? `<section class="bloc pile" data-carnet>${carnetHtml()}</section>` : ''}
        <p class="tres-petit doux">${sourceGps() === 'native' ? 'Application native : le suivi continue écran verrouillé.' : 'Version web : garde BENEX ATHLETIC ouverte et l’écran allumé. Le navigateur peut suspendre le GPS si l’écran se verrouille ; l’interruption sera alors indiquée.'}</p>
        <div class="commandes fixes">
          <button class="commande" data-action="tour"><span class="rond">${icone('tour')}</span>Tour</button>
          <button class="commande principale" data-action="pause"><span class="rond" data-pause-ico>${icone('pause')}</span><span data-pause-lib>Pause</span></button>
          <button class="commande stop" data-action="terminer"><span class="rond">${icone('stop')}</span>Terminer</button>
        </div>

      </div>`;
    if (E.avecGps) {
      carte = creerCarte(racine.querySelector('[data-carte]'), { suivreParDefaut: true });
      carte.tracer(E.trace.segments);
    }
    majDirect();
  }

  let nbPointsDessines = -1;
  function majDirect() {
    const s = R.instantane();
    if (!s) return;
    const set = (k, v) => { const el = racine.querySelector(`[data-m="${k}"]`); if (el && el.textContent !== v) el.textContent = v; };
    racine.querySelector('[data-signal]').innerHTML = signalHtml(s.signal, s.precision);
    const et = racine.querySelector('[data-etat-sortie]');
    et.textContent = s.pauseAuto ? 'Pause auto' : s.enPause ? 'En pause' : s.arret ? 'À l’arrêt' : 'En cours';
    et.className = `etiquette ${s.enPause || s.pauseAuto ? 'alerte' : 'ok'}`;
    // Pause automatique (lot G1) : bandeau visible et annoncé, la sortie reprend quand on repart.
    const pa = racine.querySelector('[data-pause-auto]');
    if (pa) {
      pa.hidden = !s.pauseAuto;
      set('pauseAuto', 'Pause automatique : tu es à l’arrêt, la sortie reprendra quand tu repars.');
    }
    // Fréquence cardiaque (lot G4) : tuile affichée dès qu'un capteur est branché.
    const tfc = racine.querySelector('[data-tuile-fc]');
    if (tfc) {
      tfc.hidden = !s.capteurFc && s.fc == null;
      tfc.classList.toggle('vivant', s.fc != null);
      set('fc', s.fc != null ? String(Math.round(s.fc)) : '—');
      const ce = s.capteurFc?.etat;
      set('fcEtat', s.fc != null ? (s.capteurFc?.nom || '') : ce === 'recherche' ? 'Recherche du capteur…' : ce === 'reconnexion' ? 'Connexion perdue, nouvel essai…' : 'Pas de mesure récente');
    }
    set('duree', F.duree(s.dureeMs));
    set('ecoule', F.duree(s.ecouleMs));
    if (E.avecGps) {
      set('distance', F.distanceValeur(s.distanceM, unites()));
      set('allureMoy', valeurAllure(s.allureMoyenne, E.sport).replace(/ km\/h| mi\/h/, ''));
      set('allureRec', valeurAllure(s.allureRecente, E.sport).replace(/ km\/h| mi\/h/, ''));
      set('allureInst', valeurAllure(s.allureInstantanee, E.sport).replace(/ km\/h| mi\/h/, ''));
      set('allureTour', valeurAllure(s.allureTour, E.sport).replace(/ km\/h| mi\/h/, ''));
    }
    set('tourLib', `Tour ${s.tourCourant.n}${s.tourCourant.distanceM != null ? ` · ${F.distance(s.tourCourant.distanceM, unites())}` : ''}`);
    set('tour', F.duree(s.tourCourant.dureeMs));
    set('dernierTour', s.dernierTour ? F.duree(s.dernierTour.dureeMs) : '—');
    set('note', [
      s.lacunes ? `${s.lacunes} perte${s.lacunes > 1 ? 's' : ''} de signal : la distance de ces passages n’est pas comptée.` : '',
      E.trace.interruptions.length ? `Application interrompue ${E.trace.interruptions.length} fois.` : '',
      s.signal === 'perdu' ? 'Signal GPS perdu : la distance reprendra au prochain point valable.' : '',
      E.erreurGps ? (MESSAGES_ERREUR[E.erreurGps.code] || E.erreurGps.message) : '',
    ].filter(Boolean).join(' '));
    racine.querySelector('[data-pause-ico]').innerHTML = icone(s.enPause ? 'lecture' : 'pause');
    racine.querySelector('[data-pause-lib]').textContent = s.enPause ? 'Reprendre' : 'Pause';
    if (carte) {
      const n = E.trace.segments.reduce((a, x) => a + x.length, 0) + E.trace.segments.length;
      if (n !== nbPointsDessines) { carte.tracer(E.trace.segments); nbPointsDessines = n; }
      if (E.position) carte.position(E.position.lat, E.position.lon, E.position.acc);
    }
    const g = racine.querySelector('[data-guidage]');
    if (s.guidage) {
      const gd = s.guidage;
      if (gd.termine) g.innerHTML = '<div class="message ok">Séance terminée. Termine l’enregistrement quand tu veux.</div>';
      else {
        const e = gd.etape;
        const reste = e.mesure === 'duree' ? F.duree((gd.reste || 0) * 1000) : gd.reste == null ? 'GPS requis' : F.distance(gd.reste, unites());
        const rep = e.repetition ? ` ${e.repetition.n}/${e.repetition.total}` : '';
        g.innerHTML = `<div class="guidage nature-${e.nature}"><div class="entete-etape">
            <div class="ligne espace"><span class="etiquette">Étape ${gd.index + 1} sur ${gd.total}</span><button class="lien-btn" data-action="etape-suivante">Étape suivante</button></div>
            <div class="ligne espace"><span class="nom">${esc(e.libelle)}${rep}</span><span class="reste">${reste}</span></div>
            <span class="doux petit">${esc(e.consigne || '')} · ${esc(['effort', 'course'].includes(e.nature) ? libelleCible(E.seance) : 'Récupère')}</span></div>
          <div class="barre"><i style="width:${Math.round(gd.fait * 100)}%"></i></div>
          <div class="pied"><span>Temps d’étape ${F.duree(gd.tempsEtapeMs)}</span><span>${gd.suivante ? `Ensuite : ${esc(gd.suivante.libelle)}` : 'Dernière étape'}</span></div></div>`;
      }
    } else if (g.innerHTML) g.innerHTML = '';
  }

  // ---------------- Interruption ----------------
  function rendreInterruption() {
    const s = R.instantane();
    racine.innerHTML = `${entete('Sortie interrompue')}<div class="ecran-sortie">
      <p class="message alerte">L’application s’est fermée ou a été rechargée pendant ta sortie. Dernière sauvegarde : ${F.heure(E.sauveLe)}. Le temps sans suivi ne sera pas mesuré et sera signalé.</p>
      <div class="mesures"><div class="stat"><div class="l">Distance mesurée</div><div class="v">${E.avecGps ? F.distance(s.distanceM, unites()) : '—'}</div></div>
        <div class="stat"><div class="l">Temps jusqu’à la sauvegarde</div><div class="v">${F.duree(E.sauveLe - E.trace.debut)}</div></div></div>
      <div class="boutons">
        <button class="btn" data-action="reprendre-interruption">Reprendre la sortie</button>
        <button class="btn secondaire" data-action="terminer-interruption">Terminer à la dernière sauvegarde</button>
        <button class="btn danger" data-action="abandonner">Supprimer cette sortie</button>
      </div></div>`;
  }

  // ---------------- Résumé ----------------
  let seancesDuJour = [], preselection = '';
  async function preparerRattachement() {
    try {
      const plan = await chargerPlan();
      const jour = isoLocal(E.trace.debut);
      seancesDuJour = plan ? toutesSeances(plan).filter((x) => x.date === jour) : [];
      const lancee = E.seance?.source === 'plan' ? E.seance.id : '';
      const compatible = seancesDuJour.find((x) => x.type !== 'competition' && (typeSeance(x.type)?.sport === E.sport || (['course', 'trail', 'piste'].includes(E.sport) && ['course', 'trail', 'piste'].includes(typeSeance(x.type)?.sport))));
      preselection = lancee || compatible?.id || '';
    } catch { seancesDuJour = []; }
  }

  function rendreResume() {
    const r = E.resume;
    const sp = sportDe(E.sport);
    racine.innerHTML = `${entete('Sortie terminée')}
    <div class="ecran-sortie">
      ${E.avecGps ? `<div data-carte class="carte haute"></div>
        <div class="segment" role="group" aria-label="Affichage du tracé"><button type="button" data-action="vue-moi" aria-pressed="true">Ton tracé</button><button type="button" data-action="vue-autres" aria-pressed="false">Si tu la publies</button></div>` : ''}
      ${essaiArme() ? '<p class="message info petit">Essai terrain : le rapport de cette sortie (GPS, écran verrouillé, batterie, voix, vibrations) est dans <a href="#/essai-terrain">Essai terrain</a>.</p>' : ''}
      ${r.complet ? '' : `<div class="message alerte"><strong>Sortie incomplète</strong> : elle sera enregistrée et comptée dans ton volume, mais pas dans tes records.<ul style="margin:6px 0 0 18px">${r.raisons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`}
      <div class="mesures">
        ${E.avecGps ? `<div class="stat"><div class="l">Distance</div><div class="v">${F.distanceValeur(r.distanceM, unites())}<small>${F.uniteDistance(unites())}</small></div></div>
        <div class="stat"><div class="l">${sp.mesure === 'vitesse' ? 'Vitesse moyenne' : 'Allure moyenne'}</div><div class="v">${valeurAllure(r.allureSecKm, E.sport)}<small>${sp.mesure === 'vitesse' ? '' : uniteAllure(E.sport)}</small></div></div>` : ''}
        <div class="stat"><div class="l">Temps en mouvement</div><div class="v">${F.duree(r.dureeMs)}</div></div>
        <div class="stat"><div class="l">Temps écoulé</div><div class="v">${F.duree(r.ecouleMs)}</div></div>
        ${r.pausesMs > 0 ? `<div class="stat large"><div class="l">Pauses</div><div class="v">${F.duree(r.pausesMs)}</div></div>` : ''}
      </div>
      ${E.avecGps ? `<p class="tres-petit doux">Mesure : ${r.nbPoints} positions GPS gardées ; ${r.rejets.precision} rejetées car trop imprécises, ${r.rejets.saut} rejetées comme sauts. ${r.lacunes.nb ? `${r.lacunes.nb} perte${r.lacunes.nb > 1 ? 's' : ''} de signal (${Math.round(r.lacunes.dureeMs / 1000)} s, environ ${F.distance(r.lacunes.ecartM, unites())} en ligne droite non comptés).` : 'Aucune perte de signal.'} ${r.interruptions.nb ? `Application interrompue ${r.interruptions.nb} fois (${Math.round(r.interruptions.dureeMs / 1000)} s).` : ''}</p>` : ''}
      ${r.tours.length ? `<section class="bloc"><h2 class="section">Tours</h2><ul class="liste">${r.tours.map((t) => `<li class="ligne espace" style="padding:8px 0"><span>${t.fin ? 'Fin' : `Tour ${t.n}`}</span><span>${F.duree(t.dureeMs)}</span><span class="doux">${t.distanceM != null ? F.distance(t.distanceM, unites()) : ''}</span><span class="doux">${t.allureSecKm ? F.allure(t.allureSecKm, unites()) : ''}</span></li>`).join('')}</ul></section>` : ''}
      ${r.kilometres.length ? `<section class="bloc"><h2 class="section">Par kilomètre</h2><ul class="liste">${r.kilometres.map((k) => `<li class="ligne espace" style="padding:8px 0"><span>${k.partiel ? `${F.distance(k.distanceM)} (partiel)` : `Km ${k.n}`}</span><span>${F.duree(k.dureeMs)}</span></li>`).join('')}</ul></section>` : ''}
      ${E.series?.length ? `<section class="bloc"><h2 class="section">Séries</h2>${listeSeries()}</section>` : ''}
      <form class="pile" novalidate data-form-resume>
        ${seancesDuJour.length ? `<div class="champ"><label for="rattacher">Rattacher au plan</label><select id="rattacher" name="seanceId"><option value="">Aucune séance</option>${seancesDuJour.map((x) => `<option value="${esc(x.id)}" ${preselection === x.id ? 'selected' : ''}>${esc(x.libelle || typeSeance(x.type)?.libelle || x.type)}${x.type === 'competition' ? ' (course)' : ''}</option>`).join('')}</select>
          <p class="aide">${seancesDuJour.some((x) => x.type === 'competition') ? 'Une course n’est « réalisée » qu’une fois rattachée ou son résultat confirmé.' : 'La séance du jour passera « réalisée ».'}</p></div>` : ''}
        <p class="message petit">${icone('verrou')} <strong>Ta sortie sera enregistrée en privé.</strong> Elle alimente ton historique, tes statistiques et ton plan. La publier dans le fil est une étape séparée, que tu choisis ensuite.</p>
        <div class="champ"><label for="titre">Titre</label><input id="titre" name="titre" type="text" maxlength="80" value="${esc(titreParDefaut(E.sport, E.trace.debut))}"></div>
        <div class="champ"><label for="legende">Notes (facultatif)</label><textarea id="legende" name="legende" maxlength="2000" placeholder="Sensations, météo, parcours…"></textarea></div>
        <div class="champ"><span class="label">Photos (facultatif, ${MAX_PHOTOS} au plus)</span>
          <div class="galerie" data-photo-apercu></div>
          <label class="btn secondaire">${icone('photo')} <span data-photo-lib>Ajouter des photos</span><input type="file" accept="image/*" multiple name="photo" class="sr"></label>
          <p class="aide">JPEG, PNG ou WebP. HEIC (iPhone) : seulement si ton navigateur le lit ; sinon exporte en JPEG depuis Photos. Chaque photo est réduite à 1600 px et ses métadonnées (dont la position) sont retirées avant l’envoi. Le serveur n’accepte que du JPEG déjà préparé.</p></div>
        <div class="boutons"><button class="btn" type="submit" data-suite="detail">Enregistrer</button>
          <button class="btn secondaire" type="submit" data-suite="publier">Enregistrer puis publier</button>
          <button class="btn danger" type="button" data-action="abandonner">Supprimer cette sortie</button></div>
      </form>
    </div>`;
    if (E.avecGps) {
      carte = creerCarte(racine.querySelector('[data-carte]'));
      dessinerResume();
    }
  }

  function dessinerResume() {
    if (!carte) return;
    const rayon = Number(etat.moi.profil?.masquageDefaut ?? 200);
    const segs = E.trace.segments;
    if (apercuAutres) {
      const m = masquer(segs, rayon);
      carte.tracer(m); carte.marqueurs(m, { arrivee: true });
      const pleins = segs.filter((s) => s.length);
      if (pleins.length && rayon) carte.zones([pleins[0][0], pleins[pleins.length - 1][pleins[pleins.length - 1].length - 1]], rayon);
      carte.ajuster(segs);
    } else {
      carte.tracer(segs); carte.marqueurs(segs); carte.ajuster(segs);
    }
  }

  // ---------------- Rendu et événements ----------------
  async function rendre() {
    if (!actif || enregistree) return;
    carte?.detruire(); carte = null; nbPointsDessines = -1;
    phaseAffichee = E.phase;
    if (E.phase === 'inactif' || E.phase === 'preparation') await rendrePreparation();
    else if (E.phase === 'enregistrement') rendreDirect();
    else if (E.phase === 'interrompue') rendreInterruption();
    else if (E.phase === 'termine') { await preparerRattachement(); if (!actif || E.phase !== 'termine') return; rendreResume(); }
  }

  function majSeries() {
    racine.querySelectorAll('[data-series]').forEach((z) => { z.innerHTML = listeSeries(); });
    racine.querySelector('.bloc [data-series]')?.closest('section')?.toggleAttribute('hidden', false);
  }

  async function action(nom, el, e) {
    switch (nom) {
      case 'autoriser': R.activerGps(); break;
      case 'sans-gps': R.sansGps(el.checked); return rendre();
      case 'voix': R.regler({ active: el.checked }); return rendre();
      case 'voix-rapide': R.regler({ active: !E.voix.active }); el.setAttribute('aria-pressed', E.voix.active); el.innerHTML = icone(E.voix.active ? 'voix' : 'muet'); toast(E.voix.active ? 'Annonces vocales activées.' : 'Annonces vocales coupées.'); break;
      case 'retirer-seance': E.seance = null; return rendre();
      case 'seance-jour': {
        const s = await seanceDuJour();
        if (s) { E.seance = { ...s, libelle: typeSeance(s.type)?.libelle }; R.choisirSport(typeSeance(s.type)?.sport || 'course'); }
        return rendre();
      }
      case 'demarrer': {
        if (E.avecGps && !E.gpsActif) R.activerGps();
        if (E.avecGps && E.erreurGps?.code === 'refusee') { toast('Position refusée : active « Continuer sans GPS » ou autorise la position.', 'erreur'); return; }
        if (E.avecGps && !E.position && !(await confirmer('Le GPS cherche encore', 'Aucune position n’a encore été reçue. Tu peux démarrer : la distance commencera au premier point valable.', { oui: 'Démarrer quand même' }))) return;
        decompte(); break;
      }
      case 'annuler': await R.abandonner(); break;
      case 'tour': if (R.tour()) toast(`Tour ${E.trace.tours.length} enregistré.`); break;
      case 'pause': if (E.trace.etat === 'pause') R.reprendre(); else R.pause(); break;
      case 'direct': {
        const choix = await dialogue(`<h2>Suivi en direct</h2><p class="petit doux">Un lien temporaire montre ta progression à qui tu l’envoies : état, durée, distance et position <strong>approximative (≈ 1 km)</strong>. Tu peux l’arrêter à tout moment ; il s’arrête aussi à la fin de la sortie.</p>
          <form class="pile" data-d><div class="champ"><label for="dh">Durée d’accès</label><select id="dh" name="dureeH"><option value="1">1 h</option><option value="2" selected>2 h</option><option value="4">4 h</option><option value="6">6 h</option></select></div>
          <label class="option"><input type="checkbox" name="precis"><span><span class="t">Partager ma position précise</span><br><span class="d">Choix distinct : sans cette case, seule une zone d’environ 1 km est montrée.</span></span></label>
          <button class="btn" type="button" data-ok>Créer le lien</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
        { monter: (d, fermer) => d.querySelector('[data-ok]').addEventListener('click', () => { const f = new FormData(d.querySelector('[data-d]')); fermer({ dureeH: Number(f.get('dureeH')), precis: f.get('precis') === 'on' }); }) });
        if (!choix) return;
        try {
          const d = await R.partagerEnDirect(choix);
          if (navigator.share) await navigator.share({ title: 'Suis ma sortie BENEX ATHLETIC', url: d.url }).catch(() => {});
          else await navigator.clipboard?.writeText(d.url).catch(() => {});
          toast('Lien de suivi créé.');
        } catch (err) { toast(err.message, 'erreur'); }
        racine.querySelector('[data-direct]').innerHTML = blocDirect();
        return;
      }
      case 'direct-copier': await navigator.clipboard?.writeText(E.direct.url).catch(() => {}); toast('Lien copié.'); return;
      case 'direct-arreter': await R.arreterDirect(); toast('Partage arrêté : le lien ne montre plus rien.'); racine.querySelector('[data-direct]').innerHTML = blocDirect(); return;
      case 'retirer-serie': R.retirerSerie(Number(el.dataset.i)); majSeries(); break;
      case 'repos': demarrerRepos(Number(el.dataset.s)); break;
      case 'etape-suivante': R.etapeSuivante(); break;
      case 'terminer':
        if (await confirmer('Terminer la sortie ?', 'Le GPS s’arrête et tu verras le résumé avant d’enregistrer.', { oui: 'Terminer' })) R.terminer();
        break;
      case 'reprendre-interruption': R.reprendreApresInterruption(); break;
      case 'terminer-interruption': R.terminerApresInterruption(); break;
      case 'abandonner':
        if (await confirmer('Supprimer cette sortie ?', 'Elle ne sera pas enregistrée. Cette action est définitive.', { oui: 'Supprimer', danger: true })) {
          await R.abandonner(); toast('Sortie supprimée.'); location.hash = '#/accueil';
        }
        break;
      case 'vue-moi': case 'vue-autres':
        apercuAutres = nom === 'vue-autres';
        racine.querySelectorAll('[data-action^=vue-]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.action === nom));
        dessinerResume(); break;
      default: break;
    }
  }

  return {
    sansNav: true,
    html: '<div data-ecran></div>',
    async apres(r) {
      racine = r.querySelector('[data-ecran]');
      await rendre();
      desabonner = R.abonner(() => {
        if (E.phase !== phaseAffichee) { rendre(); return; }
        if (E.phase === 'enregistrement') majDirect();
        else if (E.phase === 'preparation') majGpsPreparation();
      });
      racine.addEventListener('click', (e) => {
        const el = e.target.closest('[data-action],[data-sport]');
        if (!el) return;
        if (el.dataset.sport) { R.choisirSport(el.dataset.sport); rendre(); return; }
        if (el.tagName === 'INPUT') return;
        if (el.dataset.action !== 'annuler') e.preventDefault();
        action(el.dataset.action, el, e);
      });
      racine.addEventListener('change', async (e) => {
        const el = e.target;
        if (el.dataset.action) return action(el.dataset.action, el, e);
        if (el.dataset.voix) R.regler({ [el.dataset.voix]: el.checked });
        if (el.name === 'photo' && el.files.length) {
          for (const f of [...el.files]) {
            if (photosChoisies.length >= MAX_PHOTOS) { toast(`${MAX_PHOTOS} photos au plus.`, 'erreur'); break; }
            try { photosChoisies.push(await preparerPhoto(f)); } catch (err) { toast(err.message, 'erreur'); }
          }
          el.value = '';
          majPhotos();
        }
      });
      racine.addEventListener('click', (e) => {
        const b = e.target.closest('[data-retirer-photo]');
        if (b) { photosChoisies.splice(Number(b.dataset.retirerPhoto), 1); majPhotos(); }
      });
      racine.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (e.target.matches('[data-serie]')) {
          const fs = new FormData(e.target);
          try { R.ajouterSerie({ exercice: fs.get('exercice'), repetitions: fs.get('repetitions'), chargeKg: fs.get('chargeKg') }); majSeries(); toast(`Série ${E.series.length} notée.`); } catch (err) { toast(err.message, 'erreur'); }
          return;
        }
        const f = new FormData(e.target);
        const suite = e.submitter?.dataset.suite || 'detail';
        e.target.querySelectorAll('[type=submit]').forEach((x) => { x.disabled = true; });
        try {
          enregistree = true;
          const id = await R.enregistrer({ titre: f.get('titre'), legende: f.get('legende'), photos: photosChoisies, ...(f.has('seanceId') ? { seanceId: f.get('seanceId') } : {}) });
          const { envoyerFile } = await import('../sync.mjs');
          const envoyees = await Promise.race([envoyerFile(), new Promise((ok) => setTimeout(() => ok(0), 8000))]);
          toast(envoyees ? 'Sortie enregistrée (privée).' : 'Sortie gardée sur l’appareil : elle sera envoyée dès que le serveur sera joignable.');
          location.hash = envoyees && suite === 'publier' ? `#/publier/${id}` : `#/activite/${id}`;
        } catch (err) {
          enregistree = false; toast(err.message, 'erreur');
          e.target.querySelectorAll('[type=submit]').forEach((x) => { x.disabled = false; });
        }
      });
    },
    quitter() {
      actif = false;
      desabonner?.();
      clearInterval(minuteurDecompte);
      document.querySelector('.decompte')?.remove();
      carte?.detruire();
      if (E.phase === 'preparation') R.abandonner();
    },
  };
}
