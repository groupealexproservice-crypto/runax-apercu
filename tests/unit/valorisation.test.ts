import { describe, expect, it } from 'vitest';
import { ACTIFS, VALEUR_CIBLE_CAD, coutReconstruction } from '@/lib/valorisation/registre';
import { identifiantsUniques, tableauValorisation } from '@/lib/valorisation/tableau';

describe('registre de valorisation', () => {
  it('n’enregistre chaque actif qu’une fois et refuse de le compter deux fois', () => {
    expect(identifiantsUniques()).toBe(true);
    expect(identifiantsUniques([{ id: 'BX-COMPTES' }, { id: 'BX-COMPTES' }])).toBe(false);
  });

  it('sépare la cible, le coût interne, les revenus et l’évaluation indépendante', () => {
    const tableau = tableauValorisation();
    expect(tableau.valeurCibleCad).toBe(VALEUR_CIBLE_CAD);
    expect(tableau.revenusVerifiesCad).toBe(0);
    expect(tableau.evaluationIndependante).toBe('non-realisee');
    expect(tableau.actifsJuridiquementSecurises).toBe(0);
    expect(tableau.coutRemplacementCad).toBe(ACTIFS.reduce((t, a) => t + coutReconstruction(a), 0));
    expect(tableau.coutRemplacementCad).not.toBe(tableau.valeurCibleCad);
    expect(tableau.mention).toMatch(/n’est une valeur de marché/);
    expect(tableau.actifs.every((a) => a.construit)).toBe(true);
  });

  it('documente les champs obligatoires de chaque actif', () => {
    for (const actif of ACTIFS) {
      expect(actif.id).toMatch(/^BX-/);
      expect(actif.description.length).toBeGreaterThan(10);
      expect(actif.proprietaire).toMatch(/titulaire déclaré/);
      expect(actif.emplacement.length).toBeGreaterThan(5);
      expect(actif.fonctionnalites.length).toBeGreaterThan(5);
      expect(actif.tests.length).toBeGreaterThan(5);
      expect(actif.heures).toBeGreaterThan(0);
      expect(actif.dependances.length).toBeGreaterThan(3);
      expect(actif.risques.length).toBeGreaterThan(3);
      expect(actif.commercial.length).toBeGreaterThan(3);
      expect(actif.preuves.length).toBeGreaterThan(3);
      expect(actif.validationIndependante).toMatch(/Aucune/);
    }
  });
});
