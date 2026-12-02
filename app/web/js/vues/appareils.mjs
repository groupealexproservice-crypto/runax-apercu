// Connexions : pour chaque service, ses capacités, l'autorisation accordée, le dernier import
// et la révocation. Aucune intégration n'est présentée comme active sans être configurée et testée.

import { api, urlApi } from '../api.mjs';
import { chargerActivites } from '../etat.mjs';
import { entete, icone, esc, toast, confirmer } from '../ui.mjs';
import { sourceGps, etatPermission } from '../gps.mjs';
import * as F from '../../../shared/format.mjs';

const INTEGRATIONS = [
  ['Apple Santé (HealthKit)', 'Importer les séances autorisées. Demande l’application iPhone native (coquille préparée, non publiée), la capacité HealthKit et ton consentement dans iOS.'],
  ['Apple Watch', 'Guider et enregistrer sur la montre : application watchOS à construire (compte développeur Apple).'],
  ['Health Connect (Android)', 'Importer les séances autorisées. Demande l’application Android native ; le tracé demande une autorisation séparée.'],
  ['Wear OS', 'Application montre Android à construire.'],
  ['Garmin', 'Import des activités et envoi d’entraînements : accès au programme développeur Garmin Connect à obtenir.'],
  ['COROS, Polar, Suunto, Fitbit', 'Accès développeur à demander auprès de chaque fournisseur. En attendant : export GPX de la montre, puis import dans RUNAX.'],
  ['Strava', 'Connexion OAuth à créer. Les données obtenues par l’API Strava, y compris les données dérivées, resteront exclues de l’assistant IA, conformément à la politique API de Strava.'],
  ['Agenda professionnel (Google, Microsoft 365)', 'Lecture des seules plages libres ou occupées, sans titre ni invité : application OAuth à enregistrer. En attendant : créneaux manuels dans ton plan, et export .ics ci-dessous.'],
  ['Autre assistant', 'Aucune donnée n’est transmise à un assistant externe. Un connecteur ne sera proposé qu’avec un service identifié et ton accord.'],
];

export default async function vue() {
  const natif = sourceGps() === 'native';
  const [permission, cal, acts] = await Promise.all([
    etatPermission().catch(() => 'inconnue'),
    api('/api/plan/calendrier').catch(() => ({ actif: false })),
    chargerActivites().catch(() => []),
  ]);
  const imports = acts.filter((a) => a.source === 'gpx');
  const dernierImport = imports.reduce((m, a) => Math.max(m, a.debut), 0);
  const permLib = { accordee: ['Accordée', 'ok'], refusee: ['Refusée', 'erreur'], 'a-demander': ['Demandée au départ d’une sortie', 'info'] }[permission] || ['Inconnue', 'info'];
  let urlCal = null;

  const blocAgenda = () => `<section class="bloc pile" data-agenda><h3>${icone('evenement')} Agenda (.ics)</h3>
    <p class="petit doux">Seules tes séances RUNAX sont publiées, avec un identifiant stable : une séance déplacée met à jour le même événement, sans doublon. L’heure d’une course suit le fuseau de l’épreuve.</p>
    <div class="ligne espace"><span class="petit">${cal.actif ? `Lien actif depuis le ${F.dateLongue(cal.creeLe)}${cal.dernierAcces ? ` · dernière lecture par ton agenda le ${F.dateHeure(cal.dernierAcces)}` : ' · pas encore lu'}` : 'Aucun lien d’abonnement'}</span><span class="etiquette ${cal.actif ? 'ok' : ''}">${cal.actif ? 'Actif' : 'Inactif'}</span></div>
    ${urlCal ? `<div class="champ"><label for="url-cal">Lien à ajouter dans ton agenda (montré une seule fois)</label><input id="url-cal" readonly value="${esc(urlCal)}"></div><button class="btn secondaire petit" data-action="copier">Copier le lien</button>` : ''}
    <div class="boutons"><button class="btn petit" data-action="creer">${cal.actif ? 'Créer un nouveau lien (l’ancien cesse de marcher)' : 'Créer un lien d’abonnement'}</button>
      ${cal.actif ? '<button class="btn contour petit" data-action="revoquer">Révoquer le lien</button>' : ''}
      <a class="btn contour petit" href="${urlApi('/api/plan/calendrier.ics')}" download="runax-plan.ics">Télécharger le fichier .ics</a></div></section>`;

  return {
    html: `${entete('Connexions', { retour: '#/vous' })}<div class="contenu pile">
      <section class="bloc"><h3>Actives</h3><ul class="liste">
        <li class="element"><span class="ico">${icone('position')}</span><span class="flex1"><strong>GPS de ce téléphone</strong><br><span class="doux petit">${natif ? 'Application native : suivi possible écran verrouillé.' : 'Version web : suivi tant que RUNAX reste ouverte, écran allumé.'} Position lue seulement pendant une sortie. Révocation : réglages du navigateur ou du téléphone.</span></span><span class="etiquette ${permLib[1]}">${permLib[0]}</span></li>
        <li class="element"><span class="ico">${icone('telecharger')}</span><span class="flex1"><strong>Fichiers GPX (montre, autre application)</strong><br><span class="doux petit">${imports.length ? `${imports.length} sortie${imports.length > 1 ? 's' : ''} importée${imports.length > 1 ? 's' : ''}, dernière du ${F.dateLongue(dernierImport)}` : 'Aucun import'}. Un même fichier n’est importé qu’une fois ; une sortie proche d’une autre est « à vérifier » et ne compte qu’une fois. <a href="#/historique">Importer</a></span></span><span class="etiquette ok">Disponible</span></li>
      </ul></section>
      <div data-zone-agenda>${blocAgenda()}</div>
      <section class="bloc"><h3>Non connectées</h3><p class="petit doux">Pour chacune : ce qu’elle apporterait et ce qu’il manque. Aucune ne te demandera ton mot de passe d’un autre service.</p>
        <ul class="liste">${INTEGRATIONS.map(([n, d]) => `<li class="element"><span class="ico">${icone('montre')}</span><span class="flex1"><strong>${esc(n)}</strong><br><span class="doux petit">${esc(d)}</span></span><span class="etiquette">Non connecté</span></li>`).join('')}</ul></section>
      <section class="bloc"><h3>Données de santé</h3><p class="petit">RUNAX n’enregistre aujourd’hui ni fréquence cardiaque, ni cadence, ni calories. Le seul élément lié à la santé est ton journal de ressentis (Récupération), privé et activé seulement avec ton accord. Avant toute lecture de données de santé d’un service tiers, RUNAX te demandera ton consentement en précisant les données et leur usage.</p></section>
    </div>`,
    apres(r) {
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
            if (!(await confirmer('Révoquer le lien ?', 'Ton agenda ne recevra plus les séances RUNAX. Les événements déjà affichés peuvent rester jusqu’à sa prochaine mise à jour.', { oui: 'Révoquer', danger: true }))) return;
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
