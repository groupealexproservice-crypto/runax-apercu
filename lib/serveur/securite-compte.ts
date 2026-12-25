/**
 * Comptes autonomes (lot A, A1 2e partie) : vérification de l'adresse, mot de passe oublié, changement du mot de passe,
 * changement de l'adresse courriel.
 *
 * - Aucun envoi ici : chaque règle met un message en file (table courriels), dans la même transaction que la
 *   modification qui le motive. La tâche planifiée l'envoie (lib/serveur/file-courriels.ts) et ne crée le jeton
 *   qu'à ce moment : la base ne contient jamais un jeton utilisable, seulement son empreinte.
 * - Un lien sert une fois et expire (60 minutes pour un nouveau mot de passe, 48 heures pour l'adresse, 24 heures pour
 *   une nouvelle adresse, 7 jours pour rétablir l'ancienne).
 * - Un lien ne sert que pour l'adresse à laquelle il a été envoyé : la tâche d'envoi crée le jeton sous le verrou du
 *   compte, et toute règle qui change l'adresse (ou la nouvelle adresse en attente) retire, sous le même verrou, les
 *   liens encore inutilisés.
 * - Un mot de passe changé ou réinitialisé ferme toutes les sessions ; un courriel de notification part, sans le mot de
 *   passe.
 * - Une demande de lien ne révèle pas si l'adresse a un compte : l'appelant rend la même réponse, dans le même délai
 *   (lib/actions/securite.ts) ; les limites par compte comptent les messages déjà en file.
 * - Changement d'adresse : la personne connectée donne la nouvelle adresse et son mot de passe ; l'adresse du compte
 *   ne change qu'à l'ouverture du lien envoyé à la nouvelle adresse, puis un avis part vers l'ancienne. La demande ne
 *   révèle pas si la nouvelle adresse a déjà un compte : seule la personne qui ouvre le lien, donc qui reçoit les
 *   courriels de cette adresse, l'apprend.
 * - « Ce n'était pas moi » : l'avis envoyé à l'ancienne adresse porte un lien qui la rétablit, avec un nouveau mot de
 *   passe, puisque l'auteur du changement connaissait l'ancien. Dès le changement, l'ancienne adresse reste réservée
 *   au compte tant que l'avis attend son envoi, puis tant que son lien vaut : aucun autre compte ne peut la prendre.
 * - Les journaux ne reçoivent ni jeton ni adresse.
 */
import { randomUUID } from 'node:crypto';
import { courrielValide, normaliserCourriel } from '@/lib/domain/comptes';
import { getT } from '@/lib/i18n/messages';
import { VALIDITE_LIEN_MINUTES } from './courriel/gabarits';
import { ErreurConflit, maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { hacherMotDePasse, verifierMotDePasse } from './mots-de-passe';
import { DUREE_SESSION_MS, empreinteJeton, nouveauJeton } from './sessions';
import { LANGUES_COURRIEL, type JetonStocke, type LangueCourriel, type ModeleCourriel, type TypeJeton } from './modele';

const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
const JOUR = 24 * HEURE;

/** Durée de validité d'un jeton, à partir de l'envoi du courriel. */
export const DUREE_JETON_MS: Record<TypeJeton, number> = {
  reinitialisation: VALIDITE_LIEN_MINUTES.reinitialisation * MINUTE,
  verification: VALIDITE_LIEN_MINUTES.verification * MINUTE,
  'changement-adresse': VALIDITE_LIEN_MINUTES['changement-adresse'] * MINUTE,
  'retablissement-adresse': VALIDITE_LIEN_MINUTES['retablissement-adresse'] * MINUTE,
  // Défi après un mot de passe juste : cinq minutes, sans courriel.
  'second-facteur': 5 * MINUTE,
};

/** Au-delà, un message resté en file n'est plus envoyé : un lien demandé il y a longtemps n'a plus de sens. */
export const PEREMPTION_MS: Record<ModeleCourriel, number> = {
  reinitialisation: HEURE,
  verification: 7 * JOUR,
  'mot-de-passe-modifie': JOUR,
  // Avis de modération (C2) : la décision reste consultable longtemps ; l'avis garde son sens un mois.
  moderation: 30 * JOUR,
  'changement-adresse': JOUR,
  // Avis à l'ancienne adresse : utile tant que la personne peut encore réagir à un changement qu'elle n'a pas fait.
  'adresse-modifiee': 7 * JOUR,
  'adresse-retablie': 7 * JOUR,
  // Avis d'incident de confidentialité : un message qui n'a pas pu partir en un mois doit être repris autrement
  // (docs/procedures/incidents-confidentialite.md) plutôt qu'envoyé en retard sans que l'équipe le sache.
  'avis-incident': 30 * JOUR,
  // Changement ou rappel, dans un club ou un challenge : passé un jour, il ne sert plus.
  'avis-club': JOUR,
};

/** Messages permis par compte et par heure ; au-delà, la demande est ignorée sans le dire. */
export const LIMITE_PAR_HEURE: Partial<Record<ModeleCourriel, number>> = {
  reinitialisation: 3,
  verification: 3,
  // Un seul avis de modération par heure : son texte ne détaille rien et renvoie à Mon espace, qui montre tout.
  moderation: 1,
  'changement-adresse': 3,
  // Même règle : le message ne dit rien de précis, et la page des avis montre tout.
  'avis-club': 1,
};

export const MESSAGE_LIEN_INVALIDE = getT('fr')('account.errors.invalidLink');

/**
 * Met un message en file pour ce compte, à envoyer dès que possible. Faux, sans rien écrire, si la limite horaire de
 * ce modèle est atteinte pour ce compte. `destinataire` ne sert qu'aux avis de changement (vers l'ancienne adresse) et
 * de rétablissement (vers l'adresse remplacée) : tous les autres messages partent vers l'adresse que le compte a au
 * moment de l'envoi. Les avis d'incident passent par lib/serveur/avis-incident.ts, qui les met en file d'un bloc.
 */
export async function mettreEnFile(
  d: Depots,
  usagerId: string,
  modele: Exclude<ModeleCourriel, 'avis-incident'>,
  maintenant: Date,
  destinataire: string | null = null,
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
    destinataire,
    avisId: null,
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

/**
 * Jeton valable de ce type et son compte, verrouillés jusqu'à la fin de la transaction ; sinon une erreur au message
 * unique. Le compte est verrouillé avant le jeton, dans le même ordre que les règles qui retirent les liens inutilisés
 * d'un compte : deux transactions ne s'attendent jamais l'une l'autre.
 */
async function jetonValable(d: Depots, empreinte: string, type: TypeJeton, maintenant: Date) {
  const valable = (j: JetonStocke | null): j is JetonStocke =>
    j !== null && j.type === type && j.utiliseLe === null && Date.parse(j.expireLe) > maintenant.getTime();
  const apercu = await d.jetons.parEmpreinte(empreinte);
  if (!valable(apercu)) throw ErreurMetier.traduite('account.errors.invalidLink');
  const usager = await d.usagers.parId(apercu.usagerId, { verrouiller: true });
  // Relu sous verrou : une autre transaction a pu s'en servir ou le retirer entre-temps.
  const jeton = await d.jetons.parEmpreinte(empreinte, { verrouiller: true });
  if (!usager || !valable(jeton) || jeton.usagerId !== usager.id) {
    throw ErreurMetier.traduite('account.errors.invalidLink');
  }
  return { jeton, usager };
}

/** Longueur d'un jeton reçu : au-delà, inutile de calculer une empreinte. */
const JETON_LONGUEUR_MAX = 128;

function empreinteDuLien(jetonBrut: string): string {
  const jeton = jetonBrut.trim();
  if (jeton === '' || jeton.length > JETON_LONGUEUR_MAX) throw ErreurMetier.traduite('account.errors.invalidLink');
  return empreinteJeton(jeton);
}

/**
 * Nouveau mot de passe choisi depuis le lien reçu par courriel. Le lien sert une fois ; les autres liens de
 * réinitialisation encore valables cessent de servir ; toutes les sessions sont fermées ; une notification part.
 * Le lien prouve que la personne reçoit les courriels de cette adresse : l'adresse est confirmée par la même occasion.
 * Un changement d'adresse en cours est annulé : la personne reprend la main sur son compte, et une demande faite par
 * quelqu'un d'autre avec l'ancien mot de passe ne doit pas aboutir.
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
    if (usager.courrielEnAttente !== null) {
      await d.usagers.definirCourrielEnAttente(usager.id, null, null);
      await d.jetons.supprimerNonUtilises(usager.id, 'changement-adresse');
    }
    await d.sessions.supprimerDe(usager.id);
    await d.jetons.supprimerNonUtilises(usager.id, 'second-facteur');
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
  if (!usager) throw ErreurMetier.traduite('account.errors.accountNotFound');
  if (!(await verifierMotDePasse(entree.actuel, usager.motDePasse))) {
    throw ErreurMetier.traduite('account.errors.currentPasswordWrong');
  }
  if (entree.actuel === entree.nouveau) {
    throw ErreurMetier.traduite('account.errors.samePassword');
  }
  const hache = await hacherMotDePasse(entree.nouveau);
  const jeton = nouveauJeton();
  const maintenant = maintenantDe(options);
  await stockage.transaction(async (d) => {
    // Le mot de passe a pu changer entre la vérification et l'écriture : on relit sous verrou.
    const courant = await d.usagers.parId(usagerId, { verrouiller: true });
    if (!courant || courant.motDePasse !== usager.motDePasse) {
      throw ErreurMetier.traduite('account.errors.passwordChangedMeanwhile');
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
    await d.jetons.supprimerNonUtilises(usagerId, 'second-facteur');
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
    if (!usager) throw ErreurMetier.traduite('account.errors.accountNotFound');
    if (usager.courrielVerifieLe !== null) return 'deja-confirmee';
    return (await mettreEnFile(d, usagerId, 'verification', maintenant)) ? 'en-file' : 'limite';
  });
}

export type ResultatDemandeAdresse = 'en-file' | 'limite';

/**
 * Demande de changement d'adresse, par la personne connectée : la nouvelle adresse et le mot de passe actuel sont
 * exigés. Un lien part vers la nouvelle adresse ; l'adresse du compte reste la même jusqu'à son ouverture. Une nouvelle
 * demande remplace la précédente, dont les liens cessent de servir. La réponse est la même, que la nouvelle adresse ait
 * déjà un compte ou non.
 */
export async function demanderChangementAdresse(
  usagerId: string,
  entree: { nouvelle: string; motDePasse: string },
  options?: OptionsStockage,
): Promise<ResultatDemandeAdresse> {
  const nouvelle = normaliserCourriel(entree.nouvelle);
  if (!courrielValide(nouvelle)) throw ErreurMetier.traduite('account.errors.invalidEmail');
  const stockage = stockageDe(options);
  const usager = await stockage.lire((d) => d.usagers.parId(usagerId));
  if (!usager) throw ErreurMetier.traduite('account.errors.accountNotFound');
  if (nouvelle === usager.courriel) throw ErreurMetier.traduite('account.errors.sameAddress');
  if (!(await verifierMotDePasse(entree.motDePasse, usager.motDePasse))) {
    throw ErreurMetier.traduite('account.errors.currentPasswordWrong');
  }
  const maintenant = maintenantDe(options);
  return stockage.transaction(async (d) => {
    // Le mot de passe ou l'adresse ont pu changer entre la vérification et l'écriture : on relit sous verrou.
    const courant = await d.usagers.parId(usagerId, { verrouiller: true });
    if (!courant || courant.motDePasse !== usager.motDePasse) {
      throw ErreurMetier.traduite('account.errors.passwordChangedMeanwhile');
    }
    if (nouvelle === courant.courriel) throw ErreurMetier.traduite('account.errors.sameAddress');
    if (!(await mettreEnFile(d, usagerId, 'changement-adresse', maintenant))) return 'limite';
    await d.jetons.supprimerNonUtilises(usagerId, 'changement-adresse');
    await d.usagers.definirCourrielEnAttente(usagerId, nouvelle, maintenant.toISOString());
    return 'en-file';
  });
}

/** Annule la demande de changement d'adresse en cours : ses liens cessent de servir. Sans effet s'il n'y en a pas. */
export async function annulerChangementAdresse(usagerId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const usager = await d.usagers.parId(usagerId, { verrouiller: true });
    if (!usager) throw ErreurMetier.traduite('account.errors.accountNotFound');
    if (usager.courrielEnAttente === null) return;
    await d.usagers.definirCourrielEnAttente(usagerId, null, null);
    await d.jetons.supprimerNonUtilises(usagerId, 'changement-adresse');
  });
}

export const MESSAGE_ADRESSE_PRISE = getT('fr')('account.errors.addressTaken');

/**
 * Comptes auxquels cette adresse reste réservée après l'avoir quittée : l'avis qui permet de la rétablir attend son
 * envoi, ou son lien vaut encore. Aucun autre compte ne peut la prendre entre-temps, ni à l'inscription ni par un
 * changement d'adresse : sinon, l'auteur d'un changement pourrait bloquer le rétablissement en créant un compte avec
 * l'ancienne adresse.
 */
export async function reservationsDe(d: Depots, courriel: string, maintenant: Date): Promise<string[]> {
  const avis = await d.courriels.avisDeChangementVers(courriel);
  const liens = await d.jetons.reservations(courriel, maintenant);
  return [...new Set([...avis, ...liens])];
}

/**
 * Confirmation de la nouvelle adresse depuis le lien qui lui a été envoyé. L'adresse du compte est remplacée et
 * confirmée ; les liens encore inutilisés (mot de passe, confirmation, autre changement) cessent de servir, puisqu'ils
 * ont pu partir vers l'ancienne adresse ; un avis part vers l'ancienne adresse. Les sessions restent ouvertes : le mot de
 * passe n'a pas changé. Si la nouvelle adresse est devenue celle d'un autre compte, ou lui reste réservée
 * (reservationsDe), la demande est retirée et rien d'autre ne change.
 */
export async function confirmerChangementAdresse(jetonBrut: string, options?: OptionsStockage): Promise<void> {
  const empreinte = empreinteDuLien(jetonBrut);
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  let prise = false;
  try {
    await stockageDe(options).transaction(async (d) => {
      const { usager } = await jetonValable(d, empreinte, 'changement-adresse', maintenant);
      const nouvelle = usager.courrielEnAttente;
      // Demande annulée, remplacée ou retirée par la purge : le lien ne sert plus.
      if (nouvelle === null) throw ErreurMetier.traduite('account.errors.invalidLink');
      await d.jetons.marquerUtilise(empreinte, instant);
      await d.jetons.supprimerNonUtilises(usager.id, 'changement-adresse');
      const titulaire = await d.usagers.parCourriel(nouvelle);
      const reservee = (await reservationsDe(d, nouvelle, maintenant)).some((id) => id !== usager.id);
      if ((titulaire && titulaire.id !== usager.id) || reservee) {
        await d.usagers.definirCourrielEnAttente(usager.id, null, null);
        prise = true;
        return;
      }
      await d.usagers.remplacerCourriel(usager.id, nouvelle, instant);
      await d.jetons.supprimerNonUtilises(usager.id, 'reinitialisation');
      await d.jetons.supprimerNonUtilises(usager.id, 'verification');
      await mettreEnFile(d, usager.id, 'adresse-modifiee', maintenant, usager.courriel);
    });
  } catch (erreur) {
    // Une inscription a pris l'adresse entre la vérification et l'écriture : rien n'a été écrit.
    if (erreur instanceof ErreurConflit) throw ErreurMetier.traduite('account.errors.addressTaken');
    throw erreur;
  }
  if (prise) throw ErreurMetier.traduite('account.errors.addressTaken');
}

export const MESSAGE_RETABLISSEMENT_IMPOSSIBLE = getT('fr')('account.errors.restoreImpossible');

/**
 * « Ce n'était pas moi » : depuis le lien de l'avis envoyé à l'ancienne adresse après un changement, la personne
 * rétablit cette adresse et choisit un nouveau mot de passe, puisque l'auteur du changement connaissait l'ancien.
 *
 * - L'adresse rétablie est confirmée : le lien prouve que la personne en reçoit les courriels.
 * - Toutes les sessions sont fermées ; les défis de second facteur encore ouverts cessent de servir. Le changement
 *   d'adresse en cours et les liens encore inutilisés cessent de servir, y compris les liens de rétablissement
 *   envoyés après celui-ci (vers une adresse plus récente), mais pas ceux envoyés avant : tant que son lien vaut,
 *   l'adresse la plus ancienne garde le dernier mot. L'auteur d'une suite de changements ne peut donc pas reprendre
 *   le compte avec le lien reçu à l'une de ses propres adresses.
 * - Un avis sans lien part vers l'adresse remplacée. Pas de notification de mot de passe : elle partirait vers
 *   l'adresse de la personne qui vient de le choisir.
 * - Une réinitialisation ou un changement du mot de passe ne retire pas ce lien : l'auteur du changement, qui reçoit
 *   désormais les courriels du compte, pourrait sinon l'annuler.
 */
export async function retablirAncienneAdresse(
  jetonBrut: string,
  nouveauMotDePasse: string,
  options?: OptionsStockage,
): Promise<void> {
  const empreinte = empreinteDuLien(jetonBrut);
  const hache = await hacherMotDePasse(nouveauMotDePasse);
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  try {
    await stockageDe(options).transaction(async (d) => {
      const { jeton, usager } = await jetonValable(d, empreinte, 'retablissement-adresse', maintenant);
      const ancienne = jeton.courrielARetablir;
      if (ancienne === null) throw ErreurMetier.traduite('account.errors.invalidLink');
      // L'adresse est réservée au compte tant que ce lien vaut ; seule une restauration de sauvegarde pourrait l'avoir
      // donnée à un autre compte. Rien n'est écrit : le lien resservira une fois la situation réglée par l'équipe.
      const titulaire = await d.usagers.parCourriel(ancienne);
      if (titulaire && titulaire.id !== usager.id) throw ErreurMetier.traduite('account.errors.restoreImpossible');
      await d.jetons.marquerUtilise(empreinte, instant);
      await d.jetons.supprimerNonUtilises(usager.id, 'retablissement-adresse', jeton.creeLe);
      for (const type of ['reinitialisation', 'verification', 'changement-adresse', 'second-facteur'] as const) {
        await d.jetons.supprimerNonUtilises(usager.id, type);
      }
      const remplacee = usager.courriel === ancienne ? null : usager.courriel;
      if (remplacee !== null) {
        // Remplace l'adresse, la confirme et retire la demande de changement en cours, en une écriture.
        await d.usagers.remplacerCourriel(usager.id, ancienne, instant);
      } else {
        if (usager.courrielEnAttente !== null) await d.usagers.definirCourrielEnAttente(usager.id, null, null);
        if (usager.courrielVerifieLe === null) await d.usagers.marquerCourrielVerifie(usager.id, instant);
      }
      await d.usagers.modifierMotDePasse(usager.id, hache);
      await d.sessions.supprimerDe(usager.id);
      if (remplacee !== null) await mettreEnFile(d, usager.id, 'adresse-retablie', maintenant, remplacee);
    });
  } catch (erreur) {
    // Une écriture concurrente a pris l'adresse entre la vérification et l'écriture : rien n'a été écrit.
    if (erreur instanceof ErreurConflit) throw ErreurMetier.traduite('account.errors.restoreImpossible');
    throw erreur;
  }
}

/** Message unique quand une action de la communauté demande une adresse confirmée. */
export const MESSAGE_ADRESSE_A_CONFIRMER = getT('fr')('account.errors.confirmAddressFirst');

/** Lève une erreur si l'adresse du compte n'est pas confirmée (partage et commentaires dans la communauté). */
export async function exigerAdresseConfirmee(d: Depots, usagerId: string): Promise<void> {
  const usager = await d.usagers.parId(usagerId);
  if (!usager || usager.courrielVerifieLe === null) throw ErreurMetier.traduite('account.errors.confirmAddressFirst');
}

/** Langue des courriels envoyés à ce compte, choisie à part : celle des pages suit l'adresse ouverte. */
export async function changerLangueCourriels(
  usagerId: string,
  langue: string,
  options?: OptionsStockage,
): Promise<LangueCourriel> {
  const choisie = LANGUES_COURRIEL.find((l) => l === langue);
  if (!choisie) throw ErreurMetier.traduite('account.errors.emailLanguage');
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('account.errors.accountNotFound');
    await d.usagers.modifierLangue(usagerId, choisie);
  });
  return choisie;
}
