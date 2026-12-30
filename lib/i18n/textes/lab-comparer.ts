/**
 * Textes du comparateur du laboratoire : deux sorties, deux tests ou deux périodes. Même forme dans les deux langues. Un
 * écart se décrit, il ne se juge pas : ni progrès annoncé, ni promesse, ni avis médical.
 */
import { textesParLangue } from '@/lib/i18n/typographie';
import type { Constat, Manque, NiveauComparaison, RaisonRefus, RefusTest } from '@/lib/performance-lab/comparateur';
import type { Vent } from '@/lib/performance-lab/comparateur-bornes';

interface TextesComparer {
  kicker: string;
  metaTitre: string;
  lead: string;
  /** Lien vers cette page depuis le laboratoire. */
  lien: string;
  /** Même lien, depuis la page d'une sortie. */
  partirDe: string;
  menu: { label: string; sorties: string; tests: string; periodes: string };
  exclus: string;
  choisir: string;
  voir: string;
  /** Case d'une mesure que personne n'a notée. */
  rien: string;
  mesure: string;
  habituel: string;
  sorties: {
    titre: string;
    vide: string;
    premiere: string;
    seconde: string;
    /** Marques « {date} », « {titre} » et « {km} ». */
    option: string;
    /** Marque « {n} ». */
    limite: string;
    introuvable: string;
    proches: string;
    aucuneProche: string;
    niveaux: Record<NiveauComparaison, string>;
    refus: Record<RaisonRefus, string>;
    manque: string;
    manques: Record<Manque, string>;
    completer: string;
    constats: Record<Exclude<Constat, 'rien-de-net'>, string>;
    /** Marques « {secondes} » et « {pct} ». */
    allure: { moins: string; plus: string };
    /** Marque « {n} ». */
    effort: { moins: string; plus: string };
    prudence: string;
    legende: string;
    lignes: Record<
      'source' | 'type' | 'distance' | 'duree' | 'allure' | 'denivele' | 'terrain' | 'temperature' | 'vent' | 'effort',
      string
    >;
    vents: Record<Vent, string>;
  };
  conditions: {
    titre: string;
    texte: string;
    temperature: string;
    temperatureIndice: string;
    vent: string;
    ventInconnu: string;
    enregistrer: string;
  };
  garder: {
    titre: string;
    /** Marque « {date} ». */
    deja: string;
    note: string;
    noteIndice: string;
    bouton: string;
  };
  gardees: {
    titre: string;
    vide: string;
    /** Marques « {premiere} » et « {seconde} ». */
    paire: string;
    retirer: string;
  };
  tests: {
    titre: string;
    vide: string;
    premier: string;
    second: string;
    /** Marques « {date} », « {protocole} », « {km} » et « {temps} ». */
    option: string;
    introuvable: string;
    comparables: string;
    nonComparables: string;
    refus: Record<RefusTest, string>;
    sur: Record<'temps' | 'distance', string>;
    /** Marque « {pct} ». */
    ecarts: Record<'mieux' | 'moins-bien', string>;
    conditions: string;
    nonValide: string;
    legende: string;
    lignes: Record<'protocole' | 'distance' | 'duree' | 'allure' | 'contexte' | 'relu', string>;
  };
  periodes: {
    titre: string;
    texte: string;
    premiere: string;
    seconde: string;
    garder: string;
  };
}

const fr: TextesComparer = {
  kicker: 'Laboratoire',
  metaTitre: 'Comparer',
  lead: 'Deux sorties, deux tests ou deux périodes, côte à côte. La page dit quand ils ne se comparent pas, et pourquoi.',
  lien: 'Comparer deux sorties, deux tests ou deux périodes',
  partirDe: 'Comparer cette sortie',
  menu: { label: 'Que comparer', sorties: 'Deux sorties', tests: 'Deux tests', periodes: 'Deux périodes' },
  exclus: 'Les sorties venues de Strava n’entrent pas ici. La fréquence cardiaque n’est pas utilisée.',
  choisir: 'Choisissez dans la liste',
  voir: 'Comparer',
  rien: 'Rien de noté',
  mesure: 'Mesure',
  habituel: 'Rien de net : l’écart reste dans ce qu’une même personne montre d’un jour à l’autre.',
  sorties: {
    titre: 'Comparer deux sorties',
    vide: 'Il faut au moins deux sorties dans votre journal.',
    premiere: 'Première sortie',
    seconde: 'Seconde sortie',
    option: '{date}, {titre}, {km} km',
    limite: 'Vos {n} dernières sorties sont proposées.',
    introuvable: 'L’une de ces sorties n’est pas dans votre journal. Choisissez-en une autre.',
    proches: 'Sorties qui ressemblent à la première',
    aucuneProche:
      'Aucune sortie de votre journal ne ressemble assez à la première. Choisissez-en une autre : la page dira ce qui les sépare.',
    niveaux: {
      comparables: 'Ces deux sorties se comparent.',
      'a-completer': 'Il manque des informations pour comparer ces deux sorties.',
      'non-comparables': 'Ces deux sorties ne se comparent pas.',
    },
    refus: {
      'meme-sortie': 'C’est la même sortie, ou deux copies de la même.',
      sport: 'Le sport n’est pas le même.',
      type: 'Le type de séance n’est pas le même.',
      distance: 'Les distances s’écartent de plus de 2 %.',
      terrain: 'Le terrain n’est pas le même.',
      denivele: 'L’une monte bien plus que l’autre : plus de 10 m d’écart par kilomètre.',
      temperature: 'Plus de 8 °C les séparent.',
      vent: 'L’une a été courue par vent fort, pas l’autre.',
    },
    manque: 'Il manque, pour l’une au moins :',
    manques: {
      terrain: 'le terrain',
      denivele: 'le dénivelé',
      temperature: 'la température',
      vent: 'le vent',
      effort: 'l’effort ressenti',
    },
    completer:
      'La température et le vent se notent plus bas. Le terrain, le dénivelé et l’effort se notent sur la page de la sortie.',
    constats: {
      'plus-vite-meme-effort': 'La plus récente est plus rapide, pour un effort semblable.',
      'plus-vite-moins-dur': 'La plus récente est plus rapide, et l’effort est plus faible.',
      'plus-vite-plus-dur': 'La plus récente est plus rapide, mais l’effort est plus grand.',
      'meme-allure-moins-dur': 'À allure semblable, l’effort de la plus récente est plus faible.',
      'meme-allure-plus-dur': 'À allure semblable, l’effort de la plus récente est plus grand.',
      'plus-lent-meme-effort': 'La plus récente est plus lente, pour un effort semblable.',
      'plus-lent-moins-dur': 'La plus récente est plus lente, et l’effort est plus faible.',
      'plus-lent-plus-dur': 'La plus récente est plus lente, et l’effort est plus grand.',
    },
    allure: {
      moins: 'Allure : {secondes} s de moins par kilomètre, soit {pct} %.',
      plus: 'Allure : {secondes} s de plus par kilomètre, soit {pct} %.',
    },
    effort: { moins: 'Effort ressenti : {n} points de moins.', plus: 'Effort ressenti : {n} points de plus.' },
    prudence: 'Deux sorties ne font pas une tendance.',
    legende: 'Les deux sorties, la plus ancienne d’abord',
    lignes: {
      source: 'Distance, durée et dénivelé',
      type: 'Type de séance',
      distance: 'Distance',
      duree: 'Durée',
      allure: 'Allure',
      denivele: 'Dénivelé positif',
      terrain: 'Terrain',
      temperature: 'Température',
      vent: 'Vent',
      effort: 'Effort ressenti',
    },
    vents: { nul: 'Nul ou faible', modere: 'Modéré', fort: 'Fort' },
  },
  conditions: {
    titre: 'Les conditions',
    texte: 'Notez ce que vous savez. Un champ vide reste vide : la page n’invente rien.',
    temperature: 'Température, en °C',
    temperatureIndice: 'Un nombre entier, par exemple -5 ou 18.',
    vent: 'Vent',
    ventInconnu: 'Je ne sais pas',
    enregistrer: 'Enregistrer les conditions',
  },
  garder: {
    titre: 'Garder cette comparaison',
    deja: 'Vous l’avez gardée le {date}. Vous pouvez changer sa note.',
    note: 'Note',
    noteIndice: 'Facultatif. Personne d’autre ne la lit.',
    bouton: 'Garder la comparaison',
  },
  gardees: {
    titre: 'Comparaisons gardées',
    vide: 'Aucune comparaison gardée.',
    paire: '{premiere} et {seconde}',
    retirer: 'Retirer cette comparaison',
  },
  tests: {
    titre: 'Comparer deux tests',
    vide: 'Il faut au moins deux tests dans votre laboratoire.',
    premier: 'Premier test',
    second: 'Second test',
    option: '{date}, {protocole}, {km} km en {temps}',
    introuvable: 'L’un de ces tests n’est pas dans votre laboratoire. Choisissez-en un autre.',
    comparables: 'Ces deux tests se comparent.',
    nonComparables: 'Ces deux tests ne se comparent pas.',
    refus: {
      'meme-test': 'C’est le même test.',
      protocole: 'Le protocole n’est pas le même.',
      'protocole-libre': 'Le protocole n’est pas précisé : rien ne montre que c’est deux fois la même chose.',
      format: 'Ni la distance ni la durée ne sont les mêmes, à 2 % près.',
    },
    sur: {
      temps: 'Même distance : c’est le temps qui se compare.',
      distance: 'Même durée : c’est la distance qui se compare.',
    },
    ecarts: {
      mieux: 'Le plus récent est plus rapide de {pct} %.',
      'moins-bien': 'Le plus récent est plus lent de {pct} %.',
    },
    conditions:
      'Le site ne sait pas si le terrain, la météo et la forme du jour étaient les mêmes. Relisez ce qui a été noté pour chacun.',
    nonValide: 'Au moins un de ces tests n’a pas encore été validé par un coach.',
    legende: 'Les deux tests, le plus ancien d’abord',
    lignes: {
      protocole: 'Protocole',
      distance: 'Distance',
      duree: 'Temps',
      allure: 'Allure',
      contexte: 'Conditions et sensations notées',
      relu: 'Validation',
    },
  },
  periodes: {
    titre: 'Comparer deux périodes',
    texte: 'Deux périodes de même longueur, qui ne se chevauchent pas. Chaque date est ramenée au lundi de sa semaine.',
    premiere: 'Début de la première période',
    seconde: 'Début de la seconde période',
    garder: 'Garder la seconde période dans un rapport',
  },
};

const en: TextesComparer = {
  kicker: 'Lab',
  metaTitre: 'Compare',
  lead: 'Two runs, two tests or two periods, side by side. The page says when they do not compare, and why.',
  lien: 'Compare two runs, two tests or two periods',
  partirDe: 'Compare this run',
  menu: { label: 'What to compare', sorties: 'Two runs', tests: 'Two tests', periodes: 'Two periods' },
  exclus: 'Runs that came from Strava are left out. Heart rate is not used.',
  choisir: 'Choose from the list',
  voir: 'Compare',
  rien: 'Nothing noted',
  mesure: 'Measure',
  habituel: 'Nothing clear: the gap stays within what one person shows from day to day.',
  sorties: {
    titre: 'Compare two runs',
    vide: 'It takes at least two runs in your log.',
    premiere: 'First run',
    seconde: 'Second run',
    option: '{date}, {titre}, {km} km',
    limite: 'Your last {n} runs are offered.',
    introuvable: 'One of these runs is not in your log. Choose another one.',
    proches: 'Runs that are like the first',
    aucuneProche:
      'No run in your log is enough like the first. Choose another one: the page will say what separates them.',
    niveaux: {
      comparables: 'These two runs compare.',
      'a-completer': 'Some information is missing to compare these two runs.',
      'non-comparables': 'These two runs do not compare.',
    },
    refus: {
      'meme-sortie': 'It is the same run, or two copies of the same one.',
      sport: 'The sport is not the same.',
      type: 'The type of session is not the same.',
      distance: 'The distances differ by more than 2%.',
      terrain: 'The surface is not the same.',
      denivele: 'One climbs much more than the other: more than 10 m apart per kilometre.',
      temperature: 'They are more than 8 °C apart.',
      vent: 'One was run in strong wind, the other was not.',
    },
    manque: 'Missing, for at least one of them:',
    manques: {
      terrain: 'the surface',
      denivele: 'the elevation gain',
      temperature: 'the temperature',
      vent: 'the wind',
      effort: 'the perceived effort',
    },
    completer:
      'Temperature and wind are noted further down. Surface, elevation gain and effort are noted on the page of the run.',
    constats: {
      'plus-vite-meme-effort': 'The latest one is faster, for a similar effort.',
      'plus-vite-moins-dur': 'The latest one is faster, and the effort is lower.',
      'plus-vite-plus-dur': 'The latest one is faster, but the effort is higher.',
      'meme-allure-moins-dur': 'At a similar pace, the latest one took less effort.',
      'meme-allure-plus-dur': 'At a similar pace, the latest one took more effort.',
      'plus-lent-meme-effort': 'The latest one is slower, for a similar effort.',
      'plus-lent-moins-dur': 'The latest one is slower, and the effort is lower.',
      'plus-lent-plus-dur': 'The latest one is slower, and the effort is higher.',
    },
    allure: {
      moins: 'Pace: {secondes} s less per kilometre, or {pct}%.',
      plus: 'Pace: {secondes} s more per kilometre, or {pct}%.',
    },
    effort: { moins: 'Perceived effort: {n} points less.', plus: 'Perceived effort: {n} points more.' },
    prudence: 'Two runs do not make a trend.',
    legende: 'The two runs, the oldest first',
    lignes: {
      source: 'Distance, time and elevation gain',
      type: 'Type of session',
      distance: 'Distance',
      duree: 'Time',
      allure: 'Pace',
      denivele: 'Elevation gain',
      terrain: 'Surface',
      temperature: 'Temperature',
      vent: 'Wind',
      effort: 'Perceived effort',
    },
    vents: { nul: 'None or light', modere: 'Moderate', fort: 'Strong' },
  },
  conditions: {
    titre: 'The conditions',
    texte: 'Note what you know. An empty field stays empty: the page makes nothing up.',
    temperature: 'Temperature, in °C',
    temperatureIndice: 'A whole number, for example -5 or 18.',
    vent: 'Wind',
    ventInconnu: 'I do not know',
    enregistrer: 'Save the conditions',
  },
  garder: {
    titre: 'Keep this comparison',
    deja: 'You kept it on {date}. You can change its note.',
    note: 'Note',
    noteIndice: 'Optional. Nobody else reads it.',
    bouton: 'Keep the comparison',
  },
  gardees: {
    titre: 'Kept comparisons',
    vide: 'No kept comparison.',
    paire: '{premiere} and {seconde}',
    retirer: 'Remove this comparison',
  },
  tests: {
    titre: 'Compare two tests',
    vide: 'It takes at least two tests in your lab.',
    premier: 'First test',
    second: 'Second test',
    option: '{date}, {protocole}, {km} km in {temps}',
    introuvable: 'One of these tests is not in your lab. Choose another one.',
    comparables: 'These two tests compare.',
    nonComparables: 'These two tests do not compare.',
    refus: {
      'meme-test': 'It is the same test.',
      protocole: 'The protocol is not the same.',
      'protocole-libre': 'The protocol is not specified: nothing shows that it is twice the same thing.',
      format: 'Neither the distance nor the time is the same, within 2%.',
    },
    sur: { temps: 'Same distance: the time is what compares.', distance: 'Same time: the distance is what compares.' },
    ecarts: {
      mieux: 'The latest one is {pct}% faster.',
      'moins-bien': 'The latest one is {pct}% slower.',
    },
    conditions:
      'The site does not know whether the surface, the weather and the form of the day were the same. Read again what was noted for each.',
    nonValide: 'At least one of these tests has not been validated by a coach yet.',
    legende: 'The two tests, the oldest first',
    lignes: {
      protocole: 'Protocol',
      distance: 'Distance',
      duree: 'Time',
      allure: 'Pace',
      contexte: 'Conditions and feelings noted',
      relu: 'Validation',
    },
  },
  periodes: {
    titre: 'Compare two periods',
    texte: 'Two periods of the same length that do not overlap. Each date is moved to the Monday of its week.',
    premiere: 'Start of the first period',
    seconde: 'Start of the second period',
    garder: 'Keep the second period in a report',
  },
};

export const textesComparer = textesParLangue<TextesComparer>({ fr, en });
