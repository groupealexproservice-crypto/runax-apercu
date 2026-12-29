/**
 * Références indépendantes de cinq moteurs : récupération, adaptation, risque, athlète numérique et hub. Chaque attente est
 * calculée à la main à côté du cas, ou par une seconde écriture de la règle publiée dans
 * docs/science/formules-huit-moteurs.md. Aucune attente n'appelle le calcul du moteur. Journaux et bilans fictifs.
 *
 * Ces tests prouvent que le code applique la règle écrite. Ils ne prouvent pas que la règle est juste pour une personne :
 * ce n'est pas une validation scientifique.
 *
 * Sources des formules publiées, citées d'après les documents du projet. Ces articles n'ont pas été lus en entier :
 * - charge = effort ressenti × minutes : Foster et coll., J Strength Cond Res, 2001 ;
 * - monotonie = moyenne / écart type des charges de la semaine : Foster, Med Sci Sports Exerc, 1998 ;
 * - rapport de la semaine à la semaine moyenne de 28 jours : Gabbett, Br J Sports Med, 2016.
 * Tout le reste (points, seuils, bornes de niveau) est un choix du projet, écrit dans le document cité.
 */
import { describe, expect, it } from 'vitest';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { compterSeancesManquees, proposerAdaptation } from '@/lib/intelligence/adaptatif';
import { assemblerAthleteNumerique, type SeanceAthlete } from '@/lib/intelligence/athlete-numerique';
import { lireHub, type SortieHub } from '@/lib/intelligence/hub';
import { mesurerRisque, type SeanceRisque } from '@/lib/intelligence/mesures-risque';
import { indiceRecuperation, type BilanIndex } from '@/lib/intelligence/recovery-index';
import { signauxPrudents, type CodeSignal, type EntreeSignaux } from '@/lib/intelligence/risque';

const JOUR = '2026-12-26';
const ilYA = (jours: number) => ajouterJoursIso(JOUR, -jours);
const somme = (nombres: readonly number[]) => nombres.reduce((total, nombre) => total + nombre, 0);

describe('Recovery Index : règle du § 5, écrite une seconde fois', () => {
  interface Jour {
    fatigue: number;
    sommeilMin: number;
    qualiteSommeil: number;
  }
  const lire = (dernier: Jour, avant: readonly Partial<Jour>[], charges: readonly [number | null, number | null]) => {
    const bilans: BilanIndex[] = [
      { date: JOUR, ...dernier },
      ...avant.map((bilan, i) => ({
        ...{ date: ilYA(i + 1), fatigue: null, sommeilMin: null, qualiteSommeil: null },
        ...bilan,
      })),
    ];
    const [chargeRecente, chargePrecedente] = charges;
    return indiceRecuperation({ accord: true, bilans, aujourdhui: JOUR, chargeRecente, chargePrecedente });
  };
  const SANS_CHARGE = [null, null] as const;

  it.each<[string, Jour, readonly Jour[], readonly [number | null, number | null], number]>([
    // Aucun bilan d'avant : fatigue 2, + 8 ; 7 h 30, + 10 ; qualité 4, + 4. 50 + 22 = 72, le plus haut possible.
    ['premier bilan, bon', { fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 }, [], SANS_CHARGE, 72],
    // Aucun bilan d'avant : fatigue 4, − 12 ; 6 h, rien ; qualité 3, rien. 50 − 12 = 38.
    ['premier bilan, fatigué', { fatigue: 4, sommeilMin: 360, qualiteSommeil: 3 }, [], SANS_CHARGE, 38],
    // Moyennes d'avant : fatigue 2,5 et 435 minutes. Fatigue 3 : pas plus de 3,0, donc + 8. 405 min : 30 de moins
    // seulement, et moins de 7 h, donc rien. Qualité 2, − 8. Charge 131 contre 100, − 10. 50 + 8 − 8 − 10 = 40.
    [
      'juste aux seuils',
      { fatigue: 3, sommeilMin: 405, qualiteSommeil: 2 },
      [
        { fatigue: 2, sommeilMin: 420, qualiteSommeil: 3 },
        { fatigue: 3, sommeilMin: 450, qualiteSommeil: 3 },
      ],
      [131, 100],
      40,
    ],
    // Moyennes d'avant : 2 et 480. Fatigue 5, − 15 ; 300 minutes, − 12 ; qualité 1, − 8 ; charge doublée, − 10. 5, le
    // plus bas possible.
    [
      'tout baisse',
      { fatigue: 5, sommeilMin: 300, qualiteSommeil: 1 },
      [
        { fatigue: 2, sommeilMin: 480, qualiteSommeil: 4 },
        { fatigue: 2, sommeilMin: 480, qualiteSommeil: 4 },
      ],
      [200, 100],
      5,
    ],
  ])('%s : %#', (_, dernier, avant, charges, attendu) => {
    expect(lire(dernier, avant, charges).valeur).toBe(attendu);
  });

  it('2 700 situations : les points du tableau, toujours entre 5 et 72', () => {
    /** Tableau du § 5, ligne par ligne. Fatigue et sommeil moyens des jours d'avant, ou rien. */
    const reference = (b: Jour, avant: Jour | null, hausse: boolean) =>
      somme([
        50,
        avant !== null && b.fatigue - avant.fatigue > 0.5 ? -15 : b.fatigue >= 4 ? -12 : 8,
        avant !== null && avant.sommeilMin - b.sommeilMin > 30 ? -12 : b.sommeilMin >= 7 * 60 ? 10 : 0,
        { 1: -8, 2: -8, 3: 0, 4: 4, 5: 4 }[b.qualiteSommeil] ?? Number.NaN,
        hausse ? -10 : 0,
      ]);
    const vues = new Set<number>();
    let situations = 0;
    for (const fatigue of [1, 2, 3, 4, 5])
      for (const sommeilMin of [300, 389, 390, 419, 420, 540])
        for (const qualiteSommeil of [1, 2, 3, 4, 5])
          for (const moyenne of [null, { fatigue: 2.5, sommeilMin: 420 }, { fatigue: 4, sommeilMin: 450 }])
            for (const [recente, avant] of [
              ...[SANS_CHARGE, [100, 100], [130, 100], [131, 100]],
              ...([
                [100, 0],
                [null, 100],
              ] as const),
            ] as (readonly [number | null, number | null])[]) {
              const jour = { fatigue, sommeilMin, qualiteSommeil };
              // Deux jours d'avant qui encadrent la moyenne voulue.
              const jours = moyenne
                ? [-0.5, 0.5].map((e) => ({
                    ...jour,
                    fatigue: moyenne.fatigue + e,
                    sommeilMin: moyenne.sommeilMin + 40 * e,
                  }))
                : [];
              const attendu = reference(jour, moyenne && { ...jour, ...moyenne }, recente === 131);
              const { valeur } = lire(jour, jours, [recente, avant]);
              expect(valeur, JSON.stringify({ jour, moyenne, recente, avant })).toBe(attendu);
              vues.add(attendu);
              situations += 1;
            }
    expect(situations).toBe(5 * 6 * 5 * 3 * 6);
    expect([Math.min(...vues), Math.max(...vues)]).toEqual([5, 72]);
  });

  it('confiance : la moins remplie des deux références décide, et « élevée » demande les deux charges', () => {
    const jour = { fatigue: 3, sommeilMin: 430, qualiteSommeil: 3 };
    for (let fatigues = 0; fatigues <= 6; fatigues += 1)
      for (let sommeils = 0; sommeils <= 6; sommeils += 1)
        for (const charges of [SANS_CHARGE, [100, 100], [100, null]] as (readonly [number | null, number | null])[]) {
          const avant = Array.from({ length: 6 }, (_, i) => ({
            ...(i < fatigues ? { fatigue: 3 } : {}),
            ...(i < sommeils ? { sommeilMin: 430 } : {}),
          }));
          const moins = fatigues < sommeils ? fatigues : sommeils;
          const connues = charges[0] !== null && charges[1] !== null;
          const attendue = moins < 2 ? 'insuffisante' : moins >= 5 && connues ? 'elevee' : 'moyenne';
          expect(lire(jour, avant, charges).confiance, `${fatigues} ${sommeils} ${charges}`).toBe(attendue);
        }
  });
});

describe('Adaptive Training : première règle vraie du § 7', () => {
  it('1 500 situations : la première règle vraie décide, et une donnée inconnue empêche de conclure', () => {
    let situations = 0;
    for (const jours of [null, 0, 9, 10, 45])
      for (const fatigue of [null, 1, 3, 4, 5])
        for (const [recente, avant] of [
          ...([
            [null, null],
            [null, 100],
            [100, null],
          ] as const),
          ...([
            [0, 0],
            [100, 0],
            [100, 100],
            [130, 100],
            [131, 100],
          ] as const),
          ...([
            [50, 100],
            [400, 100],
            [1.31, 1],
            [260, 200],
          ] as const),
        ])
          for (const manquees of [null, 0, 1, 2, 6]) {
            /** Les règles dans l'ordre du document, puis les deux abstentions. */
            const regles: [string, boolean][] = [
              ['reprendre', jours !== null && jours >= 10],
              ['recuperer', fatigue === 4 || fatigue === 5],
              ['alleger', recente !== null && avant !== null && avant > 0 && recente / avant > 1.3],
              ['alleger', manquees !== null && manquees >= 2],
              ['indisponible', jours === null || manquees === null || recente === null || avant === null],
              ['aucune', true],
            ];
            const lu = proposerAdaptation({
              ...{ joursSansSeance: jours, fatigueDeclaree: fatigue, seancesManquees: manquees },
              ...{ chargeRecente: recente, chargePrecedente: avant },
            });
            const cas = JSON.stringify({ jours, fatigue, recente, avant, manquees });
            expect(lu.code, cas).toBe(regles.find(([, vraie]) => vraie)?.[0]);
            // Une proposition reste une proposition : rien n'est appliqué, quel que soit le cas.
            expect([lu.appliquee, lu.reversible, lu.diagnostic], cas).toEqual([false, true, false]);
            situations += 1;
          }
    expect(situations).toBe(5 * 5 * 12 * 5);
  });

  it('séances manquées : du 13 au 25 décembre, une fois chacune, sauf un jour déjà couru', () => {
    // Le 26 décembre, quatorze jours finissent le 12 exclu ; la séance du jour même peut encore être faite.
    const prevus = Array.from({ length: 31 }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}` }));
    const comptes = prevus.filter((prevu) => compterSeancesManquees([prevu], [], JOUR) === 1).map((p) => p.date);
    expect(comptes).toEqual(Array.from({ length: 13 }, (_, i) => `2026-12-${13 + i}`));
    // 13 jours comptés, moins le 15 et le 20, courus.
    expect(compterSeancesManquees(prevus, ['2026-12-15', '2026-12-20', '2026-12-01'], JOUR)).toBe(11);
  });
});

describe('Risk Monitor : mesures publiées et seuils du § 6', () => {
  /** Une course par jour, 6:00 par km : `effort` × `minutes` donne la charge de Foster (2001). */
  const course = (jours: number, minutes: number, effort: number | null): SeanceRisque => ({
    ...{ date: ilYA(jours), rpe: effort, dureeS: minutes * 60, distanceM: (minutes * 1000) / 6 },
  });
  /** Charges de la semaine : 120, 180, 240, 300, 360, 420 et 480. */
  const SEMAINE: [number, number][] = [
    ...([
      [30, 4],
      [45, 4],
      [60, 4],
      [60, 5],
    ] as [number, number][]),
    ...([
      [60, 6],
      [60, 7],
      [60, 8],
    ] as [number, number][]),
  ];
  const semaine = SEMAINE.map(([minutes, effort], jours) => course(jours, minutes, effort));
  /** Vingt et un jours d'avant à 30 × 5 = 150. */
  const troisSemaines = Array.from({ length: 21 }, (_, i) => course(7 + i, 30, 5));

  it('monotonie de Foster (1998) : 300 de moyenne, 120 d’écart type, 2,5', () => {
    // Écarts à 300 : − 180, − 120, − 60, 0, 60, 120, 180. Carrés : 100 800 ; divisés par 7 : 14 400, dont la racine est 120.
    expect(mesurerRisque(semaine, JOUR).monotonie).toBeCloseTo(300 / 120, 10);
    // Un jour sans course notée n'est pas un repos prouvé : pas de monotonie.
    expect(mesurerRisque(semaine.slice(1), JOUR).monotonie).toBeNull();
    expect(mesurerRisque([course(0, 30, null), ...semaine.slice(1)], JOUR).monotonie).toBeNull();
  });

  it('rapport de Gabbett (2016) : 2 100 sur une semaine moyenne de 1 312,5, soit 1,6', () => {
    // 28 jours : 2 100 + 21 × 150 = 5 250 ; par semaine : 1 312,5. Semaine d'avant : 7 × 150 = 1 050, donc le double.
    const mesures = mesurerRisque([...semaine, ...troisSemaines], JOUR);
    expect(mesures.acwr).toBeCloseTo(1.6, 10);
    expect(mesures).toMatchObject({
      chargeRecente: 2100,
      chargePrecedente: 1050,
      joursJournal: 28,
      joursSansSeance: 0,
    });
    // Une seule séance à 8 ou plus. Même allure partout.
    expect(mesures).toMatchObject({ seancesRpeEleve: 1, allureRalentie: false });
    const codes = signauxPrudents({ ...mesures, fatigueDeclaree: null }).map((signal) => signal.code);
    expect(codes).toEqual(['charge-hausse', 'acwr-eleve', 'monotonie-elevee']);
    // Vingt-sept jours de journal : ni rapport, ni assurance.
    expect(mesurerRisque([...semaine, ...troisSemaines.slice(0, -1)], JOUR)).toMatchObject({
      acwr: null,
      joursJournal: 27,
    });
  });

  it('allure : médianes de 6:00 puis 6:30, au-dessus de 6:28,8 ; deux courses de chaque côté au moins', () => {
    const a = (jours: number, secondesParKm: number) => ({
      ...course(jours, 60, 4),
      distanceM: 3_600_000 / secondesParKm,
    });
    // 360 × 1,08 = 388,8 secondes par km.
    const avant = [a(8, 350), a(15, 360), a(27, 600)];
    expect(mesurerRisque([a(1, 380), a(6, 400), ...avant], JOUR).allureRalentie).toBe(true);
    expect(mesurerRisque([a(1, 380), a(6, 396), ...avant], JOUR).allureRalentie).toBe(false);
    expect(mesurerRisque([a(1, 500), ...avant], JOUR).allureRalentie).toBeNull();
    expect(mesurerRisque([a(1, 500), a(6, 500), a(8, 350), a(28, 360)], JOUR).allureRalentie).toBeNull();
  });

  it('huit signaux indépendants : 256 combinaisons, chacun ne dépend que de sa mesure', () => {
    /** Juste sous le seuil, puis juste à partir de lui. */
    const SEUILS: [CodeSignal, Partial<EntreeSignaux>, Partial<EntreeSignaux>][] = [
      ['historique-court', { joursJournal: 28 }, { joursJournal: 27 }],
      ['charge-hausse', { chargeRecente: 130 }, { chargeRecente: 131 }],
      ['rpe-eleve', { seancesRpeEleve: 1 }, { seancesRpeEleve: 2 }],
      ['fatigue-declaree', { fatigueDeclaree: 3 }, { fatigueDeclaree: 4 }],
      ['acwr-eleve', { acwr: 1.5 }, { acwr: 1.51 }],
      ['reprise-apres-interruption', { joursSansSeance: 9 }, { joursSansSeance: 10 }],
      ['monotonie-elevee', { monotonie: 1.99 }, { monotonie: 2 }],
      ['allure-ralentie', { allureRalentie: false }, { allureRalentie: true }],
    ];
    for (let masque = 0; masque < 2 ** SEUILS.length; masque += 1) {
      const actif = (rang: number) => Math.floor(masque / 2 ** rang) % 2 === 1;
      const entree = Object.assign(
        { chargePrecedente: 100 },
        ...SEUILS.map(([, dessous, atteint], rang) => (actif(rang) ? atteint : dessous)),
      ) as EntreeSignaux;
      const attendus = SEUILS.filter((_, rang) => actif(rang)).map(([code]) => code);
      expect(signauxPrudents(entree).map((signal) => signal.code)).toEqual(attendus);
    }
  });
});

describe('Digital Athlete : sommes, médiane et niveau du § 2', () => {
  const course = (jours: number, km: number, secondesParKm: number, champs: Partial<SeanceAthlete> = {}) => ({
    ...{ date: ilYA(jours), distanceM: km * 1000, dureeS: km * secondesParKm },
    ...{ doublonDe: null, sport: 'course', origine: 'saisie', ...champs },
  });
  const lire = (seances: readonly SeanceAthlete[]) =>
    assemblerAthleteNumerique({
      ...{ aujourdhui: JOUR, discipline: null, objectif: null, versionProfil: null, tests: [], seances },
    });

  it('volumes sur 7 et 28 jours, bornes comprises, et médiane d’un nombre pair puis impair d’allures', () => {
    const journal = [
      course(0, 5, 300),
      course(6, 7, 320),
      course(7, 11, 340),
      course(27, 13, 400),
      course(28, 17, 200),
    ];
    // 7 jours : les jours 0 et 6, 5 + 7 = 12 km. 28 jours : + 11 + 13 = 36 km. Tout le journal : + 17 = 53 km.
    // Allures des 28 jours : 300, 320, 340, 400 ; médiane (320 + 340) / 2 = 330.
    expect(lire(journal)).toMatchObject({ metres7: 12_000, metres28: 36_000, metresConnus: 53_000, seancesJournal: 5 });
    expect(lire(journal)).toMatchObject({ allureMedianeSKm: 330, niveau: 'regulier' });
    // Une cinquième allure, 350 : la médiane est la troisième, 340.
    expect(lire([...journal, course(3, 2, 350)])).toMatchObject({ allureMedianeSKm: 340, metres7: 14_000 });
  });

  it('une marche, un doublon, une sortie Strava et une sortie de demain ne changent ni somme ni allure', () => {
    const journal = [course(1, 8, 300), course(9, 8, 330), course(16, 8, 360)];
    const autres = [
      course(2, 6, 700, { sport: 'marche' }),
      course(1, 8, 200, { doublonDe: 'autre' }),
      course(3, 30, 200, { origine: 'strava' }),
      course(-1, 30, 200),
    ];
    const [seul, melange] = [lire(journal), lire([...autres, ...journal])];
    expect(seul).toMatchObject({ metres28: 24_000, allureMedianeSKm: 330, stravaExclues: 0 });
    expect({ ...melange, stravaExclues: 0, facteurs: [], explications: [] }).toEqual({
      ...seul,
      ...{ stravaExclues: 0, facteurs: [], explications: [] },
    });
    expect(melange).toMatchObject({
      stravaExclues: 1,
      facteurs: ['niveau-regulier', 'strava-exclu', 'doublon-ignore'],
    });
  });

  it('niveau : 3 séances, 20 km, 60 km, 4:30 et 6:30 par km sont les bornes du document', () => {
    for (const seances of [0, 1, 2, 3, 5])
      for (const total of [19, 20, 59, 60, 90])
        for (const secondesParKm of [240, 270, 271, 390, 391, 500]) {
          // La première séance porte le reste : le total est exact, l'allure aussi.
          const journal = Array.from({ length: seances }, (_, i) =>
            course(i + 1, i === 0 ? total - (seances - 1) : 1, secondesParKm),
          );
          const attendu =
            seances < 3
              ? 'indetermine'
              : total < 20 || secondesParKm > 6 * 60 + 30
                ? 'debutant'
                : total >= 60 && secondesParKm <= 4 * 60 + 30
                  ? 'avance'
                  : 'regulier';
          expect(lire(journal).niveau, `${seances} séances, ${total} km, ${secondesParKm} s/km`).toBe(attendu);
        }
  });
});

describe('Data Hub : sommes et comptes par source du § 8', () => {
  const sortie = (
    jours: number,
    distanceM: number | undefined,
    dureeS: number | undefined,
    champs = {},
  ): SortieHub => ({
    ...{ date: ilYA(jours), origine: 'saisie', doublonDe: null, distanceM, dureeS },
    ...champs,
  });
  const JOURNAL = [
    sortie(20, 10_000, 3000),
    sortie(12, 5000, 1500, { origine: 'fichier' }),
    sortie(12, 5010, 1503, { doublonDe: 'autre' }),
    sortie(3, 4000, 2880),
    sortie(1, 12_345, 3601, { origine: 'montre' }),
    sortie(2, 42_195, 12_600, { origine: 'strava' }),
    sortie(-1, 8000, 2400),
  ];

  it('31 345 m et 10 981 s : le doublon, Strava et la sortie de demain n’y sont pas', () => {
    // 10 000 + 5 000 + 4 000 + 12 345 = 31 345 ; 3 000 + 1 500 + 2 880 + 3 601 = 10 981.
    expect(lireHub(JOURNAL, JOUR)).toMatchObject({
      ...{ metres: 31_345, dureeS: 10_981, seances: 5, seancesRetenues: 4, doublons: 1, stravaExclues: 1 },
      ...{ sources: { saisie: 3, fichier: 1, autre: 1 }, premiere: '2026-12-06', derniere: '2026-12-25' },
    });
  });

  it('l’ordre du journal ne change rien ; chaque sortie a une source, et une seule', () => {
    const attendu = lireHub(JOURNAL, JOUR);
    for (let decalage = 1; decalage < JOURNAL.length; decalage += 1) {
      expect(lireHub([...JOURNAL.slice(decalage), ...JOURNAL.slice(0, decalage)], JOUR)).toEqual(attendu);
    }
    expect(somme(Object.values(attendu.sources))).toBe(attendu.seances);
    expect(attendu.seancesRetenues + attendu.doublons).toBe(attendu.seances);
  });

  it('une distance ou une durée inconnue rend son seul total inconnu ; un journal vide compte zéro sortie', () => {
    expect(lireHub([...JOURNAL, sortie(4, undefined, 600)], JOUR)).toMatchObject({ metres: null, dureeS: 11_581 });
    expect(lireHub([...JOURNAL, sortie(4, 2000, undefined)], JOUR)).toMatchObject({ metres: 33_345, dureeS: null });
    // Celle d'un doublon ne compte pas : elle n'entre dans aucun total.
    const doublon = sortie(4, undefined, undefined, { doublonDe: 'autre' });
    expect(lireHub([...JOURNAL, doublon], JOUR)).toMatchObject({ metres: 31_345, dureeS: 10_981, doublons: 2 });
    expect(lireHub([], JOUR)).toMatchObject({ seances: 0, seancesRetenues: 0, premiere: null, derniere: null });
  });
});
