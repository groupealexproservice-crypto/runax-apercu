'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { clock, duration } from '@/lib/domain/activite-fusion';
import { compare, type TourEffort } from '@/lib/domain/entrainement-fusion';
import { parametresDepuisChamps, type ChampsPlan } from '@/lib/domain/plans-enregistres';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  ajouterSeanceStructuree,
  deciderAllure,
  dupliquerPlanDe,
  enregistrerPlanPour,
  modifierPlanDe,
  planDe,
  proposerAllure,
  supprimerPlanDe,
} from '@/lib/serveur/plans-enregistres';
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

/** Enregistre le plan affiché, à partir de ses paramètres : le serveur le régénère et le vérifie. */
export async function enregistrerPlan(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour enregistrer un plan dans Mon espace.' };

  const analyse = parametresDepuisChamps(champsDepuisFormulaire(formData));
  if ('erreur' in analyse) return { message: analyse.erreur };

  try {
    await enregistrerPlanPour(usager.id, analyse.parametres);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
  revalidatePath('/mon-espace/plans');
  return { reussi: true, message: 'Plan enregistré dans Mon espace.' };
}

/**
 * Remplace les paramètres d'un plan de la personne connectée, puis revient sur ce plan. Le contenu est régénéré
 * par le serveur. Un plan qui n'appartient pas à la personne est refusé comme introuvable.
 */
export async function modifierMonPlan(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour modifier un plan.' };
  const planId = texteDe(formData, 'planId');
  if (texteDe(formData, 'validationAthlete') !== 'oui') {
    return { message: 'Cochez la case pour valider cette modification avant de l’enregistrer.' };
  }

  const analyse = parametresDepuisChamps(champsDepuisFormulaire(formData));
  if ('erreur' in analyse) return { message: analyse.erreur };

  try {
    await modifierPlanDe(usager.id, planId, analyse.parametres);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
  revalidatePath('/mon-espace/plans');
  revalidatePath(`/mon-espace/plans/${planId}`);
  redirect(`/mon-espace/plans/${planId}`);
}

/**
 * Copie un plan de la personne connectée et affiche la copie. Si la copie est refusée (limite atteinte, plan
 * introuvable), la personne revient à la liste de ses plans, qui indique le nombre de plans enregistrés.
 */
export async function dupliquerMonPlan(formData: FormData): Promise<void> {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/mon-espace/plans');

  let destination = '/mon-espace/plans';
  try {
    const copie = await dupliquerPlanDe(usager.id, texteDe(formData, 'planId'));
    destination = `/mon-espace/plans/${copie.id}`;
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath('/mon-espace/plans');
  redirect(destination);
}

/** Ajoute une séance à répétitions. Le serveur construit les blocs ; le navigateur n’envoie pas le plan. */
export async function ajouterSeanceAuPlan(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour ajouter une séance.' };
  const planId = texteDe(formData, 'planId');
  try {
    await ajouterSeanceStructuree(usager.id, planId, {
      localDay: texteDe(formData, 'localDay'),
      count: texteDe(formData, 'count'),
      metres: texteDe(formData, 'metres'),
      recoverySeconds: texteDe(formData, 'recoverySeconds'),
      target: texteDe(formData, 'target'),
    });
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
  revalidatePath(`/mon-espace/plans/${planId}`);
  return { reussi: true, message: 'Séance ajoutée. Aucune allure n’a été modifiée automatiquement.' };
}

/** Compare les temps saisis, répétition par répétition. Rien n’est enregistré. */
export async function comparerSeance(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour comparer une séance.' };
  const planId = texteDe(formData, 'planId');
  const index = Number(texteDe(formData, 'index'));
  const enregistre = await planDe(usager.id, planId);
  const seance = enregistre?.plan.seancesStructurees?.[index];
  if (!seance) return { message: 'Cette séance est introuvable.' };
  const temps = texteDe(formData, 'temps')
    .split(',')
    .map((partie) => partie.trim())
    .filter(Boolean);
  const travaux = seance.blocks.filter((bloc) => bloc.phase === 'work');
  if (temps.length !== travaux.length)
    return { message: 'Indiquez un temps par répétition, séparés par des virgules.' };
  const laps: TourEffort[] = [];
  try {
    travaux.forEach((bloc, i) => {
      if (bloc.phase !== 'work') return;
      laps.push({ phase: 'work', rep: bloc.rep, metres: bloc.metres, seconds: duration(temps[i] ?? '') });
    });
  } catch {
    return { message: 'Chaque temps doit être en m:ss ou h:mm:ss.' };
  }
  const ecarts = compare(seance.blocks, laps);
  if (!ecarts) return { message: 'La comparaison demande un temps pour chaque répétition.' };
  const lignes = ecarts.map((ecart) => {
    const signe = ecart.deltaSecKm > 0 ? '+' : '';
    return `répétition ${ecart.rep} : ${clock(ecart.actualSecKm)} /km, écart ${signe}${Math.round(ecart.deltaSecKm)} s/km`;
  });
  return { reussi: true, message: lignes.join(' · ') };
}

/** L’athlète accepte ou refuse la proposition. Le refus ne change aucune allure. */
export async function deciderProposition(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour décider.' };
  const planId = texteDe(formData, 'planId');
  const choix = texteDe(formData, 'decision');
  if (choix !== 'accepter' && choix !== 'refuser') return { message: 'Choisissez d’accepter ou de refuser.' };
  try {
    await deciderAllure(usager.id, planId, choix === 'accepter');
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
  revalidatePath(`/mon-espace/plans/${planId}`);
  return {
    reussi: true,
    message:
      choix === 'accepter'
        ? 'Écart appliqué aux séances prévues après aujourd’hui.'
        : 'Proposition refusée. Le plan est inchangé.',
  };
}

/** Le coach propose un écart. L’athlète doit encore accepter ou refuser. */
export async function proposerEcartCoach(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour proposer un écart.' };
  const delta = Number(texteDe(formData, 'deltaSecKm').replace(',', '.'));
  try {
    await proposerAllure(usager.id, texteDe(formData, 'affectationId'), texteDe(formData, 'planId'), delta);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
  revalidatePath(`/mon-espace/coach/athletes/${texteDe(formData, 'affectationId')}`);
  return { reussi: true, message: 'Proposition envoyée. L’athlète doit l’accepter ou la refuser.' };
}

/** Supprime un plan de la personne connectée. Un plan qui n'est pas le sien ne peut pas être supprimé. */
export async function supprimerMonPlan(formData: FormData): Promise<void> {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/mon-espace/plans');
  try {
    await supprimerPlanDe(usager.id, texteDe(formData, 'planId'));
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath('/mon-espace/plans');
  redirect('/mon-espace/plans');
}
