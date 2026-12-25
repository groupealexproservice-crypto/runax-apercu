import { describe, expect, it } from 'vitest';
import { debutDuJour, estFuseau, FUSEAUX_PROPOSES, jourDans, nomDuFuseau } from '@/lib/domain/fuseaux';

const MONTREAL = 'America/Montreal';

describe('jour d’un instant dans un fuseau', () => {
  it('garde au dernier jour une sortie de 23 h 30, déjà le lendemain en UTC', () => {
    expect(jourDans('2027-01-01T04:30:00.000Z', MONTREAL)).toBe('2026-12-31');
    expect(jourDans('2027-01-01T05:00:00.000Z', MONTREAL)).toBe('2027-01-01');
    expect(jourDans('2026-12-31T23:30:00.000Z', 'Europe/Paris')).toBe('2027-01-01');
  });

  it('donne le début UTC d’un jour, l’hiver, l’été et les jours de changement d’heure', () => {
    expect(debutDuJour('2026-12-01', MONTREAL)).toBe('2026-12-01T05:00:00.000Z');
    expect(debutDuJour('2026-07-01', MONTREAL)).toBe('2026-07-01T04:00:00.000Z');
    expect(debutDuJour('2026-03-08', MONTREAL)).toBe('2026-03-08T05:00:00.000Z');
    expect(debutDuJour('2026-03-09', MONTREAL)).toBe('2026-03-09T04:00:00.000Z');
    expect(debutDuJour('2026-11-01', MONTREAL)).toBe('2026-11-01T04:00:00.000Z');
    expect(debutDuJour('2026-11-02', MONTREAL)).toBe('2026-11-02T05:00:00.000Z');
    expect(debutDuJour('2026-12-01', 'Europe/Paris')).toBe('2026-11-30T23:00:00.000Z');
    expect(debutDuJour('2026-12-01', 'Pacific/Kiritimati')).toBe('2026-11-30T10:00:00.000Z');
  });

  it('commence à une heure du matin un jour sans minuit', () => {
    // São Paulo, 4 novembre 2018 : à minuit, les horloges passaient à une heure.
    expect(debutDuJour('2018-11-04', 'America/Sao_Paulo')).toBe('2018-11-04T03:00:00.000Z');
  });

  it('reconnaît un fuseau IANA et refuse le reste', () => {
    expect(estFuseau(MONTREAL)).toBe(true);
    expect(estFuseau('Europe/Paris')).toBe(true);
    expect(estFuseau('Montréal')).toBe(false);
    expect(estFuseau('')).toBe(false);
    expect(estFuseau('+05:00')).toBe(false);
    expect(estFuseau('x'.repeat(200))).toBe(false);
  });

  it('nomme le lieu d’un fuseau, dans la langue de la page', () => {
    expect(nomDuFuseau(MONTREAL, 'fr')).toBe('Montréal');
    expect(nomDuFuseau('America/New_York', 'en')).toBe('New York');
    expect(nomDuFuseau('America/Argentina/Buenos_Aires', 'fr')).toBe('Buenos Aires');
    expect([nomDuFuseau('Europe/London', 'fr'), nomDuFuseau('Europe/London', 'en')]).toEqual(['Londres', 'London']);
  });

  it('ne propose que des fuseaux connus, chacun une fois et sous un nom différent', () => {
    expect(FUSEAUX_PROPOSES.filter((fuseau) => !estFuseau(fuseau))).toEqual([]);
    for (const langue of ['fr', 'en'] as const) {
      const noms = FUSEAUX_PROPOSES.map((fuseau) => nomDuFuseau(fuseau, langue));
      expect(new Set(noms).size).toBe(FUSEAUX_PROPOSES.length);
      expect(noms.filter((nom) => /[_/]/.test(nom))).toEqual([]);
    }
    expect(FUSEAUX_PROPOSES).toContain(MONTREAL);
  });
});
