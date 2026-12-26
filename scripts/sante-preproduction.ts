/**
 * Contrôle de santé d’une préproduction déjà démarrée. Aucun déploiement.
 * Refuse runax.ca. N’affiche aucun secret.
 *
 *   npm run preprod:sante -- --url http://localhost:3101
 */
import { cibleSantePreproduction, verdictSantePreproduction } from '@/lib/domain/sante-preproduction';

function argumentUrl(): string {
  const index = process.argv.indexOf('--url');
  if (index >= 0) return process.argv[index + 1] ?? '';
  return (process.env.RUNAX_PREPROD_URL ?? '').trim();
}

async function lireJson(reponse: Response): Promise<unknown> {
  try {
    return (await reponse.json()) as unknown;
  } catch {
    return null;
  }
}

const cible = cibleSantePreproduction(argumentUrl());
if (!cible.ok) {
  console.error(cible.raison);
  process.exit(1);
}

const sante = await fetch(`${cible.origine}/api/sante`, { redirect: 'manual' });
const corps = await lireJson(sante);
const shopify = await fetch(`${cible.origine}/api/shopify/webhook`, { method: 'POST', body: '{}' });
const stripe = await fetch(`${cible.origine}/api/stripe/webhook`, { method: 'POST', body: '{}' });
const ecarts = verdictSantePreproduction({
  santeStatut: sante.status,
  santeCorps: corps,
  robots: sante.headers.get('x-robots-tag'),
  shopifyWebhook: shopify.status,
  stripeWebhook: stripe.status,
});

if (ecarts.length > 0) {
  for (const ecart of ecarts) console.error(ecart);
  process.exit(1);
}

console.log(`Préproduction saine sur ${cible.origine} : stockage ok, paiements fermés, hors index.`);
