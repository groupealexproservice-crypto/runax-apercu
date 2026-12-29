'use server';

import { revalidatePath } from 'next/cache';
import { erreursPar, texteDe, valeursDe, type EtatForm } from '@/lib/actions/formulaire';
import { validerBilan } from '@/lib/domain/recuperation';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { usagerCourant } from '@/lib/serveur/vue';
import { etatPanneStockage, stockageIndisponible } from './panne-stockage';

/** Enregistre ou corrige le bilan du jour. Rien n'est deviné : un champ sans réponse reste vide. */
export async function enregistrerBilan(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const valeurs = valeursDe(formData, ['fatigue', 'qualite', 'sommeil', 'note']);
  let ecritureTentee = false;
  try {
    const usager = await usagerCourant();
    if (!usager) return { message: t('recovery.signIn'), valeurs };

    const lu = validerBilan(
      {
        fatigue: texteDe(formData, 'fatigue'),
        qualite: texteDe(formData, 'qualite'),
        sommeil: texteDe(formData, 'sommeil'),
        note: texteDe(formData, 'note'),
      },
      langue,
    );
    if (!lu.ok) return { message: t('forms.fixFields'), erreurs: erreursPar(lu.erreurs), valeurs };
    ecritureTentee = true;
    await enregistrerBilanDuJour(usager.id, lu.valeur);
  } catch (erreur) {
    if (ecritureTentee && erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
    if (ecritureTentee && stockageIndisponible(erreur))
      return { message: t('recovery.storageOutcomeUnknown'), valeurs };
    return etatPanneStockage(erreur, false, valeurs, t);
  }
  revalidatePath('/mon-espace');
  revalidatePath('/mon-espace/intelligence');
  revalidatePath('/mon-espace/pilotage');
  revalidatePath('/mon-espace/recuperation');
  return { reussi: true, message: t('recovery.saved') };
}
