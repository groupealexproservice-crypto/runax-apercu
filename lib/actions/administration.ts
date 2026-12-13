'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { validerDecision, validerReponse } from '@/lib/domain/moderation';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { traiterSignalement, type DecisionSignalement } from '@/lib/serveur/communaute';
import { chercherCompte, supprimerCompteParEquipe } from '@/lib/serveur/equipe';
import { repondreContestation } from '@/lib/serveur/moderation';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';
import {
  caseCochee,
  erreursPar,
  MESSAGE_CORRIGER,
  texteDe,
  valeursDe,
  type EtatForm,
  type EtatRechercheCompte,
} from './formulaire';

const DECISIONS: readonly DecisionSignalement[] = ['masquer', 'retablir', 'classer'];

const MESSAGES: Record<DecisionSignalement, string> = {
  masquer: 'Contenu masqué. L’auteur lit la décision dans Mon espace et peut la contester.',
  retablir: 'Contenu rétabli. Le signalement est classé.',
  classer: 'Signalement classé sans suite.',
};

export async function appliquerDecision(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager?.estAdmin) return { message: 'Action réservée à l’équipe RUNAX.' };
  const decision = texteDe(formData, 'decision') as DecisionSignalement;
  if (!DECISIONS.includes(decision)) return { message: 'Décision inconnue.' };
  const valeurs = valeursDe(formData, ['regle', 'explication']);
  // Retirer un contenu exige la règle enfreinte et l'explication destinée à l'auteur.
  if (decision === 'masquer') {
    const validation = validerDecision(valeurs.regle ?? '', valeurs.explication ?? '');
    if (!validation.ok) return { message: MESSAGE_CORRIGER, erreurs: erreursPar(validation.erreurs), valeurs };
  }
  try {
    await traiterSignalement(vueDe(usager), texteDe(formData, 'signalementId'), decision, {
      regle: valeurs.regle,
      explication: valeurs.explication,
    });
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message, valeurs };
    throw erreur;
  }
  revalidatePath('/administration/signalements');
  revalidatePath('/communaute');
  return { reussi: true, message: MESSAGES[decision] };
}

export async function repondreAContestation(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager?.estAdmin) return { message: 'Action réservée à l’équipe RUNAX.' };
  const choix = texteDe(formData, 'choix');
  const valeurs = valeursDe(formData, ['reponse', 'choix']);
  const erreurs: Record<string, string> = {};
  if (choix !== 'accepter' && choix !== 'rejeter') {
    erreurs.choix = 'Choisissez d’accepter ou de rejeter la contestation.';
  }
  const validation = validerReponse(valeurs.reponse ?? '');
  if (!validation.ok) Object.assign(erreurs, erreursPar(validation.erreurs));
  if (Object.keys(erreurs).length > 0) return { message: MESSAGE_CORRIGER, erreurs, valeurs };
  try {
    await repondreContestation(
      vueDe(usager),
      texteDe(formData, 'decisionId'),
      choix === 'accepter',
      valeurs.reponse ?? '',
    );
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message, valeurs };
    throw erreur;
  }
  revalidatePath('/administration/contestations');
  revalidatePath('/communaute');
  return {
    reussi: true,
    message:
      choix === 'accepter'
        ? 'Contestation acceptée : la décision est levée et le contenu rétabli.'
        : 'Contestation rejetée : la décision est maintenue.',
  };
}

const MESSAGE_EQUIPE = 'Action réservée à l’équipe RUNAX.';

/** L'équipe retrouve un compte par son pseudo ou son adresse exacte (procédure des demandes de droits). */
export async function chercherCompteEquipe(
  _etat: EtatRechercheCompte,
  formData: FormData,
): Promise<EtatRechercheCompte> {
  const usager = await usagerCourant();
  if (!usager?.estAdmin) return { message: MESSAGE_EQUIPE };
  const recherche = texteDe(formData, 'recherche');
  try {
    return { compte: await chercherCompte(vueDe(usager), recherche), valeurs: { recherche } };
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message, valeurs: { recherche } };
    throw erreur;
  }
}

/**
 * L'équipe supprime un compte : enfant sous l'âge minimal, ou demande de suppression dont l'identité a été vérifiée,
 * consignée au registre des demandes. Le pseudo retapé confirme le compte visé.
 */
export async function supprimerCompteEquipe(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager?.estAdmin) return { message: MESSAGE_EQUIPE };
  if (!caseCochee(formData, 'registre')) {
    return {
      message: MESSAGE_CORRIGER,
      erreurs: { registre: 'Confirmez que la demande et son motif sont consignés dans le registre des demandes.' },
    };
  }
  try {
    await supprimerCompteParEquipe(vueDe(usager), texteDe(formData, 'compteId'), texteDe(formData, 'confirmation'));
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
  revalidatePath('/administration/journal');
  revalidatePath('/communaute');
  redirect('/administration/comptes?avis=compte-supprime');
}
