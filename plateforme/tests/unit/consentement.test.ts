import { describe, expect, it } from 'vitest';
import {
  DUREE_VALIDITE_MS,
  autorise,
  creerChoix,
  lireChoix,
  toutAccepter,
  toutRefuser,
} from '@/domain/consentement';

const maintenant = new Date('2026-12-12T12:00:00Z');

describe('consentement aux témoins', () => {
  it('refuse tout par défaut, sans choix enregistré', () => {
    expect(lireChoix(null, maintenant)).toBeNull();
    expect(autorise(null, 'mesure')).toBe(false);
    expect(autorise(null, 'preferences')).toBe(false);
  });

  it('ne coche rien qui ne soit explicitement accepté', () => {
    const choix = creerChoix({ preferences: true }, maintenant);
    expect(choix.mesure).toBe(false);
    expect(choix.preferences).toBe(true);
  });

  it('relit un choix valide', () => {
    const brut = JSON.stringify(toutAccepter(maintenant));
    expect(autorise(lireChoix(brut, maintenant), 'mesure')).toBe(true);
    expect(autorise(lireChoix(JSON.stringify(toutRefuser(maintenant)), maintenant), 'mesure')).toBe(
      false,
    );
  });

  it('redemande après 13 mois', () => {
    const brut = JSON.stringify(toutAccepter(maintenant));
    const plusTard = new Date(maintenant.getTime() + DUREE_VALIDITE_MS + 1);
    expect(lireChoix(brut, plusTard)).toBeNull();
  });

  it('ignore une donnée corrompue ou falsifiée', () => {
    expect(lireChoix('{pas du json', maintenant)).toBeNull();
    expect(lireChoix('{"version":1,"date":"2026-12-01","mesure":"oui"}', maintenant)).toBeNull();
    expect(
      lireChoix('{"version":99,"date":"2026-12-01","mesure":true,"preferences":true}', maintenant),
    ).toBeNull();
  });
});
