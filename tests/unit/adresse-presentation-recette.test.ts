import { describe, expect, test } from 'vitest';
import { adressePresentationRecette } from '@/lib/domain/adresse-presentation-recette';
const technique = 'https://recette-fictive.up.railway.app';
const env = {
  RUNAX_RECETTE_ORIGINE_PRESENTATION: 'https://runax.ca',
  RUNAX_RECETTE_PORTAIL: 'alias-authentifie-v1',
  RUNAX_ENVIRONNEMENT: 'essai',
  RUNAX_PREPRODUCTION: 'true',
  RUNAX_STOCKAGE: 'postgres',
  RUNAX_COURRIEL_MODE: 'console',
  RUNAX_TACHES_INTERVALLE_S: '0',
  RUNAX_PWA_DESACTIVEE: 'true',
  NEXT_PUBLIC_INDEXABLE: 'false',
  STRIPE_PAYMENTS_ENABLED: 'false',
  SHOPIFY_CHECKOUT_ENABLED: 'false',
  SHOPIFY_PRODUIT_PUBLIE: 'false',
  SHOPIFY_PLAN_MENSUEL_VERIFIE: 'false',
  RUNAX_ASSISTANT: 'false',
  RUNAX_CONCOURS_REELS: 'false',
};
const environnement = { NODE_ENV: 'test' as const, ...env };
describe('alias de présentation isolé', () => {
  test('identité technique sans marqueur, racine avec configuration stricte', () => {
    expect(adressePresentationRecette(technique, { NODE_ENV: 'test' })).toBe(technique);
    expect(adressePresentationRecette(technique, environnement)).toBe('https://runax.ca');
  });
  test.each(Object.keys(env))('refuse la valeur manquante ou altérée de %s', (nom) => {
    expect(() => adressePresentationRecette(technique, { ...environnement, [nom]: 'incorrect' })).toThrow();
  });
  test('refuse la racine comme identité technique', () => {
    expect(() => adressePresentationRecette('https://runax.ca', environnement)).toThrow();
  });
});
