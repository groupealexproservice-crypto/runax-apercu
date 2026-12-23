'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { texteDe, type EtatForm } from './formulaire';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  creerChallenge,
  creerClub,
  creerEvenement,
  deciderSignalementSocial,
  quitterChallenge,
  quitterClub,
  quitterEvenement,
  rejoindreChallenge,
  rejoindreClub,
  rejoindreEvenement,
  signalerSocial,
} from '@/lib/serveur/social';
import { usagerCourant } from '@/lib/serveur/vue';

async function compte() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/communaute/clubs');
  return usager;
}

function echec(erreur: unknown): EtatForm {
  if (erreur instanceof ErreurMetier) return { message: erreur.message };
  throw erreur;
}

export async function actionCreerClub(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  try {
    const id = await creerClub(usager.id, texteDe(formData, 'nom'), texteDe(formData, 'description'));
    revalidatePath('/communaute/clubs');
    redirect(`/communaute/clubs/${id}`);
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function actionClub(formData: FormData): Promise<void> {
  const usager = await compte();
  const clubId = texteDe(formData, 'clubId');
  const geste = texteDe(formData, 'geste');
  try {
    if (geste === 'rejoindre') await rejoindreClub(usager.id, clubId);
    if (geste === 'quitter') await quitterClub(usager.id, clubId);
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath(`/communaute/clubs/${clubId}`);
}

export async function actionCreerChallenge(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  try {
    const id = await creerChallenge(usager.id, {
      titre: texteDe(formData, 'titre'),
      description: texteDe(formData, 'description'),
      debut: texteDe(formData, 'debut'),
      fin: texteDe(formData, 'fin'),
      clubId: texteDe(formData, 'clubId'),
    });
    revalidatePath('/communaute/challenges');
    redirect(`/communaute/challenges/${id}`);
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function actionChallenge(formData: FormData): Promise<void> {
  const usager = await compte();
  const challengeId = texteDe(formData, 'challengeId');
  const geste = texteDe(formData, 'geste');
  try {
    if (geste === 'rejoindre') await rejoindreChallenge(usager.id, challengeId);
    if (geste === 'quitter') await quitterChallenge(usager.id, challengeId);
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath(`/communaute/challenges/${challengeId}`);
}

export async function actionCreerEvenement(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  try {
    const id = await creerEvenement(usager.id, {
      titre: texteDe(formData, 'titre'),
      lieu: texteDe(formData, 'lieu'),
      debutLe: texteDe(formData, 'debutLe'),
      description: texteDe(formData, 'description'),
    });
    revalidatePath('/communaute/evenements');
    redirect(`/communaute/evenements/${id}`);
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function actionEvenement(formData: FormData): Promise<void> {
  const usager = await compte();
  const evenementId = texteDe(formData, 'evenementId');
  const geste = texteDe(formData, 'geste');
  try {
    if (geste === 'rejoindre') await rejoindreEvenement(usager.id, evenementId);
    if (geste === 'quitter') await quitterEvenement(usager.id, evenementId);
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath(`/communaute/evenements/${evenementId}`);
}

export async function actionSignalerSocial(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await compte();
  const cibleType = texteDe(formData, 'cibleType');
  if (cibleType !== 'club' && cibleType !== 'challenge' && cibleType !== 'evenement') {
    return { message: 'Cible inconnue.' };
  }
  try {
    await signalerSocial(
      usager.id,
      cibleType,
      texteDe(formData, 'cibleId'),
      texteDe(formData, 'motif'),
      texteDe(formData, 'precision'),
    );
    return { reussi: true, message: 'Signalement envoyé. L’équipe l’examinera.' };
  } catch (erreur) {
    return echec(erreur);
  }
}

export async function actionDeciderSocial(formData: FormData): Promise<void> {
  const usager = await usagerCourant();
  if (!usager?.estAdmin) redirect('/compte/connexion?suite=/administration/signalements');
  const decision = texteDe(formData, 'decision');
  if (decision !== 'masquer' && decision !== 'classer') return;
  try {
    await deciderSignalementSocial(true, texteDe(formData, 'signalementId'), decision);
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath('/administration/signalements');
}
