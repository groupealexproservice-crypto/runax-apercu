'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { autoriser } from '@/lib/serveur/limitation';
import {
  creerChallenge,
  creerClub,
  creerEvenement,
  modifierChallenge,
  modifierClub,
  modifierEvenement,
  quitterChallenge,
  quitterClub,
  quitterEvenement,
  rejoindreChallenge,
  rejoindreClub,
  rejoindreEvenement,
  supprimerChallengeCree,
  supprimerClubCree,
  supprimerEvenementCree,
} from '@/lib/serveur/social';
import { usagerCourant } from '@/lib/serveur/vue';
import { texteDe, type EtatForm } from './formulaire';

/**
 * Clubs, challenges et événements. Chaque refus est affiché dans la langue de la page (messages/*.json, « social ») :
 * plus aucun refus silencieux. Limites par compte et par heure : 10 créations (clubs, challenges et événements
 * ensemble), 60 inscriptions ou départs. Les signalements gardent leur propre limite (lib/actions/communaute.ts).
 */
const UNE_HEURE = 60 * 60 * 1000;
const LIMITE_CREATIONS_SOCIALES = 10;
const LIMITE_ADHESIONS = 60;

async function compte() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/communaute/clubs');
  return usager;
}

/** Refus traduit ; une erreur inattendue (ou la redirection de Next) remonte. */
async function refus(erreur: unknown): Promise<EtatForm> {
  if (erreur instanceof ErreurMetier) return { message: erreur.dans(await langueDeLaRequete()) };
  throw erreur;
}

async function creationPermise(usagerId: string): Promise<EtatForm | null> {
  if (await autoriser(`social-creation:${usagerId}`, LIMITE_CREATIONS_SOCIALES, UNE_HEURE)) return null;
  return { message: getT(await langueDeLaRequete())('social.rateLimitedCreate') };
}

async function adhesion(
  usagerId: string,
  geste: string,
  rejoindre: () => Promise<void>,
  quitter: () => Promise<void>,
  chemin: string,
): Promise<EtatForm> {
  const t = getT(await langueDeLaRequete());
  if (geste !== 'rejoindre' && geste !== 'quitter') return { message: t('forms.fixFields') };
  if (!(await autoriser(`social-adhesion:${usagerId}`, LIMITE_ADHESIONS, UNE_HEURE))) {
    return { message: t('social.rateLimitedJoin') };
  }
  try {
    await (geste === 'rejoindre' ? rejoindre() : quitter());
  } catch (erreur) {
    return refus(erreur);
  }
  revalidatePath(chemin);
  return { reussi: true, message: t(geste === 'rejoindre' ? 'social.joined' : 'social.left') };
}

export async function actionCreerClub(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  const limite = await creationPermise(usager.id);
  if (limite) return limite;
  let id: string;
  try {
    id = await creerClub(usager.id, texteDe(formData, 'nom'), texteDe(formData, 'description'));
  } catch (erreur) {
    return refus(erreur);
  }
  revalidatePath('/communaute/clubs');
  redirect(`/communaute/clubs/${id}`);
}

export async function actionClub(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  const clubId = texteDe(formData, 'clubId');
  return adhesion(
    usager.id,
    texteDe(formData, 'geste'),
    () => rejoindreClub(usager.id, clubId),
    () => quitterClub(usager.id, clubId),
    `/communaute/clubs/${clubId}`,
  );
}

export async function actionCreerChallenge(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  const limite = await creationPermise(usager.id);
  if (limite) return limite;
  let id: string;
  try {
    id = await creerChallenge(usager.id, {
      titre: texteDe(formData, 'titre'),
      description: texteDe(formData, 'description'),
      debut: texteDe(formData, 'debut'),
      fin: texteDe(formData, 'fin'),
      clubId: texteDe(formData, 'clubId'),
    });
  } catch (erreur) {
    return refus(erreur);
  }
  revalidatePath('/communaute/challenges');
  redirect(`/communaute/challenges/${id}`);
}

export async function actionChallenge(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  const challengeId = texteDe(formData, 'challengeId');
  return adhesion(
    usager.id,
    texteDe(formData, 'geste'),
    () => rejoindreChallenge(usager.id, challengeId),
    () => quitterChallenge(usager.id, challengeId),
    `/communaute/challenges/${challengeId}`,
  );
}

export async function actionCreerEvenement(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  const limite = await creationPermise(usager.id);
  if (limite) return limite;
  let id: string;
  try {
    id = await creerEvenement(usager.id, {
      titre: texteDe(formData, 'titre'),
      lieu: texteDe(formData, 'lieu'),
      debutLe: texteDe(formData, 'debutLe'),
      description: texteDe(formData, 'description'),
    });
  } catch (erreur) {
    return refus(erreur);
  }
  revalidatePath('/communaute/evenements');
  redirect(`/communaute/evenements/${id}`);
}

export async function actionEvenement(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  const evenementId = texteDe(formData, 'evenementId');
  return adhesion(
    usager.id,
    texteDe(formData, 'geste'),
    () => rejoindreEvenement(usager.id, evenementId),
    () => quitterEvenement(usager.id, evenementId),
    `/communaute/evenements/${evenementId}`,
  );
}

/** Modification par la personne qui a créé le contenu ; la réponse, ou le refus, s'affiche sous le formulaire. */
async function modification(travail: () => Promise<void>, chemin: string): Promise<EtatForm> {
  try {
    await travail();
  } catch (erreur) {
    return refus(erreur);
  }
  revalidatePath(chemin);
  return { reussi: true, message: getT(await langueDeLaRequete())('social.saved') };
}

/** Suppression par la personne qui a créé le contenu, puis retour à la liste. */
async function suppression(travail: () => Promise<void>, liste: string): Promise<EtatForm> {
  try {
    await travail();
  } catch (erreur) {
    return refus(erreur);
  }
  revalidatePath(liste);
  redirect(liste);
}

export async function actionModifierClub(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  const clubId = texteDe(formData, 'clubId');
  return modification(
    () =>
      modifierClub(usager.id, clubId, { nom: texteDe(formData, 'nom'), description: texteDe(formData, 'description') }),
    `/communaute/clubs/${clubId}`,
  );
}

export async function actionSupprimerClub(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  return suppression(() => supprimerClubCree(usager.id, texteDe(formData, 'clubId')), '/communaute/clubs');
}

export async function actionModifierChallenge(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  const challengeId = texteDe(formData, 'challengeId');
  return modification(
    () =>
      modifierChallenge(usager.id, challengeId, {
        titre: texteDe(formData, 'titre'),
        description: texteDe(formData, 'description'),
        debut: texteDe(formData, 'debut'),
        fin: texteDe(formData, 'fin'),
      }),
    `/communaute/challenges/${challengeId}`,
  );
}

export async function actionSupprimerChallenge(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  return suppression(
    () => supprimerChallengeCree(usager.id, texteDe(formData, 'challengeId')),
    '/communaute/challenges',
  );
}

export async function actionModifierEvenement(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  const evenementId = texteDe(formData, 'evenementId');
  return modification(
    () =>
      modifierEvenement(usager.id, evenementId, {
        titre: texteDe(formData, 'titre'),
        lieu: texteDe(formData, 'lieu'),
        debutLe: texteDe(formData, 'debutLe'),
        description: texteDe(formData, 'description'),
      }),
    `/communaute/evenements/${evenementId}`,
  );
}

export async function actionSupprimerEvenement(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  return suppression(
    () => supprimerEvenementCree(usager.id, texteDe(formData, 'evenementId')),
    '/communaute/evenements',
  );
}
