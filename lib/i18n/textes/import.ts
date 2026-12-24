/**
 * Textes de l'import d'une sortie (/outils/import), par langue : choix exprès pour les positions GPS, zones de
 * confidentialité, résumé du fichier et enregistrement dans le journal. Même type dans les deux langues : un texte
 * oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide, que les marques « {nom} » et les
 * balises des liens (« <connexion> ») sont les mêmes. Les nombres et les dates sont écrits à la manière de chaque
 * langue par le code (components/outils/libelles-import.ts). Vocabulaire anglais des pages déjà traduites : « runs »,
 * « log », « route » et « privacy zones » comme dans la politique de confidentialité. Traduction à relire
 * (docs/a-confirmer.md, point 7).
 */
import { MARQUE } from '@/lib/ecosysteme/marque';
import { textesParLangue } from '@/lib/i18n/typographie';

const fr = {
  metaTitre: 'Importer une sortie',
  description: `Résumé d'une sortie GPX, TCX ou FIT, analysée dans votre navigateur. Le fichier n'est pas envoyé à ${MARQUE}.`,
  titre: 'Importer une sortie',
  lead: "Résumé d'une sortie enregistrée sur votre montre ou votre téléphone. Le fichier est lu dans votre navigateur uniquement.",
  /** Choix exprès, avant le premier fichier : utiliser ou non les positions GPS (gardé dans le navigateur). */
  gps: {
    legende: 'Positions GPS du fichier',
    aide: `Un fichier de sortie contient vos positions, souvent avec le lieu de départ. Choisissez s’il faut les utiliser. Dans les deux cas, elles restent sur cet appareil : ${MARQUE} ne les reçoit jamais.`,
    sans: 'Ne pas utiliser les positions',
    sansDetail:
      'Seuls la date, la durée, le dénivelé, la fréquence cardiaque et les totaux enregistrés par la montre (fichiers FIT et TCX) sont repris. Sans ces totaux, vous saisissez la distance.',
    avec: 'Utiliser les positions, dans ce navigateur seulement',
    avecDetail:
      'La distance, l’allure par kilomètre, le profil d’altitude et le tracé sont calculés ici, sur votre appareil. Vos zones de confidentialité masquent une partie du tracé. Si vous enregistrez la sortie, un dessin de ce tracé, sans coordonnées, est gardé avec elle.',
    garde: 'Votre choix est gardé dans ce navigateur ; vous pouvez le changer à tout moment.',
    annonceAvec: 'Les positions des fichiers seront utilisées, dans ce navigateur seulement.',
    annonceSans: 'Les positions des fichiers ne seront pas utilisées.',
  },
  zones: {
    /** Titre du volet repliable, suivi du résumé des réglages : « début et fin masqués sur 200 m, 1 zone ». */
    resume: 'Zones de confidentialité : {resume}',
    intro: `Une zone masque le tracé autour d’un lieu que vous choisissez, votre domicile par exemple. Son centre est décalé au hasard, pour que la forme du masque ne désigne pas le lieu exact. Les zones sont gardées dans ce navigateur seulement : ${MARQUE} ne les reçoit pas. Elles ne changent ni la distance ni la durée.`,
    masque: 'Masquer le début et la fin de chaque tracé',
    rienMasquer: 'Ne rien masquer',
    masqueSur: 'Sur {distance}',
    zone: 'Zone {rang} : rayon {rayon}, ajoutée le {date}.',
    retirer: 'Retirer',
    retirerZone: 'Retirer la zone {rang}',
    aucune: 'Aucune zone pour l’instant.',
    ajout: 'Ajouter une zone autour d’un lieu de ce fichier',
    rayon: 'Rayon de la zone',
    autourDepart: 'Autour du départ',
    autourArrivee: 'Autour de l’arrivée',
    pleines: '{max} zones au plus : retirez-en une pour en ajouter une autre.',
    sansFichier: 'Pour ajouter une zone, importez un fichier qui part de ce lieu ou qui y arrive.',
    effacer: 'Effacer mes réglages GPS de ce navigateur',
    annonceDepart:
      'Zone ajoutée autour du départ de ce fichier, rayon {rayon}. Elle est gardée dans ce navigateur seulement.',
    annonceArrivee:
      'Zone ajoutée autour de l’arrivée de ce fichier, rayon {rayon}. Elle est gardée dans ce navigateur seulement.',
    annonceRetrait: 'Zone {rang} retirée.',
    annonceEffacement: 'Réglages GPS effacés de ce navigateur. Choisissez de nouveau avant d’importer un fichier.',
  },
  /** Résumé des réglages, dans le titre du volet des zones. */
  reglages: {
    masques: 'début et fin masqués sur {distance}',
    visibles: 'début et fin visibles',
    aucuneZone: 'aucune zone',
    zones: { un: '{n} zone', plusieurs: '{n} zones' },
  },
  fichier: {
    choisir: 'Choisir un fichier GPX, TCX ou FIT',
    choixDabord: 'Choisissez d’abord, ci-dessus, si les positions du fichier peuvent être utilisées.',
    aide: `Le fichier est analysé dans votre navigateur. Il n'est pas envoyé à ${MARQUE} et rien n'est conservé sur votre compte.`,
    lecture: 'Lecture du fichier…',
    tropGros: 'Ce fichier dépasse {max} Mo.',
    fuseau:
      'Les heures de ce fichier n’indiquent pas de fuseau horaire : la date de la sortie serait incertaine. Exportez de nouveau le fichier, ou saisissez la sortie à la main.',
    horodatage: 'Une heure de ce fichier n’est pas lisible. Exportez-le de nouveau, ou saisissez la sortie à la main.',
    erreur:
      "Ce fichier n'a pas pu être lu. Vérifiez qu'il s'agit d'un export GPX, TCX ou FIT, non chiffré, qui contient une trace avec au moins deux points ou les totaux d'une séance.",
    choixRequis: 'Choisissez si les positions du fichier peuvent être utilisées pour voir le résumé.',
  },
  resume: {
    titre: 'Résumé de {nom}',
    sansTrace: 'Ce fichier ne contient pas de trace GPS : seuls les totaux de la séance sont affichés.',
    sansPositionsAvecTotaux:
      'Positions non utilisées : la distance vient des totaux enregistrés par la montre. Ni allure par kilomètre, ni profil, ni tracé.',
    sansPositionsSansDistance:
      'Positions non utilisées : ce fichier ne donne pas la distance sans elles. Saisissez-la avant d’enregistrer si vous la connaissez.',
    distance: 'Distance',
    duree: 'Durée',
    allure: 'Allure moyenne /km',
    dPlus: 'Dénivelé positif',
    dMoins: 'Dénivelé négatif',
    fcMoyenne: 'Fréquence cardiaque moyenne',
    fcMax: 'Fréquence cardiaque maximale',
    cadence: 'Cadence moyenne, si le fichier la donne',
    tours: {
      legende: 'Tours lus dans le fichier. Un tiret signale une valeur que le fichier ne donne pas.',
      tour: 'Tour',
      frequence: 'Fréquence',
      cadence: 'Cadence',
      aucun: 'Aucun tour dans ce fichier. Les tours ne sont pas inventés.',
    },
    traceImage: 'Tracé de la sortie, sans fond de carte. {bilan}',
    traceLegende: 'Tracé sans fond de carte, nord en haut. {bilan}',
    traceMasque: 'Tracé entièrement masqué par vos réglages de confidentialité. {bilan}',
    profil: "Profil d'altitude sur {distance} km, entre {min} et {max} m, dénivelé positif {dPlus} m.",
    profilLegende: "Profil d'altitude, du départ à l'arrivée.",
    tableau: 'Temps et allure par kilomètre',
    kilometre: 'Kilomètre',
    temps: 'Temps',
    allureColonne: 'Allure',
    avertissement:
      "Le résumé reflète l'enregistrement de la montre ou du téléphone : un signal GPS faible ou une pause mal enregistrée le modifient. Il ne remplace pas une mesure officielle.",
  },
  /** Points du tracé masqués par les réglages, avec leurs raisons. */
  bilan: {
    aucun: 'Aucun point masqué.',
    masques: {
      un: '{n} point sur {total} masqué ({raisons}).',
      plusieurs: '{n} points sur {total} masqués ({raisons}).',
    },
    debutFin: 'début et fin de la trace',
    zones: 'zones de confidentialité',
  },
  journal: {
    titre: 'Garder cette sortie dans mon journal',
    invitation:
      'Pour garder ce résumé dans un journal personnel, <inscription>créez un compte</inscription> ou <connexion>connectez-vous</connexion>. Rien n’est enregistré sans votre accord.',
    gardes:
      'Seuls la date, l’heure de départ, les chiffres et le titre sont enregistrés. Aucune position n’est envoyée : la trace GPS n’est pas conservée, et la sortie reste privée jusqu’à ce que vous la partagiez.',
    gardesAvecDessin:
      'La date, l’heure de départ, les chiffres, le titre et un dessin du tracé sont enregistrés. Aucune position n’est envoyée : le dessin est fait ici, sans coordonnées, sans les 200 premiers et derniers mètres et sans vos zones de confidentialité. La sortie reste privée jusqu’à ce que vous la partagiez, et le dessin n’est pas montré aux membres.',
    activite: {
      inconnue: 'Ce fichier ne dit pas de quelle activité il s’agit. Vérifiez l’activité avant d’enregistrer.',
      marche:
        'Ce fichier décrit une marche. Elle compte dans votre charge si vous notez l’effort, pas dans vos kilomètres de course.',
      autre:
        'Ce fichier ne décrit pas une course à pied. L’activité compte dans votre charge si vous notez l’effort, pas dans vos kilomètres de course.',
    },
    manquantes: 'Complétez la distance et la durée que le fichier ne donne pas avant d’enregistrer.',
    frequenceGardee:
      'La fréquence cardiaque sera gardée avec la sortie, visible uniquement par vous, selon votre accord du {date}.',
    gererAccord: 'Gérer mon accord',
    frequenceNonGardee:
      'La fréquence cardiaque n’est pas gardée : c’est une donnée de santé. Pour la garder dans votre journal, donnez d’abord votre accord dans <confidentialite>Confidentialité et données</confidentialite>, puis importez de nouveau le fichier.',
    bouton: 'Enregistrer dans mon journal',
  },
};

export type TextesImport = typeof fr;

const en: TextesImport = {
  metaTitre: 'Import a run',
  description: `Summary of a GPX, TCX or FIT run, analyzed in your browser. The file is not sent to ${MARQUE}.`,
  titre: 'Import a run',
  lead: 'Summary of a run recorded on your watch or phone. The file is read in your browser only.',
  gps: {
    legende: 'GPS positions in the file',
    aide: `A run file contains your positions, often including where you started. Choose whether to use them. Either way, they stay on this device: ${MARQUE} never receives them.`,
    sans: 'Do not use the positions',
    sansDetail:
      'Only the date, duration, elevation, heart rate and the totals recorded by the watch (FIT and TCX files) are used. Without these totals, you enter the distance.',
    avec: 'Use the positions, in this browser only',
    avecDetail:
      'Distance, pace per kilometre, elevation profile and route are calculated here, on your device. Your privacy zones hide part of the route. If you save the run, a drawing of this route, without coordinates, is kept with it.',
    garde: 'Your choice is kept in this browser; you can change it at any time.',
    annonceAvec: 'File positions will be used, in this browser only.',
    annonceSans: 'File positions will not be used.',
  },
  zones: {
    resume: 'Privacy zones: {resume}',
    intro: `A zone hides the route around a place you choose, such as your home. Its centre is shifted at random, so that the shape of the mask does not point to the exact place. Zones are kept in this browser only: ${MARQUE} does not receive them. They change neither the distance nor the duration.`,
    masque: 'Hide the start and end of each route',
    rienMasquer: 'Hide nothing',
    masqueSur: 'Over {distance}',
    zone: 'Zone {rang}: radius {rayon}, added on {date}.',
    retirer: 'Remove',
    retirerZone: 'Remove zone {rang}',
    aucune: 'No zones yet.',
    ajout: 'Add a zone around a place in this file',
    rayon: 'Zone radius',
    autourDepart: 'Around the start',
    autourArrivee: 'Around the finish',
    pleines: 'At most {max} zones: remove one to add another.',
    sansFichier: 'To add a zone, import a file that starts or ends at that place.',
    effacer: 'Clear my GPS settings from this browser',
    annonceDepart: 'Zone added around the start of this file, radius {rayon}. It is kept in this browser only.',
    annonceArrivee: 'Zone added around the finish of this file, radius {rayon}. It is kept in this browser only.',
    annonceRetrait: 'Zone {rang} removed.',
    annonceEffacement: 'GPS settings cleared from this browser. Choose again before importing a file.',
  },
  reglages: {
    masques: 'start and end hidden over {distance}',
    visibles: 'start and end visible',
    aucuneZone: 'no zones',
    zones: { un: '{n} zone', plusieurs: '{n} zones' },
  },
  fichier: {
    choisir: 'Choose a GPX, TCX or FIT file',
    choixDabord: 'First choose, above, whether the file positions can be used.',
    aide: `The file is analyzed in your browser. It is not sent to ${MARQUE} and nothing is kept on your account.`,
    lecture: 'Reading the file…',
    tropGros: 'This file is larger than {max} MB.',
    fuseau:
      'The times in this file do not give a time zone: the date of the run would be uncertain. Export the file again, or enter the run by hand.',
    horodatage: 'A time in this file cannot be read. Export the file again, or enter the run by hand.',
    erreur:
      'This file could not be read. Check that it is an unencrypted GPX, TCX or FIT export that contains a track with at least two points, or the totals of a session.',
    choixRequis: 'Choose whether the file positions can be used to see the summary.',
  },
  resume: {
    titre: 'Summary of {nom}',
    sansTrace: 'This file has no GPS track: only the session totals are shown.',
    sansPositionsAvecTotaux:
      'Positions not used: the distance comes from the totals recorded by the watch. No pace per kilometre, profile or route.',
    sansPositionsSansDistance:
      'Positions not used: this file does not give the distance without them. Enter it before saving if you know it.',
    distance: 'Distance',
    duree: 'Duration',
    allure: 'Average pace /km',
    dPlus: 'Elevation gain',
    dMoins: 'Elevation loss',
    fcMoyenne: 'Average heart rate',
    fcMax: 'Maximum heart rate',
    cadence: 'Average cadence, if the file gives it',
    tours: {
      legende: 'Laps read from the file. A dash marks a value that the file does not give.',
      tour: 'Lap',
      frequence: 'Heart rate',
      cadence: 'Cadence',
      aucun: 'No laps in this file. Laps are never made up.',
    },
    traceImage: 'Route of the run, without a map background. {bilan}',
    traceLegende: 'Route without a map background, north at the top. {bilan}',
    traceMasque: 'Route fully hidden by your privacy settings. {bilan}',
    profil: 'Elevation profile over {distance} km, between {min} and {max} m, elevation gain {dPlus} m.',
    profilLegende: 'Elevation profile, from start to finish.',
    tableau: 'Time and pace per kilometre',
    kilometre: 'Kilometre',
    temps: 'Time',
    allureColonne: 'Pace',
    avertissement:
      'The summary reflects what the watch or phone recorded: a weak GPS signal or a badly recorded pause changes it. It does not replace an official measurement.',
  },
  bilan: {
    aucun: 'No points hidden.',
    masques: {
      un: '{n} point out of {total} hidden ({raisons}).',
      plusieurs: '{n} points out of {total} hidden ({raisons}).',
    },
    debutFin: 'start and end of the track',
    zones: 'privacy zones',
  },
  journal: {
    titre: 'Keep this run in my log',
    invitation:
      'To keep this summary in a personal log, <inscription>create an account</inscription> or <connexion>sign in</connexion>. Nothing is saved without your consent.',
    gardes:
      'Only the date, the start time, the figures and the title are saved. No position is sent: the GPS track is not kept, and the run stays private until you share it.',
    gardesAvecDessin:
      'The date, the start time, the figures, the title and a drawing of the route are saved. No position is sent: the drawing is made here, without coordinates, without the first and last 200 metres and without your privacy zones. The run stays private until you share it, and the drawing is not shown to members.',
    activite: {
      inconnue: 'This file does not say what activity it is. Check the activity before saving.',
      marche:
        'This file describes a walk. It counts in your load if you rate the effort, not in your running kilometres.',
      autre:
        'This file does not describe a run. The activity counts in your load if you rate the effort, not in your running kilometres.',
    },
    manquantes: 'Before saving, fill in the distance and duration that the file does not give.',
    frequenceGardee: 'Heart rate will be kept with the run, visible only to you, under your consent of {date}.',
    gererAccord: 'Manage my consent',
    frequenceNonGardee:
      'Heart rate is not kept: it is health data. To keep it in your log, first give your consent in <confidentialite>Privacy and data</confidentialite>, then import the file again.',
    bouton: 'Save to my log',
  },
};

export const textesImport = textesParLangue<TextesImport>({ fr, en });
