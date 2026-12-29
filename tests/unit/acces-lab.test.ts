import { describe, expect, it } from 'vitest';
import { accesOuvert, finDAcces, rubriquesOuvertes, validerAcces, type AccesLab } from '@/lib/domain/acces-lab';
import { validerAvis } from '@/lib/domain/revues';

const ACCES: AccesLab = {
  profil: true,
  mesures: false,
  tests: true,
  comparaisons: false,
  rapports: false,
  but: 'suivi',
  jusquau: '2027-03-25',
  ouvertLe: '2026-12-25T15:00:00.000Z',
  derniereLecture: null,
  fermeLe: null,
};

describe('accès au Lab', () => {
  it('vaut jusqu’à son dernier jour compris, sauf s’il a été fermé', () => {
    expect(accesOuvert(ACCES, '2027-03-25')).toBe(true);
    expect(accesOuvert(ACCES, '2027-03-26')).toBe(false);
    expect(accesOuvert({ ...ACCES, fermeLe: '2026-12-26T10:00:00.000Z' }, '2026-12-27')).toBe(false);
  });

  it('nomme ses rubriques, dans l’ordre du Lab', () => {
    expect(rubriquesOuvertes(ACCES)).toEqual(['profil', 'tests']);
  });

  it('dure un nombre de mois choisi, sans déborder d’un mois court', () => {
    expect(finDAcces('2026-12-25', 3)).toBe('2027-03-25');
    expect(finDAcces('2026-11-30', 3)).toBe('2027-02-28');
    expect(finDAcces('2026-12-31', 12)).toBe('2027-12-31');
  });

  it('demande une rubrique, un but et une durée de la liste', () => {
    const valide = validerAcces({ rubriques: ['tests', 'profil'], but: 'course', mois: '6' }, 'fr');
    expect(valide.ok && valide.valeur).toEqual({ rubriques: ['profil', 'tests'], but: 'course', mois: 6 });
    const refus = validerAcces({ rubriques: ['courriel'], but: 'publicite', mois: '24' }, 'fr');
    expect(refus.ok ? [] : refus.erreurs.map(({ champ }) => champ)).toEqual(['rubriques', 'but', 'mois']);
  });
});

describe('avis d’un coach', () => {
  it('se donne sans commentaire quand tout est bon ; revoir ou commenter demande une phrase', () => {
    expect(validerAvis({ avis: 'valide', commentaire: '' }, 'fr')).toEqual({
      ok: true,
      valeur: { avis: 'valide', commentaire: '' },
    });
    const refus = validerAvis({ avis: 'a-refaire', commentaire: '  ' }, 'fr');
    expect(refus.ok ? [] : refus.erreurs.map(({ champ }) => champ)).toEqual(['commentaire']);
    expect(validerAvis({ avis: 'excellent', commentaire: 'x' }, 'fr').ok).toBe(false);
    expect(validerAvis({ avis: 'commentaire', commentaire: 'x'.repeat(1001) }, 'fr').ok).toBe(false);
  });
});
