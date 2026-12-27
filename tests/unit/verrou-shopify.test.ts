import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkoutShopify } from '@/lib/domain/checkout-shopify';

const RACINE = process.cwd();

function fichiers(dossier: string, suffixes: readonly string[]): string[] {
  const trouves: string[] = [];
  for (const nom of readdirSync(dossier)) {
    if (nom === 'node_modules' || nom === '.next' || nom === '.git') continue;
    const chemin = path.join(dossier, nom);
    if (statSync(chemin).isDirectory()) {
      trouves.push(...fichiers(chemin, suffixes));
      continue;
    }
    if (suffixes.some((suffixe) => nom.endsWith(suffixe))) trouves.push(chemin);
  }
  return trouves;
}

describe('verrou commercial Shopify', () => {
  it('garde le type fermé et la raison activation-interdite dans le module de checkout', () => {
    const source = readFileSync(path.join(RACINE, 'lib/domain/checkout-shopify.ts'), 'utf8');
    expect(source).toMatch(/ouvert:\s*false/);
    expect(source).toMatch(/raison:\s*'activation-interdite'/);
    expect(source).not.toMatch(/ouvert:\s*true/);
    expect(source).not.toMatch(/\/cart\//);
  });

  it('reste fermé même avec tous les réglages préparatoires, sans URL de panier', () => {
    expect(
      checkoutShopify({
        SHOPIFY_CHECKOUT_ENABLED: 'true',
        SHOPIFY_PRODUIT_PUBLIE: 'true',
        SHOPIFY_PLAN_MENSUEL_VERIFIE: 'true',
        SHOPIFY_STORE_DOMAIN: 'ukgst1-rr.myshopify.com',
        SHOPIFY_VARIANT_ID: '48496758489177',
      }),
    ).toEqual({ ouvert: false, url: null, raison: 'activation-interdite' });
  });

  it('n’écrit aucun lien /cart/ dans l’application ni dans le domaine', () => {
    const cibles = [
      ...fichiers(path.join(RACINE, 'app'), ['.ts', '.tsx']),
      ...fichiers(path.join(RACINE, 'lib'), ['.ts', '.tsx']),
    ];
    const fautifs = cibles.filter((fichier) => readFileSync(fichier, 'utf8').includes('/cart/'));
    expect(fautifs).toEqual([]);
  });

  it('laisse les drapeaux Shopify et Stripe à false dans la pile de préproduction', () => {
    const compose = readFileSync(path.join(RACINE, 'infra/preproduction/compose.yml'), 'utf8');
    expect(compose).toMatch(/STRIPE_PAYMENTS_ENABLED:\s*'false'/);
    expect(compose).toMatch(/SHOPIFY_CHECKOUT_ENABLED:\s*'false'/);
    expect(compose).not.toMatch(/STRIPE_PAYMENTS_ENABLED:\s*'true'/);
    expect(compose).not.toMatch(/SHOPIFY_CHECKOUT_ENABLED:\s*'true'/);
  });
});
