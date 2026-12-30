'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  estStatutProgramme,
  validerContenuProgramme,
  validerTitreProgramme,
  type CodeAvisCoaching,
  type StatutProgramme,
} from '@/lib/domain/coaching';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  accorderRoleCoach,
  changerStatutProgramme,
  definirPartagesSuivi,
  enregistrerProgramme,
  modifierProgramme,
  proposerAffectation,
  repondreAProposition,
  retirerRoleCoach,
  terminerAffectationParEquipe,
  terminerMonCoaching,
} from '@/lib/serveur/coaching';
import { CATEGORIES_PARTAGE } from '@/lib/domain/partages-suivi';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';
import { caseCochee, erreursPar, texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

// Administration : pages en français. L'athlète et le coach reçoivent leurs réponses dans la langue de leur page.
const MESSAGE_EQUIPE = `Action réservée à l’équipe ${MARQUE}.`;

/** Avis affiché sur la page après un changement de statut de programme. */
const CODES_STATUT: Record<StatutProgramme, CodeAvisCoaching> = {
  brouillon: 'programme-brouillon',
  publie: 'programme-publie',
  archive: 'programme-archive',
};

/**
 * Exécute une action et renvoie son état. Une erreur métier devient un message affiché à la personne, dans la langue de
 * sa page (français par défaut) ; les valeurs saisies sont renvoyées pour que le formulaire ne les perde pas.
 */
async function executer(
  traitement: () => Promise<EtatForm>,
  valeurs?: Record<string, string>,
  langue: Locale = defaultLocale,
): Promise<EtatForm> {
  try {
    return await traitement();
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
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
  const pseudo = texteDe(formData, 'pseudo');
  return sousPanne({ sujet: 'equipe', valeurs: { pseudo } }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager?.estAdmin) return { message: MESSAGE_EQUIPE };
    return executer(
      async () => {
        const accorde = await ecrire(() => accorderRoleCoach(vueDe(usager), pseudo));
        rafraichir('/administration/coachs');
        return { reussi: true, message: `Rôle coach accordé à ${accorde}.` };
      },
      { pseudo },
    );
  });
}

/** L'équipe retire le rôle coach : ses affectations prennent fin et ses programmes publiés sont archivés. */
export async function retirerRoleCoachAction(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'equipe' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager?.estAdmin) return { message: MESSAGE_EQUIPE };
    const etat = await executer(async () => {
      await ecrire(() => retirerRoleCoach(vueDe(usager), texteDe(formData, 'coachId')));
      rafraichir('/administration/coachs');
      return { reussi: true };
    });
    if (!etat.reussi) return etat;
    redirect(adresseAvis('/administration/coachs', 'role-retire'));
  });
}

/** L'équipe propose à une athlète un coach. La proposition n'est active qu'après l'accord de l'athlète. */
export async function proposerAffectationEquipe(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const coachPseudo = texteDe(formData, 'coachPseudo');
  const athletePseudo = texteDe(formData, 'athletePseudo');
  return sousPanne({ sujet: 'equipe', valeurs: { coachPseudo, athletePseudo } }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager?.estAdmin) return { message: MESSAGE_EQUIPE };
    return executer(
      async () => {
        await ecrire(() => proposerAffectation(vueDe(usager), { coachPseudo, athletePseudo }));
        rafraichir('/administration/coachs');
        return { reussi: true, message: 'Proposition envoyée. Elle n’est active qu’après l’accord de l’athlète.' };
      },
      { coachPseudo, athletePseudo },
    );
  });
}

/** L'équipe met fin à une affectation proposée ou active. */
export async function terminerAffectationEquipe(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'equipe' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager?.estAdmin) return { message: MESSAGE_EQUIPE };
    const etat = await executer(async () => {
      await ecrire(() => terminerAffectationParEquipe(vueDe(usager), texteDe(formData, 'affectationId')));
      rafraichir('/administration/coachs');
      return { reussi: true };
    });
    if (!etat.reussi) return etat;
    redirect(adresseAvis('/administration/coachs', 'affectation-terminee'));
  });
}

/**
 * L'athlète accepte ou refuse une proposition de coach. Réponses et retour dans la langue de la page ; l'avertissement
 * accepté est enregistré avec cette langue, celle du texte affiché (components/coaching/AcceptationCoaching.tsx).
 */
export async function repondreProposition(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'choix', valeurs: valeursDe(formData, ['avertissement']) }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('coaching.signIn') };
    const reponse = texteDe(formData, 'reponse');
    if (reponse !== 'accepter' && reponse !== 'refuser') return { message: t('coaching.unknownAnswer') };
    const accepte = reponse === 'accepter';
    if (accepte && !caseCochee(formData, 'avertissement')) {
      const message = t('coaching.disclaimer');
      return { erreurs: { avertissement: message }, message };
    }
    const etat = await executer(
      async () => {
        await ecrire(() =>
          repondreAProposition(usager.id, texteDe(formData, 'affectationId'), accepte, {
            avertissementLu: caseCochee(formData, 'avertissement'),
            langue,
          }),
        );
        rafraichir('/mon-espace/coaching');
        return { reussi: true };
      },
      undefined,
      langue,
    );
    if (!etat.reussi) return etat;
    const avis = adresseAvis('/mon-espace/coaching', accepte ? 'proposition-acceptee' : 'proposition-refusee');
    redirect(await adresseDansLaLangue(avis));
  });
}

/** L'athlète choisit ce que son coach lit d'avant leur suivi. Une case décochée retire le partage aussitôt. */
export async function definirPartages(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  return sousPanne({ sujet: 'reglage', valeurs: valeursDe(formData, CATEGORIES_PARTAGE) }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: getT(langue)('coaching.signIn') };
    return executer(
      async () => {
        const categories = CATEGORIES_PARTAGE.filter((categorie) => caseCochee(formData, categorie));
        await ecrire(() => definirPartagesSuivi(usager.id, texteDe(formData, 'affectationId'), categories));
        rafraichir('/mon-espace/coaching', '/mon-espace/coach');
        return { reussi: true, message: getT(langue)('coaching.shareSaved') };
      },
      undefined,
      langue,
    );
  });
}

/**
 * L'athlète met fin à son suivi. Ses programmes publiés ne lui sont plus visibles. Réponses et retour dans la langue de
 * la page.
 */
export async function terminerMonSuivi(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  return sousPanne({ sujet: 'choix' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: getT(langue)('coaching.signIn') };
    const etat = await executer(
      async () => {
        await ecrire(() => terminerMonCoaching(usager.id, texteDe(formData, 'affectationId')));
        rafraichir('/mon-espace/coaching');
        return { reussi: true };
      },
      undefined,
      langue,
    );
    if (!etat.reussi) return etat;
    redirect(await adresseDansLaLangue(adresseAvis('/mon-espace/coaching', 'suivi-termine')));
  });
}

/**
 * Le coach crée un programme en brouillon, ou modifie le sien. Rien n'est publié par cette action. Réponses dans la
 * langue de la page ; le titre et le texte sont gardés et montrés à l'athlète tels qu'écrits.
 */
export async function enregistrerProgrammeCoach(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const champs = { titre: texteDe(formData, 'titre'), contenu: texteDe(formData, 'contenu') };
  return sousPanne({ sujet: 'programme', valeurs: champs }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('coaching.signIn') };
    const affectationId = texteDe(formData, 'affectationId');
    const programmeId = texteDe(formData, 'programmeId');
    const titre = validerTitreProgramme(champs.titre, langue);
    const contenu = validerContenuProgramme(champs.contenu, langue);
    const erreurs = [...(titre.ok ? [] : titre.erreurs), ...(contenu.ok ? [] : contenu.erreurs)];
    if (erreurs.length > 0) return { message: t('forms.fixFields'), erreurs: erreursPar(erreurs), valeurs: champs };
    return executer(
      async () => {
        if (programmeId) {
          await ecrire(() =>
            modifierProgramme(usager.id, programmeId, { ...champs, versionLue: texteDe(formData, 'versionLue') }),
          );
          rafraichir(`/mon-espace/coach/athletes/${affectationId}`, '/mon-espace/coaching');
          return { reussi: true, message: t('coaching.program.updated') };
        }
        await ecrire(() => enregistrerProgramme(usager.id, affectationId, champs));
        rafraichir(`/mon-espace/coach/athletes/${affectationId}`);
        return { reussi: true, message: t('coaching.program.saved') };
      },
      champs,
      langue,
    );
  });
}

/**
 * Le coach change le statut de son programme : brouillon, publié ou archivé. Réponses et retour dans la langue de la
 * page.
 */
export async function changerStatutProgrammeCoach(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'programme' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('coaching.signIn') };
    const statut = texteDe(formData, 'statut');
    if (!estStatutProgramme(statut)) return { message: t('coaching.program.unknownStatus') };
    const affectationId = texteDe(formData, 'affectationId');
    const etat = await executer(
      async () => {
        await ecrire(() =>
          changerStatutProgramme(usager.id, texteDe(formData, 'programmeId'), {
            statut,
            versionLue: texteDe(formData, 'versionLue'),
          }),
        );
        rafraichir(`/mon-espace/coach/athletes/${affectationId}`, '/mon-espace/coaching');
        return { reussi: true };
      },
      undefined,
      langue,
    );
    if (!etat.reussi) return etat;
    const page = `/mon-espace/coach/athletes/${encodeURIComponent(affectationId)}`;
    redirect(await adresseDansLaLangue(adresseAvis(page, CODES_STATUT[statut])));
  });
}
