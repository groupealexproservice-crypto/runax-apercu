/**
 * Textes de la page Abonnement, par langue. La version anglaise a le même type que la version française : un texte
 * oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide et que les listes ont la même
 * longueur. Le prix et les taux viennent de lib/domain/taxes.ts, écrits à la manière de chaque langue ; les montants du
 * tableau sont calculés par la page. Traduction à relire avant de publier l'anglais (docs/a-confirmer.md).
 */
import type { StatutAbonnement } from '@/lib/domain/paiement';
import { TAUX_TPS, TAUX_TVQ, formaterTaux, prixMensuel } from '@/lib/domain/taxes';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { textesParLangue } from '@/lib/i18n/typographie';

const fr = {
  metaTitre: 'Coaching humain',
  description: `Coaching humain ${MARQUE} : ${prixMensuel('fr')} CA par mois, avant taxes. Le paiement n'est pas encore activé.`,
  kicker: `${MARQUE} · Coaching humain`,
  titre: 'Coaching humain',
  lead: `Le coaching humain coûte ${prixMensuel('fr')} CA par mois, avant taxes. Le paiement n'est pas encore en service : le site ne prend aucune commande.`,
  badge: 'Paiement non activé',
  prix: {
    titre: 'Prix pour le Québec',
    legende: 'Détail du prix mensuel',
    element: 'Élément',
    montant: 'Montant',
    ht: 'Coaching humain, avant taxes',
    tps: `TPS (${formaterTaux(TAUX_TPS, 'fr')})`,
    tvq: `TVQ (${formaterTaux(TAUX_TVQ, 'fr')}), calculée sur le prix avant taxes`,
    total: 'Total par mois, taxes incluses',
    note: "Montants calculés pour le Québec. Les autres provinces seront précisées avant l'ouverture des paiements.",
  },
  facture: {
    titre: 'Facture',
    /** Marque « {ttc} ». */
    fermee: 'Aucune facture n’est émise. Le brouillon reste à {ttc} TTC Québec. Rien n’est encaissé.',
  },
  nonDecide: {
    titre: "Ce qui n'est pas encore décidé",
    liste: [
      'Le détail de ce que comprend le coaching humain sera précisé avant l’ouverture.',
      "Les conditions de résiliation seront publiées avec les conditions d'utilisation.",
      "Le mode de paiement n'est pas activé : aucune carte n'est demandée.",
    ],
  },
  paiement: {
    ouvert: 'Paiement ouvert',
    ferme: 'Le paiement n’est pas encore ouvert.',
    retour:
      'Stripe vous a renvoyé ici. Le statut du coaching s’affiche lorsque l’avis de paiement est reçu : cette page seule ne confirme aucun débit.',
    annule: 'La page de paiement a été fermée. Rien n’a été débité.',
    statut: 'Statut actuel : <fort>{statut}</fort>',
    statuts: {
      aucun: 'aucun abonnement',
      incomplet: 'paiement à terminer',
      actif: 'actif',
      impaye: 'paiement refusé',
      resilie: 'résilié',
    } satisfies Record<StatutAbonnement, string>,
    payer: 'Continuer vers le paiement sécurisé',
    gerer: 'Gérer ou annuler l’abonnement',
    connexion: 'Connectez-vous pour continuer vers le paiement',
    shopifyTitre: 'Paiement Shopify',
    shopifyBrouillon: `Le produit « ${MARQUE} — Coaching humain personnalisé » est en brouillon à ${prixMensuel('fr')} CA. Le checkout n’est pas ouvert.`,
    shopifyPlanManquant: `Le produit « ${MARQUE} — Coaching humain personnalisé » n’a pas de plan mensuel vérifié. Un panier à ${prixMensuel('fr')} CA ne serait pas un abonnement. Le checkout n’est pas ouvert.`,
    shopifyPanierNonRecurrent:
      'Un panier Shopify sans plan de vente attaché ne serait pas un abonnement mensuel. Le checkout n’est pas ouvert.',
    shopifyPret: 'Le checkout Shopify est préparé. Aucun débit n’est confirmé par cette page seule.',
    shopifyLien: 'Continuer vers le checkout Shopify',
  },
};

export type TextesAbonnement = typeof fr;

const en: TextesAbonnement = {
  metaTitre: 'Human coaching',
  description: `${MARQUE} human coaching at ${prixMensuel('en')} per month, before tax. Payment is not activated yet.`,
  kicker: `${MARQUE} · Human coaching`,
  titre: 'Human coaching',
  lead: `Human coaching costs ${prixMensuel('en')} per month, before tax. Payment is not in service yet: the site takes no orders.`,
  badge: 'Payment not activated',
  prix: {
    titre: 'Price for Québec',
    legende: 'Monthly price breakdown',
    element: 'Item',
    montant: 'Amount',
    ht: 'Human coaching, before tax',
    tps: `GST (${formaterTaux(TAUX_TPS, 'en')})`,
    tvq: `QST (${formaterTaux(TAUX_TVQ, 'en')}), calculated on the price before taxes`,
    total: 'Total per month, taxes included',
    note: 'Amounts calculated for Québec. Other provinces will be specified before payments open.',
  },
  facture: {
    titre: 'Invoice',
    fermee: 'No invoice is issued. The draft stays at {ttc} including Québec tax. Nothing is collected.',
  },
  nonDecide: {
    titre: 'Not decided yet',
    liste: [
      'What human coaching includes will be set out before opening.',
      'The cancellation terms will be published with the terms of use.',
      'Payment is not activated: no card is requested.',
    ],
  },
  paiement: {
    ouvert: 'Payment open',
    ferme: 'Payment is not open yet.',
    retour:
      'Stripe sent you back here. The coaching status appears once the payment notice is received: this page alone does not confirm any charge.',
    annule: 'The payment page was closed. Nothing was charged.',
    statut: 'Current status: <fort>{statut}</fort>',
    statuts: {
      aucun: 'no subscription',
      incomplet: 'payment to complete',
      actif: 'active',
      impaye: 'payment declined',
      resilie: 'cancelled',
    },
    payer: 'Continue to secure payment',
    gerer: 'Manage or cancel the subscription',
    connexion: 'Sign in to continue to payment',
    shopifyTitre: 'Shopify payment',
    shopifyBrouillon: `The product “${MARQUE} — Coaching humain personnalisé” is a draft at ${prixMensuel('en')}. Checkout is not open.`,
    shopifyPlanManquant: `The product “${MARQUE} — Coaching humain personnalisé” has no verified monthly plan. A ${prixMensuel('en')} cart would not be a subscription. Checkout is not open.`,
    shopifyPanierNonRecurrent:
      'A Shopify cart without an attached selling plan would not be a monthly subscription. Checkout is not open.',
    shopifyPret: 'Shopify checkout is prepared. This page alone does not confirm a charge.',
    shopifyLien: 'Continue to Shopify checkout',
  },
};

export const textesAbonnement = textesParLangue<TextesAbonnement>({ fr, en });
