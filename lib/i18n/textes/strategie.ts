/** Textes de la répartition d'un temps visé selon le dénivelé. Même forme dans les deux langues ; aucune promesse. */
import { textesParLangue } from '@/lib/i18n/typographie';
import type { RefusParcours } from '@/lib/performance-lab/parcours';
import type { RefusStrategie, TerrainStrategie } from '@/lib/performance-lab/strategie';
import type { RaisonTotal, RefusRavitaillement } from '@/lib/performance-lab/strategies-gardees';

interface TextesStrategie {
  metaTitre: string;
  kicker: string;
  lead: string;
  /** Lien vers cette page depuis le laboratoire. */
  lien: string;
  resultat: {
    titre: string;
    /** Marques « {km} », « {temps} », « {montee} », « {terrain} ». */
    resume: string;
    legende: string;
    troncon: string;
    allure: string;
    cumul: string;
    /** Marques « {debut} », « {fin} ». */
    ligne: string;
    /** Marques « {min} », « {max} ». */
    entre: string;
    /** Marque « {allure} », sans unité. */
    plat: string;
    /** Marques « {bas} », « {haut} ». */
    rapport: string;
    limitesTitre: string;
    limites: string[];
    details: string;
    sourceNom: string;
    source: Record<TerrainStrategie, string>;
    methodeNom: string;
    methode: string;
    relectureNom: string;
    relecture: string;
    refuse: string;
    premierChamp: string;
  };
  profil: {
    /** Marques « {min} », « {max} ». */
    image: string;
    /** Marques « {min} », « {max} ». */
    legende: string;
  };
  form: {
    titre: string;
    /** Marque « {date} ». */
    reprise: string;
    distance: string;
    distanceIndice: string;
    temps: string;
    tempsIndice: string;
    terrain: string;
    choisir: string;
    terrains: Record<TerrainStrategie, string>;
    tronconsTitre: string;
    /** Marque « {max} ». */
    tronconsAide: string;
    fichier: {
      champ: string;
      aide: string;
      /** Marques « {km} », « {montee} », « {n} ». */
      lu: string;
      /** Marque « {mesure} ». */
      mesure: string;
      /** Marque « {max} » pour « long » et « tropGros ». */
      refus: Record<RefusParcours | 'tropGros', string>;
    };
    /** Marque « {n} ». */
    fin: string;
    /** Marque « {n} ». */
    montee: string;
    monteeArrivee: string;
    calculer: string;
    adresse: string;
  };
  /** Marque « {max} » pour « tropVite » et « pente ». */
  refus: Record<RefusStrategie, string>;
  garder: {
    titre: string;
    /** Marque « {max} ». */
    aide: string;
    nom: string;
    nomIndice: string;
    objectif: string;
    bouton: string;
    aucune: string;
    ajouter: string;
  };
  liste: {
    titre: string;
    /** Marques « {temps} », « {course} », « {date} ». */
    ligne: string;
  };
  fiche: {
    metaTitre: string;
    /** Marques « {course} », « {date} ». */
    course: string;
    objectif: string;
    autres: string;
    /** Sur la page de l'objectif, avant puis après la course. */
    gardees: { titre: string; avant: string; apres: string };
    realise: {
      titre: string;
      attente: string;
      autreDistance: string;
      legende: string;
      troncon: string;
      prevu: string;
      realise: string;
      arrivee: string;
      /** Marque « {ecart} » ; « aucun » n'en a pas. */
      ecart: { plus: string; moins: string; aucun: string };
      source: { saisie: string; sortie: string };
      /** Les tronçons viennent de la sortie, le total du temps écrit. */
      deuxSources: string;
      /** Ce que mesurent les tronçons réalisés. */
      mesure: string;
      /** Marque « {raison} ». */
      totalSeul: string;
      /** Marque « {raison} ». */
      sansTemps: string;
      raisons: Record<RaisonTotal, string>;
      constat: string;
    };
    ravitaillements: {
      titre: string;
      aide: string;
      /** Marque « {n} », comme les deux suivantes. */
      lieu: string;
      prevu: string;
      pris: string;
      enregistrer: string;
      /** Marque « {max} » pour « long ». */
      refus: Record<RefusRavitaillement, string>;
    };
    gestion: string;
    renommer: string;
    reprendre: string;
    reprendreAide: string;
    supprimer: string;
    supprimerTexte: string;
    supprimerBouton: string;
  };
}

export const textesStrategie = textesParLangue<TextesStrategie>({
  fr: {
    metaTitre: 'Allures selon le dénivelé',
    kicker: 'Laboratoire',
    lead: 'Répartissez un temps visé entre les montées et le plat. Ce calcul ne dit pas si vous pouvez le courir.',
    lien: 'Répartir un temps visé selon le dénivelé',
    resultat: {
      titre: 'Vos allures, tronçon par tronçon',
      resume: '{km} km en {temps}, {montee} m de montée. {terrain}.',
      legende: 'Allure et temps de chaque tronçon',
      troncon: 'Tronçon et montée',
      allure: 'Allure par km',
      cumul: 'Temps cumulé',
      ligne: 'Km {debut} à {fin}',
      entre: '{min} à {max}',
      plat: 'Sur un parcours tout plat, le même effort donnerait {allure} par km.',
      rapport:
        'Un mètre de montée compte ici comme {bas} à {haut} mètres de plat : ce sont deux rapports publiés, pas une marge d’erreur. Vos allures peuvent sortir de ces plages.',
      limitesTitre: 'Ce que ce calcul ne sait pas :',
      limites: [
        'L’écart d’une personne à l’autre n’est pas connu : seul le résumé de l’étude a été lu.',
        'Une descente compte comme du plat : la source ne dit pas ce qu’elle fait gagner ou perdre.',
        'Plus une montée est raide, moins ces allures sont sûres.',
        'La chaleur, le vent, le sol et la fatigue ne sont pas comptés.',
      ],
      details: 'D’où viennent ces allures',
      sourceNom: 'Source',
      source: {
        route:
          'Scarf, 2007 : 3,3 mètres de plat par mètre monté d’après des essais sur tapis roulant, 4,4 d’après un relais routier en montagne.',
        montagne:
          'Scarf, 2007 : 8 mètres de plat par mètre monté pour les hommes, 10 pour les femmes, d’après des records de course en montagne. La page ne vous demande pas votre sexe et donne les deux.',
      },
      methodeNom: 'Méthode',
      methode:
        'Chaque montée est changée en mètres de plat, puis le temps visé est partagé selon ces longueurs. L’effort reste donc le même du départ à l’arrivée.',
      relectureNom: 'Relecture',
      relecture:
        'Des tests informatiques vérifient le calcul. Aucune personne qualifiée en sciences du sport ne l’a encore relu.',
      refuse: 'Aucune allure calculée : corrigez les champs signalés.',
      premierChamp: 'Aller au premier champ à corriger',
    },
    profil: {
      image: 'Profil d’altitude du parcours, de {min} à {max} m',
      legende: 'Altitude lue dans le fichier, de {min} à {max} m. Un trait marque la fin de chaque tronçon.',
    },
    form: {
      titre: 'Votre parcours',
      reprise: 'Distance et temps repris de votre course visée du {date}. Vous pouvez les changer ici.',
      distance: 'Distance (km)',
      distanceIndice: 'Par exemple 10 ou 42,195.',
      temps: 'Temps visé',
      tempsIndice: 'Par exemple 50:00 ou 1:45:00.',
      terrain: 'Terrain',
      choisir: 'Choisir le terrain',
      terrains: { route: 'Route', montagne: 'Sentier de montagne' },
      tronconsTitre: 'Tronçons',
      tronconsAide:
        'Coupez le parcours là où la pente change, en {max} tronçons au plus. Écrivez 0 quand ça ne monte pas, et laissez vides les lignes en trop.',
      fichier: {
        champ: 'Remplir depuis un fichier GPX du parcours (facultatif)',
        aide: 'Votre navigateur lit ce fichier : il n’est pas envoyé, et ses positions non plus. La montée vient de ses altitudes, sans les variations de moins de 3 m ; le chiffre de l’organisation peut différer.',
        lu: 'Parcours lu : {km} km et {montee} m de montée, en {n} tronçons. Relisez les champs, puis calculez.',
        mesure: 'Le fichier mesure {mesure} km : ses tronçons sont ramenés à la distance de la course.',
        refus: {
          illisible: 'Ce fichier n’a pas pu être lu. Choisissez un fichier GPX.',
          sansTrace: 'Ce fichier ne contient aucun parcours.',
          plusieurs: 'Ce fichier contient plusieurs parcours. Choisissez-en un qui ne contient que votre course.',
          altitudes:
            'Ce fichier n’a pas de profil d’altitude : la montée ne se calcule pas. Écrivez les tronçons à la main.',
          court: 'Ce parcours ne dépasse pas un kilomètre : il n’y a rien à couper.',
          long: 'Ce parcours dépasse {max} km.',
          tropGros: 'Ce fichier dépasse {max} Mo.',
        },
      },
      fin: 'Fin du tronçon {n} (km)',
      montee: 'Montée du tronçon {n} (m)',
      monteeArrivee: 'Montée du dernier tronçon, jusqu’à l’arrivée (m)',
      calculer: 'Calculer les allures',
      adresse:
        'Le calcul n’enregistre rien : votre saisie reste dans l’adresse de la page. Pour la garder avec une course, donnez-lui un nom sous les allures.',
    },
    refus: {
      distance: 'Indiquez la distance en kilomètres, par exemple 10 ou 42,195.',
      temps: 'Indiquez un temps, par exemple 50:00 ou 1:45:00.',
      tropVite:
        'Ce temps demande plus de {max} km/h de moyenne. Écrivez les heures, les minutes et les secondes, par exemple 50:00 ou 1:45:00.',
      terrain: 'Choisissez le terrain : le calcul en dépend.',
      unTroncon: 'Indiquez au moins une fin de tronçon avant l’arrivée.',
      finManquante: 'Indiquez où finit ce tronçon, en kilomètres.',
      finIllisible: 'Indiquez des kilomètres, par exemple 4,5.',
      finHorsParcours: 'Ce tronçon doit finir après le précédent et avant l’arrivée.',
      montee: 'Indiquez la montée en mètres, sans décimale. Écrivez 0 s’il n’y en a pas.',
      pente:
        'Cette montée dépasse {max} % de la longueur du tronçon. Vérifiez les deux nombres : au-delà, ce calcul ne s’appuie sur aucune mesure.',
    },
    garder: {
      titre: 'Garder cette stratégie',
      aide: 'Elle se range avec une course à venir de la même distance. Gardez jusqu’à {max} scénarios par course pour les comparer.',
      nom: 'Nom du scénario',
      nomIndice: 'Par exemple « départ prudent ».',
      objectif: 'Course à venir',
      bouton: 'Garder cette stratégie',
      aucune: 'Vos objectifs n’ont aucune course à venir de cette distance.',
      ajouter: 'Ajouter un objectif',
    },
    liste: { titre: 'Stratégies gardées', ligne: '{temps} pour {course}, le {date}' },
    fiche: {
      metaTitre: 'Stratégie de course',
      course: 'Pour {course}, le {date}.',
      objectif: 'Ouvrir cet objectif',
      autres: 'Autres scénarios de cette course',
      gardees: {
        titre: 'Stratégies de cette course',
        avant: 'Le parcours découpé et le temps visé, à relire avant le départ.',
        apres:
          'Chacune met le temps prévu à côté du temps réalisé, et ce que vous comptiez prendre à côté de ce que vous avez pris.',
      },
      realise: {
        titre: 'Prévu et réalisé',
        attente:
          'Après la course, notez votre résultat dans l’objectif. Le temps prévu et le temps réalisé se liront ici, côte à côte.',
        autreDistance: 'La distance de cet objectif a changé depuis. Cette stratégie ne s’y compare plus.',
        legende: 'Temps prévu et temps réalisé de chaque tronçon',
        troncon: 'Tronçon',
        prevu: 'Prévu',
        realise: 'Réalisé',
        arrivee: 'À l’arrivée',
        ecart: {
          plus: '{ecart} de plus que le temps visé.',
          moins: '{ecart} de moins que le temps visé.',
          aucun: 'Exactement le temps visé.',
        },
        source: {
          saisie: 'Le total est le temps que vous avez écrit dans l’objectif.',
          sortie: 'Le total est la durée de la sortie reliée à l’objectif.',
        },
        deuxSources:
          'Les tronçons viennent de la sortie reliée, le total du temps que vous avez écrit : leur somme peut différer.',
        mesure:
          'Les kilomètres sont ceux mesurés par la sortie, pas les bornes de la course. Le dernier tronçon va jusqu’à la fin de la sortie.',
        totalSeul: 'Seul le total se compare : {raison}.',
        sansTemps: 'Aucun temps à comparer : {raison}. Écrivez le temps officiel dans l’objectif.',
        raisons: {
          sansSortie: 'aucune sortie n’est reliée à cette course',
          strava: 'une sortie de Strava n’entre dans aucun calcul',
          distance: 'la sortie reliée ne fait pas la distance de la course',
          sansPassages: 'la sortie reliée n’a pas de temps pour chaque kilomètre',
          bornes: 'vos tronçons ne finissent pas tous à un kilomètre entier, où la sortie donne un temps',
        },
        constat: 'Ces temps se comparent, sans dire pourquoi ils diffèrent.',
      },
      ravitaillements: {
        titre: 'Ravitaillements',
        aide: 'Notez ce que vous prévoyez de prendre et où, avec les quantités. Après la course, notez ce que vous avez pris. Cette page ne conseille ni aliment ni quantité.',
        lieu: 'Lieu {n} (km)',
        prevu: 'Prévu {n}',
        pris: 'Pris {n}',
        enregistrer: 'Enregistrer les ravitaillements',
        refus: {
          lieu: 'Indiquez les kilomètres depuis le départ, par exemple 12,5.',
          horsCourse: 'Cet endroit est après l’arrivée.',
          vide: 'Notez ce qui est prévu ou pris, ou videz la ligne.',
          long: 'Écrivez {max} caractères au plus.',
        },
      },
      gestion: 'Gérer cette stratégie',
      renommer: 'Renommer',
      reprendre: 'Reprendre dans le calcul',
      reprendreAide: 'Le calcul s’ouvre avec ce parcours. Changez-le, puis gardez-le comme un autre scénario.',
      supprimer: 'Supprimer cette stratégie',
      supprimerTexte: 'Ses tronçons et ses ravitaillements seront effacés. L’objectif et son résultat restent.',
      supprimerBouton: 'Supprimer définitivement',
    },
  },
  en: {
    metaTitre: 'Pace by elevation',
    kicker: 'Lab',
    lead: 'Split a goal time between climbs and flat ground. This calculation does not say whether you can run it.',
    lien: 'Split a goal time by elevation',
    resultat: {
      titre: 'Your paces, section by section',
      resume: '{km} km in {temps}, {montee} m of climbing. {terrain}.',
      legende: 'Pace and time for each section',
      troncon: 'Section and climb',
      allure: 'Pace per km',
      cumul: 'Cumulative time',
      ligne: 'Km {debut} to {fin}',
      entre: '{min} to {max}',
      plat: 'On an entirely flat course, the same effort would give {allure} per km.',
      rapport:
        'One metre of climb counts here as {bas} to {haut} metres of flat ground: these are two published ratios, not a margin of error. Your paces may fall outside these ranges.',
      limitesTitre: 'What this calculation does not know:',
      limites: [
        'How much this varies from one person to another is not known: only the abstract of the study was read.',
        'A descent counts as flat ground: the source does not say how much time it saves or costs.',
        'The steeper the climb, the less reliable these paces are.',
        'Heat, wind, surface and fatigue are not counted.',
      ],
      details: 'Where these paces come from',
      sourceNom: 'Reference',
      source: {
        route:
          'Scarf, 2007: 3.3 metres of flat ground per metre climbed from treadmill trials, 4.4 from a mountain road relay.',
        montagne:
          'Scarf, 2007: 8 metres of flat ground per metre climbed for men, 10 for women, from fell running records. This page does not ask for your sex and gives both.',
      },
      methodeNom: 'Method',
      methode:
        'Each climb is turned into metres of flat ground, then the goal time is shared according to those lengths. The effort therefore stays the same from start to finish.',
      relectureNom: 'Review',
      relecture: 'Automated tests check the calculation. Nobody qualified in sport science has reviewed it yet.',
      refuse: 'No pace calculated: correct the fields marked below.',
      premierChamp: 'Go to the first field to correct',
    },
    profil: {
      image: 'Elevation profile of the course, from {min} to {max} m',
      legende: 'Elevation read from the file, from {min} to {max} m. A line marks the end of each section.',
    },
    form: {
      titre: 'Your course',
      reprise: 'Distance and time taken from your target race on {date}. You can change them here.',
      distance: 'Distance in km',
      distanceIndice: 'For example 10 or 42.195.',
      temps: 'Goal time',
      tempsIndice: 'For example 50:00 or 1:45:00.',
      terrain: 'Terrain type',
      choisir: 'Choose the terrain',
      terrains: { route: 'Road', montagne: 'Mountain trail' },
      tronconsTitre: 'Sections',
      tronconsAide:
        'Cut the course where the slope changes, into {max} sections at most. Enter 0 where it does not climb, and leave extra lines empty.',
      fichier: {
        champ: 'Fill in from a GPX file of the course (optional)',
        aide: 'Your browser reads this file: neither the file nor its positions are sent. The climb comes from its elevations, without variations under 3 m; the organiser’s figure may differ.',
        lu: 'Course read: {km} km and {montee} m of climbing, in {n} sections. Check the fields, then calculate.',
        mesure: 'The file measures {mesure} km: its sections are scaled to the race distance.',
        refus: {
          illisible: 'This file could not be read. Choose a GPX file.',
          sansTrace: 'This file contains no course.',
          plusieurs: 'This file contains several courses. Choose one that only contains your race.',
          altitudes: 'This file has no elevation profile: the climb cannot be calculated. Enter the sections by hand.',
          court: 'This course is no longer than one kilometre: there is nothing to cut.',
          long: 'This course is longer than {max} km.',
          tropGros: 'This file is larger than {max} MB.',
        },
      },
      fin: 'End of section {n} (km)',
      montee: 'Climb in section {n} (m)',
      monteeArrivee: 'Climb in the last section, up to the finish (m)',
      calculer: 'Calculate paces',
      adresse:
        'The calculation saves nothing: your entries stay in the page address. To keep them with a race, name them below the paces.',
    },
    refus: {
      distance: 'Enter the distance in kilometres, for example 10 or 42.195.',
      temps: 'Enter a time, for example 50:00 or 1:45:00.',
      tropVite:
        'This time needs an average of more than {max} km/h. Enter hours, minutes and seconds, for example 50:00 or 1:45:00.',
      terrain: 'Choose the terrain: the calculation depends on it.',
      unTroncon: 'Enter at least one section end before the finish.',
      finManquante: 'Enter where this section ends, in kilometres.',
      finIllisible: 'Enter kilometres, for example 4.5.',
      finHorsParcours: 'This section must end after the previous one and before the finish.',
      montee: 'Enter the climb in metres, without decimals. Enter 0 if there is none.',
      pente:
        'This climb is more than {max}% of the section length. Check both numbers: beyond that, this calculation has no measurement to rely on.',
    },
    garder: {
      titre: 'Keep this strategy',
      aide: 'It is stored with an upcoming race of the same distance. Keep up to {max} scenarios per race to compare them.',
      nom: 'Scenario name',
      nomIndice: 'For example “cautious start”.',
      objectif: 'Upcoming race',
      bouton: 'Keep this strategy',
      aucune: 'Your goals have no upcoming race of this distance.',
      ajouter: 'Add a goal',
    },
    liste: { titre: 'Kept strategies', ligne: '{temps} for {course}, on {date}' },
    fiche: {
      metaTitre: 'Race strategy',
      course: 'For {course}, on {date}.',
      objectif: 'Open this goal',
      autres: 'Other scenarios for this race',
      gardees: {
        titre: 'Strategies for this race',
        avant: 'The course in sections and the target time, to read again before the start.',
        apres:
          'Each one puts the planned time beside the time you ran, and what you meant to take beside what you took.',
      },
      realise: {
        titre: 'Planned and actual',
        attente:
          'After the race, record your result in the goal. The planned time and the actual time will appear here, side by side.',
        autreDistance: 'The distance of this goal has changed since. This strategy no longer compares to it.',
        legende: 'Planned and actual time for each section',
        troncon: 'Section',
        prevu: 'Planned',
        realise: 'Actual',
        arrivee: 'At the finish',
        ecart: {
          plus: '{ecart} more than the goal time.',
          moins: '{ecart} less than the goal time.',
          aucun: 'Exactly the goal time.',
        },
        source: {
          saisie: 'The total is the time you wrote in the goal.',
          sortie: 'The total is the duration of the run linked to the goal.',
        },
        deuxSources: 'The sections come from the linked run, the total from the time you wrote: their sum may differ.',
        mesure:
          'The kilometres are those measured by the run, not the race markers. The last section goes to the end of the run.',
        totalSeul: 'Only the total is compared: {raison}.',
        sansTemps: 'No time to compare: {raison}. Write the official time in the goal.',
        raisons: {
          sansSortie: 'no run is linked to this race',
          strava: 'a Strava run is not used in any calculation',
          distance: 'the linked run does not match the race distance',
          sansPassages: 'the linked run has no time for each kilometre',
          bornes: 'your sections do not all end at a whole kilometre, where the run gives a time',
        },
        constat: 'These times are compared, without saying why they differ.',
      },
      ravitaillements: {
        titre: 'Refuelling',
        aide: 'Write what you plan to take and where, with quantities. After the race, write what you took. This page does not recommend any food or quantity.',
        lieu: 'Place {n} (km)',
        prevu: 'Planned {n}',
        pris: 'Taken {n}',
        enregistrer: 'Save refuelling',
        refus: {
          lieu: 'Enter the kilometres from the start, for example 12.5.',
          horsCourse: 'This place is after the finish.',
          vide: 'Write what is planned or taken, or clear the line.',
          long: 'Write {max} characters at most.',
        },
      },
      gestion: 'Manage this strategy',
      renommer: 'Rename',
      reprendre: 'Open in the calculation',
      reprendreAide: 'The calculation opens with this course. Change it, then keep it as another scenario.',
      supprimer: 'Delete this strategy',
      supprimerTexte: 'Its sections and refuelling will be erased. The goal and its result remain.',
      supprimerBouton: 'Delete permanently',
    },
  },
});
