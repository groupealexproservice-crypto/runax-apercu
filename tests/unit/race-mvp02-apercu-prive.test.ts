import { describe, expect, it } from 'vitest';
import { apercuObjectifAutoriseEnEssai } from '@/lib/race-strategy/apercu-essai';
import { objectifDepuisSaisie, saisieObjectifVierge } from '@/lib/race-strategy/saisie-objectifs';

const env = {
  RUNAX_ENVIRONNEMENT: 'essai',
  RUNAX_RACE_ESSAI: '1',
  RUNAX_DATA_DIR: '.donnees-e2e',
  RUNAX_COURRIEL_DOMAINES_AUTORISES: 'example.test',
  RUNAX_COURRIEL_MODE: 'smtp',
  RUNAX_SMTP_HOTE: '127.0.0.1',
  RUNAX_SMTP_SECURITE: 'aucune',
};
const compte = {
  pseudo: 'test-race-012345abcdef',
  courriel: 'test-race-012345abcdef@example.test',
  adresseConfirmee: true,
  politiqueAJour: true,
  estAdmin: false,
};

describe('RACE-MVP-02 — autorisation non implicite', () => {
  it('autorise strictement les harnais JSON et PostgreSQL, français et anglais', () => {
    expect(apercuObjectifAutoriseEnEssai(compte, env)).toBe(true);
    expect(
      apercuObjectifAutoriseEnEssai(compte, { ...env, NODE_ENV: 'production', RUNAX_DATA_DIR: '.donnees-e2e/langues' }),
    ).toBe(true);
    expect(
      apercuObjectifAutoriseEnEssai(compte, {
        ...env,
        RUNAX_STOCKAGE: 'postgres',
        RUNAX_DATABASE_URL: 'postgres://postgres@localhost:5432/runax_e2e',
      }),
    ).toBe(true);
  });
  it.each([
    { RUNAX_ENVIRONNEMENT: undefined },
    { RUNAX_ENVIRONNEMENT: 'production' },
    { RUNAX_ENVIRONNEMENT: ' essai' },
    { RUNAX_RACE_ESSAI: undefined },
    { RUNAX_RACE_ESSAI: 'true' },
    { NEXT_PUBLIC_INDEXABLE: 'true' },
    { CURSOR_APP_ID: 'preview' },
    { DATABASE_URL: 'postgres://external' },
    { RUNAX_DATA_DIR: '.donnees' },
    { RUNAX_COURRIEL_DOMAINES_AUTORISES: 'example.test,other.test' },
    { RUNAX_COURRIEL_MODE: 'log' },
    { RUNAX_SMTP_HOTE: 'external.test' },
    { RUNAX_SMTP_SECURITE: 'tls' },
    { RUNAX_STOCKAGE: 'postgres' },
    { RUNAX_STOCKAGE: 'postgres', RUNAX_DATABASE_URL: 'postgres://external/runax' },
    { RUNAX_STOCKAGE: 'unknown' },
    { RUNAX_DATABASE_URL: 'postgres://external/runax' },
  ])('refuse la configuration %j', (changements) => {
    expect(apercuObjectifAutoriseEnEssai(compte, { ...env, ...changements })).toBe(false);
  });
  it('refuse le principal absent, réel, non confirmé, obsolète ou administrateur', () => {
    expect(apercuObjectifAutoriseEnEssai(null, env)).toBe(false);
    for (const changements of [
      { pseudo: 'test-race-abc' },
      { courriel: 'other@example.test' },
      { courriel: 'test-race-012345abcdef@external.test' },
      { adresseConfirmee: false },
      { politiqueAJour: false },
      { estAdmin: true },
    ])
      expect(apercuObjectifAutoriseEnEssai({ ...compte, ...changements }, env)).toBe(false);
  });
});

describe('RACE-MVP-02 — saisie stricte et calcul exact', () => {
  const saisie = { ...saisieObjectifVierge(), duree: '40:00' };
  it('ne préremplit jamais la durée et refuse l’absence', () => {
    expect(saisieObjectifVierge().duree).toBe('');
    expect(objectifDepuisSaisie(saisieObjectifVierge(), 'fr')).toMatchObject({ statut: 'invalide', motif: 'duree' });
  });
  it.each(['2400', '40:00', '0:40:00'])('convertit %s sans altérer la durée', (duree) => {
    expect(objectifDepuisSaisie({ ...saisie, duree }, 'en')).toMatchObject({ statut: 'calcule', objectifS: 2400 });
  });
  it.each([
    '',
    ' 2400',
    '2400 ',
    '2.4e3',
    'Infinity',
    'NaN',
    '40:60',
    '40:0',
    '40:00.5',
    '0',
    '-1',
    '999999',
    '1234567',
  ])('refuse la durée %j', (duree) => {
    expect(objectifDepuisSaisie({ ...saisie, duree }, 'fr')).toMatchObject({ statut: 'invalide', motif: 'duree' });
  });
  it.each(['', '99', '5001', '1000.0', '1e3', ' 1000', 'Infinity', '000001000'])('refuse le pas %j', (pas) => {
    expect(objectifDepuisSaisie({ ...saisie, pas }, 'fr')).toMatchObject({ statut: 'invalide', motif: 'pas' });
  });
  it.each(['', '+21', '-21', '2.5', 'NaN', ' 0'])('refuse la variation %j', (decalage) => {
    expect(objectifDepuisSaisie({ ...saisie, profil: 'progressif', decalage }, 'en')).toMatchObject({
      statut: 'invalide',
      motif: 'decalage',
    });
  });
  it('conserve les fractions et cumuls exacts pour semi et marathon', () => {
    for (const [distanceId, duree, dernier, total] of [
      ['semi', '1:30:00', 97.5, 5400],
      ['marathon', '3:00:00', 195, 10800],
    ] as const) {
      const r = objectifDepuisSaisie({ ...saisie, distanceId, duree }, 'fr');
      expect(r.statut).toBe('calcule');
      if (r.statut !== 'calcule') throw new Error('calcul absent');
      expect(r.segments.at(-1)).toMatchObject({ distanceSegmentM: dernier, tempsCumuleS: total });
      expect(r.segments.reduce((a, b) => a + b.dureeSegmentS, 0)).toBe(total);
      expect(r.segments.reduce((a, b) => a + b.distanceSegmentM, 0)).toBe(r.distanceM);
    }
  });
  it('applique seulement la variation déclarée et refuse une durée sans segments positifs', () => {
    const r = objectifDepuisSaisie({ ...saisie, pas: '2500', profil: 'progressif', decalage: '+10' }, 'en');
    if (r.statut !== 'calcule') throw new Error('calcul absent');
    expect(r.segments.map((s) => s.dureeSegmentS)).toEqual([645, 615, 585, 555]);
    expect(objectifDepuisSaisie({ ...saisie, duree: '1' }, 'en')).toMatchObject({
      statut: 'invalide',
      motif: 'arrondi',
    });
  });
});
