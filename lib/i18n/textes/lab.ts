/**
 * Textes du Performance Lab, par langue : la page publique et ses méthodes, le profil, les mesures, les comparaisons et
 * les rapports. Même type dans les deux langues ; tests/unit/langues.test.ts vérifie la même forme et les mêmes marques.
 * Un nombre dit toujours d'où il vient, et une phrase ne conclut jamais plus que lui. Traduction à relire
 * (docs/a-confirmer.md, point 7).
 */
import type { ReserveBlocs } from '@/lib/domain/blocs';
import type { Constat, NiveauComparaison, RaisonRefus, Reserve, Vent } from '@/lib/domain/comparateur';
import type { CodeEcart, Indicateur, NatureMesure, RaisonMesures, SourceMesure } from '@/lib/domain/mesures';
import type { CodeSignalement } from '@/lib/domain/qualite-donnees';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

export interface TextesLab {
  nom: string;
  menu: Record<'nom' | 'profil' | 'charge' | 'mesures' | 'comparer' | 'blocs' | 'rapports', string>;
  natures: Record<NatureMesure, { nom: string; texte: string }>;
  /** D'où vient une valeur ; marque « {date} ». */
  provenance: Record<SourceMesure, string>;
  indicateurs: Record<Indicateur, { nom: string; aide: string }>;
  vents: Record<Vent, string>;
  methodes: string;
  absent: string;
  graphe: { lire: string; donnees: string };
  profil: {
    lead: string;
    vide: string;
    ajouterSortie: string;
    importer: string;
    temps: {
      titre: string;
      graphe: string;
      legende: string;
      /** Marques « {km} », « {temps} » et « {date} ». */
      reference: string;
      aucuneEstimation: string;
      marathon: string;
      colonnes: Record<'distance' | 'meilleur' | 'estime', string>;
      /** Marques « {temps} » et « {date} ». */
      le: string;
      /** Marques « {bas} » et « {haut} ». */
      entre: string;
      aucun: string;
      /** Marques « {distance} », « {temps} », « {allure} » et « {date} ». */
      point: string;
      /** Marques « {distance} », « {bas} », « {haut} », « {allureBas} » et « {allureHaut} ». */
      pointEstime: string;
    };
    mesures: { titre: string; vide: string; accord: string; lien: string };
    semaines: { titre: string; lien: string };
    verifier: {
      titre: string;
      rien: string;
      /** Marque « {date} » ; balise « <lien> » : la sortie. */
      signalements: Record<CodeSignalement, string>;
      autres: Formes;
      ecarts: Record<CodeEcart, string>;
      aucuneCourse: string;
      sansEffort: Formes;
      sansTerrain: Formes;
      peu: string;
    };
  };
  mesures: {
    titre: string;
    lead: string;
    fil: string;
    ajouter: string;
    corriger: string;
    champs: Record<
      | 'indicateur'
      | 'source'
      | 'valeur'
      /** Marques « {unite} », « {min} » et « {max} ». */
      | 'valeurIndice'
      /** Marques « {min} » et « {max} ». */
      | 'allureIndice'
      | 'date'
      | 'methode'
      | 'methodeIndice'
      | 'par'
      | 'parIndice'
      | 'note',
      string
    >;
    sources: Record<SourceMesure, string>;
    envoyer: string;
    enregistrer: string;
    abandonner: string;
    vide: string;
    vieille: string;
    /** Marques « {ecart} » et « {date} ». */
    ecart: string;
    /** Marque « {date} ». */
    egal: string;
    incomparable: Record<Exclude<RaisonMesures, 'indicateur'>, string>;
    /** Marque « {nom} ». */
    graphe: string;
    changer: string;
    corrigerLien: string;
    retirer: Record<'titre' | 'texte' | 'bouton', string>;
    effacer: Record<'titre' | 'texte' | 'bouton', string>;
    anciennes: Formes;
    precedentes: Formes;
    /** Marque « {date} ». */
    corrigee: string;
    retiree: string;
    exporter: string;
    methode: string;
    par: string;
  };
  accord: {
    /** Marque « {date} ». */
    donne: string;
    mesures: Formes;
    aucune: string;
    aucun: string;
    aucunSuite: string;
    texteChange: string;
    caseAccord: string;
    donner: string;
    gerer: string;
    retraitTexte: string;
    retirer: string;
  };
  comparer: {
    titre: string;
    lead: string;
    fil: string;
    vide: string;
    premiere: string;
    seconde: string;
    choisir: string;
    /** Marques « {date} », « {titre} » et « {km} ». */
    option: string;
    voir: string;
    proposees: string;
    aucuneProposee: string;
    introuvable: string;
    /** Marque « {n} ». */
    limite: string;
    niveaux: Record<NiveauComparaison, string>;
    refus: Record<RaisonRefus, string>;
    reserves: Record<Reserve, string>;
    constats: Record<Constat, string>;
    prudence: string;
    legende: string;
    ligne: string;
    ecart: string;
    lignes: Record<
      | 'distance'
      | 'duree'
      | 'allure'
      | 'denivele'
      | 'terrain'
      | 'temperature'
      | 'vent'
      | 'fc'
      | 'effort'
      | 'metres'
      | 'moitie',
      string
    >;
    aideMetres: string;
    aideMoitie: string;
    /** Balise « <lien> » : la page des mesures. */
    sansAccord: string;
    graphe: string;
    /** Marques « {km} » et « {allure} ». */
    point: string;
    garder: Record<'titre' | 'note' | 'noteIndice' | 'bouton', string>;
    gardees: {
      titre: string;
      vide: string;
      /** Marques « {avant} » et « {apres} ». */
      ligne: string;
      retirer: Record<'titre' | 'texte' | 'bouton', string>;
    };
  };
  conditions: {
    titre: string;
    texte: string;
    temperature: string;
    temperatureIndice: string;
    vent: string;
    nonNote: string;
    bouton: string;
    comparer: string;
  };
  blocs: {
    titre: string;
    lead: string;
    fil: string;
    debutA: string;
    debutB: string;
    indice: string;
    semaines: string;
    voir: string;
    legende: string;
    /** Marques « {debut} » et « {fin} ». */
    periode: string;
    lignes: Record<
      'distance' | 'courses' | 'dureeCourse' | 'plusLongue' | 'seances' | 'duree' | 'charge' | 'jours',
      string
    >;
    aideCharge: string;
    reserves: Record<ReserveBlocs, string>;
    /** « ligne » : marques « {effort} » et « {duree} ». */
    minutes: Record<'titre' | 'facile' | 'soutenu' | 'dur' | 'inconnu' | 'ligne', string>;
  };
  rapports: {
    titre: string;
    lead: string;
    fil: string;
    nouveau: string;
    champs: Record<'titre' | 'titreIndice' | 'debut' | 'semaines' | 'note' | 'noteIndice', string>;
    creer: string;
    liste: string;
    vide: string;
    /** Marques « {debut} », « {fin} » et « {date} ». */
    ligne: string;
    /** Marques « {debut} » et « {fin} ». */
    sansTitre: string;
  };
  rapport: {
    /** Marques « {debut} », « {fin} » et « {date} ». */
    lead: string;
    resume: string;
    semaines: string;
    semainesLegende: string;
    colonnes: Record<'semaine' | 'distance' | 'courses' | 'charge', string>;
    temps: string;
    aucunTemps: string;
    estimations: string;
    mesures: string;
    donnees: string;
    courses: Formes;
    sansEffort: Formes;
    sansTerrain: Formes;
    aVerifier: Formes;
    note: string;
    mention: string;
    imprimer: string;
    csv: string;
    supprimer: Record<'titre' | 'texte' | 'bouton', string>;
  };
  carte: { texte: string; lien: string };
  /** Fichiers pour un tableur (lib/domain/lab-csv.ts). */
  csv: {
    fichierMesures: string;
    fichierRapport: string;
    mesures: Record<
      | 'indicateur'
      | 'valeur'
      | 'unite'
      | 'nature'
      | 'source'
      | 'date'
      | 'methode'
      | 'par'
      | 'note'
      | 'etat'
      | 'enregistree',
      string
    >;
    etats: Record<'enVigueur' | 'corrigee' | 'retiree', string>;
    rapport: Record<'rubrique' | 'ligne' | 'du' | 'au' | 'valeur' | 'haute' | 'unite' | 'nature', string>;
    rubriques: Record<'avant' | 'apres' | 'semaine' | 'temps' | 'estimation' | 'mesure', string>;
    duree: string;
  };
  public: {
    description: string;
    lead: string;
    naturesTitre: string;
    exempleTitre: string;
    exempleTexte: string;
    /** Marques « {distance} », « {temps} » et « {allure} ». */
    exemplePoint: string;
    outilsTitre: string;
    outils: readonly { nom: string; texte: string }[];
    methodesTitre: string;
    methodesTexte: string;
    /** Chaque méthode, ce qu'elle ne sait pas dire, et ses sources. */
    methodes: readonly { nom: string; texte: string; sources: readonly { nom: string; adresse: string }[] }[];
    sources: string;
    limitesTitre: string;
    limites: readonly string[];
    vieTitre: string;
    vieTexte: string;
    ouvrir: string;
    compte: string;
  };
}

const VICKERS = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5000509/';
const HOPKINS = 'https://pubmed.ncbi.nlm.nih.gov/11528349/';
const LAURSEN = 'https://pubmed.ncbi.nlm.nih.gov/17762371/';
const LAMBERTS = 'https://pubmed.ncbi.nlm.nih.gov/15320683/';
const HALSON = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4213373/';
const IMPELLIZZERI = 'https://pubmed.ncbi.nlm.nih.gov/32502973/';

const fr: TextesLab = {
  nom: 'Performance Lab',
  menu: {
    nom: 'Pages du Performance Lab',
    profil: 'Vue d’ensemble',
    charge: 'Charge',
    mesures: 'Mesures',
    comparer: 'Deux sorties',
    blocs: 'Deux périodes',
    rapports: 'Rapports',
  },
  natures: {
    mesuree: { nom: 'Mesurée', texte: 'Un instrument ou un laboratoire l’a relevée.' },
    declaree: { nom: 'Déclarée', texte: 'Vous la donnez, sans preuve à fournir.' },
    estimee: { nom: 'Estimée', texte: 'Une formule la calcule, ici ou dans une montre. Elle peut se tromper.' },
  },
  provenance: {
    laboratoire: 'En laboratoire, le {date}',
    test: 'Lors d’un test, le {date}',
    capteur: 'Avec un capteur, le {date}',
    montre: 'Par une montre, le {date}',
    saisie: 'Donnée par vous, le {date}',
    calcul: 'Par un calcul, le {date}',
    journal: 'D’après votre journal, le {date}',
  },
  indicateurs: {
    'fc-max': {
      nom: 'Fréquence cardiaque maximale',
      aide: 'Le plus haut rythme que votre cœur atteint à l’effort.',
    },
    'fc-repos': { nom: 'Fréquence cardiaque au repos', aide: 'Votre rythme au réveil, encore au lit.' },
    'fc-seuil-1': {
      nom: 'Fréquence au premier seuil',
      aide: 'Le rythme à partir duquel parler par phrases entières devient difficile.',
    },
    'fc-seuil-2': {
      nom: 'Fréquence au second seuil',
      aide: 'Le rythme au-delà duquel l’effort ne se tient plus longtemps.',
    },
    'allure-seuil-1': {
      nom: 'Allure au premier seuil',
      aide: 'L’allure à partir de laquelle parler par phrases entières devient difficile.',
    },
    'allure-seuil-2': {
      nom: 'Allure au second seuil',
      aide: 'L’allure au-delà de laquelle l’effort ne se tient plus longtemps.',
    },
    vma: {
      nom: 'Vitesse maximale aérobie',
      aide: 'La plus petite vitesse à laquelle vous utilisez tout l’oxygène que vous pouvez.',
    },
    vo2max: {
      nom: 'VO₂ max',
      aide: 'L’oxygène que votre corps utilise chaque minute, au plus fort de l’effort.',
    },
    economie: { nom: 'Économie de course', aide: 'L’oxygène dépensé pour courir un kilomètre.' },
    sudation: { nom: 'Taux de sudation', aide: 'Ce que vous perdez en sueur pendant une heure d’effort.' },
    'sodium-sueur': { nom: 'Sodium de la sueur', aide: 'Le sodium perdu dans chaque litre de sueur.' },
  },
  vents: { nul: 'Nul ou léger', modere: 'Modéré', fort: 'Fort' },
  methodes: 'Comment ces nombres sont calculés',
  absent: 'Non noté',
  graphe: {
    lire: 'Touchez un point, ou passez de l’un à l’autre avec les flèches du clavier.',
    donnees: 'Lire les valeurs du graphique',
  },
  profil: {
    lead: 'Vos temps, vos mesures et vos dernières semaines. Chaque nombre dit d’où il vient.',
    vide: 'Votre Lab se remplit avec votre journal. Ajoutez une sortie, ou importez le fichier de votre montre.',
    ajouterSortie: 'Ajouter une sortie',
    importer: 'Importer un fichier',
    temps: {
      titre: 'Vos temps',
      graphe: 'Allure selon la distance',
      legende: 'Meilleur temps et temps estimé, par distance',
      reference: 'Les estimations partent de votre meilleure performance récente : {km} km en {temps}, le {date}.',
      aucuneEstimation:
        'Pas encore d’estimation : il faut une compétition, ou un effort noté 8 ou plus, sur terrain plat et depuis moins de six mois.',
      marathon:
        'Au marathon, la plupart des gens arrivent après le temps que donne la formule. La fourchette en tient compte.',
      colonnes: { distance: 'Distance', meilleur: 'Meilleur temps', estime: 'Temps estimé' },
      le: '{temps}, le {date}',
      entre: 'entre {bas} et {haut}',
      aucun: 'Aucun',
      point: '{distance} : {temps}, soit {allure}, le {date}',
      pointEstime: '{distance} : entre {bas} et {haut}, soit de {allureBas} à {allureHaut}',
    },
    mesures: {
      titre: 'Vos mesures',
      vide: 'Aucune mesure pour l’instant.',
      accord: 'Vos mesures sont des données de santé : elles demandent votre accord.',
      lien: 'Ouvrir mes mesures',
    },
    semaines: { titre: 'Vos quatre dernières semaines', lien: 'Comparer d’autres périodes' },
    verifier: {
      titre: 'À vérifier',
      rien: 'Rien à vérifier dans votre journal.',
      signalements: {
        'allure-impossible':
          'La <lien>sortie du {date}</lien> est plus rapide que les meilleures courses connues : sa distance ou sa durée est fausse.',
        'allure-de-marche':
          'La <lien>sortie du {date}</lien> a l’allure d’une marche. Si vous avez marché, changez son sport.',
        'pauses-comprises':
          'La durée de la <lien>sortie du {date}</lien> comprend des pauses : son allure paraît plus lente.',
        'fc-au-dessus-du-max':
          'La fréquence cardiaque de la <lien>sortie du {date}</lien> dépasse votre maximum enregistré : l’une des deux valeurs est à corriger.',
        'denivele-invraisemblable':
          'Le dénivelé de la <lien>sortie du {date}</lien> paraît trop grand pour sa distance.',
      },
      autres: { un: '{n} autre point à vérifier.', plusieurs: '{n} autres points à vérifier.' },
      ecarts: {
        'seuil-au-dessus-du-max':
          'Votre fréquence au second seuil atteint ou dépasse votre maximum : l’une des deux mesures est à corriger.',
        'repos-au-dessus-du-seuil':
          'Votre fréquence au repos atteint ou dépasse celle du premier seuil : l’une des deux mesures est à corriger.',
        'seuils-inverses': 'Vos deux seuils semblent inversés : le second demande toujours plus que le premier.',
      },
      aucuneCourse: 'Aucune course depuis 28 jours.',
      sansEffort: {
        un: 'L’effort n’est pas noté sur {n} course des 28 derniers jours.',
        plusieurs: 'L’effort n’est pas noté sur {n} courses des 28 derniers jours.',
      },
      sansTerrain: {
        un: 'Le terrain n’est pas noté sur {n} course des 28 derniers jours.',
        plusieurs: 'Le terrain n’est pas noté sur {n} courses des 28 derniers jours.',
      },
      peu: 'Moins de trois courses en 28 jours : trop peu pour parler d’une tendance.',
    },
  },
  mesures: {
    titre: 'Vos mesures',
    lead: 'Fréquences cardiaques, seuils, VO₂ max, sudation : ce qu’un appareil a relevé, ce que vous savez, ce qu’une montre estime.',
    fil: 'Mesures',
    ajouter: 'Ajouter une mesure',
    corriger: 'Corriger une mesure',
    champs: {
      indicateur: 'Quelle mesure ?',
      source: 'D’où vient-elle ?',
      valeur: 'Valeur',
      valeurIndice: 'En {unite}, de {min} à {max}.',
      allureIndice: 'En minutes et secondes par kilomètre, comme 4:35. De {min} à {max}.',
      date: 'Date de la mesure',
      methode: 'Méthode (facultatif)',
      methodeIndice: 'Par exemple « 30 minutes sur piste ». Deux mesures se comparent si leur méthode est la même.',
      par: 'Laboratoire, ou personne qui a mesuré',
      parIndice: 'Obligatoire pour une mesure de laboratoire.',
      note: 'Note (facultatif)',
    },
    sources: {
      laboratoire: 'Un laboratoire',
      test: 'Un test du Lab',
      capteur: 'Une ceinture ou un capteur',
      montre: 'L’estimation de ma montre',
      saisie: 'Je la connais, sans preuve',
      calcul: 'Un calcul',
      journal: 'Mon journal',
    },
    envoyer: 'Ajouter la mesure',
    enregistrer: 'Enregistrer la correction',
    abandonner: 'Garder la valeur d’avant',
    vide: 'Aucune mesure pour l’instant.',
    vieille: 'Elle a plus de six mois : à refaire si vous pouvez.',
    ecart: '{ecart} depuis le {date}',
    egal: 'Même valeur que le {date}',
    incomparable: {
      nature: 'Aucune valeur plus ancienne n’est de même nature : rien à comparer.',
      source: 'Aucune valeur plus ancienne ne vient de la même source : rien à comparer.',
      methode: 'Aucune valeur plus ancienne n’a suivi la même méthode : rien à comparer.',
    },
    graphe: '{nom} dans le temps',
    changer: 'Changer cette mesure',
    corrigerLien: 'Corriger la mesure',
    retirer: {
      titre: 'Retirer la mesure',
      texte: 'Elle ne compte plus nulle part, et reste dans l’historique.',
      bouton: 'Retirer',
    },
    effacer: {
      titre: 'Effacer la mesure',
      texte: 'Elle disparaît de l’historique. Un rapport déjà créé garde la valeur qu’il contient.',
      bouton: 'Effacer',
    },
    anciennes: { un: '{n} valeur corrigée ou retirée', plusieurs: '{n} valeurs corrigées ou retirées' },
    precedentes: { un: '{n} valeur plus ancienne', plusieurs: '{n} valeurs plus anciennes' },
    corrigee: 'Corrigée le {date}',
    retiree: 'Retirée le {date}',
    exporter: 'Télécharger l’historique (CSV)',
    methode: 'Méthode',
    par: 'Mesurée par',
  },
  accord: {
    donne: 'Accord donné le {date} (heure de Montréal).',
    mesures: { un: '{n} mesure est gardée.', plusieurs: '{n} mesures sont gardées.' },
    aucune: 'Aucune mesure n’est encore gardée.',
    aucun: 'Aucun accord pour les mesures.',
    aucunSuite: 'Aucune mesure n’est gardée, et le Lab ne lit pas la fréquence cardiaque de vos sorties.',
    texteChange: 'Le texte a changé depuis votre accord. Relisez-le, puis donnez de nouveau votre accord.',
    caseAccord: `J’accepte que ${MARQUE} garde mes mesures physiologiques, aux conditions ci-dessus.`,
    donner: 'Accepter et ouvrir mes mesures',
    gerer: 'Voir ou retirer mon accord',
    retraitTexte: 'Retirer l’accord efface tout de suite vos mesures, et les rapports qui en reprennent.',
    retirer: 'Retirer l’accord des mesures',
  },
  comparer: {
    titre: 'Comparer deux sorties',
    lead: 'Deux sorties se comparent quand elles se ressemblent. La page dit ce qui les sépare, et ce qui manque pour en être sûr.',
    fil: 'Deux sorties',
    vide: 'Il faut au moins deux sorties dans votre journal.',
    premiere: 'Première sortie',
    seconde: 'Seconde sortie',
    choisir: 'Choisissez une sortie',
    option: '{date}, {titre}, {km} km',
    voir: 'Comparer',
    proposees: 'Sorties qui ressemblent à la première',
    aucuneProposee:
      'Aucune sortie de votre journal ne ressemble assez à la première. Vous pouvez en choisir une autre : la page dira ce qui les sépare.',
    introuvable: 'L’une de ces sorties n’est plus dans votre journal. Choisissez-en une autre.',
    limite: 'Vos {n} dernières sorties sont proposées ici. Pour une plus ancienne, partez de sa page.',
    niveaux: {
      comparables: 'Ces deux sorties se comparent.',
      'avec-reserve': 'Ces deux sorties se comparent, avec réserve.',
      'non-comparables': 'Ces deux sorties ne se comparent pas.',
    },
    refus: {
      'meme-sortie': 'C’est la même sortie, venue de deux sources.',
      sport: 'Le sport n’est pas le même.',
      type: 'Le type de séance n’est pas le même.',
      distance: 'Les distances s’écartent de plus de 10 %.',
      terrain: 'Le terrain n’est pas le même.',
      denivele: 'L’une monte bien plus que l’autre : plus de 10 m d’écart par kilomètre.',
      temperature: 'Plus de 8\u00a0°C les séparent.',
      vent: 'L’une a été courue par vent fort, pas l’autre.',
    },
    reserves: {
      'terrain-inconnu': 'Il manque le terrain de l’une des deux.',
      'denivele-inconnu': 'Il manque le dénivelé de l’une des deux.',
      'temperature-inconnue': 'Il manque la température de l’une des deux.',
      'pauses-comprises': 'La durée de l’une comprend des pauses.',
    },
    constats: {
      'rien-de-net': 'Rien de net : l’écart reste dans ce qu’une même personne montre d’un jour à l’autre.',
      'plus-vite-meme-effort': 'La plus récente est plus rapide, pour un effort semblable.',
      'plus-vite-moins-dur': 'La plus récente est plus rapide, et l’effort est plus faible.',
      'plus-vite-plus-dur': 'La plus récente est plus rapide, mais l’effort est plus grand.',
      'meme-allure-moins-dur': 'À allure semblable, l’effort de la plus récente est plus faible.',
      'meme-allure-plus-dur': 'À allure semblable, l’effort de la plus récente est plus grand.',
      'plus-lent-meme-effort': 'La plus récente est plus lente, pour un effort semblable.',
      'plus-lent-moins-dur': 'La plus récente est plus lente, et l’effort est plus faible.',
      'plus-lent-plus-dur': 'La plus récente est plus lente, et l’effort est plus grand.',
      'effort-contradictoire':
        'Votre cœur et l’effort que vous avez noté disent le contraire l’un de l’autre : pas de conclusion.',
      'effort-inconnu': 'Sans effort noté ni fréquence cardiaque, l’allure seule ne dit pas si vous progressez.',
    },
    prudence: 'Deux sorties ne font pas une tendance.',
    legende: 'Les deux sorties, la plus ancienne d’abord',
    ligne: 'Mesure',
    ecart: 'Écart',
    lignes: {
      distance: 'Distance',
      duree: 'Durée',
      allure: 'Allure',
      denivele: 'Dénivelé',
      terrain: 'Terrain',
      temperature: 'Température',
      vent: 'Vent',
      fc: 'Fréquence moyenne',
      effort: 'Effort noté',
      metres: 'Mètres par battement',
      moitie: 'Seconde moitié',
    },
    aideMetres:
      'Mètres par battement : la distance courue à chaque battement du cœur. À allure égale, le nombre monte quand le cœur bat moins vite.',
    aideMoitie:
      'Seconde moitié : son allure comparée à celle de la première. Un nombre positif dit que vous avez ralenti.',
    sansAccord: 'La fréquence cardiaque n’est pas lue : elle demande votre accord, sur la page <lien>Mesures</lien>.',
    graphe: 'Allure de chaque kilomètre',
    point: 'Kilomètre {km} : {allure}',
    garder: {
      titre: 'Garder cette comparaison',
      note: 'Note (facultatif)',
      noteIndice: 'Ce que vous voulez retenir. Personne d’autre ne la lit.',
      bouton: 'Garder la comparaison',
    },
    gardees: {
      titre: 'Comparaisons gardées',
      vide: 'Aucune comparaison gardée.',
      ligne: '{avant} et {apres}',
      retirer: {
        titre: 'Retirer cette comparaison',
        texte: 'La note s’efface. Vos deux sorties restent au journal.',
        bouton: 'Retirer',
      },
    },
  },
  conditions: {
    titre: 'Conditions',
    texte: 'La température et le vent servent à comparer cette sortie à une autre. Personne d’autre ne les voit.',
    temperature: 'Température (°C)',
    temperatureIndice: 'De −40 à 50.',
    vent: 'Vent',
    nonNote: 'Non noté',
    bouton: 'Enregistrer les conditions',
    comparer: 'Comparer cette sortie à une autre',
  },
  blocs: {
    titre: 'Comparer deux périodes',
    lead: 'Ce que vous avez fait sur deux périodes de même longueur. La page additionne ; elle ne donne pas de note.',
    fil: 'Deux périodes',
    debutA: 'Début de la première période',
    debutB: 'Début de la seconde période',
    indice: 'Une période part du lundi de la semaine choisie.',
    semaines: 'Nombre de semaines',
    voir: 'Comparer les périodes',
    legende: 'Les deux périodes, la plus ancienne d’abord',
    periode: 'Du {debut} au {fin}',
    lignes: {
      distance: 'Distance courue',
      courses: 'Courses',
      dureeCourse: 'Temps de course',
      plusLongue: 'Course la plus longue',
      seances: 'Séances de tous sports',
      duree: 'Temps de toutes les séances',
      charge: 'Charge',
      jours: 'Jours sans séance',
    },
    aideCharge: 'Charge : l’effort noté de 1 à 10, multiplié par les minutes. Elle ne prédit pas une blessure.',
    reserves: {
      'bloc-en-cours': 'La période la plus récente n’est pas finie.',
      'bloc-vide': 'L’une des deux périodes n’a aucune séance.',
      'effort-incomplet': 'Trop de séances n’ont pas d’effort noté : la charge de cette période n’est pas donnée.',
    },
    minutes: {
      titre: 'Temps passé à chaque effort',
      facile: 'Facile (1 à 4)',
      soutenu: 'Soutenu (5 à 7)',
      dur: 'Dur (8 à 10)',
      inconnu: 'Effort non noté',
      ligne: '{effort} : {duree}',
    },
  },
  rapports: {
    titre: 'Rapports',
    lead: 'Un rapport garde l’état de votre journal et de vos mesures le jour où vous le créez. Il ne change plus ensuite.',
    fil: 'Rapports',
    nouveau: 'Nouveau rapport',
    champs: {
      titre: 'Titre (facultatif)',
      titreIndice: 'Par exemple « Préparation du 10 km ».',
      debut: 'Début de la période',
      semaines: 'Nombre de semaines',
      note: 'Note (facultatif)',
      noteIndice: 'Elle s’imprime avec le rapport.',
    },
    creer: 'Créer le rapport',
    liste: 'Vos rapports',
    vide: 'Aucun rapport pour l’instant.',
    ligne: 'Du {debut} au {fin}, créé le {date}',
    sansTitre: 'Rapport du {debut} au {fin}',
  },
  rapport: {
    lead: 'Du {debut} au {fin}. Créé le {date} ; il ne change plus.',
    resume: 'La période et celle d’avant',
    semaines: 'Semaine par semaine',
    semainesLegende: 'Distance, courses et charge de chaque semaine',
    colonnes: { semaine: 'Semaine du', distance: 'Distance', courses: 'Courses', charge: 'Charge' },
    temps: 'Meilleurs temps de la période',
    aucunTemps: 'Aucun temps sur une distance usuelle pendant cette période.',
    estimations: 'Temps estimés à la fin de la période',
    mesures: 'Mesures connues à la fin de la période',
    donnees: 'Sur quoi repose ce rapport',
    courses: { un: '{n} course.', plusieurs: '{n} courses.' },
    sansEffort: { un: '{n} course sans effort noté.', plusieurs: '{n} courses sans effort noté.' },
    sansTerrain: { un: '{n} course sans terrain noté.', plusieurs: '{n} courses sans terrain noté.' },
    aVerifier: { un: '{n} course à vérifier.', plusieurs: '{n} courses à vérifier.' },
    note: 'Note',
    mention: 'Ce rapport décrit un entraînement. Il n’est ni un diagnostic ni un avis médical.',
    imprimer: 'Imprimer ou enregistrer en PDF',
    csv: 'Télécharger les chiffres (CSV)',
    supprimer: {
      titre: 'Supprimer ce rapport',
      texte: 'Il s’efface pour de bon. Votre journal et vos mesures ne changent pas.',
      bouton: 'Supprimer le rapport',
    },
  },
  carte: {
    texte: 'Vos temps estimés, vos mesures, deux sorties ou deux périodes côte à côte.',
    lien: 'Ouvrir le Performance Lab',
  },
  csv: {
    fichierMesures: 'performance-lab-mesures',
    fichierRapport: 'performance-lab-rapport',
    mesures: {
      indicateur: 'Mesure',
      valeur: 'Valeur',
      unite: 'Unité',
      nature: 'Nature',
      source: 'Source',
      date: 'Date',
      methode: 'Méthode',
      par: 'Mesurée par',
      note: 'Note',
      etat: 'État',
      enregistree: 'Enregistrée le',
    },
    etats: { enVigueur: 'En vigueur', corrigee: 'Corrigée depuis', retiree: 'Retirée' },
    rapport: {
      rubrique: 'Rubrique',
      ligne: 'Ligne',
      du: 'Du',
      au: 'Au',
      valeur: 'Valeur',
      haute: 'Valeur haute',
      unite: 'Unité',
      nature: 'Nature',
    },
    rubriques: {
      avant: 'Période d’avant',
      apres: 'Période du rapport',
      semaine: 'Semaine',
      temps: 'Meilleur temps',
      estimation: 'Temps estimé',
      mesure: 'Mesure',
    },
    duree: 'h:min:s',
  },
  public: {
    description:
      'Temps estimés avec leur fourchette, mesures physiologiques, comparaison de sorties et rapports. Chaque nombre dit d’où il vient.',
    lead: 'Mesurez, comparez, préparez vos courses. Chaque nombre dit d’où il vient : d’un instrument, de vous ou d’une formule.',
    naturesTitre: 'Trois sortes de nombres',
    exempleTitre: 'Un exemple',
    exempleTexte: 'Un 10 km couru en 52 minutes, et ce qu’il laisse attendre sur trois autres distances.',
    exemplePoint: '{distance} : {temps}, soit {allure}',
    outilsTitre: 'Ce que vous y trouvez',
    outils: [
      {
        nom: 'Vos temps',
        texte:
          'Vos meilleurs temps du 1 km au marathon, et une fourchette pour les distances que vous n’avez pas courues.',
      },
      {
        nom: 'Vos mesures',
        texte:
          'Fréquences cardiaques, seuils, VO₂ max, sudation. Une correction garde l’ancienne valeur dans l’historique.',
      },
      {
        nom: 'Deux sorties côte à côte',
        texte: 'La page dit si elles se comparent, pourquoi, et ce que l’écart permet de conclure.',
      },
      {
        nom: 'Deux périodes côte à côte',
        texte: 'Distance, temps, charge et répartition de l’effort, sur une à douze semaines.',
      },
      {
        nom: 'Des rapports',
        texte: 'L’état de votre entraînement à une date, à imprimer ou à montrer à votre entraîneur.',
      },
    ],
    methodesTitre: 'Comment chaque nombre est calculé',
    methodesTexte: 'Chaque méthode, ce qu’elle ne sait pas dire, et l’étude dont elle part.',
    methodes: [
      {
        nom: 'Temps estimé, jusqu’au semi-marathon',
        texte:
          'La formule de Riegel, à partir de votre meilleure performance des six derniers mois, avec 4 % de chaque côté : d’une course à l’autre, une même personne varie de 1 à 4 %, parfois plus. Au-delà de quatre fois et demie la distance courue, rien n’est estimé.',
        sources: [
          { nom: 'Vickers et Vertosick, 2016', adresse: VICKERS },
          { nom: 'Hopkins et Hewson, 2001', adresse: HOPKINS },
        ],
      },
      {
        nom: 'Temps estimé au marathon',
        texte:
          'La même formule donne un temps trop rapide à la plupart des gens. Dans une étude menée auprès de 2 303 coureurs amateurs, la moitié des marathoniens sont arrivés de 3 à 20 minutes après le temps calculé. La fourchette part de ces écarts.',
        sources: [{ nom: 'Vickers et Vertosick, 2016', adresse: VICKERS }],
      },
      {
        nom: 'Deux sorties qui se comparent',
        texte:
          'Même sport, même type de séance, même terrain, 10 % d’écart de distance au plus, 10 m de dénivelé par kilomètre au plus, 8\u00a0°C au plus. Ces limites sont un choix du site, pas une norme.',
        sources: [],
      },
      {
        nom: 'Un écart qui compte',
        texte:
          'Sous 2 % d’allure ou 7 battements par minute, la page n’annonce ni progrès ni recul : une même personne varie autant d’un jour à l’autre.',
        sources: [
          { nom: 'Laursen et collègues, 2007', adresse: LAURSEN },
          { nom: 'Lamberts et collègues, 2004', adresse: LAMBERTS },
        ],
      },
      {
        nom: 'Charge',
        texte:
          'L’effort que vous notez de 1 à 10, multiplié par les minutes. Elle décrit ce que vous avez fait. Elle ne prédit pas une blessure.',
        sources: [
          { nom: 'Halson, 2014', adresse: HALSON },
          { nom: 'Impellizzeri et collègues, 2020', adresse: IMPELLIZZERI },
        ],
      },
      {
        nom: 'Données à vérifier',
        texte:
          'Une allure plus rapide que les meilleures courses connues, une fréquence cardiaque au-dessus de votre maximum, un dénivelé hors de proportion. Le Lab signale ; il ne corrige rien à votre place.',
        sources: [],
      },
    ],
    sources: 'D’après',
    limitesTitre: 'Ce que le Lab ne fait pas',
    limites: [
      'Il ne donne pas de note de forme : un seul nombre cacherait d’où il vient.',
      'Il ne pose pas de diagnostic, et ne remplace pas un professionnel de la santé.',
      'Il ne promet pas un temps : une estimation est une fourchette, et une course peut en sortir.',
      'Il ne lit pas les sorties venues de Strava : les conditions de ce service limitent cet usage.',
    ],
    vieTitre: 'Vos mesures restent à vous',
    vieTexte:
      'Elles demandent votre accord, sont chiffrées, et ne sont visibles que par vous. Vous pouvez les télécharger, les effacer une par une, ou retirer votre accord : elles s’effacent alors toutes.',
    ouvrir: 'Ouvrir mon Lab',
    compte: 'Créer un compte',
  },
};

const en: TextesLab = {
  nom: 'Performance Lab',
  menu: {
    nom: 'Performance Lab pages',
    profil: 'Overview',
    charge: 'Load',
    mesures: 'Measurements',
    comparer: 'Two runs',
    blocs: 'Two periods',
    rapports: 'Reports',
  },
  natures: {
    mesuree: { nom: 'Measured', texte: 'An instrument or a laboratory recorded it.' },
    declaree: { nom: 'Declared', texte: 'You give it, with no proof required.' },
    estimee: { nom: 'Estimated', texte: 'A formula works it out, here or in a watch. It can be wrong.' },
  },
  provenance: {
    laboratoire: 'In a laboratory, on {date}',
    test: 'During a test, on {date}',
    capteur: 'With a sensor, on {date}',
    montre: 'By a watch, on {date}',
    saisie: 'Given by you, on {date}',
    calcul: 'By a calculation, on {date}',
    journal: 'From your log, on {date}',
  },
  indicateurs: {
    'fc-max': { nom: 'Maximum heart rate', aide: 'The highest rate your heart reaches during effort.' },
    'fc-repos': { nom: 'Resting heart rate', aide: 'Your rate when you wake up, still in bed.' },
    'fc-seuil-1': {
      nom: 'Heart rate at the first threshold',
      aide: 'The rate from which speaking in full sentences becomes hard.',
    },
    'fc-seuil-2': {
      nom: 'Heart rate at the second threshold',
      aide: 'The rate above which an effort can no longer be held for long.',
    },
    'allure-seuil-1': {
      nom: 'Pace at the first threshold',
      aide: 'The pace from which speaking in full sentences becomes hard.',
    },
    'allure-seuil-2': {
      nom: 'Pace at the second threshold',
      aide: 'The pace beyond which an effort can no longer be held for long.',
    },
    vma: {
      nom: 'Maximal aerobic speed',
      aide: 'The slowest speed at which you use all the oxygen you can.',
    },
    vo2max: { nom: 'VO₂ max', aide: 'The oxygen your body uses each minute, at the height of the effort.' },
    economie: { nom: 'Running economy', aide: 'The oxygen spent to run one kilometre.' },
    sudation: { nom: 'Sweat rate', aide: 'What you lose in sweat during one hour of effort.' },
    'sodium-sueur': { nom: 'Sweat sodium', aide: 'The sodium lost in each litre of sweat.' },
  },
  vents: { nul: 'None or light', modere: 'Moderate', fort: 'Strong' },
  methodes: 'How these numbers are worked out',
  absent: 'Not noted',
  graphe: {
    lire: 'Touch a point, or move from one to the next with the arrow keys.',
    donnees: 'Read the values of the chart',
  },
  profil: {
    lead: 'Your times, your measurements and your latest weeks. Every number says where it comes from.',
    vide: 'Your Lab fills up with your log. Add a run, or import the file from your watch.',
    ajouterSortie: 'Add a run',
    importer: 'Import a file',
    temps: {
      titre: 'Your times',
      graphe: 'Pace by distance',
      legende: 'Best time and estimated time, by distance',
      reference: 'The estimates start from your best recent performance: {km} km in {temps}, on {date}.',
      aucuneEstimation:
        'No estimate yet: it takes a race, or an effort rated 8 or more, on flat ground and less than six months old.',
      marathon: 'In the marathon, most people finish later than the formula says. The range takes that into account.',
      colonnes: { distance: 'Distance', meilleur: 'Best time', estime: 'Estimated time' },
      le: '{temps}, on {date}',
      entre: 'between {bas} and {haut}',
      aucun: 'None',
      point: '{distance}: {temps}, or {allure}, on {date}',
      pointEstime: '{distance}: between {bas} and {haut}, or {allureBas} to {allureHaut}',
    },
    mesures: {
      titre: 'Your measurements',
      vide: 'No measurements yet.',
      accord: 'Your measurements are health data: they need your consent.',
      lien: 'Open my measurements',
    },
    semaines: { titre: 'Your last four weeks', lien: 'Compare other periods' },
    verifier: {
      titre: 'To check',
      rien: 'Nothing to check in your log.',
      signalements: {
        'allure-impossible':
          'The <lien>run of {date}</lien> is faster than the best races known: its distance or its time is wrong.',
        'allure-de-marche': 'The <lien>run of {date}</lien> has the pace of a walk. If you walked, change its sport.',
        'pauses-comprises':
          'The time of the <lien>run of {date}</lien> includes breaks: its pace looks slower than it was.',
        'fc-au-dessus-du-max':
          'The heart rate of the <lien>run of {date}</lien> is above your recorded maximum: one of the two values needs correcting.',
        'denivele-invraisemblable':
          'The elevation gain of the <lien>run of {date}</lien> looks too large for its distance.',
      },
      autres: { un: '{n} more thing to check.', plusieurs: '{n} more things to check.' },
      ecarts: {
        'seuil-au-dessus-du-max':
          'Your heart rate at the second threshold reaches or exceeds your maximum: one of the two measurements needs correcting.',
        'repos-au-dessus-du-seuil':
          'Your resting heart rate reaches or exceeds the one at your first threshold: one of the two measurements needs correcting.',
        'seuils-inverses': 'Your two thresholds look swapped: the second always asks for more than the first.',
      },
      aucuneCourse: 'No runs in the last 28 days.',
      sansEffort: {
        un: 'Effort is not rated on {n} run of the last 28 days.',
        plusieurs: 'Effort is not rated on {n} runs of the last 28 days.',
      },
      sansTerrain: {
        un: 'The surface is not noted on {n} run of the last 28 days.',
        plusieurs: 'The surface is not noted on {n} runs of the last 28 days.',
      },
      peu: 'Fewer than three runs in 28 days: too few to speak of a trend.',
    },
  },
  mesures: {
    titre: 'Your measurements',
    lead: 'Heart rates, thresholds, VO₂ max, sweating: what a device recorded, what you know, what a watch estimates.',
    fil: 'Measurements',
    ajouter: 'Add a measurement',
    corriger: 'Correct a measurement',
    champs: {
      indicateur: 'Which measurement?',
      source: 'Where does it come from?',
      valeur: 'Value',
      valeurIndice: 'In {unite}, from {min} to {max}.',
      allureIndice: 'In minutes and seconds per kilometre, such as 4:35. From {min} to {max}.',
      date: 'Date of the measurement',
      methode: 'Method (optional)',
      methodeIndice: 'For example “30 minutes on a track”. Two measurements compare if their method is the same.',
      par: 'Laboratory, or person who measured',
      parIndice: 'Required for a laboratory measurement.',
      note: 'Note (optional)',
    },
    sources: {
      laboratoire: 'A laboratory',
      test: 'A Lab test',
      capteur: 'A chest strap or sensor',
      montre: 'My watch’s estimate',
      saisie: 'I know it, without proof',
      calcul: 'A calculation',
      journal: 'My log',
    },
    envoyer: 'Add the measurement',
    enregistrer: 'Save the correction',
    abandonner: 'Keep the earlier value',
    vide: 'No measurements yet.',
    vieille: 'It is more than six months old: measure it again if you can.',
    ecart: '{ecart} since {date}',
    egal: 'Same value as on {date}',
    incomparable: {
      nature: 'No older value is of the same kind: nothing to compare.',
      source: 'No older value comes from the same source: nothing to compare.',
      methode: 'No older value followed the same method: nothing to compare.',
    },
    graphe: '{nom} over time',
    changer: 'Change this measurement',
    corrigerLien: 'Correct the measurement',
    retirer: {
      titre: 'Withdraw the measurement',
      texte: 'It no longer counts anywhere, and stays in the history.',
      bouton: 'Withdraw',
    },
    effacer: {
      titre: 'Erase the measurement',
      texte: 'It leaves the history. A report already created keeps the value it contains.',
      bouton: 'Erase',
    },
    anciennes: { un: '{n} corrected or withdrawn value', plusieurs: '{n} corrected or withdrawn values' },
    precedentes: { un: '{n} older value', plusieurs: '{n} older values' },
    corrigee: 'Corrected on {date}',
    retiree: 'Withdrawn on {date}',
    exporter: 'Download the history (CSV)',
    methode: 'Method',
    par: 'Measured by',
  },
  accord: {
    donne: 'Consent given on {date} (Montréal time).',
    mesures: { un: '{n} measurement is kept.', plusieurs: '{n} measurements are kept.' },
    aucune: 'No measurements are kept yet.',
    aucun: 'No consent for measurements.',
    aucunSuite: 'No measurements are kept, and the Lab does not read the heart rate of your runs.',
    texteChange: 'The text has changed since your consent. Read it again, then give your consent again.',
    caseAccord: `I agree that ${MARQUE} keeps my physiological measurements, on the terms above.`,
    donner: 'Agree and open my measurements',
    gerer: 'See or withdraw my consent',
    retraitTexte: 'Withdrawing consent erases your measurements at once, and the reports that include them.',
    retirer: 'Withdraw consent for measurements',
  },
  comparer: {
    titre: 'Compare two runs',
    lead: 'Two runs compare when they are alike. The page says what separates them, and what is missing to be sure.',
    fil: 'Two runs',
    vide: 'It takes at least two runs in your log.',
    premiere: 'First run',
    seconde: 'Second run',
    choisir: 'Choose a run',
    option: '{date}, {titre}, {km} km',
    voir: 'Compare',
    proposees: 'Runs that are like the first',
    aucuneProposee:
      'No run in your log is enough like the first. You can choose another one: the page will say what separates them.',
    introuvable: 'One of these runs is no longer in your log. Choose another one.',
    limite: 'Your last {n} runs are offered here. For an older one, start from its page.',
    niveaux: {
      comparables: 'These two runs compare.',
      'avec-reserve': 'These two runs compare, with reservations.',
      'non-comparables': 'These two runs do not compare.',
    },
    refus: {
      'meme-sortie': 'It is the same run, from two sources.',
      sport: 'The sport is not the same.',
      type: 'The type of session is not the same.',
      distance: 'The distances differ by more than 10%.',
      terrain: 'The surface is not the same.',
      denivele: 'One climbs much more than the other: more than 10 m apart per kilometre.',
      temperature: 'They are more than 8\u00a0°C apart.',
      vent: 'One was run in strong wind, the other was not.',
    },
    reserves: {
      'terrain-inconnu': 'The surface of one of them is missing.',
      'denivele-inconnu': 'The elevation gain of one of them is missing.',
      'temperature-inconnue': 'The temperature of one of them is missing.',
      'pauses-comprises': 'The time of one of them includes breaks.',
    },
    constats: {
      'rien-de-net': 'Nothing clear: the gap stays within what one person shows from day to day.',
      'plus-vite-meme-effort': 'The latest one is faster, for a similar effort.',
      'plus-vite-moins-dur': 'The latest one is faster, and the effort is lower.',
      'plus-vite-plus-dur': 'The latest one is faster, but the effort is higher.',
      'meme-allure-moins-dur': 'At a similar pace, the latest one took less effort.',
      'meme-allure-plus-dur': 'At a similar pace, the latest one took more effort.',
      'plus-lent-meme-effort': 'The latest one is slower, for a similar effort.',
      'plus-lent-moins-dur': 'The latest one is slower, and the effort is lower.',
      'plus-lent-plus-dur': 'The latest one is slower, and the effort is higher.',
      'effort-contradictoire': 'Your heart and the effort you rated say opposite things: no conclusion.',
      'effort-inconnu': 'Without a rated effort or a heart rate, pace alone does not say whether you are improving.',
    },
    prudence: 'Two runs do not make a trend.',
    legende: 'The two runs, the oldest first',
    ligne: 'Measure',
    ecart: 'Gap',
    lignes: {
      distance: 'Distance',
      duree: 'Time',
      allure: 'Pace',
      denivele: 'Elevation gain',
      terrain: 'Surface',
      temperature: 'Temperature',
      vent: 'Wind',
      fc: 'Average heart rate',
      effort: 'Rated effort',
      metres: 'Metres per beat',
      moitie: 'Second half',
    },
    aideMetres:
      'Metres per beat: the distance run with each heartbeat. At the same pace, the number goes up when the heart beats more slowly.',
    aideMoitie: 'Second half: its pace compared with the first half. A positive number means you slowed down.',
    sansAccord: 'Heart rate is not read: it needs your consent, on the <lien>Measurements</lien> page.',
    graphe: 'Pace of each kilometre',
    point: 'Kilometre {km}: {allure}',
    garder: {
      titre: 'Keep this comparison',
      note: 'Note (optional)',
      noteIndice: 'What you want to remember. Nobody else reads it.',
      bouton: 'Keep the comparison',
    },
    gardees: {
      titre: 'Kept comparisons',
      vide: 'No comparisons kept.',
      ligne: '{avant} and {apres}',
      retirer: {
        titre: 'Remove this comparison',
        texte: 'The note is erased. Your two runs stay in the log.',
        bouton: 'Remove',
      },
    },
  },
  conditions: {
    titre: 'Conditions',
    texte: 'Temperature and wind are used to compare this run with another one. Nobody else sees them.',
    temperature: 'Temperature (°C)',
    temperatureIndice: 'From −40 to 50.',
    vent: 'Wind',
    nonNote: 'Not noted',
    bouton: 'Save the conditions',
    comparer: 'Compare this run with another',
  },
  blocs: {
    titre: 'Compare two periods',
    lead: 'What you did over two periods of the same length. The page adds up; it does not give a score.',
    fil: 'Two periods',
    debutA: 'Start of the first period',
    debutB: 'Start of the second period',
    indice: 'A period starts on the Monday of the chosen week.',
    semaines: 'Number of weeks',
    voir: 'Compare the periods',
    legende: 'The two periods, the oldest first',
    periode: '{debut} to {fin}',
    lignes: {
      distance: 'Distance run',
      courses: 'Runs',
      dureeCourse: 'Running time',
      plusLongue: 'Longest run',
      seances: 'Sessions of any sport',
      duree: 'Time of all sessions',
      charge: 'Load',
      jours: 'Days without a session',
    },
    aideCharge: 'Load: the effort rated from 1 to 10, multiplied by the minutes. It does not predict an injury.',
    reserves: {
      'bloc-en-cours': 'The latest period is not over.',
      'bloc-vide': 'One of the two periods has no sessions.',
      'effort-incomplet': 'Too many sessions have no rated effort: the load of that period is not given.',
    },
    minutes: {
      titre: 'Time spent at each effort',
      facile: 'Easy (1 to 4)',
      soutenu: 'Sustained (5 to 7)',
      dur: 'Hard (8 to 10)',
      inconnu: 'Effort not rated',
      ligne: '{effort}: {duree}',
    },
  },
  rapports: {
    titre: 'Reports',
    lead: 'A report keeps the state of your log and your measurements on the day you create it. It does not change afterwards.',
    fil: 'Reports',
    nouveau: 'New report',
    champs: {
      titre: 'Title (optional)',
      titreIndice: 'For example “10 km preparation”.',
      debut: 'Start of the period',
      semaines: 'Number of weeks',
      note: 'Note (optional)',
      noteIndice: 'It is printed with the report.',
    },
    creer: 'Create the report',
    liste: 'Your reports',
    vide: 'No reports yet.',
    ligne: '{debut} to {fin}, created on {date}',
    sansTitre: 'Report from {debut} to {fin}',
  },
  rapport: {
    lead: '{debut} to {fin}. Created on {date}; it no longer changes.',
    resume: 'The period and the one before',
    semaines: 'Week by week',
    semainesLegende: 'Distance, runs and load of each week',
    colonnes: { semaine: 'Week of', distance: 'Distance', courses: 'Runs', charge: 'Load' },
    temps: 'Best times of the period',
    aucunTemps: 'No time on a usual distance during this period.',
    estimations: 'Estimated times at the end of the period',
    mesures: 'Measurements known at the end of the period',
    donnees: 'What this report is based on',
    courses: { un: '{n} run.', plusieurs: '{n} runs.' },
    sansEffort: { un: '{n} run without a rated effort.', plusieurs: '{n} runs without a rated effort.' },
    sansTerrain: { un: '{n} run without a noted surface.', plusieurs: '{n} runs without a noted surface.' },
    aVerifier: { un: '{n} run to check.', plusieurs: '{n} runs to check.' },
    note: 'Note',
    mention: 'This report describes training. It is neither a diagnosis nor medical advice.',
    imprimer: 'Print or save as PDF',
    csv: 'Download the figures (CSV)',
    supprimer: {
      titre: 'Delete this report',
      texte: 'It is erased for good. Your log and your measurements do not change.',
      bouton: 'Delete the report',
    },
  },
  carte: {
    texte: 'Your estimated times, your measurements, two runs or two periods side by side.',
    lien: 'Open the Performance Lab',
  },
  csv: {
    fichierMesures: 'performance-lab-measurements',
    fichierRapport: 'performance-lab-report',
    mesures: {
      indicateur: 'Measurement',
      valeur: 'Value',
      unite: 'Unit',
      nature: 'Kind',
      source: 'Source',
      date: 'Date',
      methode: 'Method',
      par: 'Measured by',
      note: 'Note',
      etat: 'Status',
      enregistree: 'Saved on',
    },
    etats: { enVigueur: 'In use', corrigee: 'Corrected since', retiree: 'Withdrawn' },
    rapport: {
      rubrique: 'Section',
      ligne: 'Line',
      du: 'From',
      au: 'To',
      valeur: 'Value',
      haute: 'High value',
      unite: 'Unit',
      nature: 'Kind',
    },
    rubriques: {
      avant: 'Earlier period',
      apres: 'Report period',
      semaine: 'Week',
      temps: 'Best time',
      estimation: 'Estimated time',
      mesure: 'Measurement',
    },
    duree: 'h:min:s',
  },
  public: {
    description:
      'Estimated times with their range, physiological measurements, run comparisons and reports. Every number says where it comes from.',
    lead: 'Measure, compare, prepare your races. Every number says where it comes from: an instrument, you, or a formula.',
    naturesTitre: 'Three kinds of numbers',
    exempleTitre: 'An example',
    exempleTexte: 'A 10K run in 52 minutes, and what it suggests over three other distances.',
    exemplePoint: '{distance}: {temps}, or {allure}',
    outilsTitre: 'What you find there',
    outils: [
      {
        nom: 'Your times',
        texte: 'Your best times from 1 km to the marathon, and a range for the distances you have not raced.',
      },
      {
        nom: 'Your measurements',
        texte: 'Heart rates, thresholds, VO₂ max, sweating. A correction keeps the earlier value in the history.',
      },
      {
        nom: 'Two runs side by side',
        texte: 'The page says whether they compare, why, and what the gap allows you to conclude.',
      },
      {
        nom: 'Two periods side by side',
        texte: 'Distance, time, load and how the effort is spread, over one to twelve weeks.',
      },
      {
        nom: 'Reports',
        texte: 'The state of your training on a given date, to print or to show your coach.',
      },
    ],
    methodesTitre: 'How each number is worked out',
    methodesTexte: 'Each method, what it cannot say, and the study it starts from.',
    methodes: [
      {
        nom: 'Estimated time, up to the half marathon',
        texte:
          'Riegel’s formula, from your best performance of the last six months, with 4% on each side: from one race to the next, the same person varies by 1 to 4%, sometimes more. Beyond four and a half times the distance run, nothing is estimated.',
        sources: [
          { nom: 'Vickers and Vertosick, 2016', adresse: VICKERS },
          { nom: 'Hopkins and Hewson, 2001', adresse: HOPKINS },
        ],
      },
      {
        nom: 'Estimated marathon time',
        texte:
          'The same formula gives most people a time that is too fast. In a study of 2,303 recreational runners, half of the marathoners finished 3 to 20 minutes after the calculated time. The range starts from those gaps.',
        sources: [{ nom: 'Vickers and Vertosick, 2016', adresse: VICKERS }],
      },
      {
        nom: 'Two runs that compare',
        texte:
          'Same sport, same type of session, same surface, at most 10% apart in distance, at most 10 m of climbing per kilometre, at most 8\u00a0°C. These limits are the site’s choice, not a standard.',
        sources: [],
      },
      {
        nom: 'A gap that counts',
        texte:
          'Below 2% of pace or 7 beats per minute, the page announces neither progress nor decline: the same person varies that much from day to day.',
        sources: [
          { nom: 'Laursen and colleagues, 2007', adresse: LAURSEN },
          { nom: 'Lamberts and colleagues, 2004', adresse: LAMBERTS },
        ],
      },
      {
        nom: 'Load',
        texte:
          'The effort you rate from 1 to 10, multiplied by the minutes. It describes what you did. It does not predict an injury.',
        sources: [
          { nom: 'Halson, 2014', adresse: HALSON },
          { nom: 'Impellizzeri and colleagues, 2020', adresse: IMPELLIZZERI },
        ],
      },
      {
        nom: 'Data to check',
        texte:
          'A pace faster than the best races known, a heart rate above your maximum, an elevation gain out of proportion. The Lab points it out; it corrects nothing for you.',
        sources: [],
      },
    ],
    sources: 'Based on',
    limitesTitre: 'What the Lab does not do',
    limites: [
      'It gives no fitness score: a single number would hide where it comes from.',
      'It makes no diagnosis, and does not replace a health professional.',
      'It promises no time: an estimate is a range, and a race can fall outside it.',
      'It does not read runs that come from Strava: the terms of that service limit this use.',
    ],
    vieTitre: 'Your measurements stay yours',
    vieTexte:
      'They need your consent, are encrypted, and are visible only to you. You can download them, erase them one by one, or withdraw your consent: they are then all erased.',
    ouvrir: 'Open my Lab',
    compte: 'Create an account',
  },
};

export const textesLab = textesParLangue<TextesLab>({ fr, en });
