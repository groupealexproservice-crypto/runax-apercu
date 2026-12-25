/**
 * Textes du récap de course, par langue : la liste (/mon-espace/recap), les pages d'un mois ou d'une année et l'image à
 * partager. Même type dans les deux langues ; tests/unit/langues.test.ts vérifie la même forme et les mêmes marques. Un
 * repère dit un fait du journal, jamais une note. Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

/** Ce que la personne peut montrer sur l'image, dans l'ordre des cases. */
export const ELEMENTS_IMAGE = ['km', 'sorties', 'barres', 'temps', 'reperes', 'pseudo'] as const;
export type ElementImage = (typeof ELEMENTS_IMAGE)[number];

/** Ce qui se dit autrement d'un mois et d'une année. */
type SelonGenre = Record<'mois' | 'annee', string>;

interface TextesRecap {
  metaTitre: string;
  index: {
    titre: string;
    lead: string;
    vide: string;
    videSuite: string;
    ajouter: string;
    importer: string;
    /** Marque « {annee} ». */
    annee: string;
    /** Marque « {km} ». */
    ligne: Formes;
  };
  kicker: string;
  /** Marque « {date} ». */
  jusquAu: string;
  /** Marque « {date} » : le journal commence pendant la période. */
  depuis: string;
  suitLeJournal: string;
  /** Marque « {periode} ». */
  vide: string;
  tous: string;
  navigation: { nom: string; precedente: string; suivante: string; rang: string };
  total: {
    titre: string;
    /** Marque « {km} ». */
    km: string;
    sorties: Formes;
    /** Marque « {duree} ». */
    temps: string;
    /** Marque « {m} ». */
    denivele: Formes;
    /** Marques « {km} » et « {date} » ; balise « <lien> » : la sortie. */
    plusLongue: string;
    /** Une seule sortie dans la période ; marque « {date} », balise « <lien> » : la sortie. */
    seule: string;
    /** Marque « {duree} ». */
    autres: Formes;
  };
  jours: {
    titre: string;
    /** Marque « {jours} ». */
    dessin: Formes;
    legende: string;
    /** Initiales du lundi au dimanche. */
    initiales: string[];
    joursCourus: Formes;
    /** Marque « {actives} ». */
    semaines: Formes;
    enCours: string;
  };
  barres: {
    titre: SelonGenre;
    /** Marques « {debut} », « {fin} » et « {mois} ». */
    semaine: string;
    jour: string;
    sorties: Formes;
    /** À la place du nombre : une barre pas encore commencée, ou finie avant le journal. */
    etats: { 'a-venir': string; avant: string };
    /** Dans le texte qui décrit l'image. Marque « {nom} ». */
    laPlusLongue: string;
  };
  reperes: {
    titre: string;
    toutesSemaines: string;
    serie: string;
    repos: string;
    /** Marques « {distance} » et « {date} ». */
    premiereDistance: string;
    /** Marques « {distance} », « {temps} », « {date} » et « {avant} ». */
    meilleurTemps: string;
    /** Marque « {titre} ». */
    challenge: Formes;
  };
  comparaison: {
    /** Marque « {periode} ». */
    titre: string;
    colonnes: string;
    lignes: { km: string; sorties: string; jours: string; temps: string };
    note: SelonGenre;
    impossible: SelonGenre;
  };
  image: {
    titre: string;
    lead: string;
    choix: string;
    /** Les barres se nomment comme leur page. */
    elements: Record<Exclude<ElementImage, 'barres'>, string>;
    /** Marque « {contenu} ». */
    apercu: string;
    telecharger: string;
    partager: string;
    prevenir: string;
    /** Marque « {cle} ». */
    fichier: string;
    echec: string;
    sansScript: string;
    horsImage: Formes;
    aucune: string;
  };
  /** Carte de Mon espace. Marques « {periode} » et « {km} ». */
  carte: { titre: string; ligne: Formes; lien: string };
}

export const textesRecap = textesParLangue<TextesRecap>({
  fr: {
    metaTitre: 'Récaps',
    index: {
      titre: 'Vos récaps',
      lead: 'Un mois ou une année de course, en quelques pages.',
      vide: 'Aucune course dans votre journal.',
      videSuite: 'Votre premier récap s’ouvre avec votre première course.',
      ajouter: 'Ajouter une sortie',
      importer: 'Importer un fichier',
      annee: 'Année {annee}',
      ligne: { un: '{km} km en {n} sortie', plusieurs: '{km} km en {n} sorties' },
    },
    kicker: 'Récap de course',
    jusquAu: 'Jusqu’au {date}.',
    depuis: 'Compté depuis le {date}, premier jour de votre journal.',
    suitLeJournal: 'Il suit votre journal : corrigez une sortie, il change.',
    vide: 'Aucune course en {periode}.',
    tous: 'Tous vos récaps',
    navigation: {
      nom: 'Pages du récap',
      precedente: 'Précédent',
      suivante: 'Suivant',
      rang: 'Page {n} sur {total}',
    },
    total: {
      titre: 'En tout',
      km: '{km} km',
      sorties: { un: '{n} sortie de course à pied', plusieurs: '{n} sorties de course à pied' },
      temps: '{duree} de course',
      denivele: {
        un: '{m} m de dénivelé, mesurés sur {n} sortie',
        plusieurs: '{m} m de dénivelé, mesurés sur {n} sorties',
      },
      plusLongue: 'La plus longue : <lien>{km} km</lien>, le {date}',
      seule: 'Courue le <lien>{date}</lien>',
      autres: {
        un: 'À part, {n} autre activité : {duree}. Elle ne compte pas dans les kilomètres.',
        plusieurs: 'À part, {n} autres activités : {duree}. Elles ne comptent pas dans les kilomètres.',
      },
    },
    jours: {
      titre: 'Vos jours',
      dessin: { un: 'Un jour de course : {jours}.', plusieurs: '{n} jours de course : {jours}.' },
      legende: 'Un couloir par jour de la semaine, une colonne par semaine. En couleur, les jours de course.',
      initiales: ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
      joursCourus: { un: '{n} jour de course', plusieurs: '{n} jours de course' },
      semaines: {
        un: '{actives} semaine sur {n} avec au moins une course',
        plusieurs: '{actives} semaines sur {n} avec au moins une course',
      },
      enCours: 'La semaine en cours compte dès qu’une course y est.',
    },
    barres: {
      titre: { mois: 'Semaine par semaine', annee: 'Mois par mois' },
      semaine: 'Du {debut} au {fin} {mois}',
      jour: 'Le {debut} {mois}',
      sorties: { un: '{n} sortie', plusieurs: '{n} sorties' },
      etats: { 'a-venir': 'À venir', avant: 'Avant votre journal' },
      laPlusLongue: 'la plus longue, {nom}',
    },
    reperes: {
      titre: 'Vos repères',
      toutesSemaines: 'Au moins une course chaque semaine, {n} semaines de suite.',
      serie: '{n} semaines de suite avec au moins une course.',
      repos: 'Au moins un jour sans course chaque semaine, même les plus remplies.',
      premiereDistance: 'Première course d’au moins {distance} dans votre journal, le {date}.',
      meilleurTemps: '{distance} en {temps}, le {date} : le meilleur temps de votre journal. Avant : {avant}.',
      challenge: {
        un: '{titre} : {n} semaine validée.',
        plusieurs: '{titre} : {n} semaines validées.',
      },
    },
    comparaison: {
      titre: 'À côté de {periode}',
      colonnes: 'Total',
      lignes: { km: 'Kilomètres', sorties: 'Sorties', jours: 'Jours de course', temps: 'Temps de course' },
      note: {
        mois: 'Un mois plus léger peut être un bon mois.',
        annee: 'Une année plus légère peut être une bonne année.',
      },
      impossible: {
        mois: 'Votre journal commence le {date}. La comparaison viendra quand il couvrira le mois d’avant.',
        annee: 'Votre journal commence le {date}. La comparaison viendra quand il couvrira l’année d’avant.',
      },
    },
    image: {
      titre: 'Votre image',
      lead: 'Elle se dessine dans votre navigateur : rien n’est envoyé.',
      choix: 'Montrer sur l’image',
      elements: {
        km: 'Kilomètres',
        sorties: 'Nombre de sorties',
        temps: 'Temps de course',
        reperes: 'Repères',
        pseudo: 'Votre pseudo',
      },
      apercu: 'Aperçu de l’image. {contenu}',
      telecharger: 'Télécharger l’image',
      partager: 'Partager l’image',
      prevenir: 'Une image partagée ne se reprend pas : regardez l’aperçu avant.',
      fichier: 'recap-{cle}.png',
      echec: 'L’image n’a pas pu se faire. Rechargez la page, puis recommencez.',
      sansScript: 'L’image se dessine dans votre navigateur : activez JavaScript pour la voir.',
      horsImage: {
        un: '{n} sortie reçue de Strava n’y est pas : elle ne se partage pas.',
        plusieurs: '{n} sorties reçues de Strava n’y sont pas : elles ne se partagent pas.',
      },
      aucune: 'Vos sorties de cette période viennent de Strava. Elles ne se partagent pas : il n’y a pas d’image.',
    },
    carte: {
      titre: 'Récap',
      ligne: { un: '{periode} : {km} km en {n} sortie.', plusieurs: '{periode} : {km} km en {n} sorties.' },
      lien: 'Ouvrir le récap',
    },
  },
  en: {
    metaTitre: 'Recaps',
    index: {
      titre: 'Your recaps',
      lead: 'A month or a year of running, in a few pages.',
      vide: 'There are no runs in your log.',
      videSuite: 'Your first recap opens with your first run.',
      ajouter: 'Add a run',
      importer: 'Import a file',
      annee: 'Year {annee}',
      ligne: { un: '{km} km in {n} run', plusieurs: '{km} km in {n} runs' },
    },
    kicker: 'Run recap',
    jusquAu: 'Up to {date}.',
    depuis: 'Counted from {date}, the first day of your log.',
    suitLeJournal: 'It follows your log: correct a run and it changes.',
    vide: 'No runs in {periode}.',
    tous: 'All your recaps',
    navigation: {
      nom: 'Recap pages',
      precedente: 'Previous',
      suivante: 'Next',
      rang: 'Page {n} of {total}',
    },
    total: {
      titre: 'In total',
      km: '{km} km',
      sorties: { un: '{n} run', plusieurs: '{n} runs' },
      temps: '{duree} of running',
      denivele: {
        un: '{m} m of climbing, measured on {n} run',
        plusieurs: '{m} m of climbing, measured on {n} runs',
      },
      plusLongue: 'The longest: <lien>{km} km</lien>, on {date}',
      seule: 'Run on <lien>{date}</lien>',
      autres: {
        un: 'Separately, {n} other activity: {duree}. It does not count towards the kilometres.',
        plusieurs: 'Separately, {n} other activities: {duree}. They do not count towards the kilometres.',
      },
    },
    jours: {
      titre: 'Your days',
      dessin: { un: 'One day of running: {jours}.', plusieurs: '{n} days of running: {jours}.' },
      legende: 'One lane per day of the week, one column per week. Days with a run are in colour.',
      initiales: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
      joursCourus: { un: '{n} day of running', plusieurs: '{n} days of running' },
      semaines: {
        un: '{actives} of {n} week with at least one run',
        plusieurs: '{actives} of {n} weeks with at least one run',
      },
      enCours: 'The current week counts as soon as it has a run.',
    },
    barres: {
      titre: { mois: 'Week by week', annee: 'Month by month' },
      semaine: '{mois} {debut} to {fin}',
      jour: '{mois} {debut}',
      sorties: { un: '{n} run', plusieurs: '{n} runs' },
      etats: { 'a-venir': 'To come', avant: 'Before your log' },
      laPlusLongue: 'the longest, {nom}',
    },
    reperes: {
      titre: 'Your milestones',
      toutesSemaines: 'At least one run every week, {n} weeks in a row.',
      serie: '{n} weeks in a row with at least one run.',
      repos: 'At least one day without a run every week, even the fullest ones.',
      premiereDistance: 'First run of at least {distance} in your log, on {date}.',
      meilleurTemps: '{distance} in {temps}, on {date}: the best time in your log. Before: {avant}.',
      challenge: {
        un: '{titre}: {n} week completed.',
        plusieurs: '{titre}: {n} weeks completed.',
      },
    },
    comparaison: {
      titre: 'Next to {periode}',
      colonnes: 'Total',
      lignes: { km: 'Kilometres', sorties: 'Runs', jours: 'Days of running', temps: 'Running time' },
      note: {
        mois: 'A lighter month can be a good month.',
        annee: 'A lighter year can be a good year.',
      },
      impossible: {
        mois: 'Your log starts on {date}. The comparison will come once it covers the month before.',
        annee: 'Your log starts on {date}. The comparison will come once it covers the year before.',
      },
    },
    image: {
      titre: 'Your image',
      lead: 'It is drawn in your browser: nothing is sent.',
      choix: 'Show on the image',
      elements: {
        km: 'Kilometres',
        sorties: 'Number of runs',
        temps: 'Running time',
        reperes: 'Milestones',
        pseudo: 'Your username',
      },
      apercu: 'Image preview. {contenu}',
      telecharger: 'Download the image',
      partager: 'Share the image',
      prevenir: 'A shared image cannot be taken back: check the preview first.',
      fichier: 'recap-{cle}.png',
      echec: 'The image could not be made. Reload the page and try again.',
      sansScript: 'The image is drawn in your browser: turn on JavaScript to see it.',
      horsImage: {
        un: '{n} run received from Strava is not on it: it cannot be shared.',
        plusieurs: '{n} runs received from Strava are not on it: they cannot be shared.',
      },
      aucune: 'Your runs in this period come from Strava. They cannot be shared, so there is no image.',
    },
    carte: {
      titre: 'Recap',
      ligne: { un: '{periode}: {km} km in {n} run.', plusieurs: '{periode}: {km} km in {n} runs.' },
      lien: 'Open the recap',
    },
  },
});
