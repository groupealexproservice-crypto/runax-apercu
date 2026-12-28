/** Textes de la page des zones et des mesures du laboratoire. Même forme dans les deux langues ; aucune promesse. */
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

import type { RefusEssai, RefusSerie } from '@/lib/performance-lab/zones-terrain';

/** Raison d'un refus des services (lib/serveur/mesures-lab.ts et tests-terrain.ts). */
export type RefusMesure =
  | 'date'
  | 'dateFuture'
  | 'vitesse'
  | 'ordre'
  | 'dejaCetteDate'
  | 'tropDeMesures'
  | 'introuvable'
  | 'distance30'
  | 'conditions'
  | 'testDejaCetteDate'
  | RefusEssai
  | RefusSerie;

interface TextesZones {
  metaTitre: string;
  kicker: string;
  lead: string;
  zones: {
    titre: string;
    vide: string;
    plusieurs: string;
    titreSeuils: string;
    source: string;
    zone1: string;
    zone2: string;
    zone3: string;
    largeur: string;
    ancienne: string;
    age: Formes;
    jourMeme: string;
    limite: string;
    details: string;
    methodeNom: string;
    methode: string;
    lectureNom: string;
    lecture: string;
  };
  /** Une limite et sa largeur, tirées d'un test de terrain. */
  limite: {
    titre30: string;
    titreEssais: string;
    source30: string;
    sourceEssais: string;
    essai: string;
    conditions: string;
    valide: string;
    nonValide: string;
    estimee: string;
    sous: string;
    autour: string;
    dessus: string;
    details30: string;
    detailsEssais: string;
    methodeNom: string;
    methode30: string;
    methodeEssais: string;
    margeNom: string;
    marge30: string;
    margeEssais: string;
    reserveNom: string;
    reserve: string;
    limitesNom: string;
    limites30: string;
    limitesEssais: string;
  };
  terrain: {
    titre: string;
    intro: string;
    abstenirTitre: string;
    abstenir: string[];
    doute: string;
    arreter: string;
    preparer: string;
    relecture: string;
    coach: string;
    date: string;
    conditions: string;
    test30: string;
    protocole30: string;
    distance30: string;
    distance30Indice: string;
    enregistrer30: string;
    essais: string;
    protocoleEssais: string;
    distanceEssai: string;
    distanceEssaiIndice: string;
    dureeEssai: string;
    dureeEssaiIndice: string;
    enregistrerEssais: string;
    enregistre: string;
    gardes: string;
    aucun: string;
    erreur: string;
    ligne30: string;
    ligneEssais: string;
    supprimer30: string;
    supprimerEssais: string;
    supprimerAvertissement: string;
    supprime: string;
  };
  seuils: {
    titre: string;
    intro: string;
    date: string;
    premier: string;
    second: string;
    indice: string;
    enregistrer: string;
    enregistres: string;
    gardes: string;
    aucun: string;
    ligne: string;
    corrigee: string;
    corriger: string;
    corrigerBouton: string;
    corriges: string;
    supprimer: string;
    supprimerAvertissement: string;
    supprimerBouton: string;
    supprimee: string;
  };
  autres: {
    titre: string;
    intro: string;
    ligne: string;
    provenances: { mesuree: string; declaree: string; estimee: string };
    supprimer: string;
    supprimerAvertissement: string;
  };
  absents: { titre: string; texte: string };
  lien: string;
  refus: Record<RefusMesure, string>;
}

export const textesZones = textesParLangue<TextesZones>({
  fr: {
    metaTitre: 'Zones d’entraînement',
    kicker: 'Laboratoire',
    lead: 'Des limites d’allure tirées d’une mesure, jamais de l’âge. Elles ne changent ni votre score, ni vos estimations, ni votre plan.',
    zones: {
      titre: 'Vos zones d’allure',
      vide: 'Aucune zone : il faut un test de terrain, ou les deux vitesses de seuil d’un test en laboratoire.',
      plusieurs: 'Ces méthodes ne mesurent pas la même limite. N’en faites pas la moyenne.',
      titreSeuils: 'Seuils du laboratoire',
      source: 'Test en laboratoire du {date} : premier seuil à {v1} km/h, second seuil à {v2} km/h.',
      zone1: 'Zone 1, sous le premier seuil : plus lent que {a1}.',
      zone2: 'Zone 2, entre les deux seuils : de {a1} à {a2}.',
      zone3: 'Zone 3, au-dessus du second seuil : plus rapide que {a2}.',
      largeur: 'Marge d’erreur inconnue : elle dépend du laboratoire. Son rapport peut la donner.',
      ancienne: 'Mesure ancienne',
      age: { un: 'Mesure d’il y a {n} jour.', plusieurs: 'Mesure d’il y a {n} jours.' },
      jourMeme: 'Mesure d’aujourd’hui.',
      limite:
        'Ces zones décrivent une intensité. Elles ne disent pas combien courir dans chacune, et aucune personne qualifiée n’a encore relu cette page. Ce n’est pas un avis médical.',
      details: 'Comment ces zones sont-elles tracées ?',
      methodeNom: 'Méthode',
      methode:
        'Trois zones séparées par les deux seuils mesurés (Seiler et Kjerland, 2006, skieurs de fond juniors). L’allure est 60 minutes divisées par la vitesse. Au-delà de {jours} jours, la mesure est dite ancienne : ce délai est un choix du produit.',
      lectureNom: 'Fiabilité publiée',
      lecture:
        'D’un test à l’autre, moins de 3,1 % de variation chez 22 hommes entraînés à la course (Cerezuela-Espejo et coll., 2018). Rien ne dit que votre laboratoire fait aussi bien.',
    },
    limite: {
      titre30: 'Test de 30 minutes',
      titreEssais: 'Vitesse critique',
      source30: 'Test du {date} : {km} km en 30 minutes, soit {vitesse} km/h en moyenne.',
      sourceEssais: 'Trois essais du {date} : {essais}.',
      essai: '{distance} m en {temps}',
      conditions: 'Conditions notées : {texte}',
      valide: 'Chiffres validés par votre coach.',
      nonValide: 'Chiffres non validés : aucun coach ne les a contrôlés.',
      estimee: 'Limite estimée : {allure}. Avec la marge d’erreur : de {lente} à {rapide}.',
      sous: 'Plus lent que {lente} : sous la limite.',
      autour: 'De {lente} à {rapide} : autour de la limite. Le test ne permet pas de trancher.',
      dessus: 'Plus rapide que {rapide} : au-dessus de la limite.',
      details30: 'D’où vient la limite du test de 30 minutes ?',
      detailsEssais: 'D’où vient la vitesse critique ?',
      methodeNom: 'Méthode',
      methode30:
        'Vitesse moyenne tenue 30 minutes. Elle estime la vitesse au seuil (McGehee et coll., 2005, 27 coureurs et triathlètes de compétition).',
      methodeEssais:
        'Droite tracée à travers les trois essais, distance selon le temps. Sa pente est la vitesse critique (Galbraith et coll., 2014, dix coureurs, tous des hommes).',
      margeNom: 'Marge d’erreur',
      marge30: '± {erreur} m/s, l’erreur type de l’étude. Environ une personne sur trois sort de cette plage.',
      margeEssais:
        '± {erreur} m/s : l’erreur type de l’étude (0,14), ou celle de vos essais si elle est plus grande. Environ une personne sur trois sort de cette plage.',
      reserveNom: 'Réserve au-dessus de la vitesse critique',
      reserve: '{reserve} m, à {erreur} m près. C’est trop imprécis pour prévoir un temps.',
      limitesNom: 'Limites',
      limites30:
        'L’étude porte sur des personnes entraînées. Quand on débute, ou sur un parcours vallonné, l’erreur peut être plus grande. Au-delà de {jours} jours, le test est dit ancien : ce délai est un choix du produit.',
      limitesEssais:
        'L’étude porte sur des coureurs entraînés. Un essai couru trop tôt, ou sans aller au bout, fausse la droite. Au-delà de {jours} jours, le test est dit ancien : ce délai est un choix du produit.',
    },
    terrain: {
      titre: 'Tests de terrain',
      intro:
        'Un test donne une seule limite, avec sa marge d’erreur. C’est un effort maximal : il n’est jamais nécessaire pour s’entraîner. Une seule course ne suffit pas, son erreur est deux fois plus grande.',
      abstenirTitre: 'Ne faites pas de test dans ces cas',
      abstenir: [
        'Douleur, blessure, fièvre, maladie ou malaise.',
        'Grossesse, ou reprise après un arrêt.',
        'Forte chaleur.',
        'Effort intense déconseillé par une personne professionnelle de la santé.',
        'Aucune habitude des efforts intenses.',
      ],
      doute: 'En cas de doute, demandez d’abord un avis médical.',
      arreter:
        'Arrêtez tout de suite en cas de douleur à la poitrine, d’essoufflement anormal, de vertige ou de douleur vive, et demandez de l’aide.',
      preparer:
        'Avant le test : échauffez-vous tranquillement, puis faites quelques accélérations. Choisissez un parcours plat et mesuré, un temps doux et peu de vent. Pas de séance dure la veille.',
      relecture:
        'Ces consignes sont des règles de prudence du produit. Aucune personne professionnelle de la santé ne les a encore relues.',
      coach:
        'Pendant un suivi, votre coach lit ces tests et peut les valider. Un test de 30 minutes validé peut alors servir à votre estimation de course ; les zones, elles, ne servent à aucun calcul.',
      date: 'Date du test',
      conditions: 'Conditions : sol, météo (facultatif)',
      test30: 'Saisir un test de 30 minutes',
      protocole30:
        'Courez 30 minutes sans partenaire, à l’allure la plus élevée que vous pouvez tenir régulièrement. Notez la distance parcourue.',
      distance30: 'Distance en 30 minutes (km)',
      distance30Indice: 'De {min} à {max} km, par exemple 5,2.',
      enregistrer30: 'Enregistrer le test',
      essais: 'Saisir trois essais pour la vitesse critique',
      protocoleEssais:
        'Trois essais à fond le même jour, du plus long au plus court, avec 30 minutes de repos au moins entre deux. Chacun dure de 2 à 15 minutes, et le plus long dure au moins 5 minutes de plus que le plus court. L’étude emploie 3 600, 2 400 et 1 200 m : prenez plus court si 3 600 m vous demande plus de 15 minutes.',
      distanceEssai: 'Essai {n} : distance (m)',
      distanceEssaiIndice: 'Par exemple {exemple}.',
      dureeEssai: 'Essai {n} : temps',
      dureeEssaiIndice: 'Minutes et secondes, par exemple 8:49.',
      enregistrerEssais: 'Enregistrer les trois essais',
      enregistre: 'Test enregistré.',
      gardes: 'Tests gardés',
      aucun: 'Aucun test gardé.',
      erreur: 'Une erreur de saisie ? Supprimez le test, puis saisissez-le de nouveau.',
      ligne30: '{date} : {km} km en 30 minutes',
      ligneEssais: '{date} : {essais}',
      supprimer30: 'Supprimer le test de 30 minutes du {date}',
      supprimerEssais: 'Supprimer les essais du {date}',
      supprimerAvertissement:
        'Le test est effacé et ne peut pas être retrouvé. Sa limite disparaît, et aucune estimation ne s’en sert plus.',
      supprime: 'Test supprimé.',
    },
    seuils: {
      titre: 'Seuils mesurés en laboratoire',
      intro:
        'Recopiez les deux vitesses écrites sur le rapport du test. Elles servent à tracer vos trois zones, sur cette page seulement : ni coach, ni club, ni calcul d’une autre page ne les lit.',
      date: 'Date du test',
      premier: 'Vitesse au premier seuil (km/h)',
      second: 'Vitesse au second seuil (km/h)',
      indice: 'De {min} à {max} km/h, par exemple 12,5.',
      enregistrer: 'Enregistrer les seuils',
      enregistres: 'Seuils enregistrés.',
      gardes: 'Seuils gardés',
      aucun: 'Aucun seuil gardé.',
      ligne: '{date} : {v1} et {v2} km/h',
      corrigee: 'Corrigée le {date}.',
      corriger: 'Corriger les seuils du {date}',
      corrigerBouton: 'Enregistrer la correction',
      corriges: 'Seuils corrigés.',
      supprimer: 'Supprimer les seuils du {date}',
      supprimerAvertissement:
        'Les deux vitesses sont effacées et ne peuvent pas être retrouvées. Leurs zones disparaissent.',
      supprimerBouton: 'Supprimer définitivement',
      supprimee: 'Mesure supprimée.',
    },
    autres: {
      titre: 'Autres mesures gardées',
      intro: 'Aucun calcul ne lit ces mesures. Vous pouvez les supprimer.',
      ligne: '{type} : {valeur} {unite}, {provenance} le {date}',
      provenances: { mesuree: 'mesurée', declaree: 'déclarée', estimee: 'estimée' },
      supprimer: 'Supprimer « {type} » du {date}',
      supprimerAvertissement: 'La mesure est effacée et ne peut pas être retrouvée.',
    },
    absents: {
      titre: 'Ce que cette page ne demande pas',
      texte:
        'Fréquence cardiaque, VO₂max, lactate, poids : aucun calcul ne s’en sert, et ce sont des données de santé. Des zones de fréquence cardiaque demanderaient un accord propre à cet usage ; elles n’existent pas encore.',
    },
    lien: 'Zones et mesures du laboratoire',
    refus: {
      date: 'Indiquez la date du test, depuis 1950.',
      dateFuture: 'La date du test ne peut pas être dans le futur.',
      vitesse: 'Indiquez une vitesse entre {min} et {max} km/h, par exemple 12,5.',
      ordre: 'La vitesse au second seuil doit être plus rapide que la première.',
      dejaCetteDate: 'Des seuils existent déjà à cette date : corrigez-les plutôt.',
      tropDeMesures: 'Vous gardez déjà le nombre maximal de tests. Supprimez-en un d’abord.',
      introuvable: 'Cette mesure est introuvable. Actualisez la page.',
      distance30: 'Indiquez une distance entre {kmMin} et {kmMax} km, par exemple 5,2.',
      conditions: 'Raccourcissez les conditions.',
      testDejaCetteDate: 'Un test de ce type existe déjà à cette date : supprimez-le d’abord.',
      distanceEssai: 'Indiquez une distance en mètres, sans virgule.',
      dureeEssai: 'Indiquez un temps de 2 à 15 minutes, par exemple 8:49.',
      vitesseEssai: 'Ce temps donne une vitesse hors de {min} à {max} km/h : vérifiez la distance et le temps.',
      nombreEssais: 'Il faut trois essais le même jour : aucune limite ne se calcule sans eux.',
      distancesIdentiques: 'Les trois distances doivent être différentes.',
      vitesseNeBaissePas:
        'Un essai plus long doit être couru moins vite qu’un essai plus court. Sinon, l’un des deux n’était pas à fond : aucune limite ne se calcule.',
      essaisTropProches: 'Le plus long essai doit durer au moins 5 minutes de plus que le plus court.',
      essaisIrreguliers: 'Ces essais sont trop irréguliers : la limite n’est pas lisible. Vérifiez les chiffres.',
    },
  },
  en: {
    metaTitre: 'Training zones',
    kicker: 'Lab',
    lead: 'Pace limits taken from a measurement, never from age. They change neither your score, nor your estimates, nor your plan.',
    zones: {
      titre: 'Your pace zones',
      vide: 'No zones: a field test, or both threshold speeds from a laboratory test, is needed.',
      plusieurs: 'These methods do not measure the same limit. Do not average them.',
      titreSeuils: 'Laboratory thresholds',
      source: 'Laboratory test on {date}: first threshold at {v1} km/h, second threshold at {v2} km/h.',
      zone1: 'Zone 1, below the first threshold: slower than {a1}.',
      zone2: 'Zone 2, between the two thresholds: from {a1} to {a2}.',
      zone3: 'Zone 3, above the second threshold: faster than {a2}.',
      largeur: 'Margin of error unknown: it depends on the laboratory. Its report may state it.',
      ancienne: 'Old measurement',
      age: { un: 'Measured {n} day ago.', plusieurs: 'Measured {n} days ago.' },
      jourMeme: 'Measured today.',
      limite:
        'These zones describe an intensity. They do not say how much to run in each, and no qualified person has reviewed this page yet. This is not medical advice.',
      details: 'How are these zones drawn?',
      methodeNom: 'Method',
      methode:
        'Three zones separated by the two measured thresholds (Seiler and Kjerland, 2006, junior cross-country skiers). The pace is 60 minutes divided by the speed. After {jours} days, the measurement is called old: that delay is a product choice.',
      lectureNom: 'Published reliability',
      lecture:
        'From one test to the next, less than 3.1% variation in 22 trained male runners (Cerezuela-Espejo et al., 2018). Nothing says your laboratory does as well.',
    },
    limite: {
      titre30: '30-minute test',
      titreEssais: 'Critical speed',
      source30: 'Test on {date}: {km} km in 30 minutes, an average of {vitesse} km/h.',
      sourceEssais: 'Three trials on {date}: {essais}.',
      essai: '{distance} m in {temps}',
      conditions: 'Conditions noted: {texte}',
      valide: 'Figures validated by your coach.',
      nonValide: 'Figures not validated: no coach has checked them.',
      estimee: 'Estimated limit: {allure}. With the margin of error: from {lente} to {rapide}.',
      sous: 'Slower than {lente}: below the limit.',
      autour: 'From {lente} to {rapide}: around the limit. The test cannot tell which side.',
      dessus: 'Faster than {rapide}: above the limit.',
      details30: 'Where does the limit from the 30-minute test come from?',
      detailsEssais: 'Where does the critical speed come from?',
      methodeNom: 'Method',
      methode30:
        'Average speed held for 30 minutes. It estimates the speed at threshold (McGehee et al., 2005, 27 competitive runners and triathletes).',
      methodeEssais:
        'Line drawn through the three trials, distance against time. Its slope is the critical speed (Galbraith et al., 2014, ten runners, all men).',
      margeNom: 'Margin of error',
      marge30: '± {erreur} m/s, the standard error of the study. About one person in three falls outside this range.',
      margeEssais:
        '± {erreur} m/s: the standard error of the study (0.14), or that of your trials if it is larger. About one person in three falls outside this range.',
      reserveNom: 'Reserve above the critical speed',
      reserve: '{reserve} m, give or take {erreur} m. That is too imprecise to predict a time.',
      limitesNom: 'Limits',
      limites30:
        'The study covers trained people. For beginners, or on a hilly route, the error may be larger. After {jours} days, the test is called old: that delay is a product choice.',
      limitesEssais:
        'The study covers trained runners. A trial run too soon, or not to the limit, distorts the line. After {jours} days, the test is called old: that delay is a product choice.',
    },
    terrain: {
      titre: 'Field tests',
      intro:
        'A test gives a single limit, with its margin of error. It is a maximal effort: you never need one in order to train. A single race is not enough, its error is twice as large.',
      abstenirTitre: 'Do not take a test in these cases',
      abstenir: [
        'Pain, injury, fever, illness or feeling faint.',
        'Pregnancy, or return after a break.',
        'Very hot weather.',
        'Intense effort advised against by a health professional.',
        'No experience of intense efforts.',
      ],
      doute: 'If in doubt, seek medical advice first.',
      arreter:
        'Stop at once if you feel chest pain, unusual breathlessness, dizziness or sharp pain, and ask for help.',
      preparer:
        'Before the test: warm up gently, then do a few accelerations. Choose a flat, measured route, mild weather and little wind. No hard session the day before.',
      relecture: 'These instructions are cautious product rules. No health professional has reviewed them yet.',
      coach:
        'During coaching, your coach reads these tests and can validate them. A validated 30-minute test may then be used for your race estimate; the zones themselves are used by no calculation.',
      date: 'Test date',
      conditions: 'Conditions: surface, weather (optional)',
      test30: 'Enter a 30-minute test',
      protocole30:
        'Run for 30 minutes without a partner, at the fastest pace you can hold steadily. Note the distance covered.',
      distance30: 'Distance in 30 minutes (km)',
      distance30Indice: 'From {min} to {max} km, for example 5.2.',
      enregistrer30: 'Save the test',
      essais: 'Enter three trials for critical speed',
      protocoleEssais:
        'Three all-out trials on the same day, longest first, with at least 30 minutes of rest between two. Each lasts from 2 to 15 minutes, and the longest lasts at least 5 minutes more than the shortest. The study uses 3,600, 2,400 and 1,200 m: go shorter if 3,600 m takes you more than 15 minutes.',
      distanceEssai: 'Trial {n}: distance (m)',
      distanceEssaiIndice: 'For example {exemple}.',
      dureeEssai: 'Trial {n}: time',
      dureeEssaiIndice: 'Minutes and seconds, for example 8:49.',
      enregistrerEssais: 'Save the three trials',
      enregistre: 'Test saved.',
      gardes: 'Saved tests',
      aucun: 'No test saved.',
      erreur: 'Typed something wrong? Delete the test, then enter it again.',
      ligne30: '{date}: {km} km in 30 minutes',
      ligneEssais: '{date}: {essais}',
      supprimer30: 'Delete the 30-minute test of {date}',
      supprimerEssais: 'Delete the trials of {date}',
      supprimerAvertissement:
        'The test is erased and cannot be recovered. Its limit disappears, and no estimate uses it any more.',
      supprime: 'Test deleted.',
    },
    seuils: {
      titre: 'Thresholds measured in a laboratory',
      intro:
        'Copy the two speeds written in the test report. They are used to draw your three zones, on this page only: no coach, club or calculation on another page reads them.',
      date: 'Test date',
      premier: 'Speed at the first threshold (km/h)',
      second: 'Speed at the second threshold (km/h)',
      indice: 'From {min} to {max} km/h, for example 12.5.',
      enregistrer: 'Save the thresholds',
      enregistres: 'Thresholds saved.',
      gardes: 'Saved thresholds',
      aucun: 'No threshold saved.',
      ligne: '{date}: {v1} and {v2} km/h',
      corrigee: 'Corrected on {date}.',
      corriger: 'Correct the thresholds of {date}',
      corrigerBouton: 'Save the correction',
      corriges: 'Thresholds corrected.',
      supprimer: 'Delete the thresholds of {date}',
      supprimerAvertissement: 'Both speeds are erased and cannot be recovered. Their zones disappear.',
      supprimerBouton: 'Delete permanently',
      supprimee: 'Measurement deleted.',
    },
    autres: {
      titre: 'Other saved measurements',
      intro: 'No calculation reads these measurements. You can delete them.',
      ligne: '{type}: {valeur} {unite}, {provenance} on {date}',
      provenances: { mesuree: 'measured', declaree: 'reported', estimee: 'estimated' },
      supprimer: 'Delete “{type}” of {date}',
      supprimerAvertissement: 'The measurement is erased and cannot be recovered.',
    },
    absents: {
      titre: 'What this page does not ask for',
      texte:
        'Heart rate, VO₂max, lactate, weight: no calculation uses them, and they are health data. Heart rate zones would need their own consent; they do not exist yet.',
    },
    lien: 'Zones and lab measurements',
    refus: {
      date: 'Enter the test date, from 1950 on.',
      dateFuture: 'The test date cannot be in the future.',
      vitesse: 'Enter a speed between {min} and {max} km/h, for example 12.5.',
      ordre: 'The speed at the second threshold must be faster than the first.',
      dejaCetteDate: 'Thresholds already exist for this date: correct them instead.',
      tropDeMesures: 'You already keep the maximum number of tests. Delete one first.',
      introuvable: 'This measurement cannot be found. Refresh the page.',
      distance30: 'Enter a distance between {kmMin} and {kmMax} km, for example 5.2.',
      conditions: 'Shorten the conditions.',
      testDejaCetteDate: 'A test of this kind already exists for this date: delete it first.',
      distanceEssai: 'Enter a distance in whole metres.',
      dureeEssai: 'Enter a time from 2 to 15 minutes, for example 8:49.',
      vitesseEssai: 'This time gives a speed outside {min} to {max} km/h: check the distance and the time.',
      nombreEssais: 'Three trials on the same day are needed: no limit is calculated without them.',
      distancesIdentiques: 'The three distances must be different.',
      vitesseNeBaissePas:
        'A longer trial must be run slower than a shorter one. Otherwise, one of them was not all-out: no limit is calculated.',
      essaisTropProches: 'The longest trial must last at least 5 minutes more than the shortest.',
      essaisIrreguliers: 'These trials are too irregular: the limit cannot be read. Check the figures.',
    },
  },
});
