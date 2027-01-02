/**
 * Abonnement au coaching humain : persistance et application idempotente des événements Stripe.
 * Aucun appel réseau ici.
 */

import type { Vue } from '@/lib/domain/communaute';
import { lireEvenementStripe, statutApresEvenement, type StatutAbonnement } from '@/lib/domain/paiement';
import { exigerEquipe } from './acces-equipe';
import { maintenantDe, stockageDe, type OptionsStockage } from './depots';
import type { AbonnementStocke } from './modele';
import { estCodeOffre, type CodeOffre } from '@/lib/domain/catalogue-offres';

function forfaitDepuisEvenement(brut: unknown): CodeOffre | null {
  if (brut === null || typeof brut !== 'object') return null;
  const data = (brut as { data?: { object?: { metadata?: { forfait?: unknown } } } }).data;
  const code = data?.object?.metadata?.forfait;
  return typeof code === 'string' && estCodeOffre(code) ? code : null;
}

export type ResultatEvenement = 'applique' | 'ignore' | 'deja-vu' | 'illisible';

export async function abonnementDe(usagerId: string, options?: OptionsStockage): Promise<AbonnementStocke | null> {
  return stockageDe(options).lire((d) => d.abonnements.de(usagerId));
}

export interface AbonnementSuivi {
  usagerId: string;
  pseudo: string;
  statut: StatutAbonnement;
  misAJourLe: string;
  clientConnu: boolean;
}

/** Liste pour l'administration : pseudo et statut, sans identifiant Stripe. */
export async function abonnementsPourSuivi(vue: Vue, options?: OptionsStockage): Promise<AbonnementSuivi[]> {
  exigerEquipe(vue);
  return stockageDe(options).lire(async (d) => {
    const abonnements = await d.abonnements.lister();
    const usagers = await d.usagers.parIds(abonnements.map((a) => a.usagerId));
    const pseudoDe = new Map(usagers.map((u) => [u.id, u.pseudo]));
    return abonnements.map((a) => ({
      usagerId: a.usagerId,
      pseudo: pseudoDe.get(a.usagerId) ?? 'Compte retiré',
      statut: a.statut,
      misAJourLe: a.misAJourLe,
      clientConnu: a.clientStripe !== null,
    }));
  });
}

/** Note l'événement puis met à jour le statut. Un même identifiant Stripe ne s'applique qu'une fois. */
export async function appliquerEvenementPaiement(brut: unknown, options?: OptionsStockage): Promise<ResultatEvenement> {
  const lu = lireEvenementStripe(brut);
  if (!lu) return 'illisible';
  const maintenant = maintenantDe(options).toISOString();
  return stockageDe(options).transaction(async (d) => {
    const neuf = await d.evenementsPaiement.noter({ id: lu.id, typeEvenement: lu.type, recuLe: maintenant });
    if (!neuf) return 'deja-vu';
    const statut = statutApresEvenement(lu.type, lu.statutObjet);
    if (!statut) return 'ignore';
    let usagerId = lu.usagerId;
    if (usagerId === null && lu.clientStripe !== null) {
      usagerId = (await d.abonnements.parClient(lu.clientStripe))?.usagerId ?? null;
    }
    if (usagerId === null || !(await d.usagers.parId(usagerId))) return 'ignore';
    const actuel = await d.abonnements.de(usagerId);
    // Seule l'horloge Stripe déjà retenue écarte un avis plus ancien. L'heure de réception ne le fait pas.
    const instantEvenement = lu.creeLe === null ? maintenant : new Date(lu.creeLe * 1000).toISOString();
    if (actuel?.evenementLe && lu.creeLe !== null && actuel.evenementLe > instantEvenement) return 'ignore';
    const forfaitLu = forfaitDepuisEvenement(brut);
    await d.abonnements.enregistrer({
      usagerId,
      statut,
      clientStripe: lu.clientStripe ?? actuel?.clientStripe ?? null,
      abonnementStripe: lu.abonnementStripe ?? actuel?.abonnementStripe ?? null,
      misAJourLe: instantEvenement,
      evenementLe: lu.creeLe === null ? (actuel?.evenementLe ?? null) : instantEvenement,
      forfait: forfaitLu ?? actuel?.forfait ?? (statut === 'actif' ? 'human-coach' : 'free'),
    });
    return 'applique';
  });
}
