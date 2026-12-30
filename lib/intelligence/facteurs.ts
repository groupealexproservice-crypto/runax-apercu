/**
 * Facteurs explicatifs des moteurs. Chaque code a un libellé français et anglais.
 * Aucun facteur n’est un diagnostic.
 */

export interface FacteurExplique {
  code: string;
  fr: string;
  en: string;
}

export const CATALOGUE_FACTEURS = {
  'journal-insuffisant': {
    fr: 'Moins de trois séances de course autorisées sur 28 jours. Le score reste vide.',
    en: 'Fewer than three authorized runs over 28 days. The score stays empty.',
  },
  'donnees-score-partielles': {
    fr: 'Une composante du score manque (RPE, durée, volume d’avant ou charge d’avant). Le score reste vide.',
    en: 'A score component is missing (RPE, duration, previous volume or previous load). The score stays empty.',
  },
  'charges-partielles': {
    fr: 'Des charges de séance sont indisponibles. Les sommes connues ne servent pas aux comparaisons.',
    en: 'Some session loads are unavailable. Known partial sums are not used in comparisons.',
  },
  'cible-absente': {
    fr: 'Aucune distance cible utilisable n’est enregistrée. L’estimation reste vide.',
    en: 'No usable target distance is recorded. The estimate stays empty.',
  },
  'effort-absent': {
    fr: 'Aucune course du journal ni aucun test validé ne convient au calcul. L’estimation reste vide.',
    en: 'No logged run and no validated test fits the calculation. The estimate stays empty.',
  },
  'derniere-course-inconnue': {
    fr: 'Aucune course autorisée dans le journal : le nombre de jours sans course n’est pas connu.',
    en: 'No authorized run in the log: the number of days without a run is unknown.',
  },
  'seances-prevues-inconnues': {
    fr: 'Le nombre de séances prévues sans course n’est pas connu.',
    en: 'The number of planned sessions without a run is unknown.',
  },
  'seances-prevues-manquees': {
    fr: 'Au moins deux séances prévues des 14 derniers jours n’ont pas de course le même jour.',
    en: 'At least two sessions planned over the last 14 days have no run on the same day.',
  },
  'charge-non-comparable': {
    fr: 'La charge d’une des deux semaines n’est pas connue : aucune course notée, ou un effort ressenti ou une durée manque.',
    en: 'Load for one of the two weeks is unknown: no logged run, or a missing perceived effort or duration.',
  },
  'charge-quotidienne-incomplete': {
    fr: 'Il faut une course avec effort ressenti et durée chaque jour de la période. Un jour sans course notée ne prouve pas un repos.',
    en: 'It takes a run with perceived effort and duration on every day of the period. A day without a logged run does not prove rest.',
  },
  'charges-identiques': {
    fr: 'Les charges des 7 derniers jours sont toutes égales : leur écart type est nul, la monotonie ne se calcule pas.',
    en: 'The loads of the last 7 days are all equal: their standard deviation is zero, so monotony cannot be calculated.',
  },
  'efforts-non-notes': {
    fr: 'Des courses des 7 derniers jours n’ont pas d’effort ressenti noté.',
    en: 'Some runs of the last 7 days have no recorded perceived effort.',
  },
  'fatigue-non-declaree': {
    fr: 'Aucune fatigue déclarée aujourd’hui, ou pas d’accord de récupération.',
    en: 'No fatigue reported today, or no recovery consent.',
  },
  'allure-non-comparable': {
    fr: 'Il faut au moins deux courses sur les 7 derniers jours et deux sur les 21 jours d’avant.',
    en: 'It takes at least two runs over the last 7 days and two over the previous 21 days.',
  },
  'distance-inconnue': {
    fr: 'Une sortie n’a pas de distance : le total des distances reste inconnu.',
    en: 'A session has no distance: the distance total stays unknown.',
  },
  'duree-inconnue': {
    fr: 'Une sortie n’a pas de durée : le total des durées reste inconnu.',
    en: 'A session has no duration: the duration total stays unknown.',
  },
  'regularite-partielle': {
    fr: 'La régularité compte les séances de course des 28 derniers jours, avec un plafond de 12.',
    en: 'Consistency counts runs over the last 28 days, capped at 12.',
  },
  'progression-volume': {
    fr: 'La progression compare le volume des 14 derniers jours aux 14 jours d’avant.',
    en: 'Progress compares volume over the last 14 days with the previous 14 days.',
  },
  'effort-recent': {
    fr: 'Un effort d’au moins 3 km figure dans les 28 derniers jours.',
    en: 'An effort of at least 3 km appears in the last 28 days.',
  },
  'effort-3km-absent': {
    fr: 'Aucune course d’au moins 3 km n’est enregistrée sur 28 jours. La composante « performance » compte alors pour 30 % de son poids.',
    en: 'No run of at least 3 km is logged over 28 days. The “performance” component then counts for 30% of its weight.',
  },
  'endurance-longue': {
    fr: 'Une sortie d’au moins 15 km figure dans les 28 derniers jours.',
    en: 'A run of at least 15 km appears in the last 28 days.',
  },
  'endurance-absente': {
    fr: 'Aucune sortie d’au moins 15 km n’est enregistrée sur 28 jours. Ce n’est pas un défaut chez un débutant.',
    en: 'No run of at least 15 km is logged over 28 days. This is not a fault for a beginner.',
  },
  'qualite-rpe': {
    fr: 'Toutes les séances ont un effort ressenti noté. S’il en manquait un seul, le score resterait vide.',
    en: 'Every session has a recorded perceived effort. If a single one were missing, the score would stay empty.',
  },
  'tolerance-hausse': {
    fr: 'La charge récente dépasse de plus de 30 % la période d’avant. La tolérance baisse.',
    en: 'Recent load is more than 30% above the previous period. Tolerance drops.',
  },
  'tolerance-stable': {
    fr: 'La charge récente ne montre pas de hausse de plus de 30 %.',
    en: 'Recent load does not show an increase of more than 30%.',
  },
  'niveau-debutant': {
    fr: 'Volume ou allure typique d’un début de pratique. Lecture descriptive, pas un classement.',
    en: 'Volume or typical pace of early practice. Descriptive reading, not a ranking.',
  },
  'niveau-regulier': {
    fr: 'Pratique régulière selon le volume et l’allure des 28 derniers jours.',
    en: 'Regular practice based on volume and pace over the last 28 days.',
  },
  'niveau-avance': {
    fr: 'Volume et allure d’une pratique avancée. Ce n’est pas une prédiction de résultat.',
    en: 'Volume and pace of advanced practice. This is not a result prediction.',
  },
  'niveau-indetermine': {
    fr: 'Pas assez de séances pour décrire un niveau de pratique.',
    en: 'Not enough sessions to describe a practice level.',
  },
  'accord-recuperation-absent': {
    fr: 'Sans l’accord de récupération, aucun bilan de santé n’entre dans l’indice.',
    en: 'Without recovery consent, no health check-in enters the index.',
  },
  'aucun-bilan': {
    fr: 'Aucun bilan de récupération n’est disponible à cette date.',
    en: 'No recovery check-in is available on this date.',
  },
  'fatigue-au-dessus-de-la-reference': {
    fr: 'La fatigue déclarée dépasse la moyenne personnelle des bilans précédents.',
    en: 'Reported fatigue is above the personal average of previous check-ins.',
  },
  'fatigue-declaree-forte': {
    fr: 'Une fatigue forte a été déclarée. Ce n’est pas un avis médical.',
    en: 'High fatigue was reported. This is not medical advice.',
  },
  'fatigue-dans-la-reference': {
    fr: 'La fatigue déclarée reste dans la référence personnelle ou sous le seuil fort.',
    en: 'Reported fatigue stays within the personal reference or below the high threshold.',
  },
  'sommeil-sous-la-reference': {
    fr: 'Le sommeil déclaré est de plus de 30 minutes sous la moyenne personnelle.',
    en: 'Reported sleep is more than 30 minutes below the personal average.',
  },
  'sommeil-suffisant': {
    fr: 'Le sommeil déclaré atteint au moins 7 heures. Référence de population, pas une norme individuelle.',
    en: 'Reported sleep reaches at least 7 hours. A population reference, not an individual norm.',
  },
  'qualite-sommeil-faible': {
    fr: 'La qualité de sommeil déclarée est faible.',
    en: 'Reported sleep quality is low.',
  },
  'qualite-sommeil-bonne': {
    fr: 'La qualité de sommeil déclarée est bonne.',
    en: 'Reported sleep quality is good.',
  },
  'charge-en-hausse': {
    fr: 'La charge récente dépasse de plus de 30 % la période d’avant.',
    en: 'Recent load is more than 30% above the previous period.',
  },
  'donnees-recuperation-partielles': {
    fr: 'Le dernier bilan est incomplet. Les champs absents ne sont pas traités comme des zéros.',
    en: 'The latest check-in is incomplete. Missing fields are not treated as zeros.',
  },
  'bilan-sans-mesure': {
    fr: 'Le dernier bilan n’a ni fatigue, ni sommeil, ni qualité de sommeil. L’indice reste vide.',
    en: 'The latest check-in has no fatigue, sleep, or sleep quality. The index stays empty.',
  },
  'allure-ralentie': {
    fr: 'L’allure médiane des 7 derniers jours est plus lente de plus de 8 % que celle des 21 jours d’avant. Ce n’est pas un avis médical.',
    en: 'Median pace over the last 7 days is more than 8% slower than over the previous 21 days. This is not medical advice.',
  },
  'historique-court': {
    fr: 'Moins de 28 jours de journal. Les comparaisons de charge restent incomplètes.',
    en: 'Fewer than 28 days of log. Load comparisons remain incomplete.',
  },
  'charge-hausse': {
    fr: 'La charge des 7 derniers jours dépasse de plus de 30 % celle des 7 jours d’avant.',
    en: 'Load over the last 7 days is more than 30% above the previous 7 days.',
  },
  'rpe-eleve': {
    fr: 'Au moins deux séances récentes ont un effort ressenti élevé.',
    en: 'At least two recent sessions have a high perceived effort.',
  },
  'fatigue-declaree': {
    fr: 'Une fatigue forte a été déclarée. Ce n’est pas un avis médical.',
    en: 'High fatigue was reported. This is not medical advice.',
  },
  'acwr-eleve': {
    fr: 'Le rapport charge aiguë / charge chronique dépasse 1,5. Ce rapport n’est pas un prédicteur fiable de blessure.',
    en: 'The acute-to-chronic load ratio is above 1.5. This ratio is not a reliable injury predictor.',
  },
  'reprise-apres-interruption': {
    fr: 'Dix jours ou plus sans séance de course enregistrée. Ce n’est pas un avis médical.',
    en: 'Ten days or more without a logged session. This is not medical advice.',
  },
  'monotonie-elevee': {
    fr: 'La moyenne des charges quotidiennes des 7 derniers jours vaut au moins deux fois leur écart type : c’est une monotonie de 2 ou plus. Indicateur de régularité, pas de fatigue physiologique.',
    en: 'The average of the daily loads over the last 7 days is at least twice their standard deviation: a monotony of 2 or more. A regularity indicator, not physiological fatigue.',
  },
  'strava-exclu': {
    fr: 'Les sorties Strava sont exclues avant tout calcul.',
    en: 'Strava activities are excluded before any calculation.',
  },
  'doublon-ignore': {
    fr: 'Les doublons du journal ne sont comptés qu’une fois.',
    en: 'Log duplicates are counted only once.',
  },
  'prediction-riegel': {
    fr: 'L’estimation suit la formule de Riegel (1981). Ce n’est pas un chrono promis.',
    en: 'The estimate follows the Riegel formula (1981). This is not a promised time.',
  },
  'effort-trop-court': {
    fr: 'L’effort source est plus court que 1 500 m. L’estimation est refusée.',
    en: 'The source effort is shorter than 1,500 m. The estimate is refused.',
  },
  'allure-invraisemblable': {
    fr: 'L’allure de l’effort source sort de la plage retenue (2:30 à 12:00 par km).',
    en: 'The source effort pace is outside the retained range (2:30 to 12:00 per km).',
  },
  'effort-ancien': {
    fr: 'L’effort source a plus de 90 jours. La confiance baisse.',
    en: 'The source effort is older than 90 days. Confidence drops.',
  },
  'distance-eloignee': {
    fr: 'La distance visée est loin de celle de l’effort source. La confiance baisse.',
    en: 'The target distance is far from the source effort’s distance. Confidence drops.',
  },
  'effort-moins-de-3km': {
    fr: 'L’effort source fait moins de 3 km. La confiance baisse.',
    en: 'The source effort is shorter than 3 km. Confidence drops.',
  },
  'effort-avec-denivele': {
    fr: 'L’effort source a du dénivelé, et le calcul n’en tient pas compte. La confiance baisse.',
    en: 'The source effort has elevation, and the calculation ignores it. Confidence drops.',
  },
  'terrain-different': {
    fr: 'La course visée et l’effort source n’ont pas le même terrain, et le calcul n’en tient pas compte. La confiance baisse.',
    en: 'The target race and the source effort are on different terrain, and the calculation ignores it. Confidence drops.',
  },
  'interruption-inconnue': {
    fr: 'Le nombre de jours depuis la dernière course n’est pas connu. La confiance baisse.',
    en: 'The number of days since the last run is unknown. Confidence drops.',
  },
  'tests-contradictoires': {
    fr: 'Les mesures des tests validés de même date et protocole se contredisent. Ces tests ne sont pas retenus.',
    en: 'Measurements from validated tests on the same date and protocol conflict. These tests are not used.',
  },
  'test-valide-prefere': {
    fr: 'Un test validé par un humain est préféré aux sorties du journal.',
    en: 'A human-validated test is preferred over logged runs.',
  },
  'reprise-confiance-baisse': {
    fr: 'Après une interruption longue, la confiance de l’estimation baisse. Aucune promesse de reprise.',
    en: 'After a long break, estimate confidence drops. No promise about the return.',
  },
  'hub-unites': {
    fr: 'Le hub lit les distances en mètres, les durées en secondes, le jour civil à America/Montreal.',
    en: 'The hub reads distances in metres, durations in seconds, and the civil day in America/Montreal.',
  },
} as const;

export type CodeFacteur = keyof typeof CATALOGUE_FACTEURS;

export function expliquerFacteur(code: string): FacteurExplique {
  const fiche = CATALOGUE_FACTEURS[code as CodeFacteur];
  if (!fiche) {
    return { code, fr: code, en: code };
  }
  return { code, fr: fiche.fr, en: fiche.en };
}

export function expliquerFacteurs(codes: readonly string[]): FacteurExplique[] {
  return codes.map(expliquerFacteur);
}

export const AVERTISSEMENT_NON_MEDICAL = {
  fr: 'Ces lectures sont des estimations d’entraînement. Elles ne posent aucun diagnostic, ne prédisent pas une blessure et ne remplacent pas un professionnel de la santé.',
  en: 'These readings are training estimates. They make no diagnosis, do not predict injury, and do not replace a health professional.',
} as const;
