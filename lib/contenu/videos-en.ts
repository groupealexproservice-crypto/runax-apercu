/**
 * Vidéothèque en anglais : titre, résumé et mots-clés de chaque entrée du catalogue (lib/contenu/videos.ts), par
 * identifiant. Les autres champs (thème, niveau, durée visée, état, fiche écrite) sont ceux du catalogue français.
 * Traduction à relire par BENEX ATHLETIC avant de publier l'anglais (docs/a-confirmer.md, point 7).
 */
export interface TexteVideo {
  titre: string;
  resume: string;
  tags: readonly string[];
}

export const videosEn: Readonly<Record<string, TexteVideo>> = {
  'foulee-cadence': {
    titre: 'Stride and cadence: running lighter',
    resume: 'Cadence, posture and a simple test to do on your own.',
    tags: ['cadence', 'stride', 'posture'],
  },
  'progresser-sans-se-blesser': {
    titre: 'Progress without injury',
    resume: 'Training load, the rules often quoted and the warning signs.',
    tags: ['load', 'progress', 'injury'],
  },
  'fractionne-piste': {
    titre: 'Track intervals',
    resume: 'Structuring short repetitions, with full recovery.',
    tags: ['intervals', 'track', 'speed'],
  },
  'sortie-longue': {
    titre: 'The long run',
    resume: 'Going the distance at an easy pace and progressing in steps.',
    tags: ['endurance', 'long run'],
  },
  'allures-et-efforts': {
    titre: 'Paces and efforts: talk, breathe, measure',
    resume: 'Three guides to set your intensity, with or without a watch.',
    tags: ['pace', 'effort', 'heart rate'],
  },
  'echauffement-retour-calme': {
    titre: 'Warm-up and cool-down',
    resume: 'A simple 10 to 15 minute routine before and after the session.',
    tags: ['warm-up', 'mobility'],
  },
  'methodes-du-monde': {
    titre: 'Methods from around the world: what to take from them',
    resume: "Why “a country's method” is a misleading shortcut, and what is documented.",
    tags: ['method', 'altitude', 'group'],
  },
  'renforcement-coureur': {
    titre: 'Strength training for runners',
    resume: 'Core, lunges and calves, with a simple progression.',
    tags: ['strength', 'core', 'calves'],
  },
  'recuperation-auto-massage': {
    titre: 'Recovery and self-massage',
    resume: 'What studies say about relaxation tools, and careful advice.',
    tags: ['massage', 'recovery', 'sleep'],
  },
};
