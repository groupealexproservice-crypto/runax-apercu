'use server';

import { revalidatePath } from 'next/cache';
import { ESSAIS_QUIZ_MAX, moduleParId } from '@/lib/domain/academie';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesAcademie } from '@/lib/i18n/textes/academie';
import { effacerEssais, envoyerEssai, garderReponses } from '@/lib/serveur/academie';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { autoriser } from '@/lib/serveur/limitation';
import { enregistrerProgressionAcademie } from '@/lib/serveur/suivi';
import { exigerUsager, usagerCourant } from '@/lib/serveur/vue';
import { refusTraduit } from './aides-social';
import { texteDe, type EtatForm } from './formulaire';
import { sousPanne, stockageIndisponible } from './panne-stockage';

const ACADEMIE = '/mon-espace/academie';
const UNE_HEURE = 60 * 60 * 1000;
/** Champ d'une question dans le formulaire du quiz : « reponse-calcul-charge ». */
const PREFIXE = 'reponse-';

export async function marquerModuleLu(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  return sousPanne({ sujet: 'geste' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('academy.signIn') };
    try {
      await ecrire(() => enregistrerProgressionAcademie(usager.id, texteDe(formData, 'module')));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    revalidatePath(ACADEMIE);
    revalidatePath('/mon-espace');
    return { reussi: true, message: t('academy.done') };
  });
}

/** Réponses d'un envoi, par question. Le service écarte ce que le quiz ne connaît pas. */
function reponsesDe(formData: FormData): Record<string, string> {
  return Object.fromEntries(
    [...formData.keys()]
      .filter((nom) => nom.startsWith(PREFIXE))
      .map((nom) => [nom.slice(PREFIXE.length), texteDe(formData, nom)]),
  );
}

/**
 * Geste sur un quiz : garder ses réponses, les envoyer à la correction, ou effacer ses essais. L'essai vient toujours du
 * compte connecté : le formulaire ne désigne que le module et le numéro affiché. `corrige` : la réponse annonce un résultat,
 * qui n'a plus de sens au-dessus d'un nouvel essai.
 */
export async function gererQuiz(_etat: EtatForm, formData: FormData): Promise<EtatForm & { corrige?: boolean }> {
  const langue = await langueDeLaRequete();
  const t = textesAcademie[langue];
  const moduleId = texteDe(formData, 'module');
  const geste = texteDe(formData, 'geste');
  const effacement = geste === 'effacer';
  const reponses = reponsesDe(formData);
  const valeurs = Object.fromEntries(Object.entries(reponses).map(([id, choix]) => [PREFIXE + id, choix]));
  return sousPanne(
    { sujet: effacement ? 'suppression' : 'saisie', valeurs: effacement ? {} : valeurs },
    async (ecrire) => {
      const compte = await exigerUsager(moduleParId(moduleId) ? `${ACADEMIE}/${moduleId}` : ACADEMIE, {
        memeSansAccord: effacement,
      });

      if (effacement) {
        await ecrire(() => effacerEssais(compte.id, moduleId));
        revalidatePath(ACADEMIE, 'layout');
        return { reussi: true, message: t.reponses.effaces };
      }

      if (!(await autoriser(`quiz:${compte.id}`, 2 * ESSAIS_QUIZ_MAX, UNE_HEURE)))
        return { message: t.refus.trop, valeurs };
      const saisie = {
        moduleId,
        numero: Number(texteDe(formData, 'numero')),
        version: texteDe(formData, 'version'),
        reponses,
      };
      try {
        if (geste === 'garder') {
          await ecrire(() => garderReponses(compte.id, saisie));
          revalidatePath(ACADEMIE, 'layout');
          return { reussi: true, message: t.reponses.gardees };
        }
        const issue = await ecrire(() => envoyerEssai(compte.id, saisie));
        if ('manquantes' in issue) {
          return {
            message: accorder(t.reponses.manque, issue.manquantes.length, langue),
            erreurs: Object.fromEntries(issue.manquantes.map((id) => [PREFIXE + id, t.quiz.choisir])),
            valeurs,
          };
        }
        revalidatePath(ACADEMIE, 'layout');
        const resultat = accorder(t.correction.resultat, issue.correctes, langue);
        return { reussi: true, corrige: true, message: remplir(resultat, { total: issue.total }) };
      } catch (erreur) {
        if (stockageIndisponible(erreur)) throw erreur;
        // La page relue montre le quiz tel qu'il est : ses questions du jour, ou l'essai déjà corrigé ailleurs.
        revalidatePath(ACADEMIE, 'layout');
        return { ...(await refusTraduit(erreur)), valeurs };
      }
    },
  );
}
