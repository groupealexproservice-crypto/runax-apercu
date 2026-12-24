/**
 * Connexions à un fournisseur : la personne autorise, puis retire. Retirer coupe la réception aussitôt ; les sorties déjà
 * reçues restent au journal, sauf si elle demande de les supprimer aussi.
 */
import { randomBytes } from 'node:crypto';
import type { FournisseurConnecteur, StatutReception } from '@/lib/domain/connecteurs';
import { actualiserContributions } from './contributions';
import { ErreurConflit, maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { retirerSortie } from './journal';
import type { ConnexionStockee } from './modele-decrit';

/** État d'une connexion, pour la personne : ce qui est arrivé, ce qui attend, ce qui n'a pas pu être traité. */
export interface EtatConnexion extends ConnexionStockee {
  enAttente: number;
  enEchec: number;
  /** Sorties du journal venues de ce fournisseur. */
  sorties: number;
}

export async function etatConnexions(usagerId: string, options?: OptionsStockage): Promise<EtatConnexion[]> {
  return stockageDe(options).lire(async (d) => {
    const connexions = await d.connexions.liste({ usagerId });
    const sorties = connexions.length === 0 ? [] : await d.sorties.deAuteur(usagerId);
    const etats: EtatConnexion[] = [];
    for (const connexion of connexions) {
      const { fournisseur } = connexion;
      const parStatut = await d.receptions.grouper('statut', 'essais', { usagerId, fournisseur });
      const nombre = (statut: StatutReception) => parStatut.find((groupe) => groupe.cle === statut)?.lignes ?? 0;
      etats.push({
        ...connexion,
        enAttente: nombre('attente'),
        enEchec: nombre('echec'),
        sorties: sorties.filter((sortie) => sortie.sourceExterne === fournisseur).length,
      });
    }
    return etats;
  });
}

/** Ouvre la connexion, ou la rouvre après un retrait. Un compte chez un fournisseur n'est relié qu'à une personne. */
export async function connecterCompte(
  usagerId: string,
  fournisseur: FournisseurConnecteur,
  compteExterne: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId, { sansCle: true }))) {
      throw ErreurMetier.traduite('account.errors.accountNotFound');
    }
    if (await d.connexions.trouver({ usagerId, fournisseur, compteExterne, statut: 'active' })) return;
    try {
      await d.connexions.enregistrer({
        usagerId,
        fournisseur,
        compteExterne,
        statut: 'active',
        ouverteLe: maintenantDe(options).toISOString(),
        retireeLe: null,
        retireePar: null,
        dernierMessageLe: null,
      });
    } catch (erreur) {
      if (erreur instanceof ErreurConflit) throw ErreurMetier.traduite('connections.taken');
      throw erreur;
    }
  });
}

/**
 * Relie le connecteur d'essai à un compte fictif, tiré au sort ; après un retrait, le même compte revient, comme il
 * reviendrait chez un vrai fournisseur.
 */
export async function connecterEssai(usagerId: string, options?: OptionsStockage): Promise<void> {
  const avant = await stockageDe(options).lire((d) => d.connexions.trouver({ usagerId, fournisseur: 'essai' }));
  const compte = avant?.compteExterne ?? `essai-${randomBytes(6).toString('hex')}`;
  await connecterCompte(usagerId, 'essai', compte, options);
}

/** Ferme une connexion et laisse de côté ce qui n'est pas encore traité : son contenu s'efface. */
export async function fermerConnexion(
  d: Depots,
  { usagerId, fournisseur }: Pick<ConnexionStockee, 'usagerId' | 'fournisseur'>,
  retireePar: 'personne' | 'source',
  retireeLe: string,
  instant: Date,
): Promise<void> {
  await d.connexions.modifier({ usagerId, fournisseur }, { statut: 'retiree', retireeLe, retireePar });
  await d.receptions.modifier(
    { usagerId, fournisseur, statut: ['attente', 'echec'] },
    {
      statut: 'ignoree',
      raison: 'acces-retire',
      contenu: null,
      prochainEssaiLe: null,
      traiteeLe: instant.toISOString(),
    },
  );
}

/**
 * La personne retire l'accès. Avec `avecSorties`, les sorties de ce fournisseur quittent aussi le journal et les
 * challenges ; elles reviendraient si elle rouvrait la connexion, au contraire d'une sortie supprimée une par une.
 */
export async function retirerAcces(
  usagerId: string,
  fournisseur: FournisseurConnecteur,
  avecSorties: boolean,
  options?: OptionsStockage,
): Promise<void> {
  const instant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId, { sansCle: true });
    const connexion = await d.connexions.trouver({ usagerId, fournisseur });
    if (!connexion) throw ErreurMetier.traduite('connections.notFound');
    if (connexion.statut === 'active') {
      await fermerConnexion(d, connexion, 'personne', instant.toISOString(), instant);
    }
    if (!avecSorties) return;
    for (const sortie of await d.sorties.deAuteur(usagerId)) {
      if (sortie.sourceExterne === fournisseur) await retirerSortie(d, sortie);
    }
    await actualiserContributions(d, usagerId, instant);
  });
}

/** Connexions d'une personne, pour l'export de son compte. */
export async function connexionsPourExport(d: Depots, usagerId: string): Promise<Record<string, unknown>> {
  return {
    autorisations: (await d.connexions.liste({ usagerId })).map((c) => ({
      fournisseur: c.fournisseur,
      compteExterne: c.compteExterne,
      statut: c.statut,
      ouverteLe: c.ouverteLe,
      retireeLe: c.retireeLe,
      retireePar: c.retireePar,
      dernierMessageLe: c.dernierMessageLe,
    })),
    // Messages des trente derniers jours. L'activité décrite n'est gardée que tant que le message n'est pas traité.
    messages: (await d.receptions.liste({ usagerId })).map((r) => ({
      fournisseur: r.fournisseur,
      evenement: r.evenementId,
      geste: r.geste,
      emisLe: r.emisLe,
      recuLe: r.recueLe,
      statut: r.statut,
      raison: r.raison,
      traiteLe: r.traiteeLe,
      activite: r.contenu,
    })),
    // Activités à ne pas remettre au journal : supprimées par vous, ou chez le fournisseur.
    activitesEcartees: (await d.sortiesEcartees.liste({ usagerId })).map((e) => ({
      fournisseur: e.fournisseur,
      identifiant: e.identifiant,
      par: e.par,
      ecarteeLe: e.ecarteeLe,
    })),
  };
}
