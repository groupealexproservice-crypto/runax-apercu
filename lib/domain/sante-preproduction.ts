/**
 * Contrôle de santé d’une préproduction locale. Aucun appel vers runax.ca.
 * La route /api/sante reste { etat: "ok" | "indisponible", commit: SHA | null }.
 */

export interface ObservationSantePreproduction {
  santeStatut: number;
  santeCorps: unknown;
  robots: string | null;
  shopifyWebhook: number;
  stripeWebhook: number;
}

const HOTES_INTERDITS = new Set(['runax.ca', 'www.runax.ca']);

export function cibleSantePreproduction(url: string): { ok: true; origine: string } | { ok: false; raison: string } {
  const brut = url.trim();
  if (brut === '') return { ok: false, raison: 'Indiquer --url d’une préproduction locale ou de test.' };
  let lu: URL;
  try {
    lu = new URL(brut);
  } catch {
    return { ok: false, raison: 'URL de préproduction illisible.' };
  }
  if (lu.protocol !== 'http:' && lu.protocol !== 'https:') {
    return { ok: false, raison: 'L’URL de préproduction doit être en http ou https.' };
  }
  if (HOTES_INTERDITS.has(lu.hostname.toLowerCase())) {
    return { ok: false, raison: 'Cette commande ne vise pas runax.ca.' };
  }
  return { ok: true, origine: lu.origin };
}

function etatSante(corps: unknown): string | null {
  if (corps === null || typeof corps !== 'object') return null;
  const etat = (corps as { etat?: unknown }).etat;
  return typeof etat === 'string' ? etat : null;
}

/** Écarts observés. Vide si la préproduction répond comme attendu : stockage ok, paiements fermés, hors index. */
export function verdictSantePreproduction(obs: ObservationSantePreproduction): string[] {
  const ecarts: string[] = [];
  if (obs.santeStatut !== 200 || etatSante(obs.santeCorps) !== 'ok') {
    ecarts.push('/api/sante doit répondre 200 {"etat":"ok"}.');
  }
  const robots = (obs.robots ?? '').toLowerCase();
  if (!robots.includes('noindex')) {
    ecarts.push('La réponse de santé doit rester noindex.');
  }
  if (obs.shopifyWebhook !== 404) {
    ecarts.push('Le webhook Shopify doit répondre 404 tant que le checkout est fermé.');
  }
  if (obs.stripeWebhook !== 404) {
    ecarts.push('Le webhook Stripe doit répondre 404 tant que le paiement est coupé.');
  }
  return ecarts;
}
