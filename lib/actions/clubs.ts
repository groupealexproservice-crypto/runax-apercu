'use server';

import { revalidatePath } from 'next/cache';
import { config } from '@/lib/config';
import { estSlug } from '@/lib/domain/campagnes';
import { estJetonInvitation } from '@/lib/domain/clubs';
import type { CodeAvisSocial } from '@/lib/domain/social';
import { getT, type MessageKey } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import {
  accepterInvitation,
  changerRole,
  creerClub,
  creerInvitation,
  ecouterClub,
  leverExclusion,
  modifierClub,
  publier,
  quitterClub,
  rejoindreClub,
  retirerInvitation,
  retirerMembreDuClub,
  supprimerClubCree,
  supprimerPublication,
} from '@/lib/serveur/clubs';
import type { PageApresDepart } from '@/lib/serveur/social';
import { compteOuConnexion, ouvrir, refusDeLimite, refusDeSaisie, refusTraduit, sousLaLimite } from './aides-social';
import { texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

/**
 * Gestes d'un club (docs/clubs.md), hors sorties (./sorties-club.ts). Le serveur vérifie chaque droit ; ici se décident
 * la limite, la langue de la réponse et la page où la personne arrive. L'adresse du club envoyée par le formulaire ne sert
 * qu'à y revenir : elle n'est suivie que si elle en a la forme.
 */
const CLUBS = '/clubs';
const CHAMPS_CLUB = ['nom', 'description', 'acces', 'publication', 'fuseau'] as const;
const CHAMPS_INVITATION = ['jours', 'places'] as const;

/** Création d'une invitation : le lien n'existe que dans cette réponse, le serveur n'en garde que l'empreinte. */
export interface EtatLien extends EtatForm {
  lien?: { adresse: string; invitationId: string };
}

const pageDuClub = (slug: string) => (estSlug(slug) ? `${CLUBS}/${slug}` : CLUBS);
const revenir = (avis: CodeAvisSocial) => ouvrir(`${CLUBS}?avis=${avis}`);

function saisieDuClub(formData: FormData) {
  const [nom, description, acces, publication, fuseau] = CHAMPS_CLUB.map((champ) => texteDe(formData, champ)) as [
    string,
    string,
    string,
    string,
    string,
  ];
  return { nom, description, acces, publication, fuseau };
}

/** La page d'un club et celle de sa gestion se relisent ensemble. */
function actualiser(page: string): void {
  for (const chemin of [page, `${page}/gestion`]) revalidatePath(chemin);
}

async function reussite(cle: MessageKey): Promise<EtatForm> {
  return { reussi: true, message: getT(await langueDeLaRequete())(cle) };
}

/** Un geste sur la page d'un club : compte, limite, refus dans la langue de la page, puis la page à jour. */
async function geste(
  formData: FormData,
  limite: Parameters<typeof sousLaLimite>[0],
  confirmation: MessageKey,
  agir: (usagerId: string) => Promise<unknown>,
  champs: readonly string[] = [],
): Promise<EtatForm> {
  return sousPanne({ sujet: 'club', valeurs: valeursDe(formData, champs) }, async (ecrire) => {
    const page = pageDuClub(texteDe(formData, 'slug'));
    const usager = await compteOuConnexion(page);
    if (!(await sousLaLimite(limite, usager.id))) return { message: await refusDeLimite(limite) };
    try {
      await ecrire(() => agir(usager.id));
    } catch (erreur) {
      return refusTraduit(erreur);
    }
    actualiser(page);
    return reussite(confirmation);
  });
}

export async function actionCreerClub(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'creation', valeurs: valeursDe(formData, CHAMPS_CLUB) }, async (ecrire) => {
    const usager = await compteOuConnexion(CLUBS);
    if (!(await sousLaLimite('social-creation', usager.id))) {
      return { message: await refusDeLimite('social-creation'), valeurs: valeursDe(formData, CHAMPS_CLUB) };
    }
    let slug: string;
    try {
      ({ slug } = await ecrire(() => creerClub(usager.id, saisieDuClub(formData))));
    } catch (erreur) {
      return refusDeSaisie(erreur, formData, CHAMPS_CLUB);
    }
    revalidatePath(CLUBS);
    return ouvrir(`${CLUBS}/${slug}`);
  });
}

export async function actionModifierClub(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const page = pageDuClub(texteDe(formData, 'slug'));
  return sousPanne({ sujet: 'club', valeurs: valeursDe(formData, CHAMPS_CLUB) }, async (ecrire) => {
    const usager = await compteOuConnexion(page);
    try {
      await ecrire(() => modifierClub(usager.id, texteDe(formData, 'clubId'), saisieDuClub(formData)));
    } catch (erreur) {
      return refusDeSaisie(erreur, formData, CHAMPS_CLUB);
    }
    actualiser(page);
    return reussite('clubs.saved');
  });
}

export async function actionSupprimerClub(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'club' }, async (ecrire) => {
    const usager = await compteOuConnexion(CLUBS);
    try {
      await ecrire(() => supprimerClubCree(usager.id, texteDe(formData, 'clubId')));
    } catch (erreur) {
      return refusTraduit(erreur);
    }
    revalidatePath(CLUBS);
    return revenir('supprime');
  });
}

/**
 * Rejoindre ou quitter. Partie, la personne revient au club s'il se montre encore à elle, sinon au catalogue : dans les
 * deux cas, la page dit ce qui s'est passé.
 */
export async function actionClub(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const id = texteDe(formData, 'clubId');
  const choix = texteDe(formData, 'geste');
  if (choix === 'rejoindre') {
    return geste(formData, 'social-adhesion', 'clubs.joined', (usagerId) => rejoindreClub(usagerId, id));
  }
  if (choix !== 'quitter') return { message: getT(await langueDeLaRequete())('forms.fixFields') };
  const depart: { page?: PageApresDepart } = {};
  const refus = await geste(formData, 'social-adhesion', 'clubs.left', async (usagerId) => {
    depart.page = await quitterClub(usagerId, id);
  });
  if (!depart.page) return refus;
  if (depart.page === 'supprimee') return revenir('club-supprime');
  if (depart.page === 'fermee') return revenir('club-quitte');
  return ouvrir(`${pageDuClub(texteDe(formData, 'slug'))}?avis=club-quitte`);
}

export async function actionEcouterClub(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const ouverts = texteDe(formData, 'avis') === 'oui';
  return geste(formData, 'club-geste', ouverts ? 'clubs.noticesOn' : 'clubs.noticesOff', (usagerId) =>
    ecouterClub(usagerId, texteDe(formData, 'clubId'), ouverts),
  );
}

export async function actionChangerRole(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return geste(
    formData,
    'club-geste',
    'clubs.roleChanged',
    (usagerId) =>
      changerRole(usagerId, texteDe(formData, 'clubId'), texteDe(formData, 'usagerId'), texteDe(formData, 'role')),
    ['role'],
  );
}

export async function actionRetirerMembre(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return geste(formData, 'club-geste', 'clubs.memberRemoved', (usagerId) =>
    retirerMembreDuClub(usagerId, texteDe(formData, 'clubId'), texteDe(formData, 'usagerId')),
  );
}

export async function actionLeverExclusion(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return geste(formData, 'club-geste', 'clubs.exclusionLifted', (usagerId) =>
    leverExclusion(usagerId, texteDe(formData, 'clubId'), texteDe(formData, 'usagerId')),
  );
}

export async function actionCreerInvitation(_etat: EtatLien, formData: FormData): Promise<EtatLien> {
  const page = pageDuClub(texteDe(formData, 'slug'));
  const valeurs = valeursDe(formData, CHAMPS_INVITATION);
  return sousPanne({ sujet: 'invitation', valeurs }, async (ecrire) => {
    const usager = await compteOuConnexion(page);
    if (!(await sousLaLimite('club-geste', usager.id))) return { message: await refusDeLimite('club-geste'), valeurs };
    let invitation: { id: string; jeton: string };
    try {
      invitation = await ecrire(() =>
        creerInvitation(usager.id, texteDe(formData, 'clubId'), {
          jours: texteDe(formData, 'jours'),
          places: texteDe(formData, 'places'),
        }),
      );
    } catch (erreur) {
      return refusDeSaisie(erreur, formData, CHAMPS_INVITATION);
    }
    actualiser(page);
    const adresse = `${config.siteUrlPresentation}${await adresseDansLaLangue(`${CLUBS}/invitation/${invitation.jeton}`)}`;
    return { ...(await reussite('clubs.invitationReady')), lien: { adresse, invitationId: invitation.id }, valeurs };
  });
}

export async function actionRetirerInvitation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return geste(formData, 'club-geste', 'clubs.invitationRemoved', (usagerId) =>
    retirerInvitation(usagerId, texteDe(formData, 'id')),
  );
}

/** Entre dans le club par son lien. Sans compte, la personne se connecte ou s'inscrit, puis retrouve son invitation. */
export async function actionAccepterInvitation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const jeton = texteDe(formData, 'jeton');
  return sousPanne({ sujet: 'club' }, async (ecrire) => {
    const usager = await compteOuConnexion(estJetonInvitation(jeton) ? `${CLUBS}/invitation/${jeton}` : CLUBS);
    if (!(await sousLaLimite('social-adhesion', usager.id))) return { message: await refusDeLimite('social-adhesion') };
    let slug: string;
    try {
      slug = await ecrire(() => accepterInvitation(usager.id, jeton));
    } catch (erreur) {
      return refusTraduit(erreur);
    }
    revalidatePath(CLUBS);
    return ouvrir(`${CLUBS}/${slug}?avis=bienvenue`);
  });
}

export async function actionPublier(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const page = pageDuClub(texteDe(formData, 'slug'));
  return sousPanne({ sujet: 'publication', valeurs: valeursDe(formData, ['texte']) }, async (ecrire) => {
    const usager = await compteOuConnexion(page);
    if (!(await sousLaLimite('club-nouvelle', usager.id))) {
      return { message: await refusDeLimite('club-nouvelle'), valeurs: valeursDe(formData, ['texte']) };
    }
    try {
      await ecrire(() => publier(usager.id, texteDe(formData, 'clubId'), texteDe(formData, 'texte')));
    } catch (erreur) {
      return refusDeSaisie(erreur, formData, ['texte']);
    }
    actualiser(page);
    return reussite('clubs.posted');
  });
}

export async function actionSupprimerPublication(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return geste(formData, 'club-geste', 'clubs.postRemoved', (usagerId) =>
    supprimerPublication(usagerId, texteDe(formData, 'id')),
  );
}
