'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { parametresDepuisChamps, type ChampsPlan } from '@/lib/domain/plans-enregistres';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { dupliquerPlanDe, enregistrerPlanPour, modifierPlanDe, supprimerPlanDe } from '@/lib/serveur/plans-enregistres';
import { usagerCourant } from '@/lib/serveur/vue';
import { texteDe, type EtatForm } from './formulaire';

/** Lit les champs du formulaire de plan. Les valeurs sont vérifiées ensuite, par `parametresDepuisChamps`. */
function champsDepuisFormulaire(formData: FormData): ChampsPlan {
  return {
    discipline: texteDe(formData, 'discipline'),
    objectif: texteDe(formData, 'objectif'),
    niveau: texteDe(formData, 'niveau'),
    semaines: texteDe(formData, 'semaines'),
    joursDisponibles: formData.getAll('jours').map((valeur) => (typeof valeur === 'string' ? valeur : '')),
    sortieLongueJour: texteDe(formData, 'sortieLongueJour'),
    dureeDepartMin: texteDe(formData, 'dureeDepartMin'),
  };
}

/**
 * Enregistre le plan affiché, à partir de ses paramètres : le serveur le régénère et le vérifie. Les messages suivent
 * la langue de la page du générateur ; le plan est gardé en français, et « Mes plans » le montre dans la langue de la
 * page.
 */
export async function enregistrerPlan(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const usager = await usagerCourant();
  if (!usager) return { message: t('plan.save.signIn') };

  const analyse = parametresDepuisChamps(champsDepuisFormulaire(formData), langue);
  if ('erreur' in analyse) return { message: analyse.erreur };

  try {
    await enregistrerPlanPour(usager.id, analyse.parametres);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
    throw erreur;
  }
  revalidatePath('/mon-espace/plans');
  return { reussi: true, message: t('plan.save.saved') };
}

/**
 * Remplace les paramètres d'un plan de la personne connectée, puis revient sur ce plan. Le contenu est régénéré
 * par le serveur. Un plan qui n'appartient pas à la personne est refusé comme introuvable. Messages et retour dans la
 * langue de la page.
 */
export async function modifierMonPlan(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const usager = await usagerCourant();
  if (!usager) return { message: getT(langue)('plan.edit.signIn') };
  const planId = texteDe(formData, 'planId');

  const analyse = parametresDepuisChamps(champsDepuisFormulaire(formData), langue);
  if ('erreur' in analyse) return { message: analyse.erreur };

  try {
    await modifierPlanDe(usager.id, planId, analyse.parametres);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
    throw erreur;
  }
  revalidatePath('/mon-espace/plans');
  revalidatePath(`/mon-espace/plans/${planId}`);
  redirect(await adresseDansLaLangue(`/mon-espace/plans/${planId}`));
}

/**
 * Copie un plan de la personne connectée et affiche la copie, dans la langue de la page. Si la copie est refusée
 * (limite atteinte, plan introuvable), la personne revient à la liste de ses plans, qui indique le nombre de plans
 * enregistrés.
 */
export async function dupliquerMonPlan(formData: FormData): Promise<void> {
  const usager = await usagerCourant();
  if (!usager) redirect(await adresseDansLaLangue('/compte/connexion?suite=/mon-espace/plans'));

  let destination = '/mon-espace/plans';
  try {
    const copie = await dupliquerPlanDe(usager.id, texteDe(formData, 'planId'));
    destination = `/mon-espace/plans/${copie.id}`;
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath('/mon-espace/plans');
  redirect(await adresseDansLaLangue(destination));
}

/**
 * Supprime un plan de la personne connectée, puis revient à la liste, dans la langue de la page. Un plan qui n'est pas
 * le sien ne peut pas être supprimé.
 */
export async function supprimerMonPlan(formData: FormData): Promise<void> {
  const usager = await usagerCourant();
  if (!usager) redirect(await adresseDansLaLangue('/compte/connexion?suite=/mon-espace/plans'));
  try {
    await supprimerPlanDe(usager.id, texteDe(formData, 'planId'));
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath('/mon-espace/plans');
  redirect(await adresseDansLaLangue('/mon-espace/plans'));
}
