/**
 * Nutrition déclarative : rien n’est gardé dans le compte. Joué sur les deux stockages, avec des comptes fictifs.
 */
import { afterEach, beforeEach, expect, it } from 'vitest';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

export function suiteNutritionCompte(fabrique: FabriqueStockage): void {
  let essai: StockageDeTest;

  beforeEach(async () => {
    essai = await fabrique();
    await insererUsagers(essai.stockage, usagerDeTest('ana'), usagerDeTest('bo'));
  });

  afterEach(async () => {
    await essai.fermer();
  });

  it('l’export d’un compte ne contient aucune étiquette ni somme de nutrition', async () => {
    const options = { stockage: essai.stockage };
    const exportAna = await exporterDonnees('ana', options);
    const exportBo = await exporterDonnees('bo', options);
    for (const exporte of [exportAna, exportBo]) {
      const texte = JSON.stringify(exporte);
      expect(Object.keys(exporte).join(' ')).not.toMatch(/nutrition/i);
      expect(texte).not.toMatch(/nutrition|étiquette|glucides/i);
    }
    expect(JSON.stringify(exportAna)).not.toContain('bo@example');
    expect(JSON.stringify(exportBo)).not.toContain('ana@example');
  });
}
