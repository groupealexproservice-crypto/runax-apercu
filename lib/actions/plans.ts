'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { clock, duration } from '@/lib/domain/activite-fusion';
import { compare, type TourEffort } from '@/lib/domain/entrainement-fusion';
import { parametresDepuisChamps, type ChampsPlan } from '@/lib/domain/plans-enregistres';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  ajouterSeanceStructuree,
  deciderAllure,
  dupliquerPlanDe,
  enregistrerPlanPour,
  modifierPlanDe,
  placerPlanDe,
  planDe,
  proposerAllure,
  revenirAllure,
  supprimerPlanDe,
} from '@/lib/serveur/plans-enregistres';
import { adopterReference, deciderReference, effacerReferences } from '@/lib/serveur/references-allure';
import { usagerCourant } from '@/lib/serveur/vue';
import { texteDe, valeursDe, type EtatForm } from './formulaire';
import { etatPanneStockage, sousPanne } from './panne-stockage';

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

/** Le générateur conserve son état contrôlé ; renvoyer aussi toutes les valeurs (y compris les jours répétés).
 * La confirmation volontaire de la modification ne fait pas partie de la saisie à reconduire. */
function valeursDuPlan(champs: ChampsPlan): Record<string, string> {
  const { joursDisponibles, ...autres } = champs;
  return { ...autres, jours: JSON.stringify(joursDisponibles) };
}

/**
 * Enregistre le plan affiché, à partir de ses paramètres : le serveur le régénère et le vérifie. Les messages suivent
 * la langue de la page du générateur ; le plan est gardé en français, et « Mes plans » le montre dans la langue de la
 * page.
 */
export async function enregistrerPlan(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const champs = champsDepuisFormulaire(formData);
  const valeurs = valeursDuPlan(champs);
  let ecritureTentee = false;
  try {
    const usager = await usagerCourant();
    if (!usager) return { message: t('plan.save.signIn') };
    const analyse = parametresDepuisChamps(champs, langue);
    if ('erreur' in analyse) return { message: analyse.erreur };
    ecritureTentee = true;
    await enregistrerPlanPour(usager.id, analyse.parametres);
  } catch (erreur) {
    if (ecritureTentee && erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
    return etatPanneStockage(erreur, ecritureTentee, valeurs, t);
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
  const t = getT(langue);
  const planId = texteDe(formData, 'planId');
  const champs = champsDepuisFormulaire(formData);
  const valeurs = valeursDuPlan(champs);
  let ecritureTentee = false;
  try {
    const usager = await usagerCourant();
    if (!usager) return { message: t('plan.edit.signIn') };
    if (texteDe(formData, 'validationAthlete') !== 'oui') {
      return { message: t('plan.edit.confirm') };
    }
    const analyse = parametresDepuisChamps(champs, langue);
    if ('erreur' in analyse) return { message: analyse.erreur };
    ecritureTentee = true;
    await modifierPlanDe(usager.id, planId, analyse.parametres);
  } catch (erreur) {
    if (ecritureTentee && erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
    return etatPanneStockage(erreur, ecritureTentee, valeurs, t);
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
export async function dupliquerMonPlan(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'plan' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) redirect(await adresseDansLaLangue('/compte/connexion?suite=/mon-espace/plans'));

    let destination = '/mon-espace/plans';
    try {
      const copie = await ecrire(() => dupliquerPlanDe(usager.id, texteDe(formData, 'planId')));
      destination = `/mon-espace/plans/${copie.id}`;
    } catch (erreur) {
      if (!(erreur instanceof ErreurMetier)) throw erreur;
    }
    revalidatePath('/mon-espace/plans');
    redirect(await adresseDansLaLangue(destination));
  });
}

/**
 * Place un plan de la personne connectée dans son calendrier, l'y déplace, ou l'en retire (sans date), puis revient au
 * calendrier de ce plan, qui dit où il en est. Refusé (plan introuvable, date qui n'existe pas), la liste s'ouvre.
 */
export async function placerMonPlan(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'plan' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) redirect(await adresseDansLaLangue('/compte/connexion?suite=/mon-espace/plans'));

    let destination = '/mon-espace/plans';
    try {
      const { id } = await ecrire(() =>
        placerPlanDe(usager.id, texteDe(formData, 'planId'), texteDe(formData, 'debut') || null),
      );
      destination = `/mon-espace/plans/${id}/calendrier`;
    } catch (erreur) {
      if (!(erreur instanceof ErreurMetier)) throw erreur;
    }
    revalidatePath('/mon-espace', 'layout');
    redirect(await adresseDansLaLangue(destination));
  });
}

/** Ajoute une séance à répétitions. Le serveur construit les blocs ; le navigateur n'envoie pas le plan. */
export async function ajouterSeanceAuPlan(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  // Renvoyées avec un refus : React vide les champs après l'action.
  const valeurs = valeursDe(formData, ['localDay', 'count', 'metres', 'recoverySeconds', 'target']);
  const planId = texteDe(formData, 'planId');
  let ecritureTentee = false;
  try {
    const usager = await usagerCourant();
    if (!usager) return { message: t('plan.sessions.signInAdd'), valeurs };
    ecritureTentee = true;
    await ajouterSeanceStructuree(usager.id, planId, {
      localDay: texteDe(formData, 'localDay'),
      count: texteDe(formData, 'count'),
      metres: texteDe(formData, 'metres'),
      recoverySeconds: texteDe(formData, 'recoverySeconds'),
      target: texteDe(formData, 'target'),
    });
  } catch (erreur) {
    if (ecritureTentee && erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
    return etatPanneStockage(erreur, ecritureTentee, valeurs, t);
  }
  revalidatePath(`/mon-espace/plans/${planId}`);
  return { reussi: true, message: t('plan.sessions.added') };
}

/** Compare les temps saisis, répétition par répétition. Rien n'est enregistré. */
export async function comparerSeance(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const t = getT(await langueDeLaRequete());
  const valeurs = valeursDe(formData, ['temps']);
  return sousPanne({ sujet: 'geste', valeurs }, async () => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('plan.sessions.signInCompare'), valeurs };
    const planId = texteDe(formData, 'planId');
    const index = Number(texteDe(formData, 'index'));
    const enregistre = await planDe(usager.id, planId);
    const seance = enregistre?.plan.seancesStructurees?.[index];
    if (!seance) return { message: t('plan.sessions.notFound'), valeurs };
    const temps = texteDe(formData, 'temps')
      .split(',')
      .map((partie) => partie.trim())
      .filter(Boolean);
    const travaux = seance.blocks.filter((bloc) => bloc.phase === 'work');
    if (temps.length !== travaux.length) return { message: t('plan.sessions.oneTimeEach'), valeurs };
    const laps: TourEffort[] = [];
    try {
      travaux.forEach((bloc, i) => {
        if (bloc.phase !== 'work') return;
        laps.push({ phase: 'work', rep: bloc.rep, metres: bloc.metres, seconds: duration(temps[i] ?? '') });
      });
    } catch {
      return { message: t('plan.sessions.timeFormat'), valeurs };
    }
    const ecarts = compare(seance.blocks, laps);
    if (!ecarts) return { message: t('plan.sessions.allTimes'), valeurs };
    const lignes = ecarts.map((ecart) =>
      t('plan.sessions.compared', {
        n: ecart.rep,
        pace: clock(ecart.actualSecKm),
        delta: `${ecart.deltaSecKm > 0 ? '+' : ''}${Math.round(ecart.deltaSecKm)}`,
      }),
    );
    return { reussi: true, message: lignes.join(' · '), valeurs };
  });
}

/** Les pages où l'athlète lit une proposition d'allure ou ses séances. */
function actualiserAllures(planId: string): void {
  revalidatePath(`/mon-espace/plans/${planId}`);
  revalidatePath('/mon-espace/coaching');
  revalidatePath('/mon-espace/messages');
}

/** L'athlète accepte ou refuse la proposition que la page montrait. Le refus ne change aucune allure. */
export async function deciderProposition(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const planId = texteDe(formData, 'planId');
  const choix = texteDe(formData, 'decision');
  let ecritureTentee = false;
  try {
    const usager = await usagerCourant();
    if (!usager) return { message: t('plan.sessions.signInDecide') };
    if (choix !== 'accepter' && choix !== 'refuser') return { message: t('plan.sessions.choose') };
    ecritureTentee = true;
    await deciderAllure(usager.id, planId, { accepter: choix === 'accepter', vu: texteDe(formData, 'vu') });
  } catch (erreur) {
    if (ecritureTentee && erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
    return etatPanneStockage(erreur, ecritureTentee, {}, t);
  }
  actualiserAllures(planId);
  return { reussi: true, message: choix === 'accepter' ? t('plan.sessions.accepted') : t('plan.sessions.declined') };
}

/** L'athlète revient aux allures d'avant le dernier écart accepté, pour ses séances à venir. */
export async function revenirAuxAllures(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const planId = texteDe(formData, 'planId');
  let ecritureTentee = false;
  try {
    const usager = await usagerCourant();
    if (!usager) return { message: t('plan.sessions.signInUndo') };
    ecritureTentee = true;
    await revenirAllure(usager.id, planId, {
      ajustementId: texteDe(formData, 'ajustementId'),
      vu: texteDe(formData, 'vu'),
    });
  } catch (erreur) {
    if (ecritureTentee && erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
    return etatPanneStockage(erreur, ecritureTentee, {}, t);
  }
  actualiserAllures(planId);
  return { reussi: true, message: t('plan.sessions.undone') };
}

/** Le coach propose un écart et sa raison. L'athlète doit encore accepter ou refuser. */
export async function proposerEcartCoach(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const valeurs = valeursDe(formData, ['planId', 'deltaSecKm', 'raison']);
  const [affectationId, planId] = [texteDe(formData, 'affectationId'), texteDe(formData, 'planId')];
  let ecritureTentee = false;
  try {
    const usager = await usagerCourant();
    if (!usager) return { message: t('plan.sessions.signInPropose'), valeurs };
    ecritureTentee = true;
    await proposerAllure(usager.id, affectationId, planId, {
      deltaSecKm: Number(texteDe(formData, 'deltaSecKm').replace(',', '.')),
      raison: texteDe(formData, 'raison'),
      // Chaque plan de la liste a son repère : celui du plan choisi dit ce que la page en montrait.
      vu: texteDe(formData, `vu:${planId}`),
    });
  } catch (erreur) {
    if (ecritureTentee && erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
    return etatPanneStockage(erreur, ecritureTentee, valeurs, t);
  }
  revalidatePath(`/mon-espace/coach/athletes/${affectationId}`);
  return { reussi: true, message: t('plan.sessions.proposed') };
}

/** La personne adopte une performance de son journal, ou reprend une référence d'avant. */
export async function adopterMaReference(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const valeurs = valeursDe(formData, ['source']);
  let ecritureTentee = false;
  let statut: Awaited<ReturnType<typeof adopterReference>>;
  try {
    const usager = await usagerCourant();
    if (!usager) return { message: t('plan.reference.signIn'), valeurs };
    ecritureTentee = true;
    statut = await adopterReference(usager.id, { source: texteDe(formData, 'source'), vu: texteDe(formData, 'vu') });
  } catch (erreur) {
    if (ecritureTentee && erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
    return etatPanneStockage(erreur, ecritureTentee, valeurs, t);
  }
  revalidatePath(`/mon-espace/plans/${texteDe(formData, 'planId')}`);
  return { reussi: true, message: t(statut === 'a-valider' ? 'plan.reference.asked' : 'plan.reference.adopted') };
}

/** Efface la référence de la personne et tout son historique. */
export async function effacerMesReferences(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const t = getT(await langueDeLaRequete());
  let ecritureTentee = false;
  try {
    const usager = await usagerCourant();
    if (!usager) return { message: t('plan.reference.signIn') };
    ecritureTentee = true;
    await effacerReferences(usager.id);
  } catch (erreur) {
    return etatPanneStockage(erreur, ecritureTentee, {}, t);
  }
  revalidatePath(`/mon-espace/plans/${texteDe(formData, 'planId')}`);
  return { reussi: true, message: t('plan.reference.erased') };
}

/** Le coach accepte ou refuse une référence plus rapide. */
export async function repondreReference(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const [affectationId, decision] = [texteDe(formData, 'affectationId'), texteDe(formData, 'decision')];
  let ecritureTentee = false;
  try {
    const usager = await usagerCourant();
    if (!usager) return { message: t('plan.reference.signInCoach') };
    if (decision !== 'accepter' && decision !== 'refuser') return { message: t('plan.sessions.choose') };
    ecritureTentee = true;
    const reponse = { referenceId: texteDe(formData, 'referenceId'), accepter: decision === 'accepter' };
    await deciderReference(usager.id, affectationId, reponse);
  } catch (erreur) {
    if (ecritureTentee && erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
    return etatPanneStockage(erreur, ecritureTentee, {}, t);
  }
  revalidatePath(`/mon-espace/coach/athletes/${affectationId}`);
  return { reussi: true, message: t(decision === 'accepter' ? 'plan.reference.approved' : 'plan.reference.refused') };
}

/**
 * Supprime un plan de la personne connectée, puis revient à la liste, dans la langue de la page. Un plan qui n'est pas
 * le sien ne peut pas être supprimé.
 */
export async function supprimerMonPlan(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'plan' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) redirect(await adresseDansLaLangue('/compte/connexion?suite=/mon-espace/plans'));
    try {
      await ecrire(() => supprimerPlanDe(usager.id, texteDe(formData, 'planId')));
    } catch (erreur) {
      if (!(erreur instanceof ErreurMetier)) throw erreur;
    }
    revalidatePath('/mon-espace/plans');
    redirect(await adresseDansLaLangue('/mon-espace/plans'));
  });
}
