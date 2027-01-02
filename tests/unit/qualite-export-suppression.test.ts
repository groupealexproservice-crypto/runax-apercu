/**
 * GROK-49 : export des données et suppression de compte.
 * Un compte A ne lit pas B ; après suppression, plus de session, plus d’export, l’autre compte reste.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { suiteSure } from '@/lib/domain/comptes';
import { rendreExportLisible } from '@/lib/export/lisible';
import { creerCompte, exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { empreinteJeton } from '@/lib/serveur/sessions';
import { QUEBEC, stockageJsonDeTest, type StockageDeTest } from '../partages/stockages';

vi.mock('server-only', () => ({}));

const MOT_DE_PASSE = 'une phrase de passe de test';
const MAINTENANT = new Date('2027-03-15T15:00:00.000Z');

let base: StockageDeTest;
const options = () => ({ stockage: base.stockage, maintenant: MAINTENANT, journal: { info: () => undefined } });

beforeEach(async () => {
  base = await stockageJsonDeTest();
});
afterEach(async () => {
  await base.fermer();
});

async function compte(pseudo: string, courriel: string) {
  return creerCompte(
    { pseudo, courriel, motDePasse: MOT_DE_PASSE, pays: QUEBEC.pays, ageMinimum: QUEBEC.ageMinimum },
    options(),
  );
}

describe('export et suppression', () => {
  it('l’export d’un compte n’emporte ni mot de passe ni jeton de session', async () => {
    const ana = await compte('test-ana', 'ana@example.test');
    const exporte = await exporterDonnees(ana.usagerId, options());
    const texte = JSON.stringify(exporte);
    expect(texte).not.toContain(MOT_DE_PASSE);
    expect(texte).not.toContain(ana.jeton);
    expect(exporte).toHaveProperty('exporteLe');
  });

  it('la suppression retire le compte, sa session et son export, sans toucher l’autre compte', async () => {
    const ana = await compte('test-ana', 'ana@example.test');
    const bo = await compte('test-bo', 'bo@example.test');
    await supprimerCompte(ana.usagerId, options());

    expect(await base.stockage.lire((d) => d.usagers.parId(ana.usagerId))).toBeNull();
    expect(await base.stockage.lire((d) => d.sessions.parEmpreinte(empreinteJeton(ana.jeton)))).toBeNull();
    await expect(exporterDonnees(ana.usagerId, options())).rejects.toBeInstanceOf(ErreurMetier);

    expect(await base.stockage.lire((d) => d.usagers.parId(bo.usagerId))).not.toBeNull();
    expect(await exporterDonnees(bo.usagerId, options())).toHaveProperty('exporteLe');
  });

  it('une suite de redirection mal encodée retombe sur Mon espace', () => {
    expect(suiteSure('/%E0%A4%A')).toBe('/mon-espace');
    expect(suiteSure('%')).toBe('/mon-espace');
  });

  it('l’export lisible refuse une valeur qui n’est ni texte, ni liste, ni objet simple', () => {
    expect(() => rendreExportLisible({ bizarre: new Date('2027-03-15T15:00:00.000Z') }, 'fr')).toThrow(
      /incompatible|libellé/i,
    );
  });
});
