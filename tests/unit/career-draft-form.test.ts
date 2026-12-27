import { describe, expect, it } from 'vitest';
import { emptyCareerForm, prepareCareerForm } from '@/lib/career/draft-form';
import { careerTrialAccount, careerTrialEnvironment } from '@/lib/career/private-trial';

const reference = '2027-01-15';
const fixture = {
  RUNAX_DATA_DIR: '.donnees-e2e',
  RUNAX_COURRIEL_MODE: 'smtp',
  RUNAX_SMTP_HOTE: '127.0.0.1',
  RUNAX_SMTP_PORT: '2525',
  RUNAX_SMTP_SECURITE: 'aucune',
  RUNAX_COURRIEL_DOMAINES_AUTORISES: 'example.test',
};

describe('CAREER-MVP-02 — garde fermée hors essais authentifiés', () => {
  it('reconnaît uniquement le tuple exact des deux serveurs de test', () => {
    expect(careerTrialEnvironment(fixture)).toBe(true);
    expect(
      careerTrialEnvironment({ ...fixture, RUNAX_DATA_DIR: '.donnees-e2e/langues', RUNAX_ENVIRONNEMENT: 'essai' }),
    ).toBe(true);
    expect(careerTrialAccount(fixture, 'test-career-fictif@example.test')).toBe(true);
  });
  it.each(Object.keys(fixture))('un marqueur manquant %s ferme l’accès', (key) => {
    expect(careerTrialEnvironment({ ...fixture, [key]: undefined })).toBe(false);
  });
  it.each([
    { RUNAX_ENVIRONNEMENT: 'production' },
    { RUNAX_ENVIRONNEMENT: 'preview' },
    { RUNAX_ENVIRONNEMENT: '' },
    { RUNAX_DATA_DIR: '.donnees' },
    { RUNAX_SMTP_HOTE: 'example.test' },
    { RUNAX_SMTP_PORT: '25' },
    { RUNAX_SMTP_SECURITE: 'tls' },
    { RUNAX_COURRIEL_MODE: 'journal' },
    { RUNAX_COURRIEL_DOMAINES_AUTORISES: 'example.test,autre.test' },
    { NEXT_PUBLIC_INDEXABLE: 'true' },
    { STRIPE_PAYMENTS_ENABLED: 'true' },
    { SHOPIFY_CHECKOUT_ENABLED: 'true' },
    { SHOPIFY_PRODUIT_PUBLIE: 'true' },
    { SHOPIFY_PLAN_MENSUEL_VERIFIE: 'true' },
    { RUNAX_PREPRODUCTION: 'true' },
  ])('un environnement incompatible ferme l’accès : %j', (change) => {
    expect(careerTrialEnvironment({ ...fixture, ...change })).toBe(false);
  });
  it.each([
    'test-real@example.com',
    'real@example.test',
    'test-@example.test',
    'test-demo@example.test\n',
    'test-demo@example.test.evil',
  ])('refuse un compte hors fixture %j', (email) => expect(careerTrialAccount(fixture, email)).toBe(false));
});

describe('CAREER-MVP-02 — préparation locale du formulaire', () => {
  it('aucun aperçu sans choix global ni champ individuel', () => {
    const initial = emptyCareerForm();
    expect(prepareCareerForm(initial, reference)).toEqual({ draft: null, errors: ['prepare'] });
    expect(prepareCareerForm({ ...initial, prepare: true }, reference)).toEqual({ draft: null, errors: ['empty'] });
  });
  it('les données non choisies, même hostiles, et le type de source facultatif disparaissent', () => {
    const state = {
      ...emptyCareerForm(),
      prepare: true,
      name: '<script>SECRET</script>',
      chooseResult: true,
      resultDiscipline: 'road-running',
      resultDate: '2027-01-10',
      resultDistance: '10000',
      resultTime: '2700',
      method: 'self-timed',
      state: 'to-review',
      source: 'https://strava.example/SECRET',
    };
    const result = prepareCareerForm(state, reference);
    expect(result).toEqual({
      draft: {
        schemaVersion: 1,
        status: 'draft-not-published',
        results: [
          {
            discipline: 'road-running',
            date: '2027-01-10',
            distanceMetres: 10000,
            durationSeconds: 2700,
            method: 'self-timed',
            state: 'to-review',
          },
        ],
      },
      errors: [],
    });
    expect(JSON.stringify(result)).not.toContain('SECRET');
    expect(prepareCareerForm({ ...state, chooseResult: false }, reference)).toEqual({ draft: null, errors: ['empty'] });
  });
  it('ne prépare pas de fichier partiel si une sélection est invalide', () => {
    expect(
      prepareCareerForm(
        {
          ...emptyCareerForm(),
          prepare: true,
          chooseName: true,
          name: '<svg>',
          chooseDiscipline: true,
          discipline: 'road-running',
        },
        reference,
      ),
    ).toEqual({ draft: null, errors: ['name'] });
  });
  it.each(['1e3', ' 5000', '5000\n', '5000.0', '0x1388', '-5000', '50000000'])(
    'refuse la coercition numérique %j',
    (value) => {
      expect(
        prepareCareerForm(
          {
            ...emptyCareerForm(),
            prepare: true,
            chooseResult: true,
            resultDiscipline: 'road-running',
            resultDate: '2027-01-10',
            resultDistance: value,
            resultTime: '1200',
            method: 'self-timed',
            state: 'declared',
          },
          reference,
        ),
      ).toEqual({ draft: null, errors: ['result'] });
    },
  );
  it('sépare les consentements facultatifs temps cible et source, refuse une option invalide choisie', () => {
    const goal = {
      ...emptyCareerForm(),
      prepare: true,
      chooseGoal: true,
      goalDiscipline: 'road-running',
      targetDate: reference,
      goalDistance: '5000',
      goalTime: '0',
    };
    expect(prepareCareerForm(goal, reference).draft?.goals?.[0]?.targetDurationSeconds).toBeUndefined();
    expect(prepareCareerForm({ ...goal, chooseGoalTime: true }, reference)).toEqual({ draft: null, errors: ['goal'] });
    expect(
      prepareCareerForm({ ...goal, chooseGoalTime: true, goalTime: '1200' }, reference).draft?.goals?.[0]
        ?.targetDurationSeconds,
    ).toBe(1200);
    const result = {
      ...emptyCareerForm(),
      prepare: true,
      chooseResult: true,
      resultDiscipline: 'road-running',
      resultDate: reference,
      resultDistance: '5000',
      resultTime: '1200',
      method: 'self-timed',
      state: 'declared',
      chooseSource: true,
      source: 'strava',
    };
    expect(prepareCareerForm(result, reference)).toEqual({ draft: null, errors: ['result'] });
  });
});
