// Montres et applications de santé : état réel de chaque intégration.
// Aucune n'est présentée comme active tant qu'elle n'est pas configurée et testée.

import { entete, icone, esc } from '../ui.mjs';
import { sourceGps } from '../gps.mjs';

const INTEGRATIONS = [
  ['Apple Santé (HealthKit)', 'Demande l’application iPhone native, la capacité HealthKit et ton consentement explicite dans iOS. Données envisagées : écrire tes sorties ; lire la fréquence cardiaque seulement si tu l’autorises.'],
  ['Apple Watch', 'Demande une application watchOS dédiée (compte développeur Apple). Non construite.'],
  ['Health Connect (Android)', 'Demande l’application Android native et l’accord de Google pour les permissions de santé.'],
  ['Garmin', 'Demande l’accord du programme développeur Garmin Connect (accès aux activités et à l’envoi d’entraînements).'],
  ['COROS', 'Demande un accord de partenariat API avec COROS.'],
  ['Fitbit', 'Demande l’enregistrement d’une application auprès de l’API Web Fitbit (Google) et une connexion OAuth côté serveur.'],
  ['Polar, Suunto', 'Demandent l’enregistrement auprès de leurs API partenaires.'],
  ['Strava', 'Demande l’enregistrement d’une application Strava API (connexion OAuth). Le groupe Strava RUNAX peut être relié comme simple lien externe s’il est configuré.'],
];

export default async function vue() {
  const natif = sourceGps() === 'native';
  return {
    html: `${entete('Appareils et santé', { retour: '#/vous' })}<div class="contenu">
      <section class="bloc"><h3>Disponible maintenant</h3><ul class="liste">
        <li class="element"><span class="ico">${icone('position')}</span><span class="flex1"><strong>GPS de ce téléphone</strong><br><span class="doux petit">${natif ? 'Application native : suivi possible écran verrouillé.' : 'Version web : suivi tant que RUNAX reste ouverte, écran allumé.'}</span></span><span class="etiquette ok">Actif</span></li>
        <li class="element"><span class="ico">${icone('telecharger')}</span><span class="flex1"><strong>Fichiers GPX</strong><br><span class="doux petit">Importe une sortie exportée de ta montre (Historique) ou un parcours (Cartes). Exporte chaque sortie en GPX.</span></span><span class="etiquette ok">Actif</span></li>
      </ul></section>
      <section class="bloc"><h3>Non connectés</h3><p class="petit doux">Ces intégrations ne sont pas actives. Pour chacune, voici ce qu’il manque. Aucune ne te demandera ton mot de passe d’un autre service.</p>
        <ul class="liste">${INTEGRATIONS.map(([n, d]) => `<li class="element"><span class="ico">${icone('montre')}</span><span class="flex1"><strong>${esc(n)}</strong><br><span class="doux petit">${esc(d)}</span></span><span class="etiquette">Non connecté</span></li>`).join('')}</ul></section>
      <section class="bloc"><h3>Données de santé</h3><p class="petit">RUNAX n’enregistre aujourd’hui ni fréquence cardiaque, ni cadence, ni calories. Le seul élément lié à la santé est ton journal de ressentis (Récupération), privé et activé seulement avec ton accord. Avant toute lecture de données de santé d’un service tiers, RUNAX te demandera ton consentement en précisant les données et leur usage.</p></section>
    </div>`,
  };
}
