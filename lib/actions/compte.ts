'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  confirmationSuppressionValide,
  MOTS_CONFIRMATION_SUPPRESSION,
  POLITIQUE_VERSION,
  suiteSure,
  validerBiographie,
  validerConnexion,
  validerInscription,
  validerPrenom,
  validerPseudo,
} from '@/lib/domain/comptes';
import { ageRevolu } from '@/lib/domain/age';
import { dateDuJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { configurationAges } from '@/lib/serveur/ages';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { accepterPolitique, creerCompte, fermerSession, modifierProfil, supprimerCompte } from '@/lib/serveur/comptes';
import { effacerDefi, lireDefi, NOM_COOKIE_DEFI, poserDefi, poserSession } from '@/lib/serveur/cookie-session';
import { commencerConnexion, confirmerDefi } from '@/lib/serveur/second-facteur';
import { adresseClient } from '@/lib/serveur/requete';
import { NOM_COOKIE } from '@/lib/serveur/sessions';
import { autoriser } from '@/lib/serveur/limitation';
import { usagerConnecte, usagerCourant } from '@/lib/serveur/vue';
import { caseCochee, erreursPar, texteDe, valeursDe, type EtatForm } from './formulaire';
import { etatPanneStockage, sousPanne, stockageIndisponible } from './panne-stockage';

const UNE_HEURE = 60 * 60 * 1000;
const QUART_D_HEURE = 15 * 60 * 1000;

// Messages dans la langue de la page (messages/*.json, « account ») ; les redirections la gardent (adresseDansLaLangue).

export async function inscrire(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  // La date de naissance est renvoyée à la page avec les autres champs (pour ne pas la faire retaper), jamais gardée,
  // sauf quand elle donne un âge sous le minimum : le champ revient vide.
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const valeurs = valeursDe(formData, ['pseudo', 'courriel', 'pays', 'naissance', 'politique']);
  return sousPanne({ sujet: 'compte', valeurs, avant: 'motDePasse' }, async (ecrire) => {
    if (!(await autoriser(`inscription:${await adresseClient()}`, 20, UNE_HEURE))) {
      return { message: t('account.errors.tooManySignUps'), valeurs };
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
      langue,
    );
    if (!validation.ok) {
      // Âge sous le minimum : la date lue n'est pas renvoyée, pour ne pas inviter à la corriger (filtre d'âge neutre).
      const ageRefuse =
        validation.erreurs.some((e) => e.champ === 'naissance') &&
        ageRevolu(texteDe(formData, 'naissance'), aujourdhui) !== null;
      return {
        erreurs: erreursPar(validation.erreurs),
        message: t('forms.fixFields'),
        valeurs: ageRefuse ? { ...valeurs, naissance: '' } : valeurs,
      };
    }
    try {
      // Les courriels du compte partent dans la langue de la page d'inscription ; Mon espace permet d'en changer.
      const { jeton } = await ecrire(() => creerCompte({ ...validation.valeur, langue }));
      await poserSession(jeton);
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
      throw erreur;
    }
    redirect(await adresseDansLaLangue(suiteSure(texteDe(formData, 'suite'))));
  });
}

export async function seConnecter(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const suite = suiteSure(texteDe(formData, 'suite'));
  const valeurs = valeursDe(formData, ['courriel']);
  const code = texteDe(formData, 'code').trim();
  if (code !== '') {
    // Une panne pendant l'essai a pu user le code : la connexion se reprend alors au mot de passe.
    const panne = { sujet: 'code', valeurs, avant: 'codeConnexion', etape: 'second-facteur' } as const;
    return sousPanne(panne, async (ecrire): Promise<EtatForm> => {
      const defi = await lireDefi();
      if (!defi) return { message: t('account.errors.signInForSecondFactor'), valeurs };
      if (!(await autoriser(`second-facteur:${defi}`, 5, 5 * 60 * 1000))) {
        await effacerDefi();
        return { message: t('account.errors.tooManyAttempts'), valeurs };
      }
      const session = await ecrire(() => confirmerDefi(defi, code));
      if (session === 'limite') {
        await effacerDefi();
        return { message: t('account.errors.tooManyAttempts'), valeurs };
      }
      if (!session) return { message: t('account.errors.secondFactorCode'), etape: 'second-facteur', valeurs };
      await effacerDefi();
      await poserSession(session.jeton);
      redirect(await adresseDansLaLangue(suite));
    });
  }
  const validation = validerConnexion(
    { courriel: texteDe(formData, 'courriel'), motDePasse: texteDe(formData, 'motDePasse') },
    langue,
  );
  if (!validation.ok) {
    return { erreurs: erreursPar(validation.erreurs), message: t('forms.fixFields'), valeurs };
  }
  const { courriel, motDePasse } = validation.valeur;
  return sousPanne({ sujet: 'connexion', valeurs, avant: 'connexion' }, async (ecrire): Promise<EtatForm> => {
    const ip = await adresseClient();
    if (
      !(await autoriser(`connexion-ip:${ip}`, 60, QUART_D_HEURE)) ||
      !(await autoriser(`connexion-courriel:${courriel}`, 10, QUART_D_HEURE))
    ) {
      return { message: t('account.errors.tooManyAttempts'), valeurs };
    }
    const resultat = await ecrire(() => commencerConnexion({ courriel, motDePasse }));
    if (!resultat) return { message: t('account.errors.wrongCredentials'), valeurs };
    if (resultat.etape === 'second-facteur') {
      await poserDefi(resultat.defi);
      return { etape: 'second-facteur', reussi: true, message: t('account.signIn.codeLead'), valeurs };
    }
    await poserSession(resultat.jeton);
    redirect(await adresseDansLaLangue(suite));
  });
}

/**
 * Déconnecte ce navigateur même si le stockage est en panne : ses témoins s'effacent toujours. La page de connexion dit
 * alors que la session n'est peut-être pas fermée côté service (lib/i18n/textes/pannes.ts, « deconnexion »).
 */
export async function seDeconnecter(): Promise<void> {
  const temoins = await cookies();
  const jeton = temoins.get(NOM_COOKIE)?.value;
  let fermee = true;
  try {
    if (jeton) await fermerSession(jeton);
  } catch (erreur) {
    if (!stockageIndisponible(erreur)) throw erreur;
    fermee = false;
  }
  temoins.delete(NOM_COOKIE);
  temoins.delete(NOM_COOKIE_DEFI);
  // Accueil dans la langue de la page où l'on s'est déconnecté.
  redirect(await adresseDansLaLangue(fermee ? '/' : '/compte/connexion?deconnexion=incertaine'));
}

export async function sauverProfil(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const valeurs = valeursDe(formData, ['prenom', 'pseudo', 'biographie', 'profilPublic']);
  let ecritureTentee = false;
  try {
    const usager = await usagerCourant();
    if (!usager) return { message: t('account.errors.signInToEditProfile') };
    const prenom = validerPrenom(texteDe(formData, 'prenom'), langue);
    const pseudo = validerPseudo(texteDe(formData, 'pseudo'), langue);
    const biographie = validerBiographie(texteDe(formData, 'biographie'), langue);
    if (!prenom.ok || !pseudo.ok || !biographie.ok) {
      const erreurs = [
        ...(prenom.ok ? [] : prenom.erreurs),
        ...(pseudo.ok ? [] : pseudo.erreurs),
        ...(biographie.ok ? [] : biographie.erreurs),
      ];
      return { erreurs: erreursPar(erreurs), message: t('forms.fixFields'), valeurs };
    }
    ecritureTentee = true;
    await modifierProfil(usager.id, {
      pseudo: pseudo.valeur,
      prenom: prenom.valeur,
      biographie: biographie.valeur,
      profilPublic: caseCochee(formData, 'profilPublic'),
    });
  } catch (erreur) {
    if (ecritureTentee && erreur instanceof ErreurMetier) {
      return { erreurs: { pseudo: erreur.dans(langue) }, message: erreur.dans(langue), valeurs };
    }
    if (ecritureTentee && stockageIndisponible(erreur))
      return { message: t('forms.profileStorageOutcomeUnknown'), valeurs };
    return etatPanneStockage(erreur, false, valeurs, t);
  }
  // La page montre un lien vers la page publique du profil, à son pseudo : elle est recalculée avec ce qui vient d'être
  // enregistré, sinon le lien manquerait, ou mènerait à l'ancien pseudo, jusqu'au prochain chargement.
  revalidatePath('/mon-espace/profil');
  return { reussi: true, message: t('account.success.profileSaved'), valeurs };
}

/**
 * Nouvel accord à la version en vigueur de la politique, pour un compte qui avait accepté une version antérieure.
 * La version envoyée par la page doit être celle en vigueur : si elle a changé entre-temps, la page est à relire.
 */
export async function accepterNouvellePolitique(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const t = getT(await langueDeLaRequete());
  return sousPanne({ sujet: 'politique', valeurs: valeursDe(formData, ['politique']) }, async (ecrire) => {
    const usager = await usagerConnecte();
    if (!usager) return { message: t('account.errors.signInToAcceptPolicy') };
    if (texteDe(formData, 'version') !== POLITIQUE_VERSION) {
      return { message: t('account.errors.policyChanged') };
    }
    if (!caseCochee(formData, 'politique')) {
      const message = t('account.errors.policyBox');
      return { erreurs: { politique: message }, message };
    }
    if (!usager.politiqueAJour) await ecrire(() => accepterPolitique(usager.id));
    // L'en-tête et l'avis de toutes les pages dépendent de cet accord : la disposition entière est recalculée.
    revalidatePath('/', 'layout');
    redirect(await adresseDansLaLangue(suiteSure(texteDe(formData, 'suite'))));
  });
}

/** Toujours possible, même sans accord à la version en vigueur de la politique. */
export async function supprimerMonCompte(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'suppressionCompte', valeurs: valeursDe(formData, ['confirmation']) }, async (ecrire) => {
    const usager = await usagerConnecte();
    if (!usager) return { message: t('account.errors.signInToDelete') };
    // Le mot attendu est celui de la langue de la page d'où vient le formulaire (SUPPRIMER, DELETE).
    if (!confirmationSuppressionValide(texteDe(formData, 'confirmation'), langue)) {
      return {
        erreurs: { confirmation: t('account.errors.deleteConfirm', { word: MOTS_CONFIRMATION_SUPPRESSION[langue] }) },
        message: t('forms.fixFields'),
      };
    }
    await ecrire(() => supprimerCompte(usager.id));
    (await cookies()).delete(NOM_COOKIE);
    redirect(await adresseDansLaLangue('/'));
  });
}
