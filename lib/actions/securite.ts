'use server';

/**
 * Actions des comptes autonomes (A1, 2e partie) : mot de passe oublié, nouveau mot de passe depuis le lien reçu,
 * changement du mot de passe, confirmation de l'adresse, langue des courriels.
 * Les règles sont dans lib/serveur/securite-compte.ts ; ici : limites de tentatives, cookies et messages.
 */
import { redirect } from 'next/navigation';
import { courrielValide, normaliserCourriel, validerMotDePasse } from '@/lib/domain/comptes';
import { effacerSession, poserSession } from '@/lib/serveur/cookie-session';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { autoriser, avecDureeMinimale } from '@/lib/serveur/limitation';
import { adresseClient } from '@/lib/serveur/requete';
import {
  changerLangueCourriels,
  changerMotDePasse,
  confirmerAdresse,
  demanderReinitialisation,
  renvoyerConfirmation,
  reinitialiserMotDePasse,
} from '@/lib/serveur/securite-compte';
import { usagerCourant } from '@/lib/serveur/vue';
import { MESSAGE_CORRIGER, texteDe, type EtatForm } from './formulaire';

const UNE_HEURE = 60 * 60 * 1000;
const QUART_D_HEURE = 15 * 60 * 1000;

/**
 * Durée minimale d'une réponse à une demande de lien : elle couvre largement le travail fait pour une adresse connue
 * (quelques requêtes), si bien que la durée ne dit pas si l'adresse a un compte.
 */
const DUREE_REPONSE_DEMANDE_MS = 1000;

/** Même réponse que l'adresse ait un compte ou non. */
const MESSAGE_DEMANDE_LIEN =
  'Si un compte existe pour cette adresse, un courriel avec un lien valable 60 minutes part dans les prochaines minutes. Rien reçu ? Regardez dans les courriels indésirables, puis refaites une demande plus tard.';

const MESSAGE_TROP_DE_DEMANDES = 'Trop de demandes. Réessayez dans une heure.';

function erreurConfirmation(motDePasse: string, confirmation: string): Record<string, string> | null {
  const validation = validerMotDePasse(motDePasse);
  if (!validation.ok) return { motDePasse: validation.erreurs[0]?.message ?? MESSAGE_CORRIGER };
  if (motDePasse !== confirmation) return { confirmation: 'Les deux mots de passe ne sont pas identiques.' };
  return null;
}

export async function demanderLienReinitialisation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const courriel = normaliserCourriel(texteDe(formData, 'courriel'));
  const valeurs = { courriel };
  if (!courrielValide(courriel)) {
    return { erreurs: { courriel: 'Entrez une adresse courriel valide.' }, message: MESSAGE_CORRIGER, valeurs };
  }
  const ip = await adresseClient();
  return avecDureeMinimale(DUREE_REPONSE_DEMANDE_MS, async () => {
    // Les deux limites valent pour toute adresse, qu'elle ait un compte ou non : leur message ne révèle rien.
    if (!autoriser(`lien-ip:${ip}`, 20, UNE_HEURE) || !autoriser(`lien-courriel:${courriel}`, 5, UNE_HEURE)) {
      return { message: MESSAGE_TROP_DE_DEMANDES, valeurs };
    }
    await demanderReinitialisation(courriel);
    return { reussi: true, message: MESSAGE_DEMANDE_LIEN, valeurs };
  });
}

export async function reinitialiser(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  if (!autoriser(`reinitialisation-ip:${await adresseClient()}`, 30, QUART_D_HEURE)) {
    return { message: 'Trop de tentatives. Attendez quelques minutes avant de réessayer.' };
  }
  const motDePasse = texteDe(formData, 'motDePasse');
  const erreurs = erreurConfirmation(motDePasse, texteDe(formData, 'confirmation'));
  if (erreurs) return { erreurs, message: MESSAGE_CORRIGER };
  try {
    await reinitialiserMotDePasse(texteDe(formData, 'jeton'), motDePasse);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
  // Toutes les sessions sont fermées : celle de ce navigateur aussi.
  await effacerSession();
  redirect('/compte/connexion?reinitialise=1');
}

export async function changerMonMotDePasse(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour changer votre mot de passe.' };
  if (!autoriser(`changement-mdp:${usager.id}`, 10, QUART_D_HEURE)) {
    return { message: 'Trop de tentatives. Attendez quelques minutes avant de réessayer.' };
  }
  const actuel = texteDe(formData, 'actuel');
  const nouveau = texteDe(formData, 'motDePasse');
  if (actuel === '') return { erreurs: { actuel: 'Entrez votre mot de passe actuel.' }, message: MESSAGE_CORRIGER };
  const erreurs = erreurConfirmation(nouveau, texteDe(formData, 'confirmation'));
  if (erreurs) return { erreurs, message: MESSAGE_CORRIGER };
  try {
    const { jeton } = await changerMotDePasse(usager.id, { actuel, nouveau });
    await poserSession(jeton);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
  return {
    reussi: true,
    message:
      'Mot de passe modifié. Vos autres appareils sont déconnectés ; un courriel de confirmation part dans les prochaines minutes.',
  };
}

export async function confirmerMonAdresse(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  if (!autoriser(`verification-ip:${await adresseClient()}`, 30, QUART_D_HEURE)) {
    return { message: 'Trop de tentatives. Attendez quelques minutes avant de réessayer.' };
  }
  try {
    await confirmerAdresse(texteDe(formData, 'jeton'));
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
  return {
    reussi: true,
    message: 'Adresse confirmée. Vous pouvez partager vos sorties et commenter dans la communauté.',
  };
}

export async function renvoyerMaConfirmation(_etat: EtatForm): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour demander un nouveau lien.' };
  const resultat = await renvoyerConfirmation(usager.id);
  if (resultat === 'deja-confirmee') return { reussi: true, message: 'Votre adresse est déjà confirmée.' };
  if (resultat === 'limite') {
    return { message: 'Trois liens ont déjà été demandés dans la dernière heure. Réessayez plus tard.' };
  }
  return {
    reussi: true,
    message: 'Un nouveau lien part dans les prochaines minutes. Il reste valable 48 heures.',
  };
}

export async function choisirLangueCourriels(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour modifier vos réglages.' };
  const langue = texteDe(formData, 'langue');
  try {
    await changerLangueCourriels(usager.id, langue);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message, valeurs: { langue } };
    throw erreur;
  }
  return { reussi: true, message: 'Langue des courriels enregistrée.', valeurs: { langue } };
}
