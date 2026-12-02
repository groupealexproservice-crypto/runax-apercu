// Boutique : lecture des produits par l'API Storefront de Shopify et création d'un panier.
// Le paiement se fait toujours chez Shopify (adresse checkoutUrl renvoyée par Shopify).
// Rien n'est écrit dans la boutique, aucun prix n'est fixé ici.

import { erreur, lireJson } from './http.mjs';

const REQ_PRODUITS = `query Produits($n: Int!) {
  products(first: $n, sortKey: BEST_SELLING) {
    nodes {
      id title handle description availableForSale onlineStoreUrl
      featuredImage { url altText width height }
      priceRange { minVariantPrice { amount currencyCode } maxVariantPrice { amount currencyCode } }
      variants(first: 30) { nodes { id title availableForSale price { amount currencyCode } } }
    }
  }
}`;

const REQ_PANIER = `mutation Panier($lignes: [CartLineInput!]!) {
  cartCreate(input: { lines: $lignes }) { cart { checkoutUrl } userErrors { field message } }
}`;

export function routesBoutique(r, h) {
  const b = h.conf.boutique;
  let cache = null;

  async function storefront(query, variables) {
    const url = b.apiUrl || `https://${b.domaine}/api/${b.version}/graphql.json`;
    const rep = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': b.jeton },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(8000),
    });
    if (!rep.ok) throw new Error(`Shopify a répondu ${rep.status}`);
    const json = await rep.json();
    if (json.errors?.length) throw new Error(json.errors[0].message);
    return json.data;
  }

  r.get('/api/boutique', async (ctx) => {
    h.exigerConnexion(ctx);
    if (!b.domaine) return { configure: 'non' };
    const base = { domaine: b.domaine, url: `https://${b.domaine}` };
    if (!b.jeton) return { configure: 'lien', ...base };
    if (cache && Date.now() - cache.le < 5 * 60e3) return { configure: 'complet', ...base, produits: cache.produits };
    try {
      const data = await storefront(REQ_PRODUITS, { n: 24 });
      const produits = data.products.nodes.map((p) => ({
        id: p.id, titre: p.title, handle: p.handle, description: p.description, disponible: p.availableForSale,
        url: p.onlineStoreUrl || `https://${b.domaine}/products/${p.handle}`,
        image: p.featuredImage ? { url: p.featuredImage.url, alt: p.featuredImage.altText || p.title } : null,
        prixMin: p.priceRange.minVariantPrice, prixMax: p.priceRange.maxVariantPrice,
        variantes: p.variants.nodes.map((v) => ({ id: v.id, titre: v.title, disponible: v.availableForSale, prix: v.price })),
      }));
      cache = { le: Date.now(), produits };
      return { configure: 'complet', ...base, produits };
    } catch (e) {
      h.journal.error('[boutique]', e.message);
      return { configure: 'complet', ...base, produits: null, erreur: 'La boutique ne répond pas pour l’instant. Tu peux l’ouvrir directement.' };
    }
  });

  r.post('/api/boutique/panier', async (ctx) => {
    h.exigerConnexion(ctx);
    h.limiter(`panier:${ctx.utilisateur.id}`, 20, 3600e3);
    if (!b.domaine || !b.jeton) throw erreur(400, 'boutique_non_configuree', 'La boutique n’est pas reliée à l’application.');
    const corps = await lireJson(ctx.req);
    const lignes = (Array.isArray(corps.lignes) ? corps.lignes : []).slice(0, 30).map((l) => ({
      merchandiseId: String(l.variante || ''), quantity: Math.max(1, Math.min(10, Math.round(Number(l.quantite) || 1))),
    })).filter((l) => /^gid:\/\/shopify\/ProductVariant\/\d+$/.test(l.merchandiseId));
    if (!lignes.length) throw erreur(400, 'panier_vide', 'Ton panier est vide.');
    try {
      const data = await storefront(REQ_PANIER, { lignes });
      const res = data.cartCreate;
      if (res.userErrors?.length) throw erreur(400, 'panier_refuse', res.userErrors[0].message);
      return { checkoutUrl: res.cart.checkoutUrl };
    } catch (e) {
      if (e.statut) throw e;
      throw erreur(502, 'boutique_indisponible', 'La boutique ne répond pas. Réessaie ou ouvre-la directement.');
    }
  });
}
