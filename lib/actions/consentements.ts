'use server';

import { revalidatePath } from 'next/cache';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import { usagerConnecte } from '@/lib/serveur/vue';
import { caseCochee, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

// Messages dans la langue de la page (messages/*.json, « consents »).

function rafraichir(): void {
  revalidatePath('/mon-espace/confidentialite');
  revalidatePath('/mon-espace/sorties', 'layout');
  revalidatePath('/outils/import');
}

/**
 * Accord « sante » : un geste exprès (case cochée), enregistré avec la version du texte lu et sa langue, celle de la
 * page d'où vient le formulaire.
 */
export async function donnerAccordSante(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'accord', valeurs: valeursDe(formData, ['accord']) }, async (ecrire) => {
    const usager = await usagerConnecte();
    if (!usager) return { message: t('consents.signIn') };
    if (!usager.politiqueAJour) return { message: t('consents.policyFirst') };
    if (!caseCochee(formData, 'accord')) {
      return { erreurs: { accord: t('consents.tickBox') }, message: t('consents.tickBox') };
    }
    try {
      await ecrire(() => accorderConsentement(usager.id, 'sante', langue));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    rafraichir();
    return { reussi: true, message: t('consents.health.given') };
  });
}

/**
 * Retrait de l'accord « sante » : les fréquences déjà gardées sont effacées dans la même opération. Toujours possible,
 * même sans accord à la version en vigueur de la politique.
 */
export async function retirerAccordSante(_etat: EtatForm, _formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'retraitAccord' }, async (ecrire) => {
    const usager = await usagerConnecte();
    if (!usager) return { message: t('consents.signIn') };
    try {
      await ecrire(() => retirerConsentement(usager.id, 'sante'));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    rafraichir();
    return { reussi: true, message: t('consents.health.withdrawn') };
  });
}

function rafraichirRecuperation(): void {
  revalidatePath('/mon-espace/confidentialite');
  revalidatePath('/mon-espace');
  revalidatePath('/mon-espace/intelligence');
  revalidatePath('/mon-espace/pilotage');
  revalidatePath('/mon-espace/recuperation');
}

/** Accord « recuperation » (migration 0019) : bilans de récupération et alertes de santé, par un geste exprès. */
export async function donnerAccordRecuperation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'accord', valeurs: valeursDe(formData, ['accord']) }, async (ecrire) => {
    const usager = await usagerConnecte();
    if (!usager) return { message: t('consents.signIn') };
    if (!usager.politiqueAJour) return { message: t('consents.policyFirst') };
    if (!caseCochee(formData, 'accord')) {
      return { erreurs: { accord: t('consents.tickBox') }, message: t('consents.tickBox') };
    }
    try {
      await ecrire(() => accorderConsentement(usager.id, 'recuperation', langue));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    rafraichirRecuperation();
    return { reussi: true, message: t('consents.recovery.given') };
  });
}

/** Retrait de l'accord « recuperation » : bilans, alertes de santé et messages automatiques effacés. */
export async function retirerAccordRecuperation(_etat: EtatForm, _formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'retraitAccord' }, async (ecrire) => {
    const usager = await usagerConnecte();
    if (!usager) return { message: t('consents.signIn') };
    try {
      await ecrire(() => retirerConsentement(usager.id, 'recuperation'));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    rafraichirRecuperation();
    return { reussi: true, message: t('consents.recovery.withdrawn') };
  });
}
