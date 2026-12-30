/**
 * Le contrat des huit moteurs (lib/intelligence/contrat.ts), joué ligne par ligne : chaque moteur avec toutes ses entrées,
 * puis sans chacune. Une entrée dite obligatoire qui ne l'est pas, une entrée dite lue que rien ne lit, un motif jamais
 * rendu, un chiffre oublié, un seuil faux ou une phrase sans traduction font échouer un essai. Journaux et bilans fictifs.
 * Ces essais prouvent que le contrat décrit le code. Ils ne prouvent pas que le calcul est juste pour une personne.
 */
import { readFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';
import { describe, expect, it } from 'vitest';
import { ECART_DISTANCE_M, ECART_DUREE_S } from '@/lib/domain/doublons';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { proposerAdaptation } from '@/lib/intelligence/adaptatif';
import { assemblerAthleteNumerique } from '@/lib/intelligence/athlete-numerique';
import {
  CONTRATS_MOTEURS,
  IDS_MOTEURS,
  sortieDe,
  SOURCES_MOTEURS,
  type ContratMoteur,
  type IdMoteur,
} from '@/lib/intelligence/contrat';
import { CATALOGUE_FACTEURS } from '@/lib/intelligence/facteurs';
import { seancesAutorisees } from '@/lib/intelligence/filtres';
import { lireHub } from '@/lib/intelligence/hub';
import { mesurerRisque, signauxNonCalcules } from '@/lib/intelligence/mesures-risque';
import { assemblerIntelligence, type SortieIntelligence } from '@/lib/intelligence/moteur';
import { scorePerformance, type NiveauPratique } from '@/lib/intelligence/performance-score';
import {
  predireCourseIntelligence,
  selectionEffortPrediction,
  type EffortSource,
  type TestCourse,
} from '@/lib/intelligence/prediction-course';
import { indiceRecuperation, type BilanIndex } from '@/lib/intelligence/recovery-index';
import { signauxPrudents } from '@/lib/intelligence/risque';
import { rendreFiches } from '../sci04-fiches';

const JOUR = '2026-12-26';
const ilYA = (jours: number) => ajouterJoursIso(JOUR, -jours);
/** Une valeur que le type interdit, mais qu'une donnée abîmée peut avoir. */
const ABSENT = undefined as never;

interface Donnees {
  journal: SortieIntelligence[];
  bilans: BilanIndex[];
  accord: boolean;
  tests: TestCourse[];
  cible: number | null;
  terrainVise: 'route' | 'sentier' | null;
  discipline: string | null;
  objectif: string | null;
  seancesManquees: number | null;
  joursSansSeance: number | null;
  chargeRecente: number | null;
  chargePrecedente: number | null;
  fatigue: number | null;
  niveau: NiveauPratique | undefined;
  /** Effort donné au calcul sans passer par le choix, qui écarte déjà les efforts refusés. */
  effort?: EffortSource;
}

const course = (jours: number, champs: Partial<SortieIntelligence> = {}): SortieIntelligence => ({
  ...{ date: ilYA(jours), distanceM: 6000, dureeS: 1800, rpe: 4, deniveleM: 40 },
  ...{ doublonDe: null, sport: 'course', origine: 'saisie', terrain: 'route' },
  ...champs,
});
const chaqueJour = (jours: number, champs: (i: number) => Partial<SortieIntelligence>) =>
  Array.from({ length: jours }, (_, i) => course(i, champs(i)));
const bilan = (jours: number, champs: Partial<BilanIndex> = {}): BilanIndex => ({
  ...{ date: ilYA(jours), fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 },
  ...champs,
});
const essai = (champs: Partial<TestCourse> = {}): TestCourse => ({
  ...{ protocole: '5km', date: ilYA(12), distanceM: 5000, dureeS: 1440, valideHumain: true },
  ...champs,
});

/** Une course par jour, de 6, 8 ou 10 km à 5:00 par km, effort 4 : tout se calcule. */
const COMPLET: Donnees = {
  journal: chaqueJour(30, (i) => ({ distanceM: 6000 + 2000 * (i % 3), dureeS: 1800 + 600 * (i % 3) })),
  bilans: [0, 1, 2, 3, 4, 5].map((jours) => bilan(jours)),
  accord: true,
  tests: [essai()],
  cible: 5000,
  terrainVise: 'route',
  discipline: 'route',
  objectif: 'courir 10 km',
  seancesManquees: 0,
  joursSansSeance: 0,
  chargeRecente: 110,
  chargePrecedente: 100,
  fatigue: 2,
  niveau: 'regulier',
};
const avec = (champs: Partial<Donnees> = {}): Donnees => ({ ...COMPLET, ...champs });

const score = (d: Donnees) => scorePerformance(d.journal, JOUR);
const indice = ({ accord, bilans, chargeRecente, chargePrecedente }: Donnees) =>
  indiceRecuperation({ accord, bilans, chargeRecente, chargePrecedente, aujourdhui: JOUR });
const adaptation = ({ fatigue, seancesManquees, chargeRecente, chargePrecedente, joursSansSeance, niveau }: Donnees) =>
  proposerAdaptation({
    ...{ seancesManquees, chargeRecente, chargePrecedente, joursSansSeance, niveau },
    fatigueDeclaree: fatigue,
  });
const portrait = ({ discipline, objectif, tests, journal }: Donnees) =>
  assemblerAthleteNumerique({ aujourdhui: JOUR, discipline, objectif, versionProfil: 1, seances: journal, tests });
const estimation = (d: Donnees) => {
  const { choix, conflit } = selectionEffortPrediction(d.journal, d.tests, JOUR);
  return predireCourseIntelligence(d.effort ?? choix?.effort ?? null, d.cible, JOUR, {
    source: choix?.source,
    conflitTest: conflit,
    joursSansSeance: d.joursSansSeance,
    terrainVise: d.terrainVise,
  });
};
const risque = (d: Donnees) => {
  const retenues = seancesAutorisees(d.journal, JOUR);
  return {
    signaux: signauxPrudents({ ...mesurerRisque(retenues, JOUR), fatigueDeclaree: d.fatigue }).map((s) => s.code),
    nonCalcules: signauxNonCalcules(retenues, JOUR, d.fatigue),
  };
};
const hub = (d: Donnees) => lireHub(d.journal, JOUR);
const intelligence = (d: Donnees) =>
  assemblerIntelligence({
    ...{
      aujourdhui: JOUR,
      sorties: d.journal,
      accordRecuperation: d.accord,
      bilans: d.bilans,
      distanceCibleM: d.cible,
      terrainVise: d.terrainVise,
    },
    ...{ discipline: d.discipline, objectif: d.objectif, versionProfil: 1, tests: d.tests },
    seancesManquees: d.seancesManquees,
  });

interface Lecture {
  rendu: object;
  repond: boolean;
  motifs: readonly string[];
}
const JOUER: Record<IdMoteur, (d: Donnees) => Lecture> = {
  intelligence: (d) => {
    const rendu = intelligence(d);
    return { rendu, repond: rendu.charge7Etat === 'complete', motifs: rendu.facteurs.map((f) => f.code) };
  },
  'performance-score': (d) => {
    const rendu = score(d);
    return { rendu, repond: rendu.valeur !== null, motifs: rendu.facteurs };
  },
  'recovery-index': (d) => {
    const rendu = indice(d);
    return { rendu, repond: rendu.valeur !== null, motifs: rendu.facteurs };
  },
  'adaptive-training': (d) => {
    const rendu = adaptation(d);
    return { rendu, repond: rendu.code !== 'indisponible', motifs: rendu.facteurs };
  },
  'digital-athlete': (d) => {
    const rendu = portrait(d);
    return { rendu, repond: rendu.niveau !== 'indetermine', motifs: rendu.facteurs };
  },
  'race-predictor': (d) => {
    const rendu = estimation(d);
    return { rendu, repond: rendu.estimeS !== null, motifs: rendu.facteurs };
  },
  'risk-monitor': (d) => {
    const rendu = risque(d);
    const motifs = [...rendu.signaux, ...rendu.nonCalcules.map((s) => s.motif.code)];
    return { rendu, repond: rendu.nonCalcules.length === 0, motifs };
  },
  'data-hub': (d) => {
    const rendu = hub(d);
    return { rendu, repond: rendu.metres !== null && rendu.dureeS !== null, motifs: rendu.facteurs };
  },
};

/** Le contrat relu avec ses types larges : un essai ne doit rien savoir de ses valeurs. */
const contrat = (id: IdMoteur): ContratMoteur => CONTRATS_MOTEURS[id];
const annonces = (id: IdMoteur): string[] => [...contrat(id).abstentions, ...contrat(id).motifs];

type Retrait = (d: Donnees) => Partial<Donnees>;
const duJournal =
  (champ: keyof SortieIntelligence, valeur: unknown = ABSENT): Retrait =>
  (d) => ({ journal: d.journal.map((s) => ({ ...s, [champ]: valeur })) });
const deLEffort =
  (champ: 'distanceM' | 'dureeS' | 'date'): Retrait =>
  (d) => ({ ...duJournal(champ)(d), tests: d.tests.map((t) => ({ ...t, [champ]: ABSENT })) });
const duBilan =
  (champ: 'fatigue' | 'sommeilMin' | 'qualiteSommeil'): Retrait =>
  (d) => ({ bilans: d.bilans.map((b, i) => (i === 0 ? { ...b, [champ]: null } : b)) });

/** Comment retirer chaque entrée citée par un contrat. */
const RETRAITS: Record<string, Retrait> = {
  'journal.date': duJournal('date', ''),
  'journal.distanceM': duJournal('distanceM'),
  'journal.dureeS': duJournal('dureeS'),
  'journal.rpe': duJournal('rpe', null),
  'journal.sport': duJournal('sport'),
  'sorties.date': duJournal('date'),
  'sorties.distanceM': duJournal('distanceM'),
  'sorties.dureeS': duJournal('dureeS'),
  'effort.distanceM': deLEffort('distanceM'),
  'effort.dureeS': deLEffort('dureeS'),
  'effort.date': deLEffort('date'),
  'effort.deniveleM': duJournal('deniveleM', null),
  'effort.terrain': duJournal('terrain', null),
  accord: () => ({ accord: false }),
  accordRecuperation: () => ({ accord: false }),
  'bilan.date': (d) => ({ bilans: d.bilans.map((b) => ({ ...b, date: '' })) }),
  'bilan.fatigue': duBilan('fatigue'),
  'bilan.sommeilMin': duBilan('sommeilMin'),
  'bilan.qualiteSommeil': duBilan('qualiteSommeil'),
  'bilans.precedents': (d) => ({ bilans: d.bilans.slice(0, 1) }),
  bilans: () => ({ bilans: [] }),
  chargeRecente: () => ({ chargeRecente: null }),
  chargePrecedente: () => ({ chargePrecedente: null }),
  joursSansSeance: () => ({ joursSansSeance: null }),
  seancesManquees: () => ({ seancesManquees: null }),
  fatigueDeclaree: () => ({ fatigue: null }),
  niveau: () => ({ niveau: undefined }),
  tests: () => ({ tests: [] }),
  discipline: () => ({ discipline: null }),
  objectif: () => ({ objectif: null }),
  distanceCibleM: () => ({ cible: null }),
  terrainVise: () => ({ terrainVise: null }),
};

/** Trois entrées ne se lisent que dans une situation donnée. */
const SITUATION: Record<string, Partial<Donnees>> = {
  // Le dénivelé et le terrain viennent du journal : un test validé passerait devant.
  'race-predictor effort.deniveleM': { tests: [] },
  'race-predictor effort.terrain': { tests: [] },
  // Le niveau ne change que la phrase d'un allègement, au début d'une pratique.
  'adaptive-training niveau': { chargeRecente: 400, niveau: 'debutant' },
};
const entree = (id: IdMoteur, cle: string) => {
  const depart = avec(SITUATION[`${id} ${cle}`]);
  const retrait = RETRAITS[cle];
  if (!retrait) throw new Error(`Aucun retrait écrit pour ${cle}`);
  return { depart: JOUER[id](depart), sans: JOUER[id]({ ...depart, ...retrait(depart) }) };
};
const LIGNES = IDS_MOTEURS.flatMap((id) => contrat(id).entrees.map((e) => [id, e.cle, e] as const));

describe('contrat des huit moteurs : les entrées', () => {
  it.each(IDS_MOTEURS)('%s : répond quand rien ne manque, sans motif d’abstention', (id) => {
    const { repond, motifs } = JOUER[id](COMPLET);
    expect(repond).toBe(true);
    expect(motifs.filter((code) => contrat(id).abstentions.some((a) => a === code))).toEqual([]);
  });

  it.each(LIGNES)('%s, sans %s : ce que le contrat annonce', (id, cle, ligne) => {
    const { depart, sans } = entree(id, cle);
    expect(depart.repond).toBe(true);
    // Une entrée que le moteur ne lit pas donnerait la même réponse.
    expect(sans.rendu).not.toEqual(depart.rendu);
    expect(sans.repond).toBe(!ligne.obligatoire);
    if (ligne.obligatoire) {
      expect(sans.motifs).toContain(ligne.motif);
      expect(contrat(id).abstentions).toContain(ligne.motif);
    }
  });

  it('chaque retrait écrit ici correspond à une entrée du contrat', () => {
    expect(Object.keys(RETRAITS).sort()).toEqual([...new Set(LIGNES.map(([, cle]) => cle))].sort());
  });
});

const rapide = { distanceM: 8000, dureeS: 2000 };
const lent = { distanceM: 6000, dureeS: 2160 };
const DU_SCORE: Partial<Donnees>[] = [
  { journal: [] },
  { journal: [course(0), course(2)] },
  { journal: [course(0, { dureeS: 3600 }), course(2, { dureeS: 3600 }), course(20)] },
  { journal: chaqueJour(28, () => ({ distanceM: 2000, dureeS: 600 })) },
  { journal: [...COMPLET.journal, course(3, { distanceM: 16_000, dureeS: 4800 })] },
  { journal: chaqueJour(28, () => rapide) },
  { journal: [course(0), course(2), course(20, { rpe: null })] },
];
const DE_LA_COURSE: Partial<Donnees>[] = [
  { cible: null },
  { journal: [], tests: [] },
  { tests: [essai(), essai({ dureeS: 1500 })] },
  { tests: [essai({ date: ilYA(91) })] },
  { cible: 42_195 },
  { tests: [essai({ distanceM: 2000, dureeS: 540 })], cible: 3000 },
  { tests: [] },
  { tests: [], terrainVise: 'sentier' },
  { journal: [course(10)] },
];
/** Journaux et bilans qui, ensemble, font dire à chaque moteur tout ce qu'il peut dire. */
const SITUATIONS: Record<IdMoteur, Partial<Donnees>[]> = {
  intelligence: [
    ...DU_SCORE,
    ...DE_LA_COURSE,
    { journal: [...COMPLET.journal, course(1, { origine: 'strava' })] },
    // Sans course du jour, la dernière date est inconnue : seule l'estimation tirée d'un test reste possible.
    { journal: [], tests: [essai()] },
  ],
  'performance-score': DU_SCORE,
  'recovery-index': [
    { chargeRecente: 140, bilans: [bilan(0, { fatigue: 4, sommeilMin: 300, qualiteSommeil: 2 }), bilan(1), bilan(2)] },
    { bilans: [bilan(0, { fatigue: 4 })] },
    { bilans: [bilan(0, { fatigue: null, sommeilMin: null, qualiteSommeil: null })] },
  ],
  'adaptive-training': [
    { joursSansSeance: 10 },
    { fatigue: 4 },
    { chargeRecente: 140 },
    { seancesManquees: 2 },
    { fatigue: null },
  ],
  'digital-athlete': [
    { journal: [course(0), course(2), course(4)] },
    { journal: chaqueJour(28, () => rapide) },
    { journal: [...COMPLET.journal, course(1, { origine: 'strava' }), course(1, { doublonDe: 'autre' })] },
    { tests: [essai(), essai({ dureeS: 1500 })] },
  ],
  'race-predictor': [
    ...DE_LA_COURSE,
    { joursSansSeance: null },
    { joursSansSeance: 10 },
    { effort: { date: JOUR, distanceM: 1000, dureeS: 240 } },
    { effort: { date: JOUR, distanceM: 5000, dureeS: 300 } },
    { effort: { date: JOUR, distanceM: 5000, dureeS: 1500, origine: 'strava' } },
    { effort: { date: JOUR, distanceM: 5000, dureeS: 1500, doublonDe: 'autre' } },
  ],
  'risk-monitor': [
    { journal: [] },
    { journal: [course(10)] },
    { journal: COMPLET.journal.map((s, i) => (i < 7 ? { ...s, rpe: 9, ...lent } : s)), fatigue: 5 },
    { journal: COMPLET.journal.map((s, i) => (i < 7 ? { ...s, rpe: null } : s)) },
    { journal: chaqueJour(28, () => ({})) },
  ],
  'data-hub': [{ journal: [...COMPLET.journal, course(1, { origine: 'strava' }), course(1, { doublonDe: 'autre' })] }],
};

describe('contrat des huit moteurs : les motifs', () => {
  it.each(IDS_MOTEURS)('%s : tout motif annoncé est rendu un jour, aucun motif rendu n’est caché', (id) => {
    const lectures = [
      JOUER[id](COMPLET),
      ...SITUATIONS[id].map((d) => JOUER[id](avec(d))),
      ...contrat(id).entrees.map((e) => entree(id, e.cle).sans),
    ];
    const rendus = new Set(lectures.flatMap((l) => l.motifs));
    expect([...rendus].sort()).toEqual([...annonces(id)].sort());
  });

  it('chaque motif a un texte français et un texte anglais, et sert à un moteur', () => {
    const cites = new Set(IDS_MOTEURS.flatMap(annonces));
    for (const code of cites) {
      const { fr, en } = CATALOGUE_FACTEURS[code as keyof typeof CATALOGUE_FACTEURS];
      expect(fr.trim(), code).not.toBe('');
      expect(en.trim(), code).not.toBe(fr.trim());
    }
    expect(Object.keys(CATALOGUE_FACTEURS).filter((code) => !cites.has(code))).toEqual([]);
  });
});

/** Les lectures des sept autres moteurs gardent leur propre contrat. */
const DELEGUEES = ['versions', 'score', 'recuperation', 'prediction', 'athlete', 'hub', 'adaptation'];
/** Numéros d'un calcul ou d'un profil, jour demandé et poids fixes : pas des résultats. */
const TECHNIQUES = /^(version|versionProfil|aujourdhui|ponderation\..*)$/;

function feuilles(valeur: unknown, chemin: string[] = []): [string, unknown][] {
  if (Array.isArray(valeur) || valeur === null || typeof valeur !== 'object') return [[chemin.join('.'), valeur]];
  return Object.entries(valeur).flatMap(([cle, v]) => feuilles(v, [...chemin, cle]));
}

describe('contrat des huit moteurs : les valeurs rendues', () => {
  it.each(IDS_MOTEURS.filter((id) => id !== 'risk-monitor'))('%s : chaque chiffre et chaque date a sa ligne', (id) => {
    // Un test validé n'a pas de dénivelé, une course du journal en a un : les deux efforts possibles sont lus.
    const rendues = [avec({ tests: [] }), COMPLET]
      .flatMap((donnees) => feuilles(JOUER[id](donnees).rendu))
      .filter(([cle]) => !(id === 'intelligence' && DELEGUEES.includes(cle.split('.')[0] ?? '')));
    const chiffres = rendues.filter(([, v]) => typeof v === 'number' || /^\d{4}-\d{2}-\d{2}$/.test(String(v)));
    const declarees = contrat(id).sorties.map((s) => s.cle);
    expect(chiffres.map(([cle]) => cle).filter((cle) => !TECHNIQUES.test(cle) && !declarees.includes(cle))).toEqual([]);
    // Une ligne du contrat qui ne correspond à rien, ou à une valeur vide quand tout est là, est fausse.
    const presentes = new Map(rendues.filter(([, v]) => v !== null));
    expect(declarees.filter((cle) => (presentes.get(cle) ?? null) === null)).toEqual([]);
  });

  it('Risk Monitor : ses valeurs sont ses signaux', () => {
    expect(CONTRATS_MOTEURS['risk-monitor'].sorties.map((s) => s.cle)).toEqual(CONTRATS_MOTEURS['risk-monitor'].motifs);
  });

  it('une charge, un rapport, un indice ou une part est toujours une estimation ; seule une proposition recommande', () => {
    for (const id of IDS_MOTEURS) {
      for (const { cle, unite, nature } of contrat(id).sorties) {
        if (/^(points-foster|ratio|sur-100|part)$/.test(unite)) expect(nature, `${id} ${cle}`).toBe('estimee');
        expect(nature === 'recommandation', `${id} ${cle}`).toBe(id === 'adaptive-training' && cle === 'code');
      }
    }
    expect(sortieDe('performance-score', 'valeur').nature).toBe('estimee');
    expect(sortieDe('data-hub', 'metres').nature).toBe('observee');
    expect(() => sortieDe('data-hub', 'valeur' as never)).toThrow('Valeur absente du contrat');
  });
});

/** Un extrait du contrat, dans les deux langues, et la lecture juste avant puis juste après le seuil qu'il nomme. */
interface Seuil {
  id: IdMoteur;
  fr: string;
  en: string;
  lire: (dedans: boolean) => unknown;
  attendus: [avant: unknown, apres: unknown];
}
const couru = (champs: Partial<SortieIntelligence>) => [course(0, champs), course(3), course(20)];
const SEUILS: Seuil[] = [
  {
    id: 'performance-score',
    fr: 'courses sur 28 jours ÷ 12',
    en: 'runs over 28 days ÷ 12',
    lire: (dedans) => score(avec({ journal: COMPLET.journal.slice(0, dedans ? 12 : 6) })).composantes.regularite,
    attendus: [0.5, 1],
  },
  {
    id: 'performance-score',
    fr: '1 avec une course de 3 km, sinon 0,3',
    en: '1 with a 3 km run, otherwise 0.3',
    lire: (dedans) =>
      score(avec({ journal: chaqueJour(28, () => ({ distanceM: dedans ? 3000 : 2999 })) })).composantes.performance,
    attendus: [0.3, 1],
  },
  {
    id: 'performance-score',
    fr: '1 avec une course de 15 km, sinon 0,4',
    en: '1 with a 15 km run, otherwise 0.4',
    lire: (dedans) => score(avec({ journal: couru({ distanceM: dedans ? 15_000 : 14_999 }) })).composantes.endurance,
    attendus: [0.4, 1],
  },
  {
    id: 'performance-score',
    fr: 'Confiance élevée à partir de huit courses',
    en: 'High confidence from eight runs',
    lire: (dedans) => score(avec({ journal: [...COMPLET.journal.slice(0, dedans ? 7 : 6), course(20)] })).confiance,
    attendus: ['moyenne', 'elevee'],
  },
  {
    id: 'performance-score',
    fr: 'Trois courses sur 28 jours',
    en: 'Three runs over 28 days',
    lire: (dedans) => score(avec({ journal: [course(0), course(20), ...(dedans ? [course(3)] : [])] })).valeur !== null,
    attendus: [false, true],
  },
  {
    id: 'recovery-index',
    fr: '+ 10 dès 7 heures',
    en: '+10 from 7 hours',
    lire: (dedans) => indice(avec({ bilans: [bilan(0, { sommeilMin: dedans ? 420 : 419 })] })).valeur,
    attendus: [62, 72],
  },
  {
    id: 'recovery-index',
    fr: 'élevée à partir de cinq',
    en: 'high from five',
    lire: (dedans) => indice(avec({ bilans: COMPLET.bilans.slice(0, dedans ? 6 : 5) })).confiance,
    attendus: ['moyenne', 'elevee'],
  },
  {
    id: 'recovery-index',
    fr: 'Confiance moyenne à partir de deux',
    en: 'Moderate confidence from two',
    lire: (dedans) => indice(avec({ bilans: COMPLET.bilans.slice(0, dedans ? 3 : 2) })).confiance,
    attendus: ['insuffisante', 'moyenne'],
  },
  {
    id: 'adaptive-training',
    fr: 'dix jours ou plus sans course',
    en: 'ten days or more without a run',
    lire: (dedans) => adaptation(avec({ joursSansSeance: dedans ? 10 : 9 })).code,
    attendus: ['aucune', 'reprendre'],
  },
  {
    id: 'adaptive-training',
    fr: 'fatigue de 4 ou 5',
    en: 'fatigue of 4 or 5',
    lire: (dedans) => adaptation(avec({ fatigue: dedans ? 4 : 3 })).code,
    attendus: ['aucune', 'recuperer'],
  },
  {
    id: 'adaptive-training',
    fr: 'en hausse de plus de 30 %',
    en: 'up by more than 30%',
    lire: (dedans) => adaptation(avec({ chargeRecente: dedans ? 131 : 130 })).code,
    attendus: ['aucune', 'alleger'],
  },
  {
    id: 'adaptive-training',
    fr: 'deux séances prévues ou plus',
    en: 'two or more planned sessions',
    lire: (dedans) => adaptation(avec({ seancesManquees: dedans ? 2 : 1 })).code,
    attendus: ['aucune', 'alleger'],
  },
  {
    id: 'adaptive-training',
    fr: 'n’attend pas les données des suivantes',
    en: 'does not wait for the data of the next',
    lire: (dedans) =>
      adaptation(avec({ joursSansSeance: dedans ? 10 : 9, chargeRecente: null, seancesManquees: null, fatigue: null }))
        .code,
    attendus: ['indisponible', 'reprendre'],
  },
  {
    id: 'digital-athlete',
    fr: 'indéterminé sous trois courses',
    en: 'undetermined under three runs',
    lire: (dedans) => portrait(avec({ journal: COMPLET.journal.slice(0, dedans ? 3 : 2) })).niveau,
    attendus: ['indetermine', 'regulier'],
  },
  {
    id: 'digital-athlete',
    fr: 'début de pratique sous 20 km',
    en: 'early practice under 20 km',
    lire: (dedans) => portrait(avec({ journal: couru({ distanceM: dedans ? 8000 : 7999, dureeS: 2400 }) })).niveau,
    attendus: ['debutant', 'regulier'],
  },
  {
    id: 'digital-athlete',
    fr: 'au-delà de 6:30 par km',
    en: 'slower than 6:30 per km',
    lire: (dedans) => portrait(avec({ journal: chaqueJour(9, () => ({ dureeS: dedans ? 2341 : 2340 })) })).niveau,
    attendus: ['regulier', 'debutant'],
  },
  {
    id: 'digital-athlete',
    fr: 'dès 60 km à 4:30 par km ou plus vite',
    en: 'from 60 km at 4:30 per km or faster',
    lire: (dedans) => portrait(avec({ journal: chaqueJour(10, () => ({ dureeS: dedans ? 1620 : 1621 })) })).niveau,
    attendus: ['regulier', 'avance'],
  },
  {
    id: 'race-predictor',
    fr: 'une course d’au moins 1 500 m',
    en: 'a run of at least 1,500 m',
    lire: (dedans) =>
      estimation(avec({ tests: [], journal: [course(0, { distanceM: dedans ? 1500 : 1499, dureeS: 450 })] }))
        .estimeS !== null,
    attendus: [false, true],
  },
  {
    id: 'race-predictor',
    fr: 'entre 2:30 et 12:00 par km',
    en: 'between 2:30 and 12:00 per km',
    lire: (dedans) =>
      [dedans ? 750 : 749, dedans ? 3600 : 3601].map(
        (dureeS) => estimation(avec({ tests: [], journal: [course(0, { distanceM: 5000, dureeS })] })).estimeS !== null,
      ),
    attendus: [
      [false, false],
      [true, true],
    ],
  },
  {
    id: 'race-predictor',
    fr: '± 8 % si l’effort a plus de 90 jours',
    en: '±8% when the effort is older than 90 days',
    lire: (dedans) => estimation(avec({ tests: [essai({ date: ilYA(dedans ? 91 : 90) })] })).marge,
    attendus: [0.03, 0.08],
  },
  {
    id: 'race-predictor',
    fr: 'de la moitié au double',
    en: 'between half and twice',
    lire: (dedans) =>
      [2500, 10_000].map((m, i) => estimation(avec({ cible: dedans ? m : m + (i === 0 ? -1 : 1) })).marge),
    attendus: [
      [0.06, 0.06],
      [0.03, 0.03],
    ],
  },
  {
    id: 'risk-monitor',
    fr: 'moins de 28 jours de journal',
    en: 'fewer than 28 days of log',
    lire: (dedans) =>
      risque(avec({ journal: COMPLET.journal.slice(0, dedans ? 27 : 28) })).signaux.includes('historique-court'),
    attendus: [false, true],
  },
  {
    id: 'risk-monitor',
    fr: 'deux courses à 8 ou plus',
    en: 'two runs at a perceived effort of 8 or more',
    lire: (dedans) =>
      risque(avec({ journal: [course(0, { rpe: 8 }), course(1, { rpe: dedans ? 8 : 7 })] })).signaux.includes(
        'rpe-eleve',
      ),
    attendus: [false, true],
  },
  {
    id: 'risk-monitor',
    fr: 'dix jours sans course',
    en: 'ten days without a run',
    lire: (dedans) =>
      risque(avec({ journal: [course(dedans ? 10 : 9)] })).signaux.includes('reprise-apres-interruption'),
    attendus: [false, true],
  },
  {
    id: 'risk-monitor',
    fr: 'plus lente de plus de 8 %',
    en: 'slower by more than 8%',
    lire: (dedans) =>
      risque(
        avec({ journal: chaqueJour(28, (i) => (i < 7 ? { dureeS: dedans ? 1945 : 1944 } : {})) }),
      ).signaux.includes('allure-ralentie'),
    attendus: [false, true],
  },
  {
    id: 'risk-monitor',
    fr: 'deux courses de chaque côté pour l’allure',
    en: 'two runs on each side for pace',
    lire: (dedans) =>
      risque(avec({ journal: [course(0), course(9), course(10), ...(dedans ? [course(1)] : [])] })).nonCalcules.every(
        (s) => s.code !== 'allure-ralentie',
      ),
    attendus: [false, true],
  },
  {
    id: 'intelligence',
    fr: 'Une course sur 7 jours',
    en: 'One run over 7 days',
    lire: (dedans) => intelligence(avec({ journal: [course(dedans ? 6 : 7)] })).charge7,
    attendus: [null, 120],
  },
];

const blancs = (texte: string) => texte.replace(/\s/g, ' ');
function bilingues(valeur: unknown): { fr: string; en: string }[] {
  if (valeur === null || typeof valeur !== 'object') return [];
  if ('fr' in valeur && 'en' in valeur) return [valeur as { fr: string; en: string }];
  return Object.values(valeur).flatMap(bilingues);
}

describe('contrat des huit moteurs : les phrases', () => {
  it.each(SEUILS)('$id : « $fr » est vrai', ({ id, fr, en, lire, attendus }) => {
    const phrases = bilingues(CONTRATS_MOTEURS[id]);
    expect(phrases.some((p) => blancs(p.fr).includes(fr))).toBe(true);
    expect(phrases.some((p) => blancs(p.en).includes(en))).toBe(true);
    expect([lire(false), lire(true)]).toEqual(attendus);
  });

  it('l’écart entre deux copies d’une sortie est celui du journal', () => {
    const [formule] = CONTRATS_MOTEURS['data-hub'].formules;
    expect(formule.texte.fr).toContain(`à ${ECART_DISTANCE_M} m et ${ECART_DUREE_S} s près`);
    expect(formule.texte.en).toContain(`within ${ECART_DISTANCE_M} m and ${ECART_DUREE_S} s`);
  });

  it.each(IDS_MOTEURS)('%s : version, limites et textes dans les deux langues', (id) => {
    const { version, limites, affirme, couverture } = contrat(id);
    const rendu = JOUER[id](COMPLET).rendu;
    if ('version' in rendu) expect(rendu.version).toBe(version);
    expect(limites.length).toBeGreaterThanOrEqual(3);
    for (const { fr, en } of bilingues(CONTRATS_MOTEURS[id])) {
      expect(fr.trim(), en).not.toBe('');
      expect(en.trim(), fr).not.toBe('');
    }
    for (const { fr, en } of [affirme, couverture, ...limites]) expect(en).not.toBe(fr);
  });

  it('chaque publication citée est dans la liste des sources, mot pour mot', () => {
    const document = readFileSync('docs/science/formules-huit-moteurs.md', 'utf8').split('## Sources')[1] ?? '';
    const sources = document.replace(/_/g, '').replace(/\s+/g, ' ');
    for (const source of Object.values(SOURCES_MOTEURS)) expect(sources).toContain(source);
    const citees = new Set(IDS_MOTEURS.flatMap((id) => contrat(id).formules.map((f) => f.source)));
    expect(Object.keys(SOURCES_MOTEURS).filter((cle) => !citees.has(cle as never))).toEqual([]);
  });

  it('docs/science/fiches-huit-moteurs.md est à jour (npx vitest run sci04-contrat -u pour le refaire)', async () => {
    const options = await resolveConfig('docs/science/fiches-huit-moteurs.md');
    const attendu = await format(rendreFiches(), { ...options, parser: 'markdown' });
    await expect(attendu).toMatchFileSnapshot('../../docs/science/fiches-huit-moteurs.md');
  });
});
