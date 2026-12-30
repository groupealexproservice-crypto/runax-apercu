'use server';

import { revalidatePath } from 'next/cache';
import { texteDe, valeursDe, type EtatForm } from '@/lib/actions/formulaire';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesIntelligence } from '@/lib/i18n/textes/intelligence';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { effacerMemoireCoach, poserQuestionCoach } from '@/lib/serveur/intelligence';
import { usagerCourant } from '@/lib/serveur/vue';
import { sousPanne } from './panne-stockage';

export async function demanderCoach(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = textesIntelligence[langue];
  const valeurs = valeursDe(formData, ['question']);
  return sousPanne({ sujet: 'envoi', valeurs }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: t.connexion, valeurs };
    try {
      await ecrire(() => poserQuestionCoach(usager.id, texteDe(formData, 'question'), langue));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
      throw erreur;
    }
    revalidatePath('/mon-espace/intelligence');
    revalidatePath('/mon-espace');
    return { reussi: true, message: t.enregistree };
  });
}

export async function supprimerMemoireCoach(_etat: EtatForm, _formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'suppression' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return {};
    await ecrire(() => effacerMemoireCoach(usager.id));
    revalidatePath('/mon-espace/intelligence');
    return {};
  });
}
