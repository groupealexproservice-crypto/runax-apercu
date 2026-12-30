'use server';

/**
 * Activation et retrait du second facteur, depuis Mon espace. Le secret et les codes de secours ne sont renvoyés
 * qu'une fois, à la préparation.
 */
import { redirect } from 'next/navigation';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { autoriser } from '@/lib/serveur/limitation';
import { poserSession } from '@/lib/serveur/cookie-session';
import { activerSecondFacteur, preparerSecondFacteur, retirerSecondFacteur } from '@/lib/serveur/second-facteur';
import { usagerCourant } from '@/lib/serveur/vue';
import { texteDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

const QUART_D_HEURE = 15 * 60 * 1000;

export async function preparerMonSecondFacteur(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'preparationFacteur', avant: 'motDePasse' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('account.errors.signInToEditSettings') };
    const motDePasse = texteDe(formData, 'actuel');
    if (motDePasse === '') {
      return {
        erreurs: { actuel: t('account.errors.currentPasswordMissing') },
        message: t('forms.fixFields'),
      };
    }
    if (!(await autoriser(`second-facteur-preparation:${usager.id}`, 10, QUART_D_HEURE))) {
      return { message: t('account.errors.tooManyAttempts') };
    }
    try {
      const enrolement = await ecrire(() => preparerSecondFacteur(usager.id, motDePasse));
      return { enrolement, reussi: true, message: t('account.secondFactor.pending') };
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
  });
}

export async function activerMonSecondFacteur(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'activationFacteur', avant: 'code' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('account.errors.signInToEditSettings') };
    const code = texteDe(formData, 'code').trim();
    if (code === '') {
      return { erreurs: { code: t('account.errors.secondFactorCode') }, message: t('forms.fixFields') };
    }
    if (!(await autoriser(`second-facteur-activation:${usager.id}`, 10, QUART_D_HEURE))) {
      return { message: t('account.errors.tooManyAttempts') };
    }
    try {
      const jeton = await ecrire(() => activerSecondFacteur(usager.id, code));
      await poserSession(jeton);
    } catch (erreur) {
      if (erreur instanceof ErreurMetier)
        return { erreurs: { code: erreur.dans(langue) }, message: erreur.dans(langue) };
      throw erreur;
    }
    redirect(await adresseDansLaLangue('/mon-espace/securite?facteur=actif'));
  });
}

export async function retirerMonSecondFacteur(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'retraitFacteur', avant: 'motDePasseEtCode' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('account.errors.signInToEditSettings') };
    const motDePasse = texteDe(formData, 'actuel');
    const code = texteDe(formData, 'code').trim();
    if (motDePasse === '' || code === '') {
      return { message: t('forms.fixFields') };
    }
    if (!(await autoriser(`second-facteur-retrait:${usager.id}`, 10, QUART_D_HEURE))) {
      return { message: t('account.errors.tooManyAttempts') };
    }
    try {
      await ecrire(() => retirerSecondFacteur(usager.id, motDePasse, code));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    redirect(await adresseDansLaLangue('/mon-espace/securite?facteur=retire'));
  });
}
