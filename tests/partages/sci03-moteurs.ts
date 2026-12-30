/**
 * SCI-03 : catalogue des huit moteurs (contrat `e8d66b3e`) et critères SCI-V01 à SCI-V08, lus par les services sur les
 * deux stockages. Chaque valeur attendue est calculée hors du code ; le détail est dans
 * docs/science/sci03-scenarios-executables.md. Données fictives. Ces tests prouvent un calcul, pas sa valeur scientifique.
 */
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { SortieValidee } from '@/lib/domain/sorties';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { supprimerCompte } from '@/lib/serveur/comptes';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import type { Stockage } from '@/lib/serveur/depots';
import { lireIntelligenceDe, lireIntelligenceEtContratDe, poserQuestionCoach } from '@/lib/serveur/intelligence';
import { creerSortie } from '@/lib/serveur/journal';
import {
  enregistrerCourseLab,
  enregistrerPrevuLab,
  enregistrerTestLab,
  lireMoteursDe,
} from '@/lib/serveur/performance-lab';
import { enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const JOUR = '2026-12-26';

/** Jours avant le 26 décembre, mètres, secondes, effort ressenti. */
type Course = readonly [jours: number, distanceM: number, dureeS: number, rpe: number | null];

const JOURNAL: readonly Course[] = [
  // Sept derniers jours : 29 000 m ; charge 220 + 150 + 384 = 754.
  [1, 8_000, 2640, 5],
  [3, 5_000, 1500, 6],
  [6, 16_000, 5760, 4],
  // Sept jours d’avant : 29 000 m ; charge 200 + 108 + 360 = 668.
  [8, 8_000, 2400, 5],
  [10, 6_000, 2160, 3],
  [13, 15_000, 5400, 4],
  // Quatorze jours d’avant : 50 000 m ; charge 210 + 168 + 288 + 220 + 60 + 272 = 1 218.
  [15, 8_000, 2520, 5],
  [17, 5_000, 1440, 7],
  [20, 12_000, 4320, 4],
  [22, 8_000, 2640, 5],
  [24, 5_000, 1800, 2],
  [27, 12_000, 4080, 4],
];

const sortie = ([jours, distanceM, dureeS, rpe]: Course, autres: Partial<SortieValidee> = {}): SortieValidee => ({
  date: ajouterJoursIso(JOUR, -jours),
  type: 'facile',
  sport: 'course',
  terrain: 'route',
  titre: 'Sortie fictive',
  distanceM,
  dureeS,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe,
  ...autres,
});

/** Bilans des cinq jours d’avant : fatigue 2,4 en moyenne, sommeil 450 minutes en moyenne. */
const BILANS = [
  { jours: 5, fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 },
  { jours: 4, fatigue: 2, sommeilMin: 480, qualiteSommeil: 4 },
  { jours: 3, fatigue: 3, sommeilMin: 420, qualiteSommeil: 3 },
  { jours: 2, fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 },
  { jours: 1, fatigue: 3, sommeilMin: 450, qualiteSommeil: 3 },
] as const;

const ADAPTATIONS: readonly {
  nom: string;
  journal: readonly Course[];
  fatigue?: number;
  prevus?: readonly number[];
  code: string;
  motif: string;
}[] = [
  { nom: 'journal vide', journal: [], code: 'indisponible', motif: 'jours sans séance' },
  {
    nom: 'dix jours sans séance passent avant une fatigue forte',
    journal: [
      [13, 5_000, 1800, 4],
      [10, 5_000, 1800, 4],
    ],
    fatigue: 5,
    code: 'reprendre',
    motif: 'reprise progressive',
  },
  {
    // Charge : 360 contre 120 + 120 = 240, soit 1,5 fois.
    nom: 'une fatigue forte passe avant une hausse de charge',
    journal: [
      [10, 5_000, 1800, 4],
      [8, 5_000, 1800, 4],
      [2, 9_000, 3600, 6],
    ],
    fatigue: 4,
    code: 'recuperer',
    motif: 'fatigue forte',
  },
  {
    nom: 'la même hausse sans fatigue déclarée',
    journal: [
      [10, 5_000, 1800, 4],
      [8, 5_000, 1800, 4],
      [2, 9_000, 3600, 6],
    ],
    prevus: [3, 5],
    code: 'alleger',
    motif: 'plus de 30 %',
  },
  {
    // Charge : 260 contre 200, soit 1,3 fois exactement : la règle dit « plus de 30 % ».
    nom: 'une hausse d’exactement 30 % n’en est pas une',
    journal: [
      [9, 8_000, 2400, 5],
      [2, 10_000, 3120, 5],
    ],
    code: 'aucune',
    motif: 'Aucune adaptation',
  },
  {
    nom: 'deux séances prévues sans sortie le même jour',
    journal: [
      [9, 8_000, 2400, 5],
      [2, 8_000, 2400, 5],
    ],
    prevus: [3, 5],
    code: 'alleger',
    motif: 'séances prévues',
  },
  {
    // Les jours 2 et 14 ne comptent pas : l’un a sa sortie, l’autre sort de la fenêtre de quatorze jours.
    nom: 'une seule séance manquée ne suffit pas',
    journal: [
      [9, 8_000, 2400, 5],
      [2, 8_000, 2400, 5],
    ],
    prevus: [2, 5, 14],
    code: 'aucune',
    motif: 'Aucune adaptation',
  },
  {
    nom: 'un effort ressenti absent interdit la comparaison',
    journal: [
      [9, 8_000, 2400, 5],
      [2, 8_000, 2400, null],
    ],
    code: 'indisponible',
    motif: 'charge comparable',
  },
];

/** Les nombres d’une phrase, dans l’ordre, avec le même séparateur décimal en français et en anglais. */
const nombres = (texte: string) => texte.replace(/(\d),(\d)/g, '$1.$2').match(/\d+(?:\.\d+)?/g) ?? [];

export function suiteSci03Moteurs(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const le = (joursAvant = 0, heure = 15) => ({
    stockage,
    maintenant: new Date(Date.parse(`${ajouterJoursIso(JOUR, -joursAvant)}T00:00:00.000Z`) + heure * 3_600_000),
  });
  const remplir = async (id: string, journal: readonly Course[]) => {
    for (const course of journal) await creerSortie(id, sortie(course), 'saisie', le());
  };
  const viser = (id: string, distanceM: number) =>
    enregistrerCourseLab(id, { date: '2027-01-31', distanceM, objectifS: null, resultatS: null }, le());

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, usagerDeTest('ana'), usagerDeTest('bea'));
  });
  afterEach(() => base.fermer());

  it('V01 V02 V05 V07 V08 : un journal complet donne les valeurs calculées à la main, dans tout ordre de saisie', async () => {
    await remplir('ana', JOURNAL);
    await remplir('bea', [...JOURNAL].reverse());
    const { instantane: lu, contrat } = await lireIntelligenceEtContratDe('ana', le());

    expect(lu).toMatchObject({ metres7: 29_000, seances7: 3, charge7: 754, charge7Etat: 'complete' });
    expect(lu).toMatchObject({ charge28: 2640, charge28Etat: 'complete', stravaExclues: 0 });
    expect(contrat.charge7).toMatchObject({ valeur: 754, etat: 'complete', connues: 3, inconnues: 0 });
    expect(contrat.volume7).toMatchObject({ valeur: 29_000, etat: 'complete' });
    // 0,25 × 12/12 + 0,20 × (0,5 + 8 000 / 100 000) + 0,20 + 0,15 + 0,10 + 0,10 = 0,916.
    expect(lu.score).toMatchObject({ valeur: 92, etat: 'complete', confiance: 'elevee', niveau: 'regulier' });
    expect(lu.score.composantes.progression).toBeCloseTo(0.58, 10);
    expect(contrat.score).toMatchObject({ valeur: 92, etat: 'complete' });
    // Allures triées : la sixième vaut 330 s/km, la septième 340.
    expect(lu.athlete).toMatchObject({
      seancesJournal: 12,
      metresConnus: 108_000,
      metres7: 29_000,
      metres28: 108_000,
      allureMedianeSKm: 335,
      niveau: 'regulier',
      dernierTestValide: null,
      diagnostic: false,
    });
    // 754 / 668 = 1,13 ; premier jour il y a 27 jours, donc 28 jours de journal ; 330 s/km contre 340.
    expect(lu.signaux).toEqual([]);
    expect(lu.allureComparable).toBe(false);
    expect(lu.adaptation).toMatchObject({ code: 'aucune', appliquee: false });
    expect(lu.adaptation.base).toEqual({
      joursSansSeance: 1,
      fatigueDeclaree: null,
      chargeRecente: 754,
      chargePrecedente: 668,
      seancesManquees: 0,
    });
    // Un jour sans sortie n’atteste pas un repos : le rapport des charges reste absent.
    expect(lu.acwr).toBeNull();
    expect(lu.hub).toMatchObject({
      seances: 12,
      seancesRetenues: 12,
      doublons: 0,
      metres: 108_000,
      dureeS: 36_660,
      premiere: '2026-11-29',
      derniere: '2026-12-25',
      sources: { saisie: 12, fichier: 0, autre: 0 },
    });
    expect((await lireIntelligenceEtContratDe('bea', le())).instantane).toEqual(lu);
    expect(await lireIntelligenceDe('ana', le())).toEqual(lu);
  });

  it('V01 V08 : une sortie Strava, un doublon et une marche ne changent aucune lecture de course', async () => {
    await remplir('ana', JOURNAL);
    await viser('ana', 10_000);
    const avant = await lireIntelligenceDe('ana', le());
    await creerSortie('ana', sortie([2, 30_000, 7200, 10]), 'strava', le());
    await creerSortie('ana', sortie([2, 30_000, 7200, 10]), 'strava', le());
    await creerSortie('ana', sortie([4, 6_000, 4500, 9], { sport: 'marche' }), 'saisie', le());
    const avecStravaEtMarche = await lireIntelligenceDe('ana', le());
    // Deux copies Strava l’une de l’autre : leur doublon ne dit rien du journal autorisé.
    expect(avecStravaEtMarche.athlete.facteurs).toEqual(['niveau-regulier', 'strava-exclu']);
    await creerSortie('ana', sortie([3, 5_000, 1500, 6]), 'fichier', le());
    const apres = await lireIntelligenceDe('ana', le());

    for (const lu of [avecStravaEtMarche, apres]) {
      for (const cle of [
        'score',
        'prediction',
        'signaux',
        'adaptation',
        'recuperation',
        'charge7',
        'charge28',
        'metres7',
      ] as const) {
        expect(lu[cle], cle).toEqual(avant[cle]);
      }
      expect(lu.athlete).toEqual({
        ...avant.athlete,
        stravaExclues: 2,
        facteurs: lu.athlete.facteurs,
        explications: lu.athlete.explications,
      });
      expect(lu.stravaExclues).toBe(2);
    }
    expect(apres.athlete.facteurs).toEqual(['niveau-regulier', 'strava-exclu', 'doublon-ignore']);
    // Le hub décrit tout le journal autorisé : la marche compte, le doublon se voit, Strava n’y est pas.
    expect(apres.hub).toMatchObject({
      seances: 14,
      seancesRetenues: 13,
      doublons: 1,
      metres: 114_000,
      dureeS: 41_160,
      sources: { saisie: 13, fichier: 1, autre: 0 },
      stravaExclues: 2,
    });
  });

  it('chaque moteur s’abstient avec son motif quand les données manquent ; rien ne devient zéro', async () => {
    // 1 400 m : trop court pour Riegel. 721 s/km : au-delà de l’allure retenue. Effort absent sur la première.
    await remplir('ana', [
      [2, 1_400, 420, null],
      [5, 5_000, 3605, 4],
    ]);
    const { instantane: lu, contrat } = await lireIntelligenceEtContratDe('ana', le());
    // 4 × 3 605 / 60 = 240,3 : la somme connue se lit, mais ne se compare pas.
    expect(contrat.charge7).toMatchObject({ valeur: 240, etat: 'partielle', connues: 1, inconnues: 1 });
    expect(lu.score).toMatchObject({ valeur: null, etat: 'indisponible', confiance: 'insuffisante' });
    expect(Object.values(lu.score.composantes)).toEqual([null, null, null, null, null, null]);
    expect(lu.score.facteurs).toContain('journal-insuffisant');
    expect(lu.recuperation).toMatchObject({ valeur: null, dateBilan: null, facteurs: ['accord-recuperation-absent'] });
    expect(lu.prediction).toMatchObject({ estimeS: null, basS: null, hautS: null, facteurs: ['cible-absente'] });
    expect(lu.adaptation.code).toBe('indisponible');
    expect(lu.signaux.map((s) => s.code)).toEqual(['historique-court']);
    expect(lu.allureComparable).toBeNull();
    expect(lu.athlete).toMatchObject({ seancesJournal: 2, metresConnus: 6_400, niveau: 'indetermine' });
    expect(lu.hub).toMatchObject({ seances: 2, metres: 6_400, dureeS: 4_025 });

    await viser('ana', 10_000);
    const avecCible = (await lireIntelligenceDe('ana', le())).prediction;
    expect(avecCible).toMatchObject({ distanceCibleM: 10_000, estimeS: null, source: null, confiance: 'insuffisante' });
    expect(avecCible).toMatchObject({ effort: null, marge: null });
  });

  it('V03 : la récupération suit l’accord ; le retrait l’efface sans toucher aux autres moteurs', async () => {
    await remplir('ana', JOURNAL);
    await remplir('bea', JOURNAL);
    const sans = await lireIntelligenceDe('ana', le());
    for (const id of ['ana', 'bea']) await accorderConsentement(id, 'recuperation', 'fr', le(6));
    for (const { jours, ...bilan } of BILANS) await enregistrerBilanDuJour('ana', { ...bilan, note: null }, le(jours));
    await enregistrerBilanDuJour('ana', { fatigue: 3, sommeilMin: 421, qualiteSommeil: 2, note: null }, le());

    const avec = await lireIntelligenceDe('ana', le());
    // 50 − 15 (fatigue 3, plus de 2,4 + 0,5) + 10 (421 min, à moins de 30 min de la moyenne) − 8 (qualité 2) = 37.
    expect(avec.recuperation).toMatchObject({
      valeur: 37,
      dateBilan: JOUR,
      confiance: 'elevee',
      reference: 'personnelle',
      facteurs: ['fatigue-au-dessus-de-la-reference', 'sommeil-suffisant', 'qualite-sommeil-faible'],
    });
    // La fatigue du jour, sous le seuil de 4, est lue par l’adaptation sans changer sa proposition. L’accord ne change
    // rien d’autre que les deux endroits qui disaient ne pas la connaître.
    expect(sans.adaptation.facteurs).toEqual(['fatigue-non-declaree']);
    expect(sans.signauxNonCalcules.map((s) => s.code)).toContain('fatigue-declaree');
    expect(avec).toEqual({
      ...sans,
      recuperation: avec.recuperation,
      adaptation: {
        ...sans.adaptation,
        base: { ...sans.adaptation.base, fatigueDeclaree: 3 },
        ...{ facteurs: [], explications: [] },
      },
      signauxNonCalcules: sans.signauxNonCalcules.filter((s) => s.code !== 'fatigue-declaree'),
    });
    // Même accord chez l’autre compte, aucun bilan : aucun indice, et aucun emprunt.
    expect((await lireIntelligenceDe('bea', le())).recuperation).toMatchObject({
      valeur: null,
      facteurs: ['aucun-bilan'],
    });

    expect(await retirerConsentement('ana', 'recuperation', le(0, 16))).toBe(true);
    expect(await lireIntelligenceDe('ana', le(0, 16))).toEqual(sans);
    // Un nouvel accord ne fait revenir aucun ancien bilan.
    await accorderConsentement('ana', 'recuperation', 'fr', le(0, 17));
    expect((await lireIntelligenceDe('ana', le(0, 17))).recuperation).toMatchObject({
      valeur: null,
      facteurs: ['aucun-bilan'],
    });
  });

  it.each(ADAPTATIONS)(
    'V04 : $nom → $code, jamais appliquée',
    async ({ journal, fatigue, prevus = [], code, motif }) => {
      await remplir('ana', journal);
      for (const jours of prevus) {
        await enregistrerPrevuLab('ana', { date: ajouterJoursIso(JOUR, -jours), dureeS: 1800, distanceM: 5_000 }, le());
      }
      if (fatigue !== undefined) {
        await accorderConsentement('ana', 'recuperation', 'fr', le(0, 14));
        await enregistrerBilanDuJour('ana', { fatigue, sommeilMin: 450, qualiteSommeil: 3, note: null }, le());
      }
      const planAvant = await stockage.lire((d) => d.labPrevus.liste({ usagerId: 'ana' }));
      const { adaptation } = await lireIntelligenceDe('ana', le());
      expect(adaptation).toMatchObject({ code, appliquee: false, reversible: true, diagnostic: false });
      expect(adaptation.texte).toContain(motif);
      expect(adaptation.texteEn.length).toBeGreaterThan(0);
      expect(await stockage.lire((d) => d.labPrevus.liste({ usagerId: 'ana' }))).toEqual(planAvant);
    },
  );

  it('V05 : relu à la même date, l’instantané ignore tout ce qui est plus récent', async () => {
    await remplir('ana', JOURNAL);
    await viser('ana', 10_000);
    const avant = await lireIntelligenceDe('ana', le());
    const labAvant = await lireMoteursDe('ana', le());
    // Demain est une date de saisie admise (voyage, fuseau) : aucun moteur ne la lit avant ce jour.
    await creerSortie('ana', sortie([-1, 10_000, 2400, 9]), 'saisie', le());
    expect(await lireIntelligenceDe('ana', le())).toEqual(avant);
    expect(await lireMoteursDe('ana', le())).toEqual(labAvant);
    await creerSortie('ana', sortie([-2, 21_097, 5400, 9]), 'fichier', le(-2));
    await enregistrerTestLab(
      'ana',
      { protocole: '10km', contexte: '', date: '2026-12-28', distanceM: 10_000, dureeS: 2400, valideHumain: true },
      le(-2),
    );
    await enregistrerPrevuLab('ana', { date: '2026-12-27', dureeS: 1800, distanceM: null }, le(-2));
    expect(await lireIntelligenceDe('ana', le())).toEqual(avant);
    expect(await lireMoteursDe('ana', le())).toEqual(labAvant);

    const plusTard = await lireIntelligenceDe('ana', le(-2));
    const labPlusTard = await lireMoteursDe('ana', le(-2));
    expect(plusTard.hub.seances).toBe(14);
    expect(plusTard.athlete).toMatchObject({ seancesJournal: 14, dernierTestValide: { date: '2026-12-28' } });
    expect(labPlusTard.athlete.dernierTestValide).toEqual(plusTard.athlete.dernierTestValide);
  });

  it('V05 : les tests futurs contradictoires ne changent pas la référence Lab historique, dans les deux ordres', async () => {
    const test = { protocole: '10km', contexte: '', date: '2026-12-16', distanceM: 10_000, valideHumain: true };
    const dateFuture = '2026-12-28';
    for (const { id, ordre } of [
      { id: 'ana', ordre: [2400, 2500] },
      { id: 'bea', ordre: [2500, 2400] },
    ]) {
      await viser(id, 10_000);
      await enregistrerTestLab(id, { ...test, dureeS: 2700 }, le());
      const avant = await lireIntelligenceDe(id, le());
      const labAvant = await lireMoteursDe(id, le());
      expect(labAvant.athlete.dernierTestValide).toEqual(avant.athlete.dernierTestValide);

      for (const dureeS of ordre) {
        await enregistrerTestLab(id, { ...test, date: dateFuture, dureeS }, le(-2));
      }
      expect(await lireIntelligenceDe(id, le())).toEqual(avant);
      expect(await lireMoteursDe(id, le())).toEqual(labAvant);

      const plusTard = await lireIntelligenceDe(id, le(-2));
      const labPlusTard = await lireMoteursDe(id, le(-2));
      for (const lecture of [plusTard, labPlusTard]) {
        expect(lecture.athlete.dernierTestValide).toBeNull();
        expect(lecture.athlete.conflitTest).toEqual({ date: dateFuture, protocole: test.protocole });
        expect(lecture.prediction.estimeS).toBeNull();
        expect(lecture.prediction.conflitTest).toEqual({ date: dateFuture, protocole: test.protocole });
      }
    }
  });

  it('V05 : les exclusions Strava futures n’altèrent pas un instantané historique', async () => {
    await remplir('ana', JOURNAL);
    await viser('ana', 10_000);
    const avant = await lireIntelligenceDe('ana', le());
    const demainAvant = await lireIntelligenceDe('ana', le(-1));
    await creerSortie('ana', sortie([-1, 30_000, 7200, 10]), 'strava', le());
    expect(await lireIntelligenceDe('ana', le())).toEqual(avant);

    const demain = await lireIntelligenceDe('ana', le(-1));
    expect(demain.stravaExclues).toBe(1);
    expect(demain.athlete.stravaExclues).toBe(1);
    expect(demain.hub.stravaExclues).toBe(1);
    expect(demain.athlete.facteurs).toContain('strava-exclu');
    expect(demain.hub.facteurs).toContain('strava-exclu');
    for (const champ of [
      'score',
      'prediction',
      'signaux',
      'adaptation',
      'recuperation',
      'charge7',
      'charge28',
      'metres7',
      'seances7',
    ] as const) {
      expect(demain[champ]).toEqual(demainAvant[champ]);
    }
    expect(demain.hub).toMatchObject({
      seances: demainAvant.hub.seances,
      seancesRetenues: demainAvant.hub.seancesRetenues,
      metres: demainAvant.hub.metres,
      dureeS: demainAvant.hub.dureeS,
      sources: demainAvant.hub.sources,
    });
  });

  it.each([
    // Meilleur équivalent 10 km du journal : 5 km en 1 440 s, il y a 17 jours.
    { cible: 5_000, estimeS: 1440, basS: 1397, hautS: 1483, confiance: 'elevee' },
    { cible: 10_000, estimeS: 3002, basS: 2912, hautS: 3092, confiance: 'moyenne' },
    { cible: 21_097, estimeS: 6624, basS: 6227, hautS: 7021, confiance: 'moyenne' },
  ])('V06 : cible de $cible m depuis le journal → $estimeS s, confiance $confiance', async ({ cible, ...attendu }) => {
    await remplir('ana', JOURNAL);
    await viser('ana', cible);
    const { prediction } = await lireIntelligenceDe('ana', le());
    expect(prediction).toMatchObject({
      ...attendu,
      distanceCibleM: cible,
      source: 'effort-journal',
      diagnostic: false,
    });
    expect(prediction.effort).toEqual({ distanceM: 5_000, dureeS: 1440, date: '2026-12-09', terrain: 'route' });
    expect(prediction.marge).toBe(cible > 10_000 ? 0.06 : 0.03);
  });

  it('V06 : un test validé passe devant le journal ; tant qu’il ne l’est pas, il ne sert à rien', async () => {
    await remplir('ana', JOURNAL);
    await viser('ana', 21_097);
    const journal = await lireIntelligenceDe('ana', le());
    const test = { protocole: '10km', contexte: 'piste', date: '2026-12-16', distanceM: 10_000, dureeS: 2760 };
    await enregistrerTestLab('ana', { ...test, valideHumain: false }, le());
    expect(await lireIntelligenceDe('ana', le())).toEqual(journal);
    await enregistrerTestLab('ana', { ...test, valideHumain: true }, le());
    const lu = await lireIntelligenceDe('ana', le());
    // 2 760 × (21 097 / 10 000)^1,06 ; rapport des distances supérieur à 2 : fourchette de 6 %.
    expect(lu.prediction).toMatchObject({ estimeS: 6090, basS: 5725, hautS: 6455, source: 'test-valide' });
    expect(lu.prediction.effort).toEqual({ distanceM: 10_000, dureeS: 2760, date: '2026-12-16' });
    // Le même rapport, au-dessus de 1,5, baisse la confiance : la raison est donnée depuis la version 4.
    expect(lu.prediction.confiance).toBe('moyenne');
    expect(lu.prediction.facteurs).toEqual(['prediction-riegel', 'test-valide-prefere', 'distance-eloignee']);
    expect(lu.athlete.dernierTestValide).toEqual({
      protocole: '10km',
      date: '2026-12-16',
      distanceM: 10_000,
      dureeS: 2760,
    });
    await enregistrerTestLab('ana', { ...test, contexte: 'copie concordante', valideHumain: true }, le());
    const concordant = await lireIntelligenceDe('ana', le());
    expect(concordant.prediction).toEqual(lu.prediction);
    expect(concordant.athlete.dernierTestValide).toEqual(lu.athlete.dernierTestValide);
  });

  it('V06 : deux mesures contradictoires de même date et protocole ne départagent pas le test retenu', async () => {
    const test = { protocole: '10km', contexte: 'piste', date: '2026-12-16', distanceM: 10_000, valideHumain: true };
    const durees = [2700, 2400];
    for (const { id, ordre } of [
      { id: 'ana', ordre: durees },
      { id: 'bea', ordre: [...durees].reverse() },
    ]) {
      await viser(id, 10_000);
      await enregistrerTestLab(id, { ...test, date: '2026-12-15', dureeS: 2500 }, le());
      for (const dureeS of ordre) await enregistrerTestLab(id, { ...test, dureeS }, le());
    }

    const lire = async (id: string) => {
      const intelligence = await lireIntelligenceDe(id, le());
      const lab = await lireMoteursDe(id, le());
      return {
        projectionIntelligence: intelligence.prediction.estimeS,
        testIntelligence: intelligence.athlete.dernierTestValide,
        projectionLab: lab.prediction.estimeS,
        testLab: lab.athlete.dernierTestValide,
        conflitIntelligence: intelligence.prediction.conflitTest,
        conflitLab: lab.prediction.conflitTest,
        conflitAthlete: intelligence.athlete.conflitTest,
        conflitAthleteLab: lab.athlete.conflitTest,
      };
    };
    const lecture = await lire('ana');
    expect(await lire('bea')).toEqual(lecture);
    expect(lecture).toEqual({
      projectionIntelligence: null,
      testIntelligence: null,
      projectionLab: null,
      testLab: null,
      conflitIntelligence: { protocole: '10km', date: '2026-12-16' },
      conflitLab: { protocole: '10km', date: '2026-12-16' },
      conflitAthlete: { protocole: '10km', date: '2026-12-16' },
      conflitAthleteLab: { protocole: '10km', date: '2026-12-16' },
    });
    for (const id of ['ana', 'bea']) {
      await remplir(id, [[1, 10_000, 3000, 4]]);
      const intelligence = await lireIntelligenceDe(id, le());
      const lab = await lireMoteursDe(id, le());
      expect(intelligence.prediction).toMatchObject({ estimeS: 3000, source: 'effort-journal' });
      expect(lab.prediction).toMatchObject({ estimeS: 3000, source: 'effort-journal' });
      for (const prediction of [intelligence.prediction, lab.prediction]) {
        expect(prediction.version).toBe(6);
        expect(prediction.conflitTest).toEqual({ protocole: '10km', date: '2026-12-16' });
        expect(prediction.facteurs).toContain('tests-contradictoires');
        expect(prediction.explications.find((f) => f.code === 'tests-contradictoires')).toMatchObject({
          fr: expect.stringContaining('contredisent'),
          en: expect.stringContaining('conflict'),
        });
      }
      expect(intelligence.athlete.version).toBe(6);
      expect(intelligence.athlete.dernierTestValide).toBeNull();
      expect(lab.athlete.dernierTestValide).toBeNull();
    }
  });

  it('V07 : le rapport des charges exige 28 jours de suite ; les signaux décrivent, sans diagnostic ni probabilité', async () => {
    // Trois semaines à 60 points par jour, puis six jours à 160 et un à 100, à une allure 11 % plus lente.
    const jours: Course[] = Array.from({ length: 28 }, (_, i) =>
      i >= 7 ? [i, 5_000, 1800, 2] : i === 3 ? [i, 3_750, 1500, 4] : [i, 6_000, 2400, 4],
    );
    await remplir(
      'ana',
      jours.filter(([i]) => i !== 20),
    );
    const incomplet = await lireIntelligenceDe('ana', le());
    expect(incomplet.acwr).toBeNull();
    expect(incomplet.signaux.map((s) => s.code)).toEqual(['charge-hausse', 'monotonie-elevee', 'allure-ralentie']);
    await remplir(
      'ana',
      jours.filter(([i]) => i === 20),
    );
    const complet = await lireIntelligenceDe('ana', le());
    // 1 060 / ((1 060 + 21 × 60) / 4) = 1,8276 ; monotonie 151,43 / 21,00 = 7,2.
    expect(complet.acwr).toBeCloseTo(1.8276, 4);
    expect(complet.signaux.map((s) => s.code)).toEqual([
      'charge-hausse',
      'acwr-eleve',
      'monotonie-elevee',
      'allure-ralentie',
    ]);
    for (const signal of complet.signaux) {
      expect(signal.diagnostic).toBe(false);
      expect(`${signal.texte} ${signal.texteEn}`).not.toMatch(/probabilit|risque de|risk of|likel/i);
    }
  });

  it('recette 4 : un autre compte ne lit rien de l’un, un compte inconnu ou supprimé est refusé', async () => {
    await remplir('ana', JOURNAL);
    await viser('ana', 10_000);
    const ana = await lireIntelligenceDe('ana', le());
    const bea = await lireIntelligenceDe('bea', le());
    expect(bea).toMatchObject({ metres7: 0, seances7: 0, derniere: null, charge7: null, charge7Etat: 'vide' });
    expect(bea.score).toMatchObject({ valeur: null, etat: 'vide' });
    expect(bea.prediction).toMatchObject({ distanceCibleM: null, estimeS: null });
    expect(bea.athlete).toMatchObject({ seancesJournal: 0, metresConnus: 0, allureMedianeSKm: null });
    expect(bea.hub.seances).toBe(0);
    expect(await lireIntelligenceDe('ana', le())).toEqual(ana);
    await expect(lireIntelligenceDe('inconnu', le())).rejects.toThrow('Accès refusé.');
    await supprimerCompte('ana', le());
    await expect(lireIntelligenceDe('ana', le())).rejects.toThrow('Accès refusé.');
    expect(await lireIntelligenceDe('bea', le())).toEqual(bea);
  });

  it('recette 3 : mêmes nombres et mêmes états en français et en anglais, aucun texte privé dans la lecture', async () => {
    for (const course of JOURNAL) {
      await creerSortie(
        'ana',
        sortie(course, { titre: 'TITRE-PRIVE', notes: 'NOTE-PRIVEE', ressenti: 'RESSENTI-PRIVE' }),
        'saisie',
        le(),
      );
    }
    await viser('ana', 21_097);
    await accorderConsentement('ana', 'recuperation', 'fr', le(1));
    await enregistrerBilanDuJour('ana', { fatigue: 4, sommeilMin: 400, qualiteSommeil: 3, note: 'BILAN-PRIVE' }, le());
    await enregistrerTestLab(
      'ana',
      {
        protocole: '10km',
        contexte: 'CONTEXTE-PRIVE',
        date: '2026-12-16',
        distanceM: 10_000,
        dureeS: 2760,
        valideHumain: true,
      },
      le(),
    );
    const lecture = JSON.stringify(await lireIntelligenceEtContratDe('ana', le()));
    expect(lecture).not.toMatch(/PRIVE|@example\.test|test-ana/);

    const questions = [
      ['volume', 'Quel est mon volume cette semaine ?', 'What is my volume this week?', ['7', '29.0', '3']],
      ['score', 'Quel est mon score ?', 'What is my score?', ['92', '100']],
      // 50 − 12 (fatigue forte, sans bilan antérieur) = 38 ; 400 minutes de sommeil n’ajoutent ni ne retirent rien.
      ['recuperation', 'Comment est ma récupération ?', 'How is my recovery?', ['38', '100', '2026', '12', '26']],
      ['prediction', 'Quelle est ma prédiction de chrono ?', 'What is my race prediction?', null],
      ['risque', 'Quels sont les signaux de charge ?', 'What are my training load signals?', []],
      ['plan', 'Quel est mon plan ?', 'What is my plan?', []],
    ] as const;
    for (const [intention, fr, en, attendus] of questions) {
      const francais = await poserQuestionCoach('ana', fr, 'fr', le());
      const anglais = await poserQuestionCoach('ana', en, 'en', le());
      expect([francais.intention, anglais.intention]).toEqual([intention, intention]);
      expect(nombres(anglais.texte), intention).toEqual(nombres(francais.texte));
      if (attendus !== null) expect(nombres(francais.texte), intention).toEqual([...attendus]);
      expect(anglais.texte).not.toBe(francais.texte);
      expect([...francais.sources]).toEqual([...anglais.sources]);
    }
  });
}
