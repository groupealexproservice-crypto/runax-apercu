'use server';

import { revalidatePath } from 'next/cache';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesOrganisations } from '@/lib/i18n/textes/organisations';
import {
  accepterInvitationOrganisation,
  changerRoleOrganisation,
  inviterDansOrganisation,
  quitterOrganisation,
  refuserInvitationOrganisation,
  renommerOrganisation,
  retirerDeOrganisation,
  retirerInvitationOrganisation,
} from '@/lib/serveur/organisations';
import { exigerLimite, refusDuGeste, type LimiteOrganisation } from './aides-organisations';
import { compteOuConnexion, ouvrir } from './aides-social';
import { texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

/**
 * Gestes d'une personne dans une organisation (docs/organisations.md) ; ceux de l'équipe sont dans
 * ./organisations-equipe.ts. Le serveur vérifie chaque droit, au moment d'écrire ; ici se décident la limite, la langue de
 * la réponse et la page où la personne arrive. L'organisation envoyée par le formulaire n'est suivie que si elle a la forme
 * d'un identifiant.
 */
const ESPACE = '/organisations';
const IDENTIFIANT = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const pageDe = (organisationId: string) => (IDENTIFIANT.test(organisationId) ? `${ESPACE}/${organisationId}` : ESPACE);

/** Un geste : compte, limite, refus dans la langue de la page, puis les pages à jour. */
async function geste(
  formData: FormData,
  limite: LimiteOrganisation,
  reponse: keyof (typeof textesOrganisations)['fr']['reponses'],
  agir: (usagerId: string, organisationId: string) => Promise<void>,
  /** Saisie rendue avec un refus. */
  champs: readonly string[] = [],
  /** Saisie rendue après une panne. */
  enPanne = champs,
): Promise<EtatForm> {
  const organisationId = texteDe(formData, 'organisationId');
  const page = pageDe(organisationId);
  return sousPanne({ sujet: 'organisation', valeurs: valeursDe(formData, enPanne) }, async (ecrire) => {
    const usager = await compteOuConnexion(page);
    try {
      await exigerLimite(limite, usager.id);
      await ecrire(() => agir(usager.id, organisationId));
    } catch (erreur) {
      return refusDuGeste(erreur, formData, champs);
    }
    for (const chemin of new Set([ESPACE, page])) revalidatePath(chemin);
    return { reussi: true, message: textesOrganisations[await langueDeLaRequete()].reponses[reponse] };
  });
}

export async function actionAccepterOrganisation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const reponse = await geste(formData, 'organisation-reponse', 'bienvenue', (moi, id) =>
    accepterInvitationOrganisation(moi, id),
  );
  return reponse.reussi ? ouvrir(`${pageDe(texteDe(formData, 'organisationId'))}?avis=bienvenue`) : reponse;
}

export async function actionRefuserOrganisation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return geste(formData, 'organisation-reponse', 'refusee', (moi, id) => refuserInvitationOrganisation(moi, id));
}

export async function actionQuitterOrganisation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const reponse = await geste(formData, 'organisation-reponse', 'parti', (moi, id) => quitterOrganisation(moi, id));
  return reponse.reussi ? ouvrir(`${ESPACE}?avis=parti`) : reponse;
}

export async function actionInviterOrganisation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const saisie = { pseudo: texteDe(formData, 'pseudo'), role: texteDe(formData, 'role') };
  return geste(formData, 'organisation-invitation', 'invitee', (moi, id) => inviterDansOrganisation(moi, id, saisie), [
    'pseudo',
    'role',
  ]);
}

export async function actionRetirerInvitationOrganisation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return geste(formData, 'organisation-geste', 'invitationRetiree', (moi, id) =>
    retirerInvitationOrganisation(moi, id, texteDe(formData, 'usagerId')),
  );
}

export async function actionChangerRoleOrganisation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return geste(
    formData,
    'organisation-geste',
    'role',
    (moi, id) => changerRoleOrganisation(moi, id, texteDe(formData, 'usagerId'), texteDe(formData, 'role')),
    // Refusé, le choix montre de nouveau le rôle réel ; après une panne, celui qui était demandé.
    [],
    ['role'],
  );
}

export async function actionRetirerDeOrganisation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return geste(formData, 'organisation-geste', 'retiree', (moi, id) =>
    retirerDeOrganisation(moi, id, texteDe(formData, 'usagerId')),
  );
}

export async function actionRenommerOrganisation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return geste(
    formData,
    'organisation-geste',
    'nom',
    (moi, id) => renommerOrganisation(moi, id, texteDe(formData, 'nom')),
    ['nom'],
  );
}
