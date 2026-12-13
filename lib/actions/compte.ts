'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  confirmationSuppressionValide,
  MOT_CONFIRMATION_SUPPRESSION,
  suiteSure,
  validerBiographie,
  validerConnexion,
  validerInscription,
  validerPseudo,
} from '@/lib/domain/comptes';
import { ageRevolu } from '@/lib/domain/age';
import { dateDuJour } from '@/lib/domain/validation';
import { configurationAges } from '@/lib/serveur/ages';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { connecter, creerCompte, fermerSession, modifierProfil, supprimerCompte } from '@/lib/serveur/comptes';
import { poserSession } from '@/lib/serveur/cookie-session';
import { adresseClient } from '@/lib/serveur/requete';
import { NOM_COOKIE } from '@/lib/serveur/sessions';
import { autoriser } from '@/lib/serveur/limitation';
import { usagerCourant } from '@/lib/serveur/vue';
import { caseCochee, erreursPar, MESSAGE_CORRIGER, texteDe, valeursDe, type EtatForm } from './formulaire';

const UNE_HEURE = 60 * 60 * 1000;
const QUART_D_HEURE = 15 * 60 * 1000;

export async function inscrire(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  // La date de naissance est renvoyée à la page avec les autres champs (pour ne pas la faire retaper), jamais gardée,
  // sauf quand elle donne un âge sous le minimum : le champ revient vide.
  const valeurs = valeursDe(formData, ['pseudo', 'courriel', 'pays', 'naissance', 'politique']);
  if (!autoriser(`inscription:${await adresseClient()}`, 20, UNE_HEURE)) {
    return {
      message: 'Trop de créations de compte depuis cette connexion. Réessayez dans une heure.',
      valeurs,
    };
  }
  const aujourdhui = dateDuJour(new Date());
  const validation = validerInscription(
    {
      pseudo: texteDe(formData, 'pseudo'),
      courriel: texteDe(formData, 'courriel'),
      motDePasse: texteDe(formData, 'motDePasse'),
      pays: texteDe(formData, 'pays'),
      naissance: texteDe(formData, 'naissance'),
      politiqueAcceptee: caseCochee(formData, 'politique'),
    },
    configurationAges(),
    aujourdhui,
  );
  if (!validation.ok) {
    // Âge sous le minimum : la date lue n'est pas renvoyée, pour ne pas inviter à la corriger (filtre d'âge neutre).
    const ageRefuse =
      validation.erreurs.some((e) => e.champ === 'naissance') &&
      ageRevolu(texteDe(formData, 'naissance'), aujourdhui) !== null;
    return {
      erreurs: erreursPar(validation.erreurs),
      message: MESSAGE_CORRIGER,
      valeurs: ageRefuse ? { ...valeurs, naissance: '' } : valeurs,
    };
  }
  try {
    const { jeton } = await creerCompte(validation.valeur);
    await poserSession(jeton);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message, valeurs };
    throw erreur;
  }
  redirect('/mon-espace');
}

export async function seConnecter(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const suite = suiteSure(texteDe(formData, 'suite'));
  const valeurs = valeursDe(formData, ['courriel']);
  const validation = validerConnexion({
    courriel: texteDe(formData, 'courriel'),
    motDePasse: texteDe(formData, 'motDePasse'),
  });
  if (!validation.ok) {
    return { erreurs: erreursPar(validation.erreurs), message: MESSAGE_CORRIGER, valeurs };
  }
  const { courriel, motDePasse } = validation.valeur;
  const ip = await adresseClient();
  if (
    !autoriser(`connexion-ip:${ip}`, 60, QUART_D_HEURE) ||
    !autoriser(`connexion-courriel:${courriel}`, 10, QUART_D_HEURE)
  ) {
    return { message: 'Trop de tentatives. Attendez quelques minutes avant de réessayer.', valeurs };
  }
  const session = await connecter({ courriel, motDePasse });
  if (!session) return { message: 'Courriel ou mot de passe incorrect.', valeurs };
  await poserSession(session.jeton);
  redirect(suite);
}

export async function seDeconnecter(): Promise<void> {
  const temoins = await cookies();
  const jeton = temoins.get(NOM_COOKIE)?.value;
  if (jeton) await fermerSession(jeton);
  temoins.delete(NOM_COOKIE);
  redirect('/');
}

export async function sauverProfil(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour modifier votre profil.' };
  const valeurs = valeursDe(formData, ['pseudo', 'biographie', 'profilPublic']);
  const pseudo = validerPseudo(texteDe(formData, 'pseudo'));
  const biographie = validerBiographie(texteDe(formData, 'biographie'));
  if (!pseudo.ok || !biographie.ok) {
    const erreurs = [...(pseudo.ok ? [] : pseudo.erreurs), ...(biographie.ok ? [] : biographie.erreurs)];
    return { erreurs: erreursPar(erreurs), message: MESSAGE_CORRIGER, valeurs };
  }
  try {
    await modifierProfil(usager.id, {
      pseudo: pseudo.valeur,
      biographie: biographie.valeur,
      profilPublic: caseCochee(formData, 'profilPublic'),
    });
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) {
      return { erreurs: { pseudo: erreur.message }, message: erreur.message, valeurs };
    }
    throw erreur;
  }
  return { reussi: true, message: 'Profil enregistré.', valeurs };
}

export async function supprimerMonCompte(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour supprimer votre compte.' };
  if (!confirmationSuppressionValide(texteDe(formData, 'confirmation'))) {
    return {
      erreurs: { confirmation: `Écrivez ${MOT_CONFIRMATION_SUPPRESSION} pour confirmer la suppression.` },
      message: MESSAGE_CORRIGER,
    };
  }
  await supprimerCompte(usager.id);
  (await cookies()).delete(NOM_COOKIE);
  redirect('/');
}
