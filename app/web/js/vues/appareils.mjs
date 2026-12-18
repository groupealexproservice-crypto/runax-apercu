// Connexions : pour chaque service, ses capacités, l'autorisation accordée, le dernier import
// et la révocation. Aucune intégration n'est présentée comme active sans être configurée et testée.
// Strava et agenda Google passent par OAuth : BENEX ATHLETIC ne voit jamais ton mot de passe.

import { api, urlApi } from '../api.mjs';
import { chargerActivites } from '../etat.mjs';
import { entete, icone, esc, toast, confirmer } from '../ui.mjs';
import { sourceGps, etatPermission } from '../gps.mjs';
import { etatSante, autoriserSante, importerSante } from '../sante-native.mjs';
import * as F from '../../../shared/format.mjs';

const INTEGRATIONS = [
  ['Apple Santé (HealthKit)', 'Importer les séances autorisées (lecture seule). Passerelle préparée dans l’application iPhone native, pas encore essayée sur un téléphone ni publiée : capacité HealthKit et ton accord dans iOS nécessaires.'],
  ['Apple Watch', 'Les sorties enregistrées sur la montre arrivent par Apple Santé (passerelle ci-dessus). La montre ne diffuse pas sa fréquence cardiaque en Bluetooth vers d’autres applications. Guider et enregistrer sur la montre : application watchOS à construire (compte développeur Apple).'],
  ['Health Connect (Android)', 'Importer les séances autorisées (lecture seule). Passerelle préparée dans l’application Android native, pas encore essayée sur un téléphone ni publiée.'],
  ['Wear OS (Samsung, Pixel…)', 'Les séances synchronisées dans Health Connect arrivent par la passerelle Android ci-dessus. Application montre Android à construire.'],
  ['Garmin', 'Déjà possible : fréquence cardiaque en direct (diffusion Bluetooth de la montre) et import des fichiers FIT, GPX ou TCX dans « Capteurs et montres ». Synchronisation automatique du compte Garmin Connect : préparée mais désactivée, accord du programme développeur Garmin à obtenir.'],
  ['COROS, Polar, Suunto, Fitbit', 'Synchronisation automatique : accès développeur à demander à chaque fournisseur (Fitbit passe désormais par Google Health). En attendant : fichier FIT, GPX ou TCX de la montre, puis import dans « Capteurs et montres » ; fréquence cardiaque en Bluetooth pour les modèles qui la diffusent.'],
  ['Agenda Microsoft 365', 'Lecture des seules plages libres ou occupées, comme pour Google : application à enregistrer chez Microsoft. En attendant : créneaux manuels dans ton plan, et export .ics ci-dessous.'],
  ['Autre assistant', 'Aucune donnée n’est transmise à un assistant externe. Un connecteur ne sera proposé qu’avec un service identifié et ton accord.'],
];

export default async function vue() {
  const natif = sourceGps() === 'native';
  const [permission, cal, acts, services] = await Promise.all([
    etatPermission().catch(() => 'inconnue'),
    api('/api/plan/calendrier').catch(() => ({ actif: false })),
    chargerActivites().catch(() => []),
    api('/api/connexions').catch(() => []),
  ]);
  const sante = natif ? await etatSante() : null;
  const retour = new URLSearchParams(location.hash.split('?')[1] || '').get('connexion');
  const MESSAGES_RETOUR = { ok: ['Connexion établie.', ''], refus: ['Connexion annulée : aucune autorisation donnée.', 'erreur'], portee: ['Autorisation incomplète : coche l’accès demandé pour continuer.', 'erreur'], invalide: ['Lien de retour expiré ou invalide : recommence depuis BENEX ATHLETIC.', 'erreur'], erreur: ['Le service n’a pas répondu. Réessaie plus tard.', 'erreur'] };
  let conflits = null;
  const imports = acts.filter((a) => a.source === 'gpx');
  const dernierImport = imports.reduce((m, a) => Math.max(m, a.debut), 0);
  const permLib = { accordee: ['Accordée', 'ok'], refusee: ['Refusée', 'erreur'], 'a-demander': ['Demandée au départ d’une sortie', 'info'] }[permission] || ['Inconnue', 'info'];
  let urlCal = null;

  const blocAgenda = () => `<section class="bloc pile" data-agenda><h3>${icone('evenement')} Agenda (.ics)</h3>
    <p class="petit doux">Seules tes séances BENEX ATHLETIC sont publiées, avec un identifiant stable : une séance déplacée met à jour le même événement, sans doublon. L’heure d’une course suit le fuseau de l’épreuve.</p>
    <div class="ligne espace"><span class="petit">${cal.actif ? `Lien actif depuis le ${F.dateLongue(cal.creeLe)}${cal.dernierAcces ? ` · dernière lecture par ton agenda le ${F.dateHeure(cal.dernierAcces)}` : ' · pas encore lu'}` : 'Aucun lien d’abonnement'}</span><span class="etiquette ${cal.actif ? 'ok' : ''}">${cal.actif ? 'Actif' : 'Inactif'}</span></div>
    ${urlCal ? `<div class="champ"><label for="url-cal">Lien à ajouter dans ton agenda (montré une seule fois)</label><input id="url-cal" readonly value="${esc(urlCal)}"></div><button class="btn secondaire petit" data-action="copier">Copier le lien</button>` : ''}
    <div class="boutons"><button class="btn petit" data-action="creer">${cal.actif ? 'Créer un nouveau lien (l’ancien cesse de marcher)' : 'Créer un lien d’abonnement'}</button>
      ${cal.actif ? '<button class="btn contour petit" data-action="revoquer">Révoquer le lien</button>' : ''}
      <a class="btn contour petit" href="${urlApi('/api/plan/calendrier.ics')}" download="runax-plan.ics">Télécharger le fichier .ics</a></div></section>`;

  const DESCRIPTIONS = {
    strava: 'Importer tes sorties Strava (90 derniers jours, puis les nouvelles). Elles restent privées, dans ton historique et tes statistiques ; elles ne servent ni à l’assistant IA, ni au calcul de ton plan, ni aux défis (règles de l’API Strava). Pour qu’une séance compte, enregistre-la avec BENEX ATHLETIC ou importe le fichier GPX.',
    google: 'Lire uniquement tes plages occupées (ni titres, ni invités, ni lieux), à la demande, pour repérer les séances qui ne rentrent pas dans ta journée. Rien n’est enregistré.',
  };
  const carteService = (s) => {
    const etiquette = !s.configure ? ['Non relié', ''] : s.etat === 'a_reconnecter' ? ['À reconnecter', 'alerte'] : s.connecte ? ['Connecté', 'ok'] : ['Non connecté', ''];
    return `<li class="service" data-service="${s.id}"><div class="ligne espace"><span class="flex1"><strong>${esc(s.nom)}</strong>${s.compte ? ` <span class="doux petit">· ${esc(s.compte)}</span>` : ''}</span><span class="etiquette ${etiquette[1]}">${etiquette[0]}</span></div>
      <span class="doux petit">${esc(DESCRIPTIONS[s.id] || '')}</span>
      ${!s.configure ? '<span class="tres-petit doux">L’équipe BENEX ATHLETIC doit d’abord enregistrer l’application auprès du service (identifiants dans les variables d’environnement du serveur).</span>'
    : s.connecte ? `<span class="tres-petit doux">Autorisé le ${F.dateLongue(s.depuis)}${s.synchroLe ? ` · dernière lecture ${F.dateHeure(s.synchroLe)}` : ''}${s.id === 'strava' ? ` · ${s.importees} sortie${s.importees > 1 ? 's' : ''} importée${s.importees > 1 ? 's' : ''}` : ''}</span>
        <div class="boutons">${s.etat === 'a_reconnecter' ? `<button class="btn petit" data-connecter="${s.id}">Reconnecter</button>` : s.id === 'strava' ? '<button class="btn petit" data-importer>Importer mes sorties</button>' : '<button class="btn petit" data-agenda-google>Vérifier mes 14 prochains jours</button>'}
        <button class="btn contour petit" data-deconnecter="${s.id}">Déconnecter</button></div>`
    : `<div class="boutons"><button class="btn petit" data-connecter="${s.id}">Connecter ${esc(s.nom)}</button></div>`}
      ${s.id === 'google' && conflits ? `<div class="pile">${conflits.conflits.length ? conflits.conflits.map((c) => `<p class="message alerte petit">${F.jourIso(c.date)} : ${esc(c.libelle)} (${c.dureeMin} min), mais au plus ${c.plusLongLibreMin} min libres d’affilée entre 6 h et 22 h. <a href="#/entrainement/seance/${encodeURIComponent(c.seanceId)}">Ouvrir la séance</a> (version courte ou déplacement).</p>`).join('') : '<p class="message ok petit">Toutes tes séances des 14 prochains jours trouvent un créneau libre.</p>'}</div>` : ''}</li>`;
  };

  return {
    html: `${entete('Connexions', { retour: '#/vous' })}<div class="contenu pile">
      <section class="bloc"><h3>Services en ligne</h3><p class="petit doux">Connexion par l’écran officiel du service : tu choisis ce que tu autorises, et tu peux tout retirer ici ou chez le service.</p><ul class="liste" data-services>${services.map(carteService).join('')}</ul>
        ${sante ? `<div class="bloc compact pile" data-sante><div class="ligne espace"><strong>${sante.plateforme === 'android' ? 'Health Connect' : 'Apple Santé'}</strong><span class="etiquette ${sante.disponible ? 'info' : ''}">${sante.disponible ? 'Disponible · non essayé' : 'Indisponible'}</span></div>
          <span class="doux petit">${sante.disponible ? 'Lecture seule des séances (type, durée, distance) des 30 derniers jours, après ton accord dans l’écran du système. Elles comptent pour ton plan, mais ne sont pas transmises à l’assistant IA.' : esc(sante.raison || '')}</span>
          ${sante.disponible ? '<div class="boutons"><button class="btn petit" data-sante-importer>Autoriser et importer</button></div>' : ''}</div>` : ''}</section>
      <section class="bloc"><h3>Capteurs et montres</h3><p class="petit doux">Autorisations (position, écran verrouillé, fréquence cardiaque), pause automatique, ceinture ou montre en Bluetooth, import FIT, GPX ou TCX.</p>
        <div class="boutons"><a class="btn petit" href="#/capteurs">Ouvrir Capteurs et montres</a></div></section>
      <section class="bloc"><h3>Actives</h3><ul class="liste">
        <li class="element"><span class="ico">${icone('position')}</span><span class="flex1"><strong>GPS de ce téléphone</strong><br><span class="doux petit">${natif ? 'Application native : suivi possible écran verrouillé.' : 'Version web : suivi tant que BENEX ATHLETIC reste ouverte, écran allumé.'} Position lue seulement pendant une sortie. Révocation : réglages du navigateur ou du téléphone. <a href="#/essai-terrain">Faire un essai terrain</a></span></span><span class="etiquette ${permLib[1]}">${permLib[0]}</span></li>
        <li class="element"><span class="ico">${icone('telecharger')}</span><span class="flex1"><strong>Fichiers GPX (montre, autre application)</strong><br><span class="doux petit">${imports.length ? `${imports.length} sortie${imports.length > 1 ? 's' : ''} importée${imports.length > 1 ? 's' : ''}, dernière du ${F.dateLongue(dernierImport)}` : 'Aucun import'}. Un même fichier n’est importé qu’une fois ; une sortie proche d’une autre est « à vérifier » et ne compte qu’une fois. <a href="#/historique">Importer</a></span></span><span class="etiquette ok">Disponible</span></li>
      </ul></section>
      <div data-zone-agenda>${blocAgenda()}</div>
      <section class="bloc"><h3>Non connectées</h3><p class="petit doux">Pour chacune : ce qu’elle apporterait et ce qu’il manque. Aucune ne te demandera ton mot de passe d’un autre service.</p>
        <ul class="liste">${INTEGRATIONS.map(([n, d]) => `<li class="element"><span class="ico">${icone('montre')}</span><span class="flex1"><strong>${esc(n)}</strong><br><span class="doux petit">${esc(d)}</span></span><span class="etiquette">Non connecté</span></li>`).join('')}</ul></section>
      <section class="bloc"><h3>Données de santé</h3><p class="petit">BENEX ATHLETIC n’enregistre aujourd’hui ni fréquence cardiaque, ni cadence, ni calories. Le seul élément lié à la santé est ton journal de ressentis (Récupération), privé et activé seulement avec ton accord. Avant toute lecture de données de santé d’un service tiers, BENEX ATHLETIC te demandera ton consentement en précisant les données et leur usage.</p></section>
    </div>`,
    apres(r) {
      if (retour) { const [id, res] = retour.split('-'); const m = MESSAGES_RETOUR[res]; if (m) toast(`${services.find((x) => x.id === id)?.nom || ''} : ${m[0]}`, m[1]); history.replaceState(null, '', '#/appareils'); }
      const liste = r.querySelector('[data-services]');
      const redessiner = async () => { services.splice(0, services.length, ...(await api('/api/connexions'))); liste.innerHTML = services.map(carteService).join(''); };
      liste.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        b.disabled = true;
        try {
          if (b.dataset.connecter) { location.href = (await api(`/api/connexions/${b.dataset.connecter}/debut`, { methode: 'POST' })).url; return; }
          if (b.matches('[data-importer]')) {
            const res = await api('/api/connexions/strava/importer', { methode: 'POST' });
            await chargerActivites({ forcer: true }).catch(() => {});
            toast(`${res.importees} sortie(s) importée(s)${res.deja ? `, ${res.deja} déjà là` : ''}${res.aVerifier ? `, ${res.aVerifier} à vérifier (doublon possible)` : ''}.`);
          }
          if (b.matches('[data-agenda-google]')) conflits = await api('/api/connexions/google/occupe?jours=14');
          if (b.dataset.deconnecter) {
            const s = services.find((x) => x.id === b.dataset.deconnecter);
            const texte = s.id === 'strava' ? `L’accès est révoqué chez Strava et les ${s.importees} sortie(s) importée(s) de Strava sont supprimées de BENEX ATHLETIC. Tes sorties enregistrées avec BENEX ATHLETIC ne changent pas.` : 'L’accès à ton agenda est révoqué chez Google.';
            if (!(await confirmer(`Déconnecter ${s.nom} ?`, texte, { oui: 'Déconnecter', danger: true }))) { b.disabled = false; return; }
            await api(`/api/connexions/${s.id}`, { methode: 'DELETE' });
            if (s.id === 'strava') await chargerActivites({ forcer: true }).catch(() => {});
            if (s.id === 'google') conflits = null;
            toast(`${s.nom} déconnecté.`);
          }
          await redessiner();
        } catch (err) { toast(err.message, 'erreur'); b.disabled = false; }
      });
      r.querySelector('[data-sante-importer]')?.addEventListener('click', async (e) => {
        e.target.disabled = true;
        try {
          await autoriserSante();
          const res = await importerSante({ jours: 30 });
          await chargerActivites({ forcer: true }).catch(() => {});
          toast(`${res.importees} séance(s) importée(s)${res.deja ? `, ${res.deja} déjà là` : ''}${res.aVerifier ? `, ${res.aVerifier} à vérifier` : ''}.`);
        } catch (err) { toast(err.message, 'erreur'); }
        e.target.disabled = false;
      });
      const zone = r.querySelector('[data-zone-agenda]');
      zone.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-action]');
        if (!b) return;
        try {
          if (b.dataset.action === 'creer') {
            urlCal = (await api('/api/plan/calendrier', { methode: 'POST' })).url;
            Object.assign(cal, await api('/api/plan/calendrier'));
            toast('Lien créé : ajoute-le dans ton agenda (abonnement par URL).');
          }
          if (b.dataset.action === 'revoquer') {
            if (!(await confirmer('Révoquer le lien ?', 'Ton agenda ne recevra plus les séances BENEX ATHLETIC. Les événements déjà affichés peuvent rester jusqu’à sa prochaine mise à jour.', { oui: 'Révoquer', danger: true }))) return;
            await api('/api/plan/calendrier', { methode: 'DELETE' });
            urlCal = null; cal.actif = false;
            toast('Lien révoqué.');
          }
          if (b.dataset.action === 'copier') { await navigator.clipboard.writeText(urlCal); toast('Lien copié.'); return; }
          zone.innerHTML = blocAgenda();
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
  };
}
