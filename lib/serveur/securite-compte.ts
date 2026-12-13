/**
 * Comptes autonomes (lot A, A1 2e partie) : vérification de l'adresse, mot de passe oublié, changement du mot de passe.
 *
 * - Aucun envoi ici : chaque règle met un message en file (table courriels), dans la même transaction que la
 *   modification qui le motive. La tâche planifiée l'envoie (lib/serveur/file-courriels.ts) et ne crée le jeton
 *   qu'à ce moment : la base ne contient jamais un jeton utilisable, seulement son empreinte.
 * - Un lien sert une fois et expire (60 minutes pour un nouveau mot de passe, 48 heures pour l'adresse).
 * - Un mot de passe changé ou réinitialisé ferme toutes les sessions ; un courriel de notification part, sans le mot de
 *   passe.
 * - Une demande de lien ne révèle pas si l'adresse a un compte : l'appelant rend la même réponse, dans le même délai
 *   (lib/actions/securite.ts) ; les limites par compte comptent les messages déjà en file.
 * - Les journaux ne reçoivent ni jeton ni adresse.
 */
import { randomUUID } from 'node:crypto';
import { VALIDITE_LIEN_MINUTES } from './courriel/gabarits';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { hacherMotDePasse, verifierMotDePasse } from './mots-de-passe';
import { DUREE_SESSION_MS, empreinteJeton, nouveauJeton } from './sessions';
import { LANGUES_COURRIEL, type LangueCourriel, type ModeleCourriel, type TypeJeton } from './modele';

const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
const JOUR = 24 * HEURE;

/** Durée de validité d'un jeton, à partir de l'envoi du courriel. */
export const DUREE_JETON_MS: Record<TypeJeton, number> = {
  reinitialisation: VALIDITE_LIEN_MINUTES.reinitialisation * MINUTE,
  verification: VALIDITE_LIEN_MINUTES.verification * MINUTE,
};

/** Au-delà, un message resté en file n'est plus envoyé : un lien demandé il y a longtemps n'a plus de sens. */
export const PEREMPTION_MS: Record<ModeleCourriel, number> = {
  reinitialisation: HEURE,
  verification: 7 * JOUR,
  'mot-de-passe-modifie': JOUR,
  // Avis de modération (C2) : la décision reste consultable longtemps ; l'avis garde son sens un mois.
  moderation: 30 * JOUR,
};

/** Messages permis par compte et par heure ; au-delà, la demande est ignorée sans le dire. */
export const LIMITE_PAR_HEURE: Partial<Record<ModeleCourriel, number>> = {
  reinitialisation: 3,
  verification: 3,
  // Un seul avis de modération par heure : son texte ne détaille rien et renvoie à Mon espace, qui montre tout.
  moderation: 1,
};

export const MESSAGE_LIEN_INVALIDE =
  'Ce lien n’est plus valable : il a déjà servi, il a expiré ou il est incomplet. Demandez un nouveau lien.';

/**
 * Met un message en file pour ce compte, à envoyer dès que possible. Faux, sans rien écrire, si la limite horaire de
 * ce modèle est atteinte pour ce compte.
 */
export async function mettreEnFile(
  d: Depots,
  usagerId: string,
  modele: ModeleCourriel,
  maintenant: Date,
): Promise<boolean> {
  const limite = LIMITE_PAR_HEURE[modele];
  if (limite !== undefined) {
    const recents = await d.courriels.compterDepuis(usagerId, modele, new Date(maintenant.getTime() - HEURE));
    if (recents >= limite) return false;
  }
  const instant = maintenant.toISOString();
  await d.courriels.inserer({
    id: randomUUID(),
    modele,
    usagerId,
    creeLe: instant,
    aEnvoyerLe: instant,
    perimeLe: new Date(maintenant.getTime() + PEREMPTION_MS[modele]).toISOString(),
    statut: 'en-attente',
    tentatives: 0,
    verrouilleLe: null,
    traiteLe: null,
    erreur: null,
  });
  return true;
}

/**
 * Demande d'un lien de réinitialisation. Sans effet visible si l'adresse n'a pas de compte : la personne qui demande
 * ne doit pas pouvoir le déduire.
 */
export async function demanderReinitialisation(courriel: string, options?: OptionsStockage): Promise<void> {
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const usager = await d.usagers.parCourriel(courriel);
    if (!usager) return;
    // Le verrou du compte sérialise deux demandes simultanées : la limite horaire ne peut pas être dépassée.
    if (!(await d.usagers.verrouiller(usager.id))) return;
    await mettreEnFile(d, usager.id, 'reinitialisation', maintenant);
  });
}

/** Jeton valable de ce type, verrouillé jusqu'à la fin de la transaction ; sinon une erreur au message unique. */
async function jetonValable(d: Depots, empreinte: string, type: TypeJeton, maintenant: Date) {
  const jeton = await d.jetons.parEmpreinte(empreinte, { verrouiller: true });
  if (!jeton || jeton.type !== type || jeton.utiliseLe !== null || Date.parse(jeton.expireLe) <= maintenant.getTime()) {
    throw new ErreurMetier(MESSAGE_LIEN_INVALIDE);
  }
  const usager = await d.usagers.parId(jeton.usagerId, { verrouiller: true });
  if (!usager) throw new ErreurMetier(MESSAGE_LIEN_INVALIDE);
  return { jeton, usager };
}

/** Longueur d'un jeton reçu : au-delà, inutile de calculer une empreinte. */
const JETON_LONGUEUR_MAX = 128;

function empreinteDuLien(jetonBrut: string): string {
  const jeton = jetonBrut.trim();
  if (jeton === '' || jeton.length > JETON_LONGUEUR_MAX) throw new ErreurMetier(MESSAGE_LIEN_INVALIDE);
  return empreinteJeton(jeton);
}

/**
 * Nouveau mot de passe choisi depuis le lien reçu par courriel. Le lien sert une fois ; les autres liens de
 * réinitialisation encore valables cessent de servir ; toutes les sessions sont fermées ; une notification part.
 * Le lien prouve que la personne reçoit les courriels de cette adresse : l'adresse est confirmée par la même occasion.
 */
export async function reinitialiserMotDePasse(
  jetonBrut: string,
  nouveauMotDePasse: string,
  options?: OptionsStockage,
): Promise<void> {
  const empreinte = empreinteDuLien(jetonBrut);
  const hache = await hacherMotDePasse(nouveauMotDePasse);
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  await stockageDe(options).transaction(async (d) => {
    const { usager } = await jetonValable(d, empreinte, 'reinitialisation', maintenant);
    await d.jetons.marquerUtilise(empreinte, instant);
    await d.jetons.supprimerNonUtilises(usager.id, 'reinitialisation');
    await d.usagers.modifierMotDePasse(usager.id, hache);
    if (usager.courrielVerifieLe === null) await d.usagers.marquerCourrielVerifie(usager.id, instant);
    await d.sessions.supprimerDe(usager.id);
    await mettreEnFile(d, usager.id, 'mot-de-passe-modifie', maintenant);
  });
}

/**
 * Changement du mot de passe par une personne connectée : le mot de passe actuel est exigé. Toutes les sessions sont
 * fermées, puis une nouvelle est ouverte pour l'appareil qui fait le changement ; une notification part.
 */
export async function changerMotDePasse(
  usagerId: string,
  entree: { actuel: string; nouveau: string },
  options?: OptionsStockage,
): Promise<{ jeton: string }> {
  const stockage = stockageDe(options);
  const usager = await stockage.lire((d) => d.usagers.parId(usagerId));
  if (!usager) throw new ErreurMetier('Compte introuvable.');
  if (!(await verifierMotDePasse(entree.actuel, usager.motDePasse))) {
    throw new ErreurMetier('Le mot de passe actuel est incorrect.');
  }
  if (entree.actuel === entree.nouveau) {
    throw new ErreurMetier('Choisissez un nouveau mot de passe, différent de l’actuel.');
  }
  const hache = await hacherMotDePasse(entree.nouveau);
  const jeton = nouveauJeton();
  const maintenant = maintenantDe(options);
  await stockage.transaction(async (d) => {
    // Le mot de passe a pu changer entre la vérification et l'écriture : on relit sous verrou.
    const courant = await d.usagers.parId(usagerId, { verrouiller: true });
    if (!courant || courant.motDePasse !== usager.motDePasse) {
      throw new ErreurMetier('Le mot de passe a changé entre-temps. Rechargez la page et recommencez.');
    }
    await d.usagers.modifierMotDePasse(usagerId, hache);
    await d.sessions.supprimerDe(usagerId);
    await d.sessions.inserer({
      empreinte: empreinteJeton(jeton),
      usagerId,
      creeLe: maintenant.toISOString(),
      expireLe: new Date(maintenant.getTime() + DUREE_SESSION_MS).toISOString(),
    });
    await d.jetons.supprimerNonUtilises(usagerId, 'reinitialisation');
    await mettreEnFile(d, usagerId, 'mot-de-passe-modifie', maintenant);
  });
  return { jeton };
}

/** Confirmation de l'adresse depuis le lien reçu à l'inscription (ou renvoyé depuis Mon espace). */
export async function confirmerAdresse(jetonBrut: string, options?: OptionsStockage): Promise<{ usagerId: string }> {
  const empreinte = empreinteDuLien(jetonBrut);
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  return stockageDe(options).transaction(async (d) => {
    const { usager } = await jetonValable(d, empreinte, 'verification', maintenant);
    await d.jetons.marquerUtilise(empreinte, instant);
    await d.jetons.supprimerNonUtilises(usager.id, 'verification');
    if (usager.courrielVerifieLe === null) await d.usagers.marquerCourrielVerifie(usager.id, instant);
    return { usagerId: usager.id };
  });
}

export type ResultatRenvoi = 'en-file' | 'deja-confirmee' | 'limite';

/** Nouveau lien de confirmation, à la demande de la personne connectée. */
export async function renvoyerConfirmation(usagerId: string, options?: OptionsStockage): Promise<ResultatRenvoi> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    const usager = await d.usagers.parId(usagerId, { verrouiller: true });
    if (!usager) throw new ErreurMetier('Compte introuvable.');
    if (usager.courrielVerifieLe !== null) return 'deja-confirmee';
    return (await mettreEnFile(d, usagerId, 'verification', maintenant)) ? 'en-file' : 'limite';
  });
}

/** Message unique quand une action de la communauté demande une adresse confirmée. */
export const MESSAGE_ADRESSE_A_CONFIRMER =
  'Confirmez d’abord votre adresse courriel : ouvrez le lien reçu à l’inscription, ou demandez-en un nouveau depuis Mon espace.';

/** Lève une erreur si l'adresse du compte n'est pas confirmée (partage et commentaires dans la communauté). */
export async function exigerAdresseConfirmee(d: Depots, usagerId: string): Promise<void> {
  const usager = await d.usagers.parId(usagerId);
  if (!usager || usager.courrielVerifieLe === null) throw new ErreurMetier(MESSAGE_ADRESSE_A_CONFIRMER);
}

/** Langue des courriels envoyés à ce compte (les pages du site restent en français pour l'instant). */
export async function changerLangueCourriels(
  usagerId: string,
  langue: string,
  options?: OptionsStockage,
): Promise<LangueCourriel> {
  const choisie = LANGUES_COURRIEL.find((l) => l === langue);
  if (!choisie) throw new ErreurMetier('Choisissez le français ou l’anglais.');
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw new ErreurMetier('Compte introuvable.');
    await d.usagers.modifierLangue(usagerId, choisie);
  });
  return choisie;
}
