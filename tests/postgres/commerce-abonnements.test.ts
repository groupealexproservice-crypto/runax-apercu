import { afterEach, beforeEach, expect, it } from 'vitest';
import { appliquerEvenementPaiement } from '@/lib/serveur/abonnement';
import { creerStockagePostgres } from '@/lib/serveur/depots/postgres';
import { appliquerAvisCommerce, revenusPourEquipe } from '@/lib/serveur/commerce';
import { usagerDeTest } from '../partages/stockages';
import { creerSchemaDeTest, decrireSiPostgres, type SchemaDeTest } from './aide';

decrireSiPostgres('commerce des abonnements sur PostgreSQL', () => {
  let base: SchemaDeTest;
  let stockage: ReturnType<typeof creerStockagePostgres>;

  beforeEach(async () => {
    base = await creerSchemaDeTest();
    stockage = creerStockagePostgres(base.pool);
    await stockage.transaction(async (d) => {
      await d.usagers.inserer(usagerDeTest('athlete-commerce', 'test-commerce'));
    });
  });

  afterEach(async () => {
    await base.fermer();
  });

  it('n’ouvre le forfait qu’après l’avis, ignore le rejeu, et laisse les revenus vides sans facture Stripe', async () => {
    const options = { stockage };
    expect((await revenusPourEquipe({ usagerId: 'equipe', estAdmin: true }, options)).vide).toBe(true);

    const evenement = {
      id: 'evt_commerce_1',
      type: 'checkout.session.completed',
      created: 1_767_000_000,
      data: {
        object: {
          payment_status: 'paid',
          customer: 'cus_test_commerce',
          subscription: 'sub_test_commerce',
          metadata: { usagerId: 'athlete-commerce', forfait: 'plus' },
        },
      },
    };
    expect(await appliquerEvenementPaiement(evenement, options)).toBe('applique');
    expect(await appliquerEvenementPaiement(evenement, options)).toBe('deja-vu');
    const abonnement = await stockage.lire((d) => d.abonnements.de('athlete-commerce'));
    expect(abonnement).toMatchObject({ statut: 'actif', forfait: 'plus' });

    await appliquerAvisCommerce(
      {
        id: 'evt_facture_1',
        type: 'invoice.paid',
        data: {
          object: {
            id: 'in_test_commerce',
            customer: 'cus_test_commerce',
            amount_paid: 1499,
            metadata: { usagerId: 'athlete-commerce', forfait: 'plus' },
          },
        },
      },
      options,
    );
    const revenus = await revenusPourEquipe({ usagerId: 'equipe', estAdmin: true }, options);
    expect(revenus.vide).toBe(false);
    expect(revenus.totaux.htCents).toBe(1499);
    expect(revenus.totaux.ttcCents).toBe(1724);
  });
});
