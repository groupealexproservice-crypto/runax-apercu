/** Textes de la répartition d'un temps visé selon le dénivelé. Même forme dans les deux langues ; aucune promesse. */
import { textesParLangue } from '@/lib/i18n/typographie';
import type { RefusStrategie, TerrainStrategie } from '@/lib/performance-lab/strategie';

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
      fin: 'Fin du tronçon {n} (km)',
      montee: 'Montée du tronçon {n} (m)',
      monteeArrivee: 'Montée du dernier tronçon, jusqu’à l’arrivée (m)',
      calculer: 'Calculer les allures',
      adresse:
        'Rien n’est enregistré dans votre compte. Votre saisie reste dans l’adresse de la page : gardez ce lien pour la retrouver.',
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
      fin: 'End of section {n} (km)',
      montee: 'Climb in section {n} (m)',
      monteeArrivee: 'Climb in the last section, up to the finish (m)',
      calculer: 'Calculate paces',
      adresse:
        'Nothing is saved in your account. Your entries stay in the page address: keep that link to find them again.',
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
  },
});
