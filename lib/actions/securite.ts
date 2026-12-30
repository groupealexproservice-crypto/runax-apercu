'use server';

/**
 * Actions des comptes autonomes (A1, 2e partie) : mot de passe oublié, nouveau mot de passe depuis le lien reçu,
 * changement du mot de passe, confirmation de l'adresse, changement de l'adresse, langue des courriels.
 * Les règles sont dans lib/serveur/securite-compte.ts ; ici : limites de tentatives, cookies et messages.
 */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { courrielValide, normaliserCourriel, validerMotDePasse } from '@/lib/domain/comptes';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { VALIDITE_LIEN_MINUTES } from '@/lib/serveur/courriel/gabarits';
import { effacerSession, poserSession } from '@/lib/serveur/cookie-session';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { autoriser, avecDureeMinimale } from '@/lib/serveur/limitation';
import { adresseClient } from '@/lib/serveur/requete';
import {
  annulerChangementAdresse,
  changerLangueCourriels,
  changerMotDePasse,
  confirmerAdresse,
  confirmerChangementAdresse,
  demanderChangementAdresse,
  demanderReinitialisation,
  renvoyerConfirmation,
  reinitialiserMotDePasse,
  retablirAncienneAdresse,
} from '@/lib/serveur/securite-compte';
import { usagerCourant } from '@/lib/serveur/vue';
import { texteDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

const UNE_HEURE = 60 * 60 * 1000;
const QUART_D_HEURE = 15 * 60 * 1000;

/**
 * Durée minimale d'une réponse à une demande de lien : elle couvre largement le travail fait pour une adresse connue
 * (quelques requêtes), si bien que la durée ne dit pas si l'adresse a un compte.
 */
const DUREE_REPONSE_DEMANDE_MS = 1000;

// Messages dans la langue de la page (messages/*.json, « account ») ; les redirections la gardent (adresseDansLaLangue).
// La réponse à une demande de lien (« account.success.linkRequested ») est la même que l'adresse ait un compte ou non.

/** Validité affichée d'un lien, en heures. */
function heures(minutes: number): number {
  return minutes / 60;
}

/**
 * Essais du mot de passe actuel, comptés ensemble pour les deux formulaires qui l'exigent (nouveau mot de passe,
 * nouvelle adresse) : une session volée ne peut pas en tester deux fois plus.
 */
function essaiMotDePasseActuelPermis(usagerId: string): Promise<boolean> {
  return autoriser(`mot-de-passe-actuel:${usagerId}`, 10, QUART_D_HEURE);
}

function erreurConfirmation(motDePasse: string, confirmation: string, langue: Locale): Record<string, string> | null {
  const t = getT(langue);
  const validation = validerMotDePasse(motDePasse, langue);
  if (!validation.ok) return { motDePasse: validation.erreurs[0]?.message ?? t('forms.fixFields') };
  if (motDePasse !== confirmation) return { confirmation: t('account.errors.passwordsDiffer') };
  return null;
}

export async function demanderLienReinitialisation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const t = getT(await langueDeLaRequete());
  const courriel = normaliserCourriel(texteDe(formData, 'courriel'));
  const valeurs = { courriel };
  if (!courrielValide(courriel)) {
    return { erreurs: { courriel: t('account.errors.invalidEmail') }, message: t('forms.fixFields'), valeurs };
  }
  const ip = await adresseClient();
  // Une panne répond la même chose pour toute adresse, et dans la même durée.
  return avecDureeMinimale(DUREE_REPONSE_DEMANDE_MS, () =>
    sousPanne({ sujet: 'lien', valeurs }, async (ecrire) => {
      // Les deux limites valent pour toute adresse, qu'elle ait un compte ou non : leur message ne révèle rien.
      if (
        !(await autoriser(`lien-ip:${ip}`, 20, UNE_HEURE)) ||
        !(await autoriser(`lien-courriel:${courriel}`, 5, UNE_HEURE))
      ) {
        return { message: t('account.errors.tooManyRequests'), valeurs };
      }
      await ecrire(() => demanderReinitialisation(courriel));
      return {
        reussi: true,
        message: t('account.success.linkRequested', { minutes: VALIDITE_LIEN_MINUTES.reinitialisation }),
        valeurs,
      };
    }),
  );
}

export async function reinitialiser(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'reinitialisation', avant: 'motDePasse' }, async (ecrire) => {
    if (!(await autoriser(`reinitialisation-ip:${await adresseClient()}`, 30, QUART_D_HEURE))) {
      return { message: t('account.errors.tooManyAttempts') };
    }
    const motDePasse = texteDe(formData, 'motDePasse');
    const erreurs = erreurConfirmation(motDePasse, texteDe(formData, 'confirmation'), langue);
    if (erreurs) return { erreurs, message: t('forms.fixFields') };
    try {
      await ecrire(() => reinitialiserMotDePasse(texteDe(formData, 'jeton'), motDePasse));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    // Toutes les sessions sont fermées : celle de ce navigateur aussi.
    await effacerSession();
    redirect(await adresseDansLaLangue('/compte/connexion?reinitialise=1'));
  });
}

export async function changerMonMotDePasse(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'motDePasse', avant: 'motDePasse' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('account.errors.signInToChangePassword') };
    if (!(await essaiMotDePasseActuelPermis(usager.id))) return { message: t('account.errors.tooManyAttempts') };
    const actuel = texteDe(formData, 'actuel');
    const nouveau = texteDe(formData, 'motDePasse');
    if (actuel === '') {
      return { erreurs: { actuel: t('account.errors.currentPasswordMissing') }, message: t('forms.fixFields') };
    }
    const erreurs = erreurConfirmation(nouveau, texteDe(formData, 'confirmation'), langue);
    if (erreurs) return { erreurs, message: t('forms.fixFields') };
    try {
      const { jeton } = await ecrire(() => changerMotDePasse(usager.id, { actuel, nouveau }));
      await poserSession(jeton);
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    return { reussi: true, message: t('account.success.passwordChanged') };
  });
}

export async function confirmerMonAdresse(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'adresse' }, async (ecrire) => {
    if (!(await autoriser(`verification-ip:${await adresseClient()}`, 30, QUART_D_HEURE))) {
      return { message: t('account.errors.tooManyAttempts') };
    }
    try {
      await ecrire(() => confirmerAdresse(texteDe(formData, 'jeton')));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    return { reussi: true, message: t('account.success.addressConfirmed') };
  });
}

export async function renvoyerMaConfirmation(_etat: EtatForm): Promise<EtatForm> {
  const t = getT(await langueDeLaRequete());
  return sousPanne({ sujet: 'lien' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('account.errors.signInForNewLink') };
    const resultat = await ecrire(() => renvoyerConfirmation(usager.id));
    if (resultat === 'deja-confirmee') return { reussi: true, message: t('account.success.alreadyConfirmed') };
    if (resultat === 'limite') return { message: t('account.errors.threeLinks') };
    return {
      reussi: true,
      message: t('account.success.newLinkSent', { hours: heures(VALIDITE_LIEN_MINUTES.verification) }),
    };
  });
}

export async function demanderMonChangementAdresse(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const nouvelle = normaliserCourriel(texteDe(formData, 'nouvelle'));
  const valeurs = { nouvelle };
  return sousPanne({ sujet: 'changementAdresse', valeurs, avant: 'motDePasse' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('account.errors.signInToChangeAddress') };
    const motDePasse = texteDe(formData, 'motDePasse');
    const erreurs: Record<string, string> = {};
    if (!courrielValide(nouvelle)) erreurs.nouvelle = t('account.errors.invalidEmail');
    if (motDePasse === '') erreurs.motDePasse = t('account.errors.currentPasswordMissing');
    if (Object.keys(erreurs).length > 0) return { erreurs, message: t('forms.fixFields'), valeurs };
    if (!(await essaiMotDePasseActuelPermis(usager.id)))
      return { message: t('account.errors.tooManyAttempts'), valeurs };
    try {
      const resultat = await ecrire(() => demanderChangementAdresse(usager.id, { nouvelle, motDePasse }));
      if (resultat === 'limite') return { message: t('account.errors.threeLinks'), valeurs };
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
      throw erreur;
    }
    revalidatePath('/mon-espace/securite');
    return {
      reussi: true,
      message: t('account.success.changeRequested', {
        address: nouvelle,
        hours: heures(VALIDITE_LIEN_MINUTES['changement-adresse']),
      }),
    };
  });
}

export async function annulerMonChangementAdresse(_etat: EtatForm): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'changementAdresse' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('account.errors.signInToEditSettings') };
    try {
      await ecrire(() => annulerChangementAdresse(usager.id));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    revalidatePath('/mon-espace/securite');
    return { reussi: true, message: t('account.success.changeCancelled') };
  });
}

export async function confirmerMaNouvelleAdresse(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'adresse' }, async (ecrire) => {
    if (!(await autoriser(`changement-adresse-ip:${await adresseClient()}`, 30, QUART_D_HEURE))) {
      return { message: t('account.errors.tooManyAttempts') };
    }
    try {
      await ecrire(() => confirmerChangementAdresse(texteDe(formData, 'jeton')));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    return { reussi: true, message: t('account.success.newAddressConfirmed') };
  });
}

/**
 * « Ce n'était pas moi » : depuis le lien de l'avis reçu à l'ancienne adresse, la personne la rétablit et choisit un
 * nouveau mot de passe. Toutes les sessions du compte sont fermées, comme après une réinitialisation.
 */
export async function retablirMonAncienneAdresse(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'retablissement', avant: 'motDePasse' }, async (ecrire) => {
    if (!(await autoriser(`retablissement-ip:${await adresseClient()}`, 30, QUART_D_HEURE))) {
      return { message: t('account.errors.tooManyAttempts') };
    }
    const motDePasse = texteDe(formData, 'motDePasse');
    const erreurs = erreurConfirmation(motDePasse, texteDe(formData, 'confirmation'), langue);
    if (erreurs) return { erreurs, message: t('forms.fixFields') };
    try {
      await ecrire(() => retablirAncienneAdresse(texteDe(formData, 'jeton'), motDePasse));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    await effacerSession();
    redirect(await adresseDansLaLangue('/compte/connexion?retabli=1'));
  });
}

export async function choisirLangueCourriels(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langueDeLaPage = await langueDeLaRequete();
  const t = getT(langueDeLaPage);
  const langue = texteDe(formData, 'langue');
  return sousPanne({ sujet: 'reglage', valeurs: { langue } }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('account.errors.signInToEditSettings') };
    try {
      await ecrire(() => changerLangueCourriels(usager.id, langue));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langueDeLaPage), valeurs: { langue } };
      throw erreur;
    }
    return { reussi: true, message: t('account.success.emailLanguageSaved'), valeurs: { langue } };
  });
}
