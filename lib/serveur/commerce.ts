/**
 * Cycle de vie commercial : forfait, factures, remboursements, relances, revenus.
 * Les droits ne s'ouvrent qu'après un avis de paiement appliqué. Aucun montant n'est inventé.
 */

import { randomUUID } from 'node:crypto';
import { catalogueOffres, estCodeOffre, offreDuCatalogue, type CodeOffre } from '@/lib/domain/catalogue-offres';
import {
  calculerProrata,
  prochaineRelance,
  totauxRevenus,
  type TotauxRevenus,
} from '@/lib/domain/facturation-abonnement';
import { decisionDroit, type DroitForfait } from '@/lib/domain/permissions-forfait';
import { paiementPret } from '@/lib/domain/paiement';
import { calculerTaxesQuebec } from '@/lib/domain/taxes';
import type { Vue } from '@/lib/domain/communaute';
import { ErreurMetier } from './erreurs';
import { exigerEquipe } from './acces-equipe';
import { maintenantDe, stockageDe, type OptionsStockage } from './depots';
import type { FactureAbonnementStockee } from './modele-decrit';
import { abonnementDe } from './abonnement';

export async function forfaitDe(usagerId: string, options?: OptionsStockage): Promise<CodeOffre> {
  const abonnement = await abonnementDe(usagerId, options);
  if (!abonnement || abonnement.statut !== 'actif') return 'free';
  return abonnement.forfait ?? 'human-coach';
}

export async function exigerDroitForfait(
  usagerId: string,
  droit: DroitForfait,
  options?: OptionsStockage,
): Promise<void> {
  const abonnement = await abonnementDe(usagerId, options);
  const decision = decisionDroit({
    env: process.env,
    statut: abonnement?.statut ?? 'aucun',
    forfait: abonnement?.forfait ?? null,
    droit,
  });
  if (!decision.autorise) {
    throw new ErreurMetier('Cette fonction n’est pas comprise dans votre forfait.');
  }
}

export async function facturesDe(usagerId: string, options?: OptionsStockage): Promise<FactureAbonnementStockee[]> {
  return stockageDe(options).lire((d) => d.facturesAbonnement.liste({ usagerId }));
}

export async function enregistrerFactureDepuisAvis(
  entree: {
    usagerId: string;
    forfait: CodeOffre;
    stripeInvoiceId: string | null;
    statut: FactureAbonnementStockee['statut'];
    htCents: number;
    periodeDebut?: string | null;
    periodeFin?: string | null;
  },
  options?: OptionsStockage,
): Promise<FactureAbonnementStockee> {
  const taxes = calculerTaxesQuebec(entree.htCents);
  const facture: FactureAbonnementStockee = {
    id: randomUUID(),
    usagerId: entree.usagerId,
    forfait: entree.forfait,
    statut: entree.statut,
    htCents: taxes.htCents,
    tpsCents: taxes.tpsCents,
    tvqCents: taxes.tvqCents,
    ttcCents: taxes.ttcCents,
    devise: 'CAD',
    periodeDebut: entree.periodeDebut ?? null,
    periodeFin: entree.periodeFin ?? null,
    stripeInvoiceId: entree.stripeInvoiceId,
    creeLe: maintenantDe(options).toISOString(),
  };
  await stockageDe(options).transaction(async (d) => {
    if (entree.stripeInvoiceId) {
      const deja = await d.facturesAbonnement.liste({ stripeInvoiceId: entree.stripeInvoiceId });
      if (deja[0]) return;
    }
    await d.facturesAbonnement.inserer(facture);
  });
  return facture;
}

export async function enregistrerRemboursement(
  entree: { usagerId: string; factureId: string; montantCents: number; motif: string; stripeRefundId: string | null },
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const facture = await d.facturesAbonnement.trouver({ id: entree.factureId });
    if (!facture || facture.usagerId !== entree.usagerId) {
      throw new ErreurMetier('Cette facture n’existe pas.');
    }
    if (entree.stripeRefundId) {
      const deja = await d.remboursementsAbonnement.liste({ stripeRefundId: entree.stripeRefundId });
      if (deja[0]) return;
    }
    await d.remboursementsAbonnement.inserer({
      id: randomUUID(),
      usagerId: entree.usagerId,
      factureId: entree.factureId,
      montantCents: entree.montantCents,
      motif: entree.motif,
      stripeRefundId: entree.stripeRefundId,
      creeLe: maintenantDe(options).toISOString(),
    });
    await d.facturesAbonnement.modifier({ id: facture.id }, { statut: 'remboursee' });
  });
}

export async function noterRelance(
  usagerId: string,
  factureId: string | null,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const existantes = await d.relancesPaiement.liste({ usagerId });
    const suite = prochaineRelance(existantes.length);
    await d.relancesPaiement.inserer({
      id: randomUUID(),
      usagerId,
      factureId,
      rang: Math.min(suite.rang, 3),
      statut: suite.epuisee ? 'epuisee' : 'envoyee',
      creeLe: maintenantDe(options).toISOString(),
    });
  });
}

export async function changerForfaitLocal(
  usagerId: string,
  vers: CodeOffre,
  options?: OptionsStockage,
): Promise<ReturnType<typeof calculerProrata>> {
  if (!estCodeOffre(vers)) throw new ErreurMetier('Cette offre n’existe pas.');
  const actuel = await abonnementDe(usagerId, options);
  const de = actuel?.statut === 'actif' ? (actuel.forfait ?? 'human-coach') : 'free';
  const prorata = calculerProrata({ de, vers, joursRestants: 15, joursPeriode: 30 });
  // Un forfait payant ne s'ouvre qu'après l'avis Stripe. Ici on ne fait que calculer le prorata
  // et, pour un retour à FREE hors paiement, noter la résiliation locale.
  if (vers !== 'free') {
    throw new ErreurMetier('Le changement d’offre payante passe par Stripe, après confirmation du paiement.');
  }
  if (!paiementPret(process.env) && actuel?.statut !== 'actif') {
    throw new ErreurMetier('Le paiement n’est pas ouvert.');
  }
  const maintenant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    await d.abonnements.enregistrer({
      usagerId,
      statut: 'resilie',
      clientStripe: actuel?.clientStripe ?? null,
      abonnementStripe: actuel?.abonnementStripe ?? null,
      misAJourLe: maintenant,
      evenementLe: actuel?.evenementLe ?? null,
      forfait: 'free',
    });
  });
  return prorata;
}

function montantHtDepuisAvis(brut: unknown): number | null {
  if (brut === null || typeof brut !== 'object') return null;
  const objet = (brut as { data?: { object?: Record<string, unknown> } }).data?.object;
  if (!objet) return null;
  const candidats = [objet.amount_paid, objet.amount_due, objet.subtotal];
  for (const valeur of candidats) {
    if (typeof valeur === 'number' && Number.isInteger(valeur) && valeur >= 0) return valeur;
  }
  return null;
}

/** Enregistre facture, relance ou remboursement seulement si l'avis porte les montants. */
export async function appliquerAvisCommerce(brut: unknown, options?: OptionsStockage): Promise<void> {
  if (brut === null || typeof brut !== 'object') return;
  const evenement = brut as { type?: unknown; data?: { object?: Record<string, unknown> } };
  const type = typeof evenement.type === 'string' ? evenement.type : '';
  const objet = evenement.data?.object;
  if (!objet) return;
  const usagerId =
    typeof objet.metadata === 'object' && objet.metadata !== null
      ? (objet.metadata as { usagerId?: unknown }).usagerId
      : null;
  const client = typeof objet.customer === 'string' ? objet.customer : null;
  const compte =
    typeof usagerId === 'string'
      ? usagerId
      : client
        ? ((await stockageDe(options).lire((d) => d.abonnements.parClient(client)))?.usagerId ?? null)
        : null;
  if (!compte) return;
  const forfaitMeta =
    typeof objet.metadata === 'object' && objet.metadata !== null
      ? (objet.metadata as { forfait?: unknown }).forfait
      : null;
  const forfait =
    typeof forfaitMeta === 'string' && estCodeOffre(forfaitMeta) ? forfaitMeta : await forfaitDe(compte, options);

  if (type === 'invoice.paid' || type === 'invoice.payment_succeeded') {
    const ht = montantHtDepuisAvis(brut);
    if (ht === null) return;
    await enregistrerFactureDepuisAvis(
      {
        usagerId: compte,
        forfait,
        stripeInvoiceId: typeof objet.id === 'string' ? objet.id : null,
        statut: 'payee',
        htCents: ht,
      },
      options,
    );
  }
  if (type === 'invoice.payment_failed') {
    await noterRelance(compte, null, options);
  }
  if (type === 'charge.refunded') {
    const montant = typeof objet.amount_refunded === 'number' ? objet.amount_refunded : null;
    const factureId = typeof objet.invoice === 'string' ? objet.invoice : null;
    if (montant === null || montant <= 0 || factureId === null) return;
    const facture = (
      await stockageDe(options).lire((d) => d.facturesAbonnement.liste({ stripeInvoiceId: factureId }))
    )[0];
    if (!facture) return;
    await enregistrerRemboursement(
      {
        usagerId: compte,
        factureId: facture.id,
        montantCents: montant,
        motif: 'Remboursement Stripe',
        stripeRefundId: typeof objet.id === 'string' ? objet.id : null,
      },
      options,
    );
  }
}

export interface TableauRevenus {
  totaux: TotauxRevenus;
  factures: FactureAbonnementStockee[];
  vide: boolean;
}

/** Revenus réellement enregistrés après un avis Stripe. Sans avis, le tableau est vide. */
export async function revenusPourEquipe(vue: Vue, options?: OptionsStockage): Promise<TableauRevenus> {
  exigerEquipe(vue);
  return stockageDe(options).lire(async (d) => {
    const toutes = await d.facturesAbonnement.liste();
    const factures = toutes.filter((f) => f.stripeInvoiceId !== null);
    const ids = new Set(factures.map((f) => f.id));
    const remboursements = (await d.remboursementsAbonnement.liste()).filter((r) => ids.has(r.factureId));
    const totaux = totauxRevenus(factures, remboursements);
    return { totaux, factures, vide: factures.length === 0 };
  });
}

export function comparateurOffres() {
  return catalogueOffres().map((offre) => ({
    ...offre,
    nom: offre.nomFr,
  }));
}

export function offreDemandee(code: string) {
  if (!estCodeOffre(code)) throw new ErreurMetier('Cette offre n’existe pas.');
  return offreDuCatalogue(code);
}
