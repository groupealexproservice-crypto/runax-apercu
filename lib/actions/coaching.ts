'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { estStatutProgramme, type CodeAvisCoaching, type StatutProgramme } from '@/lib/domain/coaching';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  accorderRoleCoach,
  changerStatutProgramme,
  enregistrerProgramme,
  MESSAGE_AVERTISSEMENT,
  modifierProgramme,
  proposerAffectation,
  repondreAProposition,
  retirerRoleCoach,
  terminerAffectationParEquipe,
  terminerMonCoaching,
} from '@/lib/serveur/coaching';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';
import { caseCochee, texteDe, type EtatForm } from './formulaire';

const MESSAGE_CONNEXION = 'Connectez-vous pour continuer.';
const MESSAGE_EQUIPE = 'Action réservée à l’équipe BENEX ATHLETIC.';

/** Avis affiché sur la page après un changement de statut de programme. */
const CODES_STATUT: Record<StatutProgramme, CodeAvisCoaching> = {
  brouillon: 'programme-brouillon',
  publie: 'programme-publie',
  archive: 'programme-archive',
};

/**
 * Exécute une action et renvoie son état. Une erreur métier devient un message affiché à la personne ;
 * les valeurs saisies sont renvoyées pour que le formulaire ne les perde pas.
 */
async function executer(traitement: () => Promise<EtatForm>, valeurs?: Record<string, string>): Promise<EtatForm> {
  try {
    return await traitement();
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message, valeurs };
    throw erreur;
  }
}

/** Rafraîchit les pages qui affichent une décision. */
function rafraichir(...chemins: string[]): void {
  for (const chemin of chemins) revalidatePath(chemin);
}

/**
 * Adresse de retour après une décision dont le bouton disparaît de la page (accepter, retirer, publier…).
 * Le formulaire disparaîtrait avec lui : l'avis passe donc par l'adresse, dans une liste fixe de codes.
 */
function adresseAvis(chemin: string, code: CodeAvisCoaching): string {
  return `${chemin}?avis=${code}`;
}

/** L'équipe accorde le rôle coach à un compte, par son pseudo. */
export async function accorderRole(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager?.estAdmin) return { message: MESSAGE_EQUIPE };
  const pseudo = texteDe(formData, 'pseudo');
  return executer(
    async () => {
      const accorde = await accorderRoleCoach(vueDe(usager), pseudo);
      rafraichir('/administration/coachs');
      return { reussi: true, message: `Rôle coach accordé à ${accorde}.` };
    },
    { pseudo },
  );
}

/** L'équipe retire le rôle coach : ses affectations prennent fin et ses programmes publiés sont archivés. */
export async function retirerRoleCoachAction(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager?.estAdmin) return { message: MESSAGE_EQUIPE };
  const etat = await executer(async () => {
    await retirerRoleCoach(vueDe(usager), texteDe(formData, 'coachId'));
    rafraichir('/administration/coachs');
    return { reussi: true };
  });
  if (!etat.reussi) return etat;
  redirect(adresseAvis('/administration/coachs', 'role-retire'));
}

/** L'équipe propose à une athlète un coach. La proposition n'est active qu'après l'accord de l'athlète. */
export async function proposerAffectationEquipe(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager?.estAdmin) return { message: MESSAGE_EQUIPE };
  const coachPseudo = texteDe(formData, 'coachPseudo');
  const athletePseudo = texteDe(formData, 'athletePseudo');
  return executer(
    async () => {
      await proposerAffectation(vueDe(usager), { coachPseudo, athletePseudo });
      rafraichir('/administration/coachs');
      return { reussi: true, message: 'Proposition envoyée. Elle n’est active qu’après l’accord de l’athlète.' };
    },
    { coachPseudo, athletePseudo },
  );
}

/** L'équipe met fin à une affectation proposée ou active. */
export async function terminerAffectationEquipe(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager?.estAdmin) return { message: MESSAGE_EQUIPE };
  const etat = await executer(async () => {
    await terminerAffectationParEquipe(vueDe(usager), texteDe(formData, 'affectationId'));
    rafraichir('/administration/coachs');
    return { reussi: true };
  });
  if (!etat.reussi) return etat;
  redirect(adresseAvis('/administration/coachs', 'affectation-terminee'));
}

/** L'athlète accepte ou refuse une proposition de coach. */
export async function repondreProposition(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: MESSAGE_CONNEXION };
  const reponse = texteDe(formData, 'reponse');
  if (reponse !== 'accepter' && reponse !== 'refuser') return { message: 'Réponse inconnue.' };
  const accepte = reponse === 'accepter';
  if (accepte && !caseCochee(formData, 'avertissement')) {
    return { erreurs: { avertissement: MESSAGE_AVERTISSEMENT }, message: MESSAGE_AVERTISSEMENT };
  }
  const etat = await executer(async () => {
    await repondreAProposition(usager.id, texteDe(formData, 'affectationId'), accepte, {
      avertissementLu: caseCochee(formData, 'avertissement'),
    });
    rafraichir('/mon-espace/coaching');
    return { reussi: true };
  });
  if (!etat.reussi) return etat;
  redirect(adresseAvis('/mon-espace/coaching', accepte ? 'proposition-acceptee' : 'proposition-refusee'));
}

/** L'athlète met fin à son suivi. Ses programmes publiés ne lui sont plus visibles. */
export async function terminerMonSuivi(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: MESSAGE_CONNEXION };
  const etat = await executer(async () => {
    await terminerMonCoaching(usager.id, texteDe(formData, 'affectationId'));
    rafraichir('/mon-espace/coaching');
    return { reussi: true };
  });
  if (!etat.reussi) return etat;
  redirect(adresseAvis('/mon-espace/coaching', 'suivi-termine'));
}

/** Le coach crée un programme en brouillon, ou modifie le sien. Rien n'est publié par cette action. */
export async function enregistrerProgrammeCoach(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: MESSAGE_CONNEXION };
  const affectationId = texteDe(formData, 'affectationId');
  const programmeId = texteDe(formData, 'programmeId');
  const champs = { titre: texteDe(formData, 'titre'), contenu: texteDe(formData, 'contenu') };
  return executer(
    async () => {
      if (programmeId) {
        await modifierProgramme(usager.id, programmeId, { ...champs, versionLue: texteDe(formData, 'versionLue') });
        rafraichir(`/mon-espace/coach/athletes/${affectationId}`, '/mon-espace/coaching');
        return {
          reussi: true,
          message: 'Programme modifié. S’il est publié, l’athlète voit tout de suite la nouvelle version.',
        };
      }
      await enregistrerProgramme(usager.id, affectationId, champs);
      rafraichir(`/mon-espace/coach/athletes/${affectationId}`);
      return { reussi: true, message: 'Programme enregistré en brouillon. Publiez-le quand il est prêt.' };
    },
    { titre: champs.titre, contenu: champs.contenu },
  );
}

/** Le coach change le statut de son programme : brouillon, publié ou archivé. */
export async function changerStatutProgrammeCoach(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: MESSAGE_CONNEXION };
  const statut = texteDe(formData, 'statut');
  if (!estStatutProgramme(statut)) return { message: 'Statut de programme inconnu.' };
  const affectationId = texteDe(formData, 'affectationId');
  const etat = await executer(async () => {
    await changerStatutProgramme(usager.id, texteDe(formData, 'programmeId'), {
      statut,
      versionLue: texteDe(formData, 'versionLue'),
    });
    rafraichir(`/mon-espace/coach/athletes/${affectationId}`, '/mon-espace/coaching');
    return { reussi: true };
  });
  if (!etat.reussi) return etat;
  redirect(adresseAvis(`/mon-espace/coach/athletes/${encodeURIComponent(affectationId)}`, CODES_STATUT[statut]));
}
