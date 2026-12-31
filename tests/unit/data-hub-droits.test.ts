import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FOURNISSEURS } from '@/lib/connexions/fournisseurs';
import { FOURNISSEURS_CONNECTEURS } from '@/lib/domain/connecteurs';
import { textesReglages } from '@/lib/i18n/textes/reglages';
import { connecterEssai, etatConnexions } from '@/lib/serveur/connexions';
import { insererUsagers, stockageJsonDeTest, usagerDeTest, type StockageDeTest } from '../partages/stockages';

describe('préparation du Data Hub', () => {
  it('ne présente aucune montre comme disponible', () => {
    expect(FOURNISSEURS_CONNECTEURS).toEqual(['essai']);
    expect(
      FOURNISSEURS.filter((fournisseur) => fournisseur.etat === 'disponible').map((fournisseur) => fournisseur.id),
    ).toEqual(['fichier']);
    for (const fournisseur of FOURNISSEURS.filter((item) => item.id !== 'fichier')) {
      expect(fournisseur.etat, fournisseur.id).not.toBe('disponible');
    }
  });

  it('dit que le connecteur d’essai n’est pas une montre', () => {
    expect(textesReglages.fr.connexions.note).toMatch(/n’est pas une montre/);
    expect(textesReglages.en.connexions.note).toMatch(/is not a watch/);
    expect(textesReglages.fr.connexions.lead).toMatch(/Aucune montre/);
    expect(textesReglages.en.connexions.lead).toMatch(/No watch/);
  });
});

describe('droits d’une connexion d’essai', () => {
  let essai: StockageDeTest;

  beforeEach(async () => {
    essai = await stockageJsonDeTest();
    await insererUsagers(essai.stockage, usagerDeTest('ana'), usagerDeTest('bo'));
  });

  afterEach(async () => {
    await essai.fermer();
  });

  it('ne montre à une personne que ses propres connexions', async () => {
    const options = { stockage: essai.stockage };
    await connecterEssai('ana', options);
    const siennes = await etatConnexions('ana', options);
    expect(siennes).toHaveLength(1);
    expect(siennes[0]).toMatchObject({ usagerId: 'ana', fournisseur: 'essai', statut: 'active' });
    expect(siennes[0]?.compteExterne).toMatch(/^essai-[0-9a-f]{12}$/);

    expect(await etatConnexions('bo', options)).toEqual([]);
    expect(JSON.stringify(await etatConnexions('bo', options))).not.toContain(siennes[0]?.compteExterne ?? 'essai-');
  });
});
