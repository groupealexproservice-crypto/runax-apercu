'use server';

import { revalidatePath } from 'next/cache';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import { usagerConnecte } from '@/lib/serveur/vue';
import { caseCochee, type EtatForm } from './formulaire';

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
  const usager = await usagerConnecte();
  if (!usager) return { message: t('consents.signIn') };
  if (!usager.politiqueAJour) return { message: t('consents.policyFirst') };
  if (!caseCochee(formData, 'accord')) {
    return { erreurs: { accord: t('consents.tickBox') }, message: t('consents.tickBox') };
  }
  try {
    await accorderConsentement(usager.id, 'sante', langue);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
    throw erreur;
  }
  rafraichir();
  return { reussi: true, message: t('consents.health.given') };
}

/**
 * Retrait de l'accord « sante » : les fréquences déjà gardées sont effacées dans la même opération. Toujours possible,
 * même sans accord à la version en vigueur de la politique.
 */
export async function retirerAccordSante(_etat: EtatForm, _formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const usager = await usagerConnecte();
  if (!usager) return { message: t('consents.signIn') };
  try {
    await retirerConsentement(usager.id, 'sante');
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
    throw erreur;
  }
  rafraichir();
  return { reussi: true, message: t('consents.health.withdrawn') };
}

function rafraichirRecuperation(): void {
  revalidatePath('/mon-espace/confidentialite');
  revalidatePath('/mon-espace');
  revalidatePath('/mon-espace/pilotage');
}

/** Accord « recuperation » (migration 0019) : bilans de récupération et alertes de santé, par un geste exprès. */
export async function donnerAccordRecuperation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const usager = await usagerConnecte();
  if (!usager) return { message: t('consents.signIn') };
  if (!usager.politiqueAJour) return { message: t('consents.policyFirst') };
  if (!caseCochee(formData, 'accord')) {
    return { erreurs: { accord: t('consents.tickBox') }, message: t('consents.tickBox') };
  }
  try {
    await accorderConsentement(usager.id, 'recuperation', langue);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
    throw erreur;
  }
  rafraichirRecuperation();
  return { reussi: true, message: t('consents.recovery.given') };
}

/** Retrait de l'accord « recuperation » : bilans, alertes de santé et messages automatiques effacés. */
export async function retirerAccordRecuperation(_etat: EtatForm, _formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const usager = await usagerConnecte();
  if (!usager) return { message: t('consents.signIn') };
  try {
    await retirerConsentement(usager.id, 'recuperation');
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
    throw erreur;
  }
  rafraichirRecuperation();
  return { reussi: true, message: t('consents.recovery.withdrawn') };
}

function rafraichirLab(): void {
  revalidatePath('/mon-espace/confidentialite');
  revalidatePath('/mon-espace/lab', 'layout');
}

/** Accord « performance-lab » (migration 0026) : mesures physiologiques et fréquence des sorties, par un geste exprès. */
export async function donnerAccordLab(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const usager = await usagerConnecte();
  if (!usager) return { message: t('consents.signIn') };
  if (!usager.politiqueAJour) return { message: t('consents.policyFirst') };
  if (!caseCochee(formData, 'accord')) {
    return { erreurs: { accord: t('consents.tickBox') }, message: t('consents.tickBox') };
  }
  try {
    await accorderConsentement(usager.id, 'performance-lab', langue);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
    throw erreur;
  }
  rafraichirLab();
  return { reussi: true, message: t('consents.lab.given') };
}

/** Retrait de l'accord « performance-lab » : mesures et rapports qui en reprennent effacés dans la même opération. */
export async function retirerAccordLab(_etat: EtatForm, _formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const usager = await usagerConnecte();
  if (!usager) return { message: t('consents.signIn') };
  try {
    await retirerConsentement(usager.id, 'performance-lab');
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
    throw erreur;
  }
  rafraichirLab();
  return { reussi: true, message: t('consents.lab.withdrawn') };
}
