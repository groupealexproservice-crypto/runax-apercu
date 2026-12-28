/**
 * Messages des connecteurs. Un message est d'abord gardé, une seule fois par événement, puis appliqué aussitôt. Un échec
 * se reprend plus tard, un nombre borné de fois (lib/domain/essais.ts) ; ensuite il attend une décision de l'équipe.
 *
 * Les messages arrivent dans n'importe quel ordre : l'instant du changement chez le fournisseur décide, jamais l'ordre
 * d'arrivée. Ce que la personne a corrigé ou supprimé l'emporte toujours sur ce que le fournisseur envoie.
 *
 * Ordre des verrous : le compte, le message, puis la sortie et les compteurs (lib/serveur/contributions.ts).
 */
import { randomUUID } from 'node:crypto';
import type { Vue } from '@/lib/domain/communaute';
import {
  lireActiviteRecue,
  sortieDeSource,
  STATUTS_RECEPTION,
  type ActiviteRecue,
  type EvenementRecu,
  type FournisseurConnecteur,
  type RaisonReception,
  type StatutReception,
} from '@/lib/domain/connecteurs';
import { delaiAvantEssai } from '@/lib/domain/essais';
import { exigerEquipe } from './acces-equipe';
import { noterEvenement } from './audit';
import { fermerConnexion } from './connexions';
import { actualiserContributions } from './contributions';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier, natureDe } from './erreurs';
import { origineDeSortie, retirerSortie, sortieNeuve } from './journal';
import type { ReceptionStockee } from './modele-decrit';

export interface OptionsReception extends OptionsStockage {
  journal?: Pick<Console, 'warn'>;
}

/** Messages repris à chaque tour de tâches. */
const LOT = 50;

/** Garde un message et l'applique. Le même événement, envoyé de nouveau, ne change rien. */
export async function recevoirEvenement(
  fournisseur: FournisseurConnecteur,
  evenement: EvenementRecu,
  options?: OptionsReception,
): Promise<'nouveau' | 'deja-recu'> {
  const instant = maintenantDe(options).toISOString();
  const id = randomUUID();
  const { nouveau, connue } = await stockageDe(options).transaction(async (d) => {
    const connexion = await d.connexions.trouver({
      fournisseur,
      compteExterne: evenement.compte,
      statut: 'active',
    });
    // Le compte peut être en cours de suppression : le verrou l'attend, puis dit s'il existe encore.
    const usagerId =
      connexion && (await d.usagers.verrouiller(connexion.usagerId, { sansCle: true })) ? connexion.usagerId : null;
    const commun = {
      id,
      fournisseur,
      evenementId: evenement.id,
      usagerId,
      geste: evenement.geste,
      emisLe: evenement.emisLe,
      essais: 0,
      recueLe: instant,
    };
    const reception: ReceptionStockee =
      usagerId === null
        ? {
            ...commun,
            contenu: null,
            statut: 'ignoree',
            raison: 'compte-inconnu',
            prochainEssaiLe: null,
            traiteeLe: instant,
          }
        : {
            ...commun,
            contenu: evenement.activite,
            statut: 'attente',
            raison: null,
            prochainEssaiLe: instant,
            traiteeLe: null,
          };
    return { nouveau: await d.receptions.insererSiNouveau(reception), connue: usagerId !== null };
  });
  if (!nouveau) return 'deja-recu';
  if (connue) await traiter(id, options);
  return 'nouveau';
}

/** Applique un message en attente, ou note son échec. Null s'il n'attendait plus. */
async function traiter(id: string, options?: OptionsReception): Promise<StatutReception | null> {
  const stockage = stockageDe(options);
  const instant = maintenantDe(options);
  try {
    return await stockage.transaction(async (d) => {
      const reception = await receptionEnAttente(d, id);
      if (!reception) return null;
      const { usagerId, fournisseur } = reception;
      const raison = await appliquer(d, reception, instant);
      const statut = raison === null ? 'appliquee' : 'ignoree';
      const traiteeLe = instant.toISOString();
      await d.receptions.modifier(
        { id },
        { statut, raison, contenu: null, essais: reception.essais + 1, prochainEssaiLe: null, traiteeLe },
      );
      await d.connexions.modifier({ usagerId, fournisseur }, { dernierMessageLe: traiteeLe });
      return statut;
    });
  } catch (erreur) {
    // Ni le message d'une erreur de base, ni celui d'un connecteur ne sont journalisés : ils peuvent citer des valeurs.
    (options?.journal ?? console).warn(`[connecteurs] message non appliqué (${natureDe(erreur)}).`);
    return stockage.transaction((d) => noterEchec(d, id, instant));
  }
}

/** Le message, s'il attend encore, sous le verrou de son compte puis le sien. */
async function receptionEnAttente(d: Depots, id: string): Promise<(ReceptionStockee & { usagerId: string }) | null> {
  const usagerId = (await d.receptions.trouver({ id }))?.usagerId ?? null;
  if (usagerId === null || !(await d.usagers.verrouiller(usagerId, { sansCle: true }))) return null;
  const reception = await d.receptions.trouver({ id, statut: 'attente' }, { verrouiller: true });
  return reception && { ...reception, usagerId };
}

async function noterEchec(d: Depots, id: string, instant: Date): Promise<StatutReception | null> {
  const reception = await receptionEnAttente(d, id);
  if (!reception) return null;
  const essais = reception.essais + 1;
  const delai = delaiAvantEssai(essais);
  const statut = delai === null ? 'echec' : 'attente';
  await d.receptions.modifier(
    { id },
    {
      statut,
      raison: 'erreur',
      essais,
      prochainEssaiLe: delai === null ? null : new Date(instant.getTime() + delai).toISOString(),
      traiteeLe: delai === null ? instant.toISOString() : null,
    },
  );
  return statut;
}

/** Ce que le message change. Renvoie la raison pour laquelle il n'a rien changé, ou null. */
async function appliquer(
  d: Depots,
  { usagerId, fournisseur, geste, emisLe, recueLe, contenu }: ReceptionStockee & { usagerId: string },
  instant: Date,
): Promise<RaisonReception | null> {
  const connexion = await d.connexions.trouver({ usagerId, fournisseur });
  if (connexion?.statut !== 'active') return 'acces-retire';
  if (geste === 'retrait') {
    // Un retrait d'avant la connexion en cours : la personne l'a rouverte depuis.
    if (emisLe < connexion.ouverteLe) return 'plus-ancien';
    await fermerConnexion(d, connexion, 'source', emisLe, instant);
    return null;
  }
  // Reçu sous une autorisation retirée depuis : celle d'aujourd'hui ne le remet pas au journal.
  if (recueLe < connexion.ouverteLe) return 'acces-retire';
  const changement = { usagerId, fournisseur, emisLe, instant };
  if (geste === 'suppression') return appliquerSuppression(d, changement, (contenu as { id: string }).id);
  const activite = lireActiviteRecue(contenu);
  if (activite === null) throw new Error('Activité gardée illisible.');
  return appliquerActivite(d, changement, activite);
}

interface Changement {
  usagerId: string;
  fournisseur: FournisseurConnecteur;
  emisLe: string;
  instant: Date;
}

/** Une activité écartée ne revient pas ; supprimée à la source, elle revient si la source la rétablit ensuite. */
async function raisonDEcarter(
  d: Depots,
  { usagerId, fournisseur, emisLe }: Changement,
  identifiant: string,
): Promise<RaisonReception | null> {
  const ecartee = await d.sortiesEcartees.trouver({ usagerId, fournisseur, identifiant });
  if (ecartee === null) return null;
  if (ecartee.par === 'personne') return 'ecartee';
  return emisLe <= ecartee.ecarteeLe ? 'plus-ancien' : null;
}

async function appliquerActivite(
  d: Depots,
  changement: Changement,
  activite: ActiviteRecue,
): Promise<RaisonReception | null> {
  const { usagerId, fournisseur, emisLe, instant } = changement;
  const ecartee = await raisonDEcarter(d, changement, activite.id);
  if (ecartee !== null) return ecartee;
  const existante = await d.sorties.parIdentifiantExterne(usagerId, fournisseur, activite.id);
  if (existante?.versionSource && emisLe < existante.versionSource) return 'plus-ancien';
  if (existante?.chiffresCorriges) return 'corrigee';
  const lue = sortieDeSource(activite, instant);
  if (typeof lue === 'string') return lue;

  if (existante) {
    // Les chiffres suivent la source ; le titre, le type de séance, les notes et le ressenti sont à la personne.
    const { type, titre, notes, ressenti, rpe } = existante;
    await d.sorties.modifier(existante.id, {
      ...lue.valeur,
      ...lue.depart,
      type,
      titre,
      notes,
      ressenti,
      rpe,
      versionSource: emisLe,
      chiffresCorriges: false,
      modifieLe: instant.toISOString(),
      accordsNotes: existante.accordsNotes ?? null,
    });
  } else {
    await d.sorties.inserer({
      ...sortieNeuve(usagerId, lue.valeur, 'connecteur', instant),
      ...(await origineDeSortie(d, usagerId)),
      ...lue.depart,
      sourceExterne: fournisseur,
      identifiantExterne: activite.id,
      versionSource: emisLe,
    });
    await d.sortiesEcartees.supprimer({ usagerId, fournisseur, identifiant: activite.id });
  }
  await actualiserContributions(d, usagerId, instant);
  return null;
}

async function appliquerSuppression(
  d: Depots,
  changement: Changement,
  identifiant: string,
): Promise<RaisonReception | null> {
  const { usagerId, fournisseur, emisLe, instant } = changement;
  const ecartee = await raisonDEcarter(d, changement, identifiant);
  if (ecartee !== null) return ecartee;
  const existante = await d.sorties.parIdentifiantExterne(usagerId, fournisseur, identifiant);
  if (existante?.versionSource && emisLe < existante.versionSource) return 'plus-ancien';
  if (existante) await retirerSortie(d, existante);
  await d.sortiesEcartees.enregistrer({ usagerId, fournisseur, identifiant, par: 'source', ecarteeLe: emisLe });
  await actualiserContributions(d, usagerId, instant);
  return null;
}

/** Reprend les messages dont le prochain essai est dû (tâche planifiée). Renvoie le nombre de messages menés à terme. */
export async function traiterReceptionsDues(options?: OptionsReception): Promise<number> {
  const maintenant = maintenantDe(options).toISOString();
  const dues = await stockageDe(options).lire((d) =>
    d.receptions.liste({ statut: 'attente', prochainEssaiLe: { max: maintenant } }, { limite: LOT }),
  );
  let menees = 0;
  for (const { id } of dues) {
    const statut = await traiter(id, options);
    if (statut === 'appliquee' || statut === 'ignoree') menees += 1;
  }
  return menees;
}

/** File d'échec, pour l'équipe : ni la personne, ni son compte chez le fournisseur, ni l'activité. */
export interface FileReceptions {
  nombres: Record<StatutReception, number>;
  echecs: Pick<ReceptionStockee, 'id' | 'fournisseur' | 'geste' | 'emisLe' | 'recueLe' | 'traiteeLe' | 'essais'>[];
}

export async function receptionsPourEquipe(vue: Vue, options?: OptionsStockage): Promise<FileReceptions> {
  exigerEquipe(vue);
  return stockageDe(options).lire(async (d) => {
    const nombres = Object.fromEntries(STATUTS_RECEPTION.map((s) => [s, 0])) as Record<StatutReception, number>;
    for (const { cle, lignes } of await d.receptions.grouper('statut', 'essais')) {
      nombres[cle as StatutReception] = lignes;
    }
    const echecs = await d.receptions.liste({ statut: 'echec' }, { limite: LOT });
    return {
      nombres,
      echecs: echecs.map(({ id, fournisseur, geste, emisLe, recueLe, traiteeLe, essais }) => ({
        id,
        fournisseur,
        geste,
        emisLe,
        recueLe,
        traiteeLe,
        essais,
      })),
    };
  });
}

/** Change l'état d'un message en échec, et l'inscrit au journal de l'équipe. */
async function deciderEchec(
  vue: Vue,
  id: string,
  action: 'reception.relancer' | 'reception.abandonner',
  champs: Partial<ReceptionStockee>,
  options?: OptionsStockage,
): Promise<void> {
  const acteurId = exigerEquipe(vue);
  await stockageDe(options).transaction(async (d) => {
    if ((await d.receptions.modifier({ id, statut: 'echec' }, champs)) === 0) {
      throw new ErreurMetier('Ce message n’est plus en échec : il a été relancé, abandonné ou effacé.');
    }
    const evenement = { action, acteurId, acteurRole: 'administrateur', cibleType: 'reception', cibleId: id } as const;
    await noterEvenement(d, evenement, maintenantDe(options));
  });
}

/** Relance un message en échec : un essai tout de suite, puis les essais habituels. Renvoie son nouvel état. */
export async function relancerReception(
  vue: Vue,
  id: string,
  options?: OptionsReception,
): Promise<StatutReception | null> {
  const prochainEssaiLe = maintenantDe(options).toISOString();
  const champs = { statut: 'attente', raison: null, essais: 0, prochainEssaiLe, traiteeLe: null } as const;
  await deciderEchec(vue, id, 'reception.relancer', champs, options);
  return traiter(id, options);
}

/** Abandonne un message en échec : son contenu s'efface. */
export async function abandonnerReception(vue: Vue, id: string, options?: OptionsStockage): Promise<void> {
  await deciderEchec(
    vue,
    id,
    'reception.abandonner',
    { statut: 'ignoree', raison: 'abandon', contenu: null, traiteeLe: maintenantDe(options).toISOString() },
    options,
  );
}
