'use server';

import { revalidatePath } from 'next/cache';
import { validerContestation } from '@/lib/domain/moderation';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { autoriser } from '@/lib/serveur/limitation';
import { contesterDecision } from '@/lib/serveur/moderation';
import { usagerCourant } from '@/lib/serveur/vue';
import { erreursPar, texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

const UNE_HEURE = 60 * 60 * 1000;

/**
 * Contestation d'une décision de modération par l'auteur du contenu (Mon espace › Modération). Réponses dans la langue
 * de la page ; le texte de la contestation est gardé et montré à l'équipe tel qu'écrit.
 */
export async function contesterUneDecision(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const valeurs = valeursDe(formData, ['texte']);
  return sousPanne({ sujet: 'envoi', valeurs }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('moderation.signIn') };
    const validation = validerContestation(valeurs.texte ?? '', langue);
    if (!validation.ok) return { message: t('forms.fixFields'), erreurs: erreursPar(validation.erreurs), valeurs };
    if (!(await autoriser(`contestation:${usager.id}`, 20, UNE_HEURE))) {
      return { message: t('moderation.rateLimited'), valeurs };
    }
    try {
      await ecrire(() => contesterDecision(usager.id, texteDe(formData, 'decisionId'), valeurs.texte ?? ''));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
      throw erreur;
    }
    revalidatePath('/mon-espace/moderation');
    return { reussi: true, message: t('moderation.sent') };
  });
}
