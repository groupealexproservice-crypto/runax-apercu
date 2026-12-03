// Textes légaux de RUNAX : politique de confidentialité et conditions d'utilisation.
// PROJETS rédigés d'après le fonctionnement réel de l'application, à faire relire par un juriste
// (Loi 25 du Québec, LPRPDE) avant l'ouverture au public. Les éléments entre crochets sont à compléter
// par RUNAX : ils ne sont jamais inventés.

export const VERSION_LEGALE = '2026-12-03';
export const STATUT_LEGAL = 'Projet du 3 décembre 2026, à faire valider par un juriste avant l’ouverture au public.';

const p = (t) => `<p>${t}</p>`;
const ul = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const h = (t) => `<h3>${t}</h3>`;

export function texteConfidentialite(contact) {
  const ecrire = contact ? `<a href="mailto:${contact}">${contact}</a>` : 'l’adresse de contact indiquée dans Aide et contact';
  return [
    h('Qui est responsable'),
    p('RUNAX, [raison sociale et adresse à compléter], exploite l’application. La personne responsable de la protection des renseignements personnels est [nom et fonction à désigner], joignable à ' + ecrire + '.'),
    h('Ce que RUNAX recueille, et pourquoi'),
    ul([
      '<strong>Compte</strong> : nom affiché, courriel, mot de passe (enregistré seulement sous forme chiffrée irréversible). Pour te connecter et te contacter au sujet de ton compte.',
      '<strong>Profil</strong> : niveau, sports, jours d’entraînement, fuseau horaire, présentation, photo de profil et photo de couverture si tu les ajoutes. Les informations cachées des photos, dont la position de la prise de vue, sont retirées.',
      '<strong>Sorties</strong> : positions GPS pendant une sortie que tu démarres (jamais en dehors), durées, distances, séries de musculation, photos. Une sortie est privée tant que tu ne choisis pas de la publier ; le début et la fin du tracé sont masqués pour les autres.',
      '<strong>Plan d’entraînement</strong> : réponses au questionnaire (objectif, performances, disponibilités), courses ajoutées, résultats et bilans.',
      '<strong>Santé (auto-déclarée)</strong> : journal de ressentis et points de forme avant une séance (nuit, énergie, jambes, douleur), enregistrés seulement avec ton accord, et signalement d’une douleur. Ce sont des informations que tu donnes, jamais un diagnostic.',
      '<strong>Communauté</strong> : abonnements, réactions, commentaires, messages privés, groupes, inscriptions aux événements, défis, signalements.',
      '<strong>Coaching payant</strong> : dossier de suivi, fil de discussion avec ton coach, validations. Le paiement se fait dans la boutique RUNAX (Shopify) : RUNAX reçoit la confirmation (courriel, numéro de commande, formule), jamais tes données de carte.',
      '<strong>Connexions que tu choisis</strong> : Strava (tes sorties, gardées privées), agenda Google ou Microsoft 365 (plages occupées seulement, sans titres ni invités), Apple Santé ou Health Connect (séances : type, durée, distance). Les accès sont chiffrés et révocables.',
      '<strong>Notifications</strong> : l’adresse d’abonnement de ton appareil, si tu actives les notifications.',
      '<strong>Suivi en direct</strong> : si tu le lances, ta position approximative (environ 1 km) ou précise sur ton choix, pendant la durée choisie, pour les personnes qui ont le lien.',
      '<strong>Essais terrain</strong> : mesures techniques (précision du GPS, coupures, batterie), sans aucune coordonnée, envoyées seulement si tu le décides.',
    ]),
    h('Assistant IA'),
    p('L’assistant fonctionne d’abord avec des règles RUNAX, sur nos serveurs. Si l’assistant IA est activé et que tu l’acceptes, tes messages et le résumé de ton plan sont transmis au service d’IA d’Anthropic (États-Unis) pour préparer une réponse. Les données obtenues de Strava, d’Apple Santé ou de Health Connect ne lui sont jamais transmises. Tu peux retirer ton accord à tout moment ; l’assistant repasse alors en mode règles.'),
    h('Avec qui les données sont partagées'),
    ul([
      'Les autres membres voient seulement ce que tu publies, selon la visibilité choisie, et ton profil selon ton réglage (privé par défaut).',
      'Ton coach voit ton dossier seulement pendant un suivi actif. Ton suivi (assiduité, effort ressenti, allures par type de séance, dix dernières séances) ne lui est montré que si tu actives le partage dans « Mon suivi » ; tu peux l’arrêter à tout moment. Les consignes et retours que ton coach écrit sur tes séances te sont adressés à toi seul ; ils restent lisibles après la fin du suivi et sont supprimés avec ton compte. Tes points de forme ne lui sont montrés que si tu l’autorises en plus, par un choix séparé dans « Mon suivi », lui aussi révocable. À partir de ce que tu partages, RUNAX lui signale quelques points d’attention calculés par des règles simples (séances manquées, efforts plus durs que visé, charge, période sans sortie) : ce n’est ni un profilage ni un diagnostic.',
      'Prestataires qui agissent pour RUNAX : hébergement du serveur [Hostinger, emplacement à confirmer], envoi des courriels (Resend, États-Unis), boutique et paiement (Shopify), fond de carte [fournisseur à confirmer], services de notification des navigateurs (Apple, Google, Mozilla, Microsoft, qui ne peuvent pas lire le contenu, chiffré pour ton appareil), service d’IA (Anthropic, si activé).',
      'RUNAX ne vend pas tes renseignements et n’affiche aucune publicité ciblée.',
    ]),
    p('Certains prestataires sont situés hors du Québec. RUNAX [doit réaliser une évaluation des facteurs relatifs à la vie privée avant ces communications, comme le prévoit la Loi 25].'),
    h('Combien de temps'),
    p('Tant que ton compte existe. Quand tu supprimes ton compte (Réglages › Mes données), tout est effacé immédiatement : profil, sorties, photos, plans, messages, ressentis. Les copies de sauvegarde du serveur sont effacées en [14] jours. Un lien de suivi en direct expire à la fin de la durée choisie.'),
    h('Tes droits'),
    ul([
      '<strong>Accès et portabilité</strong> : télécharge toutes tes données (Réglages › Mes données › Télécharger).',
      '<strong>Rectification</strong> : modifie ton profil et tes sorties dans l’application.',
      '<strong>Suppression</strong> : supprime une sortie, une photo, ou ton compte entier, toi-même.',
      '<strong>Retrait du consentement</strong> : journal de ressentis, assistant IA, connexions, notifications, suivi en direct, profil public : chacun se coupe dans l’application.',
      '<strong>Plainte</strong> : écris d’abord à ' + ecrire + '. Tu peux aussi t’adresser à la Commission d’accès à l’information du Québec.',
    ]),
    h('Sécurité'),
    p('Connexion chiffrée (HTTPS), mots de passe chiffrés de façon irréversible, cookie de session protégé, accès des services connectés chiffrés, informations de position retirées des photos. Aucune mesure n’est parfaite : en cas d’incident de confidentialité présentant un risque sérieux, RUNAX te prévient, ainsi que la Commission.'),
    h('Âge'),
    p('RUNAX s’adresse aux personnes de [14] ans et plus. [Âge minimal et consentement parental à confirmer.]'),
    h('Témoins (cookies)'),
    p('Un seul cookie : celui qui garde ta session ouverte. Aucun témoin publicitaire ni de mesure d’audience.'),
  ].join('');
}

export function texteConditions(contact) {
  const ecrire = contact ? `<a href="mailto:${contact}">${contact}</a>` : 'l’adresse de contact indiquée dans Aide et contact';
  return [
    h('L’application'),
    p('RUNAX t’aide à enregistrer tes sorties, suivre un plan d’entraînement et partager avec la communauté RUNAX. En créant un compte, tu acceptes ces conditions et la politique de confidentialité.'),
    h('Ta santé d’abord'),
    p('RUNAX donne de l’information sportive, pas un avis médical. Les plans, allures et propositions de l’assistant sont des repères. Consulte un professionnel de la santé avant de reprendre ou d’intensifier l’entraînement si tu as un doute. Arrête-toi en cas de douleur, de malaise ou d’essoufflement inhabituel ; en cas d’urgence, appelle le 911. Au Québec, Info-Santé : 811.'),
    h('Plans, assistant et coach'),
    ul([
      'Le plan gratuit est calculé par les règles RUNAX ; il est indiqué « Plan IA actif ». Une allure n’est « validée » que si ton coach l’a validée.',
      'L’assistant peut se tromper : aucune modification n’est appliquée à ton plan sans aperçu et sans ta confirmation.',
      'Le coaching payant donne accès à un coach humain qui valide les versions exactes de ton plan, selon la formule choisie.',
    ]),
    h('Coaching payant et formations'),
    ul([
      'Coaching RUNAX : 109 $ CA ou 199 $ CA par mois selon la formule (taxes en sus). Formations RUNAX : 129 $ CA au plus. [Contenu exact des formules à compléter.]',
      'Le paiement se fait dans la boutique RUNAX (Shopify), qui affiche les taxes, le renouvellement et les conditions d’annulation avant l’achat. Un paiement ouvre le suivi pour 31 jours ; sans renouvellement, il s’arrête. Un remboursement ou une annulation met fin au suivi.',
      'À la fin d’un suivi, ton plan et l’historique de tes échanges restent à toi.',
    ]),
    h('GPS et mesures'),
    p('La distance et l’allure dépendent du GPS de ton téléphone et peuvent être imprécises. Les temps officiels d’une compétition sont ceux du chronométreur, toujours indiqués comme tels.'),
    h('La communauté'),
    ul([
      'Respecte les autres membres : pas de harcèlement, de propos haineux, de contenu illégal ou sexuel, ni de publicité non sollicitée.',
      'Ne publie que des photos et des textes que tu as le droit de partager, et pas de photo d’une autre personne sans son accord.',
      'Tu restes propriétaire de tes contenus. Tu donnes à RUNAX le droit de les afficher aux personnes que tu as choisies, tant que tu ne les retires pas.',
      'Tu peux bloquer et signaler un compte ou un contenu. L’équipe RUNAX peut retirer un contenu ou suspendre un compte qui ne respecte pas ces règles.',
    ]),
    h('Services connectés'),
    p('Strava, Google, Microsoft, Apple Santé et Health Connect relèvent de leurs propres conditions. Tu peux retirer leur accès à tout moment dans Connexions.'),
    h('Disponibilité'),
    p('RUNAX fait de son mieux pour que l’application fonctionne, sans garantie d’absence d’interruption. Garde une copie de tes données importantes (export dans Réglages › Mes données).'),
    h('Fin du compte'),
    p('Tu peux supprimer ton compte à tout moment, dans l’application. RUNAX peut fermer un compte en cas de manquement grave à ces conditions, après t’avoir prévenu sauf urgence.'),
    h('Droit applicable et contact'),
    p('Ces conditions sont régies par les lois du Québec et du Canada. Questions : ' + ecrire + '. [Raison sociale et adresse de RUNAX à compléter.]'),
  ].join('');
}

export const DOCUMENTS = {
  confidentialite: { titre: 'Politique de confidentialité', texte: texteConfidentialite },
  conditions: { titre: 'Conditions d’utilisation', texte: texteConditions },
};
