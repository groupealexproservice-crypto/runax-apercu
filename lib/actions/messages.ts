'use server';

import { revalidatePath } from 'next/cache';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { autoriser } from '@/lib/serveur/limitation';
import { envoyerMessage, envoyerMessageEquipe } from '@/lib/serveur/suivi';
import { usagerCourant } from '@/lib/serveur/vue';
import { texteDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

/** Au plus 60 messages par compte et par heure ; les réponses suivent la langue de la page. */
const UNE_HEURE = 60 * 60 * 1000;
const LIMITE_MESSAGES = 60;

export async function posterMessage(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const texte = texteDe(formData, 'texte');
  return sousPanne({ sujet: 'message', valeurs: { texte } }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t('coaching.thread.signIn') };
    const correspondant = texteDe(formData, 'correspondant');
    const athlete = texteDe(formData, 'athlete');
    const coach = texteDe(formData, 'coach');
    if (!(await autoriser(`message:${usager.id}`, LIMITE_MESSAGES, UNE_HEURE))) {
      return { message: t('coaching.thread.rateLimited'), valeurs: { texte } };
    }
    try {
      if (athlete !== '' && coach !== '') {
        // Formulaire de l'administration : la fonction vérifie le rôle et inscrit l'envoi au journal.
        await ecrire(() =>
          envoyerMessageEquipe(usager.id, { athleteId: athlete, coachId: coach }, usager.estAdmin, texte),
        );
      } else {
        await ecrire(() => envoyerMessage(usager.id, correspondant, texte));
      }
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs: { texte } };
      throw erreur;
    }
    if (correspondant !== '') revalidatePath(`/mon-espace/messages/${correspondant}`);
    revalidatePath('/administration/messages');
    return { reussi: true, message: t('coaching.thread.sent') };
  });
}
