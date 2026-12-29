/**
 * Consignes des protocoles de test (lib/domain/protocoles.ts), dans les deux langues. Un professionnel approuve ce
 * texte : en changer un mot demande d'augmenter la version du protocole (tests/unit/protocoles.test.ts). `aVerifier`
 * s'adresse au professionnel qui relit, et ne paraît que dans l'administration.
 */
import { textesParLangue } from '@/lib/i18n/typographie';

const fr = {
  protocoles: {
    'palier-fixe': {
      nom: 'Palier à allure fixe',
      resume:
        'Quinze minutes à une allure qui ne change jamais. La fréquence cardiaque des cinq dernières minutes se compare d’un test à l’autre.',
      materiel:
        'Une piste, une route plate ou un tapis, et un capteur de fréquence cardiaque, une ceinture de préférence.',
      avant: [
        'Choisissez une fois pour toutes une allure où vous pouvez encore parler.',
        'Refaites le test au même endroit, à la même heure, sans séance dure la veille.',
      ],
      etapes: [
        'Trottinez dix minutes.',
        'Courez quinze minutes à l’allure choisie, sans accélérer.',
        'Notez la fréquence cardiaque moyenne des cinq dernières minutes, et votre effort de 1 à 10.',
      ],
      lecture:
        'À la même allure, une fréquence plus basse accompagne le plus souvent une meilleure endurance. Chez 44 personnes testées cinq jours de suite, elle variait déjà de 5 battements, plus ou moins 2, sans que rien n’ait changé : sous 7 battements, un écart ne dit rien.',
      aVerifier:
        'Quinze minutes et la moyenne des cinq dernières sont un choix du site : l’étude citée utilise quatre paliers de deux minutes, et sa variation la plus faible est mesurée vers 90 % de la fréquence maximale.',
      champs: {
        allure: { label: 'Allure tenue', indice: 'Minutes et secondes au kilomètre, par exemple 5:30.' },
        fc: { label: 'Fréquence cardiaque moyenne des cinq dernières minutes', indice: 'En battements par minute.' },
        effort: { label: 'Effort ressenti', indice: 'De 1, très facile, à 10, maximal.' },
      },
    },
    parole: {
      nom: 'Test de la parole',
      resume:
        'Des paliers de plus en plus rapides, et quelques phrases à voix haute à la fin de chacun. L’allure où parler devient difficile est proche de votre premier seuil.',
      materiel: 'Un tapis ou une piste, et un texte d’une trentaine de mots à lire ou à réciter.',
      avant: ['Partez très lentement : le premier palier doit être facile.'],
      etapes: [
        'Trottinez dix minutes.',
        'Enchaînez des paliers de trois minutes, chacun 15 secondes au kilomètre plus vite que le précédent.',
        'À la fin de chaque palier, dites le texte à voix haute, puis demandez-vous si vous parlez à l’aise.',
        'Arrêtez-vous au premier palier où la réponse n’est plus un oui franc. Notez cette allure, et celle du palier d’avant.',
      ],
      lecture:
        'Dans une étude de 16 personnes, l’effort où parler devenait difficile était presque celui du premier seuil ventilatoire. Dans une autre, de 15 personnes, il était plus proche du seuil lactique. C’est un repère pour vos allures faciles, pas une mesure de seuil.',
      aVerifier: 'Les paliers de trois minutes et le pas de 15 secondes au kilomètre sont un choix du site.',
      champs: {
        aise: { label: 'Dernière allure où vous parliez à l’aise', indice: 'Par exemple 6:15.' },
        hesitante: { label: 'Première allure où parler devenait difficile', indice: 'Par exemple 6:00.' },
      },
    },
    'trente-minutes': {
      nom: 'Trente minutes contre la montre',
      resume:
        'La plus grande distance possible en trente minutes, à allure régulière. L’allure moyenne estime celle de votre second seuil.',
      materiel: 'Une piste ou une route plate, une montre, et un capteur de fréquence cardiaque si vous en avez un.',
      avant: [
        'Fixez la date avec votre coach : c’est un effort maximal.',
        'Gardez deux jours faciles avant, et deux après.',
      ],
      etapes: [
        'Échauffez-vous quinze minutes, avec quelques accélérations.',
        'Courez trente minutes, à une allure que vous pouvez tenir jusqu’au bout.',
        'Notez la distance, votre effort de 1 à 10 et, avec un capteur, la fréquence cardiaque moyenne des vingt dernières minutes.',
      ],
      lecture:
        'Chez 27 coureurs et triathlètes, l’allure moyenne ne différait pas de celle du seuil mesuré par prise de sang, avec une erreur type de 0,21 m/s : près de 20 secondes au kilomètre à 5 min/km. Pour la fréquence cardiaque, l’erreur était de 8 battements.',
      aVerifier:
        'Le résumé de l’étude ne dit pas sur quelle partie du test la fréquence cardiaque est moyennée : les vingt dernières minutes sont à confirmer.',
      champs: {
        distance: { label: 'Distance courue', indice: 'En mètres, par exemple 6400.' },
        fc: {
          label: 'Fréquence cardiaque moyenne des vingt dernières minutes (facultatif)',
          indice: 'En battements par minute.',
        },
        effort: { label: 'Effort ressenti', indice: 'De 1, très facile, à 10, maximal.' },
      },
    },
    'cinq-minutes': {
      nom: 'Cinq minutes au maximum',
      resume:
        'La plus grande distance possible en cinq minutes, sur une piste. Elle estime votre vitesse maximale aérobie (VMA).',
      materiel: 'Une piste d’athlétisme et une montre.',
      avant: [
        'Fixez la date avec votre coach : c’est un effort maximal.',
        'Gardez deux jours faciles avant, et un après.',
      ],
      etapes: [
        'Échauffez-vous vingt minutes, avec quelques accélérations.',
        'Courez cinq minutes, à allure régulière, le plus loin possible.',
        'Notez la distance à dix mètres près, et votre effort de 1 à 10.',
      ],
      lecture:
        'Chez 48 hommes, la vitesse moyenne du test était très proche de celle mesurée sur tapis : 17,1 et 16,9 km/h. Refait en moins de trois semaines par 132 personnes, hommes et femmes, il variait de 1 à 2 %. Il ne dit pas votre VO₂ max.',
      aVerifier: 'La comparaison avec le tapis n’a porté que sur des hommes.',
      champs: {
        distance: { label: 'Distance courue', indice: 'En mètres, par exemple 1350.' },
        effort: { label: 'Effort ressenti', indice: 'De 1, très facile, à 10, maximal.' },
      },
    },
    laboratoire: {
      nom: 'Test en laboratoire',
      resume: 'Vous avez passé un test avec un professionnel : gardez ici ses résultats, tels qu’il vous les a donnés.',
      materiel: 'Le rapport remis après le test.',
      avant: [],
      etapes: [
        'Recopiez les valeurs du rapport, avec le nom du laboratoire ou de la personne qui a mené le test.',
        'Laissez vide ce qui n’a pas été mesuré.',
      ],
      lecture:
        'Ces valeurs sont mesurées. Deux laboratoires, ou deux appareils, ne donnent pas toujours les mêmes : demandez leur marge d’erreur avant de les comparer.',
      aVerifier: '',
      champs: {},
    },
  },
};

type Textes = typeof fr;

const en: Textes = {
  protocoles: {
    'palier-fixe': {
      nom: 'Fixed-pace stage',
      resume:
        'Fifteen minutes at a pace that never changes. The heart rate of the last five minutes compares from one test to the next.',
      materiel: 'A track, a flat road or a treadmill, and a heart rate sensor, ideally a chest strap.',
      avant: [
        'Choose, once and for all, a pace at which you can still talk.',
        'Repeat the test in the same place, at the same time of day, with no hard session the day before.',
      ],
      etapes: [
        'Jog for ten minutes.',
        'Run for fifteen minutes at the chosen pace, without speeding up.',
        'Note the average heart rate of the last five minutes, and your effort from 1 to 10.',
      ],
      lecture:
        'At the same pace, a lower heart rate most often goes with better endurance. In 44 people tested five days in a row, it already varied by 5 beats, plus or minus 2, with nothing else changed: under 7 beats, a gap says nothing.',
      aVerifier:
        'Fifteen minutes and the average of the last five are a choice of this site: the study cited uses four two-minute stages, and its smallest variation is measured at about 90% of maximum heart rate.',
      champs: {
        allure: { label: 'Pace held', indice: 'Minutes and seconds per kilometre, for example 5:30.' },
        fc: { label: 'Average heart rate of the last five minutes', indice: 'In beats per minute.' },
        effort: { label: 'Perceived effort', indice: 'From 1, very easy, to 10, maximal.' },
      },
    },
    parole: {
      nom: 'Talk test',
      resume:
        'Faster and faster stages, with a few sentences out loud at the end of each. The pace at which talking gets hard is close to your first threshold.',
      materiel: 'A treadmill or a track, and a text of about thirty words to read or recite.',
      avant: ['Start very slowly: the first stage must be easy.'],
      etapes: [
        'Jog for ten minutes.',
        'Run three-minute stages, each 15 seconds per kilometre faster than the one before.',
        'At the end of each stage, say the text out loud, then ask yourself whether you talk comfortably.',
        'Stop at the first stage where the answer is no longer a clear yes. Note that pace, and the pace of the stage before.',
      ],
      lecture:
        'In a study of 16 people, the effort at which talking became hard was almost that of the first ventilatory threshold. In another, of 15 people, it was closer to the lactate threshold. It is a guide for your easy paces, not a threshold measurement.',
      aVerifier: 'The three-minute stages and the step of 15 seconds per kilometre are a choice of this site.',
      champs: {
        aise: { label: 'Last pace at which you talked comfortably', indice: 'For example 6:15.' },
        hesitante: { label: 'First pace at which talking got hard', indice: 'For example 6:00.' },
      },
    },
    'trente-minutes': {
      nom: 'Thirty-minute time trial',
      resume:
        'The longest distance you can cover in thirty minutes, at an even pace. The average pace estimates that of your second threshold.',
      materiel: 'A track or a flat road, a watch, and a heart rate sensor if you have one.',
      avant: ['Set the date with your coach: this is a maximal effort.', 'Keep two easy days before, and two after.'],
      etapes: [
        'Warm up for fifteen minutes, with a few accelerations.',
        'Run for thirty minutes, at a pace you can hold to the end.',
        'Note the distance, your effort from 1 to 10 and, with a sensor, the average heart rate of the last twenty minutes.',
      ],
      lecture:
        'In 27 runners and triathletes, the average pace did not differ from that of the threshold measured from a blood sample, with a standard error of 0.21 m/s: nearly 20 seconds per kilometre at 5 min/km. For heart rate, the error was 8 beats.',
      aVerifier:
        'The abstract of the study does not say over which part of the test heart rate is averaged: the last twenty minutes are to be confirmed.',
      champs: {
        distance: { label: 'Distance covered', indice: 'In metres, for example 6400.' },
        fc: {
          label: 'Average heart rate of the last twenty minutes (optional)',
          indice: 'In beats per minute.',
        },
        effort: { label: 'Perceived effort', indice: 'From 1, very easy, to 10, maximal.' },
      },
    },
    'cinq-minutes': {
      nom: 'Five minutes flat out',
      resume:
        'The longest distance you can cover in five minutes, on a track. It estimates your maximal aerobic speed (MAS).',
      materiel: 'A running track and a watch.',
      avant: ['Set the date with your coach: this is a maximal effort.', 'Keep two easy days before, and one after.'],
      etapes: [
        'Warm up for twenty minutes, with a few accelerations.',
        'Run for five minutes, at an even pace, as far as you can.',
        'Note the distance to the nearest ten metres, and your effort from 1 to 10.',
      ],
      lecture:
        'In 48 men, the average speed of the test was very close to that measured on a treadmill: 17.1 and 16.9 km/h. Repeated within three weeks by 132 people, men and women, it varied by 1 to 2%. It does not tell your VO₂ max.',
      aVerifier: 'The comparison with the treadmill included men only.',
      champs: {
        distance: { label: 'Distance covered', indice: 'In metres, for example 1350.' },
        effort: { label: 'Perceived effort', indice: 'From 1, very easy, to 10, maximal.' },
      },
    },
    laboratoire: {
      nom: 'Laboratory test',
      resume: 'You took a test with a professional: keep the results here, just as they were given to you.',
      materiel: 'The report you received after the test.',
      avant: [],
      etapes: [
        'Copy the values of the report, with the name of the laboratory or of the person who ran the test.',
        'Leave blank what was not measured.',
      ],
      lecture:
        'These values are measured. Two laboratories, or two devices, do not always give the same: ask for their margin of error before comparing them.',
      aVerifier: '',
      champs: {},
    },
  },
};

export const textesProtocoles = textesParLangue({ fr, en });
