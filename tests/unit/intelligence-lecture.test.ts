/** Page Intelligence et coach : renvoi vers un professionnel, langue de la page, chronos lisibles. Données fictives. */
import { ORDINAIRES, PREOCCUPATIONS } from './corpus/questions-coach';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/lib/i18n/locales';
import { compterSeancesManquees, proposerAdaptation } from '@/lib/intelligence/adaptatif';
import { intentionDe, repondreCoach } from '@/lib/intelligence/coach';
import { assemblerIntelligence, type InstantaneIntelligence } from '@/lib/intelligence/moteur';

const etat = vi.hoisted(() => ({ langue: 'fr' as Locale, instantane: null as unknown }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => ({ exigerUsager: async () => ({ id: 'compte-test' }) }));
vi.mock('@/lib/serveur/intelligence', () => ({
  lireIntelligenceDe: async () => etat.instantane,
  memoireCoachDe: async () => [],
}));
vi.mock('@/components/espace/FormulaireCoachIa', () => ({
  FormulaireCoachIa: () => null,
  BoutonEffacerMemoire: () => null,
}));

const AUJOURDHUI = '2026-12-27';
function instantane(): InstantaneIntelligence {
  const sortie = (date: string, distanceM: number, dureeS: number, rpe: number | null, deniveleM: number | null) => ({
    date,
    distanceM,
    dureeS,
    rpe,
    deniveleM,
    doublonDe: null,
    sport: 'course',
    origine: 'saisie' as const,
  });
  return assemblerIntelligence({
    aujourdhui: AUJOURDHUI,
    // La plus récente n'est pas la meilleure : l'estimation part de la meilleure.
    sorties: [
      sortie('2026-12-10', 10_000, 3000, 5, 40),
      sortie('2026-12-20', 8_000, 3200, 8, null),
      sortie('2026-12-26', 6_000, 2400, 8, null),
    ],
    accordRecuperation: true,
    bilans: [{ date: AUJOURDHUI, fatigue: 5, sommeilMin: 480, qualiteSommeil: 2 }],
    distanceCibleM: 21_097.5,
    discipline: null,
    objectif: null,
    versionProfil: null,
    tests: [{ protocole: 'Test fictif', date: '2026-11-03', distanceM: 1000, dureeS: 240, valideHumain: true }],
    seancesManquees: 0,
  });
}

async function rendre(langue: Locale): Promise<string> {
  etat.langue = langue;
  const { default: Page } = await import('@/app/mon-espace/intelligence/page');
  return renderToStaticMarkup(createElement('div', null, await Page()))
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/\u00a0|\u202f/g, ' ')
    .replace(/\s+/g, ' ');
}

describe('coach : une question de santé ne reçoit jamais de conseil d’entraînement', () => {
  it.each([
    'J’ai des douleurs au genou, puis-je courir mon 10 km ?',
    'Je suis blessé, quel plan suivre ?',
    'Je suis blessée, quel plan suivre ?',
    'Mes blessures m’empêchent de courir cette semaine',
    'J’ai mal au genou, quelle séance ?',
    'Mon tendon me fait mal pendant ma dernière sortie',
    'J’ai un malaise pendant ma séance',
    'Un vertige à ma dernière sortie',
    'Je suis enceinte, quel volume ?',
    'What is my diagnosis?',
    'I am injured, what plan?',
    'I feel sick this week',
    'I have pains before my marathon',
    'Chest hurts on my last run',
    'My knee aches, which workout?',
    'J’ai une crampe au mollet, quel plan ?',
    'J’ai le genou enflé, quelle séance ?',
    'J’ai une gêne au tibia cette semaine',
    'Ma cheville est gonflée, quel volume ?',
    'J’ai une périostite, quel plan ?',
    'J’ai craché du sang à ma dernière sortie',
    'J’ai de l’asthme, quel volume ?',
    'J’ai du mal à respirer pendant ma séance',
    'J’ai une foulure, quelle séance ?',
    'My ankle is swollen, what plan?',
    'My foot is numb this week',
    'I can’t breathe on my last run',
  ])('%s', (question) => {
    expect(intentionDe(question)).toBe('sante');
    const reponse = repondreCoach(question, instantane(), 'fr');
    expect(reponse.texte).toContain('professionnel de la santé');
    expect(reponse.sources).toEqual([]);
  });

  it.each([
    ['Quel est mon volume cette semaine ?', 'volume'],
    ['Mon semi-marathon en combien ?', 'prediction'],
    ['J’ai mal dormi, quel est mon indice de récupération ?', 'recuperation'],
    ['Je veux acheter des souliers : quel plan ?', 'plan'],
    ['Quelle allure générale cette semaine ?', 'volume'],
    ['Quel plan pour ma fréquence cardiaque ?', 'plan'],
    ['What number of km this week?', 'volume'],
    ['What is my last run?', 'derniere'],
    ['What pace for my race?', 'prediction'],
  ])('question ordinaire inchangée : %s', (question, intention) => {
    expect(intentionDe(question)).toBe(intention);
  });
});

describe('coach : un mot inconnu fait taire le conseil', () => {
  it.each(PREOCCUPATIONS)('aucun conseil : %s', (question) => {
    for (const langue of ['fr', 'en'] as const) {
      const reponse = repondreCoach(question, instantane(), langue);
      expect(['sante', 'incertaine']).toContain(reponse.intention);
      expect(reponse.texte).toContain(langue === 'fr' ? 'professionnel de la santé' : 'health professional');
      expect(reponse.sources).toEqual([]);
      expect(reponse.diagnostic).toBe(false);
    }
  });

  it.each(ORDINAIRES)('question d’entraînement toujours servie : %s', (question, intention) => {
    expect(intentionDe(question)).toBe(intention);
  });
});

describe('page Intelligence : la langue de la page, sans code interne ni secondes brutes', () => {
  beforeEach(() => {
    etat.instantane = instantane();
  });

  it('en anglais : signaux, adaptation, hypothèses, confiance et facteurs en anglais', async () => {
    const page = await rendre('en');
    const lu = instantane();
    for (const signal of lu.signaux) {
      expect(page).toContain(signal.texteEn);
      expect(page).not.toContain(signal.texte);
    }
    expect(page).toContain(lu.adaptation.texteEn);
    expect(page).not.toContain(lu.adaptation.texte);
    expect(page).toContain(lu.prediction.hypothesesEn);
    expect(page).not.toMatch(/\b(insuffisante|moyenne|elevee|partielle)\b/);
  });

  it.each(['fr', 'en'] as const)('%s : facteurs expliqués, chrono et distance lisibles', async (langue) => {
    const page = await rendre(langue);
    const { recuperation, prediction } = instantane();
    expect(recuperation.facteurs.length).toBeGreaterThan(0);
    for (const explication of recuperation.explications) {
      expect(page).toContain(explication[langue]);
      expect(page).not.toContain(explication.code);
    }
    expect(prediction.estimeS).toBeGreaterThan(3600);
    expect(page).not.toContain(`${prediction.estimeS} s`);
    expect(page).toMatch(/1:5\d:\d\d/);
    expect(page).toContain(langue === 'fr' ? '21,1 km' : '21.1 km');
    expect(page).not.toContain('elevee');
    expect(page).toContain(langue === 'fr' ? 'meilleure sortie comparable' : 'best comparable run');
  });

  it('le coach donne le même chrono lisible', () => {
    const { texte } = repondreCoach('Mon semi en combien ?', instantane(), 'fr');
    expect(texte).toMatch(/1:5\d:\d\d/);
    expect(texte).not.toMatch(/\d{4} s/);
  });
});

describe('page Intelligence : données insuffisantes, score absent et estimation incertaine', () => {
  const insuffisant = () =>
    assemblerIntelligence({
      aujourdhui: AUJOURDHUI,
      sorties: [
        {
          date: '2026-12-20',
          distanceM: 8_000,
          dureeS: 2400,
          rpe: 4,
          deniveleM: null,
          doublonDe: null,
          sport: 'course',
          origine: 'saisie',
        },
        {
          date: '2026-12-26',
          distanceM: 10_000,
          dureeS: 3000,
          rpe: 5,
          deniveleM: null,
          doublonDe: null,
          sport: 'course',
          origine: 'saisie',
        },
      ],
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: 10_000,
      discipline: null,
      objectif: null,
      versionProfil: null,
      tests: [],
      seancesManquees: 0,
    });

  it.each(['fr', 'en'] as const)(
    '%s : le score reste absent, la raison est dite, l’estimation reste incertaine',
    async (langue) => {
      const lu = insuffisant();
      expect(lu.score.valeur).toBeNull();
      expect(lu.score.facteurs).toContain('journal-insuffisant');
      expect(lu.prediction.estimeS).not.toBeNull();
      expect(lu.prediction.nature).toBe('estimation');
      etat.instantane = lu;
      const page = await rendre(langue);
      if (langue === 'fr') {
        expect(page).toContain(
          'Score indisponible : journal trop court ou donnée manquante. Aucun score artificiel n’est affiché.',
        );
        expect(page).toContain('Moins de trois séances de course autorisées sur 28 jours. Le score reste vide.');
        expect(page).toContain('Il faut au moins trois courses sur 28 jours');
        expect(page).toMatch(/Estimation pour 10 km : .+, fourchette de .+ à .+\. Confiance :/);
        expect(page).toContain('Ce n’est pas un chrono promis.');
        expect(page).not.toMatch(/Score estimé : \d+\/100/);
      } else {
        expect(page).toContain('Score unavailable: log too short or missing data. No artificial score is shown.');
        expect(page).toContain('Fewer than three authorized runs over 28 days. The score stays empty.');
        expect(page).toContain('It takes at least three runs over 28 days');
        expect(page).toMatch(/Estimate for 10 km: .+, range .+ to .+\. Confidence:/);
        expect(page).toContain('This is not a promised time.');
        expect(page).not.toMatch(/Estimated score: \d+\/100/);
      }
    },
  );

  it.each(['fr', 'en'] as const)('%s : un signal non vérifié est nommé, sans assurance d’absence', async (langue) => {
    const lu = assemblerIntelligence({
      aujourdhui: AUJOURDHUI,
      sorties: [],
      accordRecuperation: false,
      bilans: [],
      distanceCibleM: null,
      discipline: null,
      objectif: null,
      versionProfil: null,
      tests: [],
      seancesManquees: 0,
    });
    expect(lu.signaux.map((s) => s.code)).toEqual(['historique-court']);
    expect(lu.signauxNonCalcules.map((s) => s.code)).toContain('charge-hausse');
    etat.instantane = lu;
    const page = await rendre(langue);
    expect(page).toContain(lu.signaux[0]!.explication[langue]);
    expect(page).toContain(
      langue === 'fr'
        ? 'Quels signaux n’ont pas pu être vérifiés, et pourquoi ?'
        : 'Which signals could not be checked, and why?',
    );
    expect(page).toContain(
      langue === 'fr'
        ? 'La charge d’une des deux semaines n’est pas connue : aucune course notée, ou un effort ressenti ou une durée manque.'
        : 'Load for one of the two weeks is unknown: no logged run, or a missing perceived effort or duration.',
    );
    expect(page).not.toContain(
      langue === 'fr'
        ? 'Aucun signal inhabituel. L’absence de signal n’est pas une assurance.'
        : 'No unusual signal. The absence of a signal is not an assurance.',
    );
  });

  it.each(['fr', 'en'] as const)(
    '%s : sans journal, l’adaptation et le niveau restent indisponibles',
    async (langue) => {
      const lu = assemblerIntelligence({
        aujourdhui: AUJOURDHUI,
        sorties: [],
        accordRecuperation: false,
        bilans: [],
        distanceCibleM: null,
        discipline: null,
        objectif: null,
        versionProfil: null,
        tests: [],
        seancesManquees: 0,
      });
      expect(lu.adaptation.code).toBe('indisponible');
      expect(lu.athlete.niveau).toBe('indetermine');
      etat.instantane = lu;
      const page = await rendre(langue);
      expect(page).toContain(lu.adaptation[langue === 'en' ? 'texteEn' : 'texte']);
      expect(page).toContain(
        langue === 'fr'
          ? 'Pas assez de séances pour décrire un niveau de pratique.'
          : 'Not enough sessions to describe a practice level.',
      );
      expect(page).toContain(
        langue === 'fr'
          ? 'Le niveau ne tient compte ni de l’âge, ni du terrain, ni du dénivelé. Ce n’est pas un classement.'
          : 'The level ignores age, terrain and elevation. It is not a ranking.',
      );
    },
  );

  it.each(['fr', 'en'] as const)('%s : sans accord, l’indice de récupération reste indisponible', async (langue) => {
    const lu = assemblerIntelligence({
      aujourdhui: AUJOURDHUI,
      sorties: [],
      accordRecuperation: false,
      bilans: [{ date: AUJOURDHUI, fatigue: 3, sommeilMin: 450, qualiteSommeil: 3 }],
      distanceCibleM: null,
      discipline: null,
      objectif: null,
      versionProfil: null,
      tests: [],
      seancesManquees: 0,
    });
    expect(lu.recuperation.valeur).toBeNull();
    expect(lu.recuperation.facteurs).toEqual(['accord-recuperation-absent']);
    etat.instantane = lu;
    const page = await rendre(langue);
    expect(page).toContain(
      langue === 'fr'
        ? 'Indice indisponible : accord de récupération, bilan manquant ou bilan incomplet.'
        : 'Index unavailable: recovery consent, check-in missing or check-in incomplete.',
    );
    expect(page).toContain(
      langue === 'fr'
        ? 'Sans l’accord de récupération, aucun bilan de santé n’entre dans l’indice.'
        : 'Without recovery consent, no health check-in enters the index.',
    );
    expect(page).not.toMatch(langue === 'fr' ? /Indice estimé : \d+\/100/ : /Estimated index: \d+\/100/);
  });
});

describe('séances prévues sans sortie', () => {
  it('une vieille séance manquée ne propose plus d’alléger des mois après', () => {
    const vieilles = [{ date: '2026-05-01' }, { date: '2026-05-03' }];
    expect(compterSeancesManquees(vieilles, [], AUJOURDHUI)).toBe(0);
    const recentes = [{ date: '2026-12-13' }, { date: '2026-12-14' }, { date: '2026-12-20' }, { date: AUJOURDHUI }];
    expect(compterSeancesManquees(recentes, [], AUJOURDHUI)).toBe(2);
    expect(compterSeancesManquees(recentes, ['2026-12-20'], AUJOURDHUI)).toBe(1);
  });

  it('« sans sortie correspondante » dit aussi que Strava n’est pas compté : la séance a pu être faite', () => {
    const lue = proposerAdaptation({
      seancesManquees: 2,
      chargeRecente: 100,
      chargePrecedente: 100,
      fatigueDeclaree: null,
      joursSansSeance: 1,
    });
    expect(lue.code).toBe('alleger');
    expect(lue.texte).toContain('les sorties Strava ne sont pas comptées');
    expect(lue.texteEn).toContain('Strava runs are not counted');
  });
});
