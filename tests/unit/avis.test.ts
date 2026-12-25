import { describe, expect, it } from 'vitest';
import {
  avisVoulu,
  cleAvis,
  courrielVoulu,
  REGLAGES_PAR_DEFAUT,
  TYPES_AVIS,
  type ReglagesAvis,
} from '@/lib/domain/avis';

const reglages = (plus: Partial<ReglagesAvis> = {}): ReglagesAvis => ({ ...REGLAGES_PAR_DEFAUT, ...plus });

describe('avis d’un club', () => {
  it('arrivent dans le site par défaut, sans aucun courriel', () => {
    expect(TYPES_AVIS.every((type) => avisVoulu(type, REGLAGES_PAR_DEFAUT, true))).toBe(true);
    expect(TYPES_AVIS.some((type) => courrielVoulu(type, REGLAGES_PAR_DEFAUT))).toBe(false);
  });

  it('chaque réglage coupe ses avis, et eux seuls', () => {
    const coupes = (plus: Partial<ReglagesAvis>) => TYPES_AVIS.filter((type) => !avisVoulu(type, reglages(plus), true));
    expect(coupes({ nouvellesSorties: false })).toEqual(['sortie-nouvelle']);
    expect(coupes({ changements: false })).toEqual(['sortie-modifiee', 'sortie-annulee']);
    expect(coupes({ rappels: false })).toEqual(['sortie-rappel']);
    expect(coupes({ publications: false })).toEqual(['publication']);
  });

  it('un club coupé se tait, sauf pour une sortie où la personne a répondu et pour sa place dans le club', () => {
    expect(TYPES_AVIS.filter((type) => avisVoulu(type, REGLAGES_PAR_DEFAUT, false))).toEqual([
      'sortie-modifiee',
      'sortie-annulee',
      'sortie-rappel',
      'club-role',
      'club-retrait',
    ]);
  });

  it('le courriel, demandé, ne double que ce qui presse : un changement, une annulation, un rappel', () => {
    expect(TYPES_AVIS.filter((type) => courrielVoulu(type, reglages({ courriel: true })))).toEqual([
      'sortie-modifiee',
      'sortie-annulee',
      'sortie-rappel',
    ]);
    // Un avis coupé ne part pas non plus par courriel.
    expect(courrielVoulu('sortie-rappel', reglages({ courriel: true, rappels: false }))).toBe(false);
  });

  it('une clé dit de quoi parle l’avis : la sortie, sinon le club', () => {
    expect(cleAvis('sortie-annulee', { clubId: 'k1', evenementId: 'e1' })).toBe('sortie-annulee:e1');
    expect(cleAvis('publication', { clubId: 'k1', evenementId: null })).toBe('publication:k1');
  });
});
