// Aide, limites connues et contact.

import { etat } from '../etat.mjs';
import { entete, esc, icone } from '../ui.mjs';
import { sourceGps } from '../gps.mjs';

const Q = [
  ['Mon plan s’adapte-t-il à ce que je fais vraiment ?', 'Oui. Chaque semaine, RUNAX compare ton plan à tes sorties enregistrées : séances faites, manquées, et effort ressenti par rapport à l’effort visé de chaque séance. Des séances nettement plus dures que prévu ou une charge en forte hausse mettent la progression en pause une semaine ; RUNAX n’augmente jamais le plan d’office. Dans Entraînement › Mon suivi, tu peux aussi changer un jour d’entraînement et mettre à jour tes repères d’allure depuis une performance récente mesurée par GPS (estimation non validée tant que ton coach ne l’a pas validée). Les sorties Strava ne comptent pas.'],
  ['Comment préparer le rythme de ma course ?', 'Entraînement › Plan de course (ou depuis ta course dans le calendrier) : RUNAX calcule tes temps de passage au kilomètre à partir de ton objectif, de ton estimation de forme ou d’un temps que tu choisis, avec une stratégie régulière, une seconde moitié plus rapide ou un départ prudent. « Courir avec ce plan » lance la sortie : à chaque kilomètre, l’annonce dit ton avance ou ton retard. Ces temps sont des estimations ; seule une allure saisie par ton coach est présentée comme validée.'],
  ['À quoi sert le point de forme avant une séance ?', 'Le jour d’une séance du plan, sa fiche te propose quatre questions : ta nuit, ton énergie, tes jambes et une éventuelle douleur. RUNAX en tire une suggestion par des règles simples : garder la séance, passer à la version courte (environ un tiers plus courte) ou prendre du repos. Une douleur qui change ta foulée ou qui augmente : pas de course ce jour-là, et RUNAX suspend ses recommandations d’effort jusqu’à ce que tu les reprennes. C’est une auto-évaluation : ni un avis de ton coach ni un avis médical, et c’est toi qui décides. Tes réponses ne sont gardées que si le journal des ressentis est activé (Récupération) ; ton coach ne les voit que si tu le choisis dans « Mon suivi ».'],
  ['Mon coach peut-il commenter mes séances ?', 'Oui, pendant un suivi actif. Ton coach peut laisser une consigne sur une séance à venir (tu la lis sur la fiche de la séance et au moment de partir) et un retour sur une séance passée, seulement si tu partages ton suivi dans « Mon suivi ». Chaque note est signée de son nom et datée ; tu es prévenu à chaque nouvelle note. Elle ne change pas ton plan. Tu retrouves les dernières dans « Mon suivi », et toutes dans l’export de tes données.'],
  ['Mon parcours de course a des côtes : le plan en tient-il compte ?', 'Oui, si le parcours a des altitudes (GPX importé avec altitudes, ou sortie enregistrée quand le téléphone a fourni l’altitude). Choisis-le dans Plan de course : chaque temps de passage est ajusté à la pente (environ +3,5 % de temps par point de pente en montée, −1,8 % en descente, gain plafonné à 10 %). C’est une estimation RUNAX par une règle simple, pas une mesure de ta foulée. Ton temps final ne change pas : seule sa répartition change.'],
  ['Que sont les fractions dans le résumé de ma séance ?', 'Pendant une séance guidée, RUNAX note le moment exact de chaque changement d’étape. Le résumé donne alors la durée, la distance et l’allure de chaque fraction d’effort. Pour une séance de ton plan, chaque fraction est comparée au repère de la séance : validé si ton coach l’a saisi, sinon indicatif. Sous 200 m, l’allure reste indicative : le GPS d’un téléphone est imprécis sur d’aussi courtes distances. Dans Mon suivi, « Allures et repères » regroupe tes six dernières semaines par type de séance. C’est de l’information : rien n’est changé dans ton plan sans toi.'],
  ['Qu’est-ce que la pause automatique ? Et le suivi d’un parcours ?', 'La pause automatique (désactivée par défaut, à activer dans la préparation de la sortie) met la sortie en pause quand tu restes sur place une dizaine de secondes et la reprend quand tu repars. Elle dépend du GPS : avec un signal faible, elle peut arriver en retard ou pas du tout, et le bouton Pause reste disponible. Pour suivre un parcours, choisis-le dans la préparation ou touche « Suivre ce parcours » dans Cartes et parcours : RUNAX montre la distance restante et t’avertit si tu t’écartes du tracé d’environ 40 m.'],
  ['Mon coach voit-il mon effort ressenti ?', 'Seulement si tu le choisis : dans Mon suivi, « Partager mon suivi avec ton coach » (désactivé par défaut). Il voit alors ton assiduité, ton effort ressenti, tes allures par type de séance et tes dix dernières séances, pas tes tracés ni tes photos. Tu peux arrêter le partage à tout moment.'],
  ['Comment RUNAX mesure-t-il ma sortie ?', 'Avec le GPS de ton téléphone. Les positions trop imprécises (plus de 50 m) et les sauts impossibles sont rejetés. Si le signal manque plus de 20 secondes, la distance de ce passage n’est pas comptée et la perte est indiquée dans le résumé.'],
  ['Pourquoi garder l’écran allumé ?', 'Dans un navigateur, le téléphone peut suspendre le GPS quand l’écran se verrouille ou que tu changes d’application, surtout sur iPhone. RUNAX le détecte et le signale. L’application native lève cette limite.'],
  ['Que se passe-t-il sans réseau ?', 'La sortie est enregistrée et gardée sur ton téléphone, puis envoyée automatiquement au retour du réseau. Le fond de carte, lui, a besoin du réseau.'],
  ['Qu’est-ce qu’une sortie incomplète ?', 'Une sortie trop courte, avec une longue perte de signal ou une interruption de l’application. Elle compte dans ton volume, jamais dans tes records.'],
  ['Qui voit mes sorties ?', 'Par défaut, toi seul. À la fin de chaque sortie tu choisis : privé, Club RUNAX ou membres RUNAX. Le début et la fin du tracé sont masqués pour les autres (200 m par défaut).'],
  ['Les allures de mon plan sont-elles validées ?', 'Non, sauf mention « Validé par Alex ». Le plan gratuit est calculé par les règles RUNAX (« Plan IA actif ») ; les allures affichées sont des repères indicatifs. Seul un coach peut valider des allures cibles.'],
  ['Comment ajouter une course à mon plan ?', 'Entraînement → « Ajouter une compétition », ou demande-le à l’assistant. RUNAX montre un aperçu des séances et volumes qui changent ; rien ne change avant ta confirmation (ou la validation d’Alex si tu es suivi). Signale la course au moins 14 jours avant pour un affûtage complet.'],
  ['Comment recevoir les notifications sur mon téléphone ?', 'Réglages › Notifications › « Sur ce téléphone » : active-les et choisis ce que tu veux recevoir (coach, messages, événements, rappel de la séance du jour). Sur iPhone, installe d’abord RUNAX sur l’écran d’accueil (Partager › Sur l’écran d’accueil).'],
  ['Comment mettre ma photo et ma couverture ?', 'Onglet Vous : touche l’appareil photo sur ta photo de profil ou en haut de la bannière. Les informations de position contenues dans l’image sont retirées.'],
  ['Comment passer en mode sombre ?', 'Réglages › Apparence : automatique (suit ton téléphone), clair ou sombre.'],
  ['Comment importer mes sorties d’une autre application ?', 'Vous › Connexions : Strava (sorties privées, hors plan et hors assistant IA), Apple Santé ou Health Connect dans l’application mobile, ou un fichier GPX exporté de ta montre (Historique).'],
  ['Le journal de ressentis remplace-t-il un avis médical ?', 'Non. C’est une auto-évaluation pour suivre tes sensations. En cas de douleur forte, persistante ou qui s’aggrave, consulte un professionnel de santé.'],
];

export default async function vue() {
  const contact = etat.config?.contact;
  return {
    html: `${entete('Aide et contact', { retour: '#/vous' })}<div class="contenu">
      ${Q.map(([q, r]) => `<details class="bloc compact"><summary><strong>${esc(q)}</strong></summary><p class="petit" style="margin-top:8px">${esc(r)}</p></details>`).join('')}
      <section class="bloc"><h3>Limites de cette version</h3><ul class="petit" style="margin-left:18px">
        <li>Version ${sourceGps() === 'native' ? 'native' : 'web'} : ${sourceGps() === 'native' ? 'suivi en arrière-plan par l’extension native.' : 'pas de suivi GPS fiable écran verrouillé.'}</li>
        <li>Montres : pas de connexion directe pour l’instant ; importe le fichier GPX de ta montre, ou passe par Strava, Apple Santé ou Health Connect.</li>
        <li>Notifications : sur iPhone, seulement avec RUNAX installée sur l’écran d’accueil.</li>
        <li>Le dessin de parcours relie les points en ligne droite, sans suivre les rues.</li>
        <li>Annonces vocales : dépendent de la voix installée sur ton appareil.</li></ul></section>
      <section class="bloc"><h3>Contacter RUNAX</h3>
        ${contact ? `<p class="petit">Écris à l’équipe RUNAX. Réponse selon la disponibilité de l’équipe : il n’y a pas de service d’assistance permanent.</p><a class="btn secondaire" href="mailto:${esc(contact)}">${icone('commentaire')} ${esc(contact)}</a>` : '<p class="petit doux">Aucune adresse de contact n’est configurée.</p>'}
        <p class="petit doux">Suivi payant : écris directement à ton coach dans Entraînement › Coaching avec Alex.</p></section>
      <section class="bloc compact"><ul class="liste">
        <li><a class="element" href="#/legal/confidentialite"><span class="ico">${icone('verrou')}</span><span class="flex1">Politique de confidentialité</span>${icone('chevron', 'chevron')}</a></li>
        <li><a class="element" href="#/legal/conditions"><span class="ico">${icone('info')}</span><span class="flex1">Conditions d’utilisation</span>${icone('chevron', 'chevron')}</a></li>
        <li><a class="element" href="#/essai-terrain"><span class="ico">${icone('position')}</span><span class="flex1">Essai terrain du GPS</span>${icone('chevron', 'chevron')}</a></li></ul></section>
    </div>`,
  };
}
