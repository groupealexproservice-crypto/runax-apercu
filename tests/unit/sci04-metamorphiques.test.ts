/**
 * Relations que les huit moteurs doivent tenir quel que soit le journal : l'ordre des données ne compte pas, une copie non
 * plus, déplacer toutes les dates déplace seulement les dates, une donnée hors sujet ne change rien, une absence n'est pas
 * un zéro, et chaque règle va dans le sens qu'elle annonce. Aucun résultat attendu n'est demandé au code essayé : les
 * essais comparent deux lectures, ou calculent leur attente eux-mêmes. Journaux tirés au sort avec une graine fixe.
 */
import { describe, expect, it } from 'vitest';
import { rapprocherSorties } from '@/lib/domain/doublons';
import { compterSeancesManquees, proposerAdaptation } from '@/lib/intelligence/adaptatif';
import { assemblerAthleteNumerique } from '@/lib/intelligence/athlete-numerique';
import { seancesAutorisees } from '@/lib/intelligence/filtres';
import { assemblerIntelligence, type SortieIntelligence } from '@/lib/intelligence/moteur';
import { scorePerformance } from '@/lib/intelligence/performance-score';
import {
  predireCourseIntelligence,
  type EffortSource,
  type PredictionCourse,
  type TestCourse,
} from '@/lib/intelligence/prediction-course';
import { indiceRecuperation, type BilanIndex } from '@/lib/intelligence/recovery-index';

const TERRAINS = ['route', 'sentier', 'piste', 'tapis', 'mixte'] as const;
type Terrain = (typeof TERRAINS)[number] | null;

interface Donnees {
  aujourdhui: string;
  sorties: SortieIntelligence[];
  bilans: BilanIndex[];
  tests: TestCourse[];
  prevus: { date: string }[];
  cible: number;
  terrainVise?: Terrain;
}

const NOMS = [
  ...['Intelligence', 'Performance Score', 'Recovery Index', 'Adaptive Training'],
  ...['Digital Athlete', 'Race Predictor', 'Risk Monitor', 'Data Hub'],
] as const;
type Lectures = Record<string, unknown>;

/** Les huit lectures d'un même jour, chacune à part : un essai qui échoue nomme son moteur. */
function lire({ aujourdhui, sorties, bilans, tests, prevus, cible, terrainVise }: Donnees): Lectures {
  const faites = seancesAutorisees(sorties, aujourdhui).map((s) => s.date);
  const tout = assemblerIntelligence({
    ...{ aujourdhui, sorties, bilans, tests, accordRecuperation: true, distanceCibleM: cible, terrainVise },
    ...{ discipline: 'route', objectif: null, versionProfil: 1 },
    seancesManquees: compterSeancesManquees(prevus, faites, aujourdhui),
  });
  const { score, recuperation, adaptation, athlete, prediction, signaux, signauxNonCalcules, hub, ...propre } = tout;
  const lectures = [propre, score, recuperation, adaptation, athlete, prediction, { signaux, signauxNonCalcules }, hub];
  return Object.fromEntries(NOMS.map((nom, i) => [nom, lectures[i]]));
}

/** Suite de nombres entre 0 et 1, la même pour une même graine. */
function hasard(graine: number): () => number {
  let etat = graine * 7919 + 1;
  return () => {
    etat = (etat * 48271) % 2147483647;
    return etat / 2147483647;
  };
}

/** Jour déplacé, compté sur le calendrier sans passer par le code essayé. */
function jourDecale(jour: string, jours: number): string {
  const [annee = 0, mois = 0, quantieme = 0] = jour.split('-').map(Number);
  return new Date(Date.UTC(annee, mois - 1, quantieme + jours)).toISOString().slice(0, 10);
}
const JOUR = '2026-12-26';
const ilYA = (jours: number) => jourDecale(JOUR, -jours);

const course = (jours: number, champs: Partial<SortieIntelligence> = {}): SortieIntelligence => ({
  ...{ date: ilYA(jours), distanceM: 8000, dureeS: 2400, rpe: 5, deniveleM: null },
  ...{ doublonDe: null, sport: 'course', origine: 'saisie' },
  ...champs,
});

/** Un journal plausible : distances au mètre et durées à la seconde, comme la saisie et les imports les gardent. */
function tirer(graine: number): Donnees {
  const de = hasard(graine);
  const entre = (min: number, max: number) => min + Math.floor(de() * (max - min + 1));
  const complet = graine % 3 !== 0;
  const sol = hasard(graine + 900);
  const terrain = (): Terrain => [...TERRAINS, null][Math.floor(sol() * 6)] ?? null;
  const sorties: SortieIntelligence[] = [];
  for (let jours = 0; jours < 60; jours += 1) {
    if (graine % 5 !== 0 && de() < 0.5) continue;
    const distanceM = entre(1000, 25_000);
    const sortie = course(jours, {
      ...{ distanceM, dureeS: Math.round((distanceM / 1000) * entre(240, 420)) },
      ...{ rpe: complet || de() < 0.8 ? entre(1, 10) : null, deniveleM: de() < 0.5 ? null : entre(0, 300) },
      ...{ origine: de() < 0.5 ? 'saisie' : 'fichier', terrain: terrain() },
    });
    sorties.push(sortie);
    // La même boucle courue deux fois, dont le terrain n'est pas noté pareil.
    if (sol() < 0.3) sorties.push({ ...sortie, terrain: terrain() });
    // Deux boucles le même jour, au mètre et à la seconde près, dont une seule monte : la personne a dit « distinctes ».
    if (de() < 0.3) sorties.push({ ...sortie, deniveleM: sortie.deniveleM === null ? 120 : null });
  }
  const note = (max: number) => (complet || de() < 0.9 ? entre(1, max) : null);
  const jours = Array.from({ length: 12 }, (_, i) => i).filter(() => de() < 0.7);
  return {
    aujourdhui: JOUR,
    sorties,
    bilans: jours.map((j) => ({
      ...{ date: ilYA(j), fatigue: note(5), sommeilMin: de() < 0.95 ? entre(240, 600) : null },
      qualiteSommeil: note(5),
    })),
    tests:
      graine % 4 === 0
        ? [10, 40, 40].map((j, i) => {
            const distanceM = [5000, 3000, 10_000][i] ?? 5000;
            const dureeS = Math.round((distanceM / 1000) * entre(200, 300));
            return { protocole: `essai-${i}`, date: ilYA(j), distanceM, dureeS, valideHumain: true };
          })
        : [],
    prevus: Array.from({ length: entre(0, 6) }, () => ({ date: ilYA(entre(0, 20)) })),
    cible: entre(1500, 42_195),
    terrainVise: terrain(),
  };
}
const JOURNAUX = Array.from({ length: 60 }, (_, graine) => tirer(graine + 1));

function melanger<T>(liste: readonly T[], de: () => number): T[] {
  return liste
    .map((element) => ({ element, rang: de() }))
    .sort((a, b) => a.rang - b.rang)
    .map(({ element }) => element);
}

/** Compare, moteur par moteur, la lecture de chaque journal à celle du même journal transformé. */
function tenir(
  nom: string,
  transformer: (d: Donnees, i: number) => Donnees,
  attendre: (lecture: unknown, d: Donnees) => unknown = (lecture) => lecture,
) {
  JOURNAUX.forEach((d, i) => {
    expect(lire(transformer(d, i))[nom], `journal ${i + 1}`).toEqual(attendre(lire(d)[nom], d));
  });
}

describe('les journaux tirés au sort essaient vraiment les moteurs', () => {
  it('chaque moteur répond souvent, et s’abstient parfois', () => {
    const lectures = JOURNAUX.map((d) => {
      const { score, recuperation, prediction, adaptation, signaux } = assemblerIntelligence({
        ...{ aujourdhui: d.aujourdhui, sorties: d.sorties, bilans: d.bilans, tests: d.tests, distanceCibleM: d.cible },
        ...{ accordRecuperation: true, discipline: null, objectif: null, versionProfil: null, seancesManquees: 0 },
      });
      return [
        ...[score.valeur, recuperation.valeur, prediction.estimeS],
        ...[adaptation.code === 'indisponible' ? null : 1, signaux.length > 0 ? 1 : null],
      ];
    });
    const reponses = [0, 1, 2, 3, 4].map((rang) => lectures.filter((l) => l[rang] !== null).length);
    expect(Math.min(...reponses)).toBeGreaterThanOrEqual(30);
    expect(reponses[0]).toBeLessThan(JOURNAUX.length);
    expect(reponses[1]).toBeLessThan(JOURNAUX.length);
  });
});

describe.each(NOMS)('%s', (nom) => {
  it('l’ordre des sorties, des bilans, des tests et des séances prévues ne change rien', () => {
    tenir(nom, (d, i) => {
      const de = hasard(i + 100);
      return {
        ...d,
        ...{ sorties: melanger(d.sorties, de), bilans: melanger(d.bilans, de) },
        ...{ tests: melanger(d.tests, de), prevus: melanger(d.prevus, de) },
      };
    });
  });

  it('la même question deux fois donne la même réponse, sans toucher aux données', () => {
    const geler = <T>(valeur: T): T => {
      if (valeur !== null && typeof valeur === 'object') Object.values(valeur).forEach(geler);
      return Object.freeze(valeur);
    };
    tenir(nom, (d) => geler(structuredClone(d)));
  });

  it.each([
    ['le lendemain', '2026-12-27'],
    ['l’heure d’été, le 8 mars', '2026-03-12'],
    ['l’heure d’hiver, le 1er novembre', '2026-11-05'],
    ['le passage d’année', '2027-01-05'],
    ['un 29 février', '2028-03-06'],
  ])('déplacer toutes les dates ne déplace que les dates : %s', (_, arrivee) => {
    const ecart = Math.round((Date.parse(arrivee) - Date.parse(JOUR)) / 86_400_000);
    const deplacer = <T>(valeur: T): T =>
      JSON.parse(JSON.stringify(valeur).replace(/\d{4}-\d{2}-\d{2}/g, (jour) => jourDecale(jour, ecart)));
    JOURNAUX.forEach((d, i) => {
      const deplace = lire(deplacer(d))[nom];
      expect(JSON.parse(JSON.stringify(deplace)), `journal ${i + 1}`).toEqual(deplacer(lire(d)[nom]));
    });
  });

  it('ce qui est daté d’après aujourd’hui ne compte pas encore, une vieille séance prévue ne compte plus', () => {
    tenir(nom, (d) => ({
      ...d,
      sorties: [course(-1, { distanceM: 30_000, dureeS: 7000 }), ...d.sorties, course(-9, { origine: 'strava' })],
      bilans: [{ date: ilYA(-1), fatigue: 5, sommeilMin: 200, qualiteSommeil: 1 }, ...d.bilans],
      tests: [...d.tests, { protocole: 'demain', date: ilYA(-1), distanceM: 5000, dureeS: 1000, valideHumain: true }],
      prevus: [...d.prevus, { date: ilYA(-3) }, { date: ilYA(45) }],
    }));
  });

  it('une sortie Strava ne change que le nombre de sorties laissées de côté', () => {
    const strava = [0, 1, 2, 30].map((j) => course(j, { origine: 'strava', distanceM: 42_195, dureeS: 9000, rpe: 10 }));
    // Son propre compte, et le motif qui le dit, sont retirés des deux côtés ; tout le reste doit être égal.
    const sansCompte = (lecture: unknown) =>
      JSON.parse(
        JSON.stringify(lecture, (cle, valeur) => {
          if (cle === 'stravaExclues') return undefined;
          const codes = Array.isArray(valeur) ? valeur.map((v) => (typeof v === 'object' ? v?.code : v)) : [];
          return codes.includes('strava-exclu')
            ? valeur.filter((_: unknown, rang: number) => codes[rang] !== 'strava-exclu')
            : valeur;
        }),
      );
    JOURNAUX.forEach((d, i) => {
      const avec = lire({ ...d, sorties: [...strava, ...d.sorties] })[nom];
      expect(sansCompte(avec), `journal ${i + 1}`).toEqual(sansCompte(lire(d)[nom]));
    });
  });

  it('un zéro écrit là où rien n’est mesuré se lit comme une absence, jamais comme une mesure', () => {
    const vider = (valeur: 0 | null) => (d: Donnees, i: number) => {
      const de = hasard(i + 500);
      return {
        ...d,
        sorties: d.sorties.map((s) => (de() < 0.2 ? { ...s, rpe: valeur } : s)),
        bilans: d.bilans.map((b) => ({
          ...b,
          ...(de() < 0.3 ? { fatigue: valeur } : {}),
          ...(de() < 0.3 ? { sommeilMin: valeur, qualiteSommeil: valeur } : {}),
        })),
      };
    };
    JOURNAUX.forEach((d, i) => {
      expect(lire(vider(0)(d, i))[nom], `journal ${i + 1}`).toEqual(lire(vider(null)(d, i))[nom]);
    });
  });
});

describe('copies et autres activités', () => {
  const SANS_HUB = NOMS.filter((nom) => nom !== 'Data Hub' && nom !== 'Digital Athlete' && nom !== 'Intelligence');
  /** Le journal comme le serveur le garde : une montre et une saisie pour la même course, rapprochées par le domaine. */
  const enDouble = (d: Donnees): Donnees => {
    const gardees = d.sorties.map((s, i) => ({
      ...s,
      id: `a${i}`,
      creeLe: `${s.date}T10:00:00.000Z`,
      distincte: true,
    }));
    const copies = d.sorties.map((s, i) => ({ ...s, id: `b${i}`, creeLe: `${s.date}T20:00:00.000Z` }));
    return { ...d, sorties: rapprocherSorties([...copies, ...gardees]) };
  };

  it.each(SANS_HUB)('%s : la même course venue de deux sources ne compte qu’une fois', (nom) => {
    tenir(nom, enDouble);
  });

  it('Intelligence, Digital Athlete et Data Hub : mêmes nombres, les copies sont comptées à part', () => {
    JOURNAUX.forEach((d) => {
      const [seul, double] = [lire(d), lire(enDouble(d))] as Record<string, Record<string, unknown>>[];
      for (const cle of ['metres7', 'seances7', 'charge7', 'charge28', 'acwr', 'charge7Connues', 'charge7Inconnues']) {
        expect(double?.Intelligence?.[cle], cle).toBe(seul?.Intelligence?.[cle]);
      }
      for (const cle of ['seancesJournal', 'metresConnus', 'metres28', 'allureMedianeSKm', 'niveau']) {
        expect(double?.['Digital Athlete']?.[cle], cle).toBe(seul?.['Digital Athlete']?.[cle]);
      }
      for (const cle of ['seancesRetenues', 'metres', 'dureeS', 'premiere', 'derniere']) {
        expect(double?.['Data Hub']?.[cle], cle).toBe(seul?.['Data Hub']?.[cle]);
      }
      expect(double?.['Data Hub']).toMatchObject({ doublons: d.sorties.length, seances: 2 * d.sorties.length });
    });
  });

  const marche = course(0, { sport: 'marche', distanceM: 30_000, dureeS: 18_000, rpe: 10 });
  const velo = course(1, { sport: 'velo', distanceM: 90_000, dureeS: 10_800, rpe: 9, origine: 'fichier' });
  it.each(NOMS.filter((nom) => nom !== 'Data Hub'))('%s : la marche et le vélo ne changent rien', (nom) => {
    tenir(nom, (d) => ({ ...d, sorties: [marche, ...d.sorties, velo] }));
  });

  it('Data Hub : la marche et le vélo s’ajoutent, une fois chacun', () => {
    JOURNAUX.forEach((d) => {
      const [seul, plus] = [d, { ...d, sorties: [marche, ...d.sorties, velo] }].map(
        (donnees) => lire(donnees)['Data Hub'] as { seances: number; metres: number; dureeS: number },
      );
      expect(plus?.seances).toBe((seul?.seances ?? 0) + 2);
      expect(plus?.metres).toBe((seul?.metres ?? 0) + 120_000);
      expect(plus?.dureeS).toBe((seul?.dureeS ?? 0) + 28_800);
    });
  });
});

describe('le terrain : une raison de moindre confiance, jamais une correction', () => {
  const estimer = (d: Donnees, effort: Terrain, vise: Terrain) => {
    const sorties = d.sorties.map((s) => ({ ...s, terrain: effort }));
    return lire({ ...d, sorties, terrainVise: vise })['Race Predictor'] as PredictionCourse;
  };

  it('quels que soient les deux terrains, le temps et la fourchette restent les mêmes', () => {
    JOURNAUX.forEach((d, i) => {
      const { estimeS, basS, hautS, marge } = estimer(d, null, null);
      for (const effort of TERRAINS) {
        for (const vise of TERRAINS) {
          const lu = estimer(d, effort, vise);
          expect(lu, `journal ${i + 1}, ${effort}, ${vise}`).toMatchObject({ estimeS, basS, hautS, marge });
        }
      }
    });
  });

  it('deux terrains connus et différents baissent la confiance ; le même, ou un inconnu, ne change rien', () => {
    let comparees = 0;
    for (const d of JOURNAUX.filter(({ tests }) => tests.length === 0)) {
      const { estimeS, confiance, facteurs } = estimer(d, null, null);
      if (estimeS === null) continue;
      comparees += 1;
      for (const [effort, vise] of [
        ['route', 'route'],
        ['tapis', 'tapis'],
        ['route', null],
        [null, 'sentier'],
      ] as const) {
        expect(estimer(d, effort, vise)).toMatchObject({ confiance, facteurs });
      }
      for (const [effort, vise] of [
        ['route', 'sentier'],
        ['sentier', 'route'],
        ['tapis', 'piste'],
      ] as const) {
        const autre = estimer(d, effort, vise);
        expect(autre.confiance).toBe('moyenne');
        expect(autre.facteurs.filter((code) => !facteurs.includes(code))).toEqual(['terrain-different']);
      }
    }
    expect(comparees).toBeGreaterThanOrEqual(30);
  });

  it('un test validé n’a pas de terrain noté : aucun n’est comparé', () => {
    const avecTests = JOURNAUX.filter(({ tests }) => tests.length > 0);
    expect(avecTests.length).toBeGreaterThanOrEqual(10);
    for (const d of avecTests) {
      const lu = estimer(d, 'route', 'sentier');
      expect([lu.source, lu.effort?.terrain, lu.facteurs.includes('terrain-different')]).toEqual([
        ...['test-valide', undefined, false],
      ]);
    }
  });
});

describe('une absence n’est pas un zéro', () => {
  const quotidien = Array.from({ length: 28 }, (_, i) => course(i, { rpe: 3 + (i % 3) }));
  const donnees = (champs: Partial<Donnees>): Donnees => ({
    ...{ aujourdhui: JOUR, sorties: quotidien, bilans: [], tests: [], prevus: [], cible: 10_000 },
    ...champs,
  });
  const propre = (d: Donnees) => lire(d).Intelligence as { charge7: number | null; acwr: number | null };

  it('un jour sans course notée n’est pas un jour de charge nulle', () => {
    expect(propre(donnees({})).acwr).toBeCloseTo(1, 1);
    expect(propre(donnees({ sorties: quotidien.filter((_, i) => i !== 5) })).acwr).toBeNull();
  });

  it('aucun effort noté : la charge est inconnue ; le plus petit effort noté : elle est mesurée', () => {
    expect(propre(donnees({ sorties: quotidien.map((s) => ({ ...s, rpe: null })) })).charge7).toBeNull();
    // Sept courses de 40 minutes à 1 d'effort : 7 × 40.
    expect(propre(donnees({ sorties: quotidien.map((s) => ({ ...s, rpe: 1 })) })).charge7).toBe(280);
  });

  it('zéro séance manquée et un nombre inconnu ne se confondent pas ; zéro jour sans course non plus', () => {
    const base = { ...{ chargeRecente: 100, chargePrecedente: 100, fatigueDeclaree: 2 } };
    const code = (joursSansSeance: number | null, seancesManquees: number | null) =>
      proposerAdaptation({ ...base, joursSansSeance, seancesManquees }).code;
    expect([code(0, 0), code(null, 0), code(0, null)]).toEqual(['aucune', 'indisponible', 'indisponible']);
  });
});

/** Vrai si la suite ne redescend jamais. */
const monte = (suite: readonly number[]) => suite.every((valeur, i) => i === 0 || valeur >= (suite[i - 1] ?? 0));
const descend = (suite: readonly number[]) => monte([...suite].reverse());
const de0A = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);

describe('chaque règle va dans le sens qu’elle annonce', () => {
  it('Performance Score : plus de courses, plus de distance récente, jamais une composante plus basse', () => {
    const composantes = (sorties: SortieIntelligence[]) => scorePerformance(sorties, JOUR).composantes;
    const socle = [course(2), course(20), course(24)];
    const regularite = de0A(25).map((n) => composantes([...socle, ...de0A(n).map((j) => course(j % 27))]).regularite);
    expect(monte(regularite.map((v) => v ?? NaN))).toBe(true);
    expect(regularite.at(-1)).toBe(1);
    const parDistance = de0A(30).map((n) => composantes([...socle, course(1, { distanceM: 1000 + 1000 * n })]));
    for (const cle of ['progression', 'performance', 'endurance'] as const) {
      expect(monte(parDistance.map((c) => c[cle] ?? NaN)), cle).toBe(true);
    }
    // Plus de distance avant, ou plus d'effort maintenant : la progression, puis la tolérance ne montent pas.
    const avant = de0A(30).map((n) => composantes([...socle, course(22, { distanceM: 1000 + 1000 * n })]).progression);
    expect(descend(avant.map((v) => v ?? NaN))).toBe(true);
    const effort = de0A(9).map(
      (n) => composantes([course(2, { rpe: 1 + n }), course(20, { rpe: 2 }), course(24, { rpe: 1 })]).tolerance,
    );
    expect(descend(effort.map((v) => v ?? NaN))).toBe(true);
    expect([effort[0], effort.at(-1)]).toEqual([1, 0.3]);
  });

  it('Recovery Index : plus de fatigue ou de charge ne monte jamais l’indice, plus de sommeil ne le baisse jamais', () => {
    const indice = (dernier: Partial<BilanIndex>, avant: readonly BilanIndex[], chargeRecente = 100) =>
      indiceRecuperation({
        ...{ accord: true, aujourdhui: JOUR, chargeRecente, chargePrecedente: 100 },
        bilans: [{ date: JOUR, fatigue: 3, sommeilMin: 420, qualiteSommeil: 3, ...dernier }, ...avant],
      }).valeur ?? NaN;
    for (const { bilans } of JOURNAUX) {
      const avant = bilans.filter((b) => b.date < JOUR);
      expect(descend([1, 2, 3, 4, 5].map((fatigue) => indice({ fatigue }, avant)))).toBe(true);
      expect(monte([1, 2, 3, 4, 5].map((qualiteSommeil) => indice({ qualiteSommeil }, avant)))).toBe(true);
      expect(monte(de0A(48).map((n) => indice({ sommeilMin: 180 + 10 * n }, avant)))).toBe(true);
      expect(descend(de0A(20).map((n) => indice({}, avant, 50 + 10 * n)))).toBe(true);
    }
  });

  it('Adaptive Training : une règle qui joue continue de jouer quand sa mesure augmente', () => {
    const calme = {
      joursSansSeance: 0,
      fatigueDeclaree: 1,
      chargeRecente: 100,
      chargePrecedente: 100,
      seancesManquees: 0,
    };
    const codes = (champ: keyof typeof calme, valeurs: readonly number[]) =>
      valeurs.map((valeur) => proposerAdaptation({ ...calme, [champ]: valeur }).code);
    const bascule = (suite: readonly string[], code: string) => {
      const rang = suite.indexOf(code);
      expect(rang, code).toBeGreaterThan(0);
      expect(new Set(suite.slice(0, rang))).toEqual(new Set(['aucune']));
      expect(new Set(suite.slice(rang))).toEqual(new Set([code]));
    };
    bascule(codes('joursSansSeance', de0A(40)), 'reprendre');
    bascule(codes('fatigueDeclaree', [1, 2, 3, 4, 5]), 'recuperer');
    bascule(
      codes(
        'chargeRecente',
        de0A(60).map((n) => 5 * n),
      ),
      'alleger',
    );
    bascule(codes('seancesManquees', de0A(14)), 'alleger');
  });

  it('Digital Athlete : plus loin ne baisse jamais le niveau, plus lentement ne le monte jamais', () => {
    const rangs = ['indetermine', 'debutant', 'regulier', 'avance'];
    const niveau = (distanceM: number, allureSKm: number) =>
      rangs.indexOf(
        assemblerAthleteNumerique({
          ...{ aujourdhui: JOUR, discipline: null, objectif: null, versionProfil: null, tests: [] },
          seances: [1, 5, 9, 13, 17].map((j) => course(j, { distanceM, dureeS: (distanceM / 1000) * allureSKm })),
        }).niveau,
      );
    const parDistance = de0A(20).map((n) => niveau(1000 + 1000 * n, 260));
    expect(monte(parDistance)).toBe(true);
    expect(new Set(parDistance)).toEqual(new Set([1, 2, 3]));
    expect(descend(de0A(30).map((n) => niveau(14_000, 200 + 10 * n)))).toBe(true);
  });

  it('Risk Monitor : un signal allumé le reste quand sa mesure augmente', () => {
    const socle = Array.from({ length: 35 }, (_, i) => course(i, { rpe: 3 + (i % 2) }));
    const codes = (sorties: SortieIntelligence[], bilans: BilanIndex[] = []) => {
      const risque = lire({ aujourdhui: JOUR, sorties, bilans, tests: [], prevus: [], cible: 5000 })['Risk Monitor'];
      return (risque as { signaux: { code: string }[] }).signaux.map((s) => s.code);
    };
    const suites: Record<string, string[][]> = {
      'charge-hausse': [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((rpe) =>
        codes(socle.map((s, i) => (i < 7 ? { ...s, rpe } : s))),
      ),
      'acwr-eleve': de0A(20).map((n) => codes(socle.map((s, i) => (i < 7 ? { ...s, dureeS: 1200 + 600 * n } : s)))),
      'rpe-eleve': de0A(7).map((n) => codes(socle.map((s, i) => (i < n ? { ...s, rpe: 9 } : s)))),
      'allure-ralentie': de0A(20).map((n) => codes(socle.map((s, i) => (i < 7 ? { ...s, dureeS: 2000 + 60 * n } : s)))),
      'reprise-apres-interruption': de0A(20).map((n) => codes(socle.slice(n))),
      'fatigue-declaree': [1, 2, 3, 4, 5].map((fatigue) =>
        codes(socle, [{ date: JOUR, fatigue, sommeilMin: 400, qualiteSommeil: 3 }]),
      ),
    };
    for (const [code, suite] of Object.entries(suites)) {
      const presence = suite.map((lus) => Number(lus.includes(code)));
      expect([presence[0], presence.at(-1)], code).toEqual([0, 1]);
      expect(monte(presence), code).toBe(true);
    }
  });

  it('Data Hub et Intelligence : une sortie de plus ne baisse aucun total', () => {
    JOURNAUX.forEach((d) => {
      const [avant, apres] = [d, { ...d, sorties: [...d.sorties, course(3)] }].map(lire) as Record<string, never>[];
      const { metres, dureeS } = avant?.['Data Hub'] as unknown as { metres: number; dureeS: number };
      expect(apres?.['Data Hub']).toMatchObject({ metres: metres + 8000, dureeS: dureeS + 2400 });
      const { metres7, charge7 } = avant?.Intelligence as unknown as { metres7: number; charge7: number | null };
      // 40 minutes à 5 d'effort : 200 points.
      expect(apres?.Intelligence).toMatchObject({ metres7: metres7 + 8000, charge7: (charge7 ?? 0) + 200 });
    });
  });
});

describe('Race Predictor : la relation de Riegel', () => {
  const effort = (distanceM: number, dureeS: number, jours = 5): EffortSource => ({
    distanceM,
    dureeS,
    date: ilYA(jours),
  });
  const estimer = (e: EffortSource, cible: number) => predireCourseIntelligence(e, cible, JOUR, { joursSansSeance: 1 });
  const temps = (e: EffortSource, cible: number) => estimer(e, cible).estimeS ?? NaN;
  const EFFORTS = [effort(1500, 330), effort(5000, 1440), effort(10_000, 3300), effort(21_097, 6300)];
  const CIBLES = [1500, 3000, 5000, 10_000, 15_000, 21_097, 42_195];

  it('T2 = T1 × (D2 ÷ D1)^1,06, arrondi à la seconde', () => {
    // 5 km en 24:00, puis 10 km : 1 440 × 2^1,06 = 3 002,3.
    expect(temps(effort(5000, 1440), 10_000)).toBe(3002);
    for (const e of EFFORTS) {
      for (const cible of CIBLES) {
        const attendu = e.dureeS * Math.exp(1.06 * (Math.log(cible) - Math.log(e.distanceM)));
        expect(Math.abs(temps(e, cible) - attendu)).toBeLessThanOrEqual(0.5 + 1e-6);
      }
    }
  });

  it('même distance, même temps ; aller et retour, le temps de départ', () => {
    for (const e of EFFORTS) {
      expect(temps(e, e.distanceM)).toBe(e.dureeS);
      for (const cible of CIBLES) {
        const retour = temps(effort(cible, temps(e, cible)), e.distanceM);
        // L'arrondi à la seconde se transporte avec le rapport des distances.
        expect(Math.abs(retour - e.dureeS)).toBeLessThanOrEqual(1 + 0.5 * (e.distanceM / cible) ** 1.06);
      }
    }
  });

  it('changer d’échelle : le temps suit le temps, et rien ne bouge si les deux distances grandissent ensemble', () => {
    for (const e of EFFORTS.slice(1)) {
      for (const cible of CIBLES) {
        // Dix pour cent de temps en plus à l'effort, dix pour cent de plus à l'arrivée.
        const ralenti = temps({ ...e, dureeS: e.dureeS * 1.1 }, cible);
        expect(Math.abs(ralenti - 1.1 * temps(e, cible))).toBeLessThanOrEqual(1.05);
        expect(temps({ ...e, distanceM: 1.2 * e.distanceM }, 1.2 * cible)).toBe(temps(e, cible));
      }
    }
  });

  it('plus loin ou plus lent, un temps plus long ; un effort plus ancien, jamais une fourchette plus étroite', () => {
    for (const e of EFFORTS) {
      expect(monte(CIBLES.map((cible) => temps(e, cible)))).toBe(true);
      expect(monte(de0A(10).map((n) => temps({ ...e, dureeS: e.dureeS + 20 * n }, 10_000)))).toBe(true);
      const parAge = de0A(200).map((jours) => estimer({ ...e, date: ilYA(jours) }, 10_000));
      expect(monte(parAge.map((p) => p.marge ?? NaN))).toBe(true);
      expect(descend(parAge.map((p) => Number(p.confiance === 'elevee')))).toBe(true);
      expect(new Set(parAge.map((p) => p.estimeS)).size).toBe(1);
      for (const p of parAge) expect(monte([p.basS ?? NaN, p.estimeS ?? NaN, p.hautS ?? NaN])).toBe(true);
    }
  });

  it('une course de plus au journal ne rallonge jamais l’estimation', () => {
    JOURNAUX.filter((d) => d.tests.length === 0).forEach((d, i) => {
      const de = hasard(i + 900);
      const [avant, apres] = [
        d,
        { ...d, sorties: [...d.sorties, course(4, { dureeS: Math.round(1700 + 900 * de()) })] },
      ];
      const [t1, t2] = [avant, apres].map((x) => (lire(x)['Race Predictor'] as { estimeS: number }).estimeS);
      expect(t2).toBeLessThanOrEqual(t1 ?? NaN);
    });
  });
});
