'use server';

import { revalidatePath } from 'next/cache';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesRepetitions } from '@/lib/i18n/textes/repetitions';
import { lireNotes } from '@/lib/performance-lab/repetitions';
import { CHAMPS_REPETITION, REPETITION_TEXTE_MAX } from '@/lib/performance-lab/repetitions-bornes';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { modifierRepetition, noterRepetition, supprimerRepetition } from '@/lib/serveur/repetitions-course';
import { exigerUsager } from '@/lib/serveur/vue';
import { texteDe, valeursDe, type EtatForm } from './formulaire';
import { etatPanneStockage } from './panne-stockage';

const pageDe = (objectifId: string) => `/mon-espace/objectifs/${objectifId}`;

/** Un geste de la personne connectée : un refus se lit dans sa langue avec sa saisie, une panne dit ce qui est incertain. */
async function faire(
  objectifId: string,
  valeurs: Record<string, string>,
  geste: (usagerId: string, langue: Locale) => Promise<EtatForm>,
): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  let ecritureTentee = false;
  try {
    const usager = await exigerUsager(pageDe(objectifId));
    ecritureTentee = true;
    const etat = await geste(usager.id, langue);
    if (etat.reussi) revalidatePath(pageDe(objectifId));
    return etat;
  } catch (erreur) {
    if (ecritureTentee && erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
    return etatPanneStockage(erreur, ecritureTentee, valeurs, getT(langue));
  }
}

/** Note une sortie du journal comme répétition, ou change les notes de celle dont l'envoi porte l'identifiant. */
export async function noterMaRepetition(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const [objectifId, id] = [texteDe(formData, 'objectifId'), texteDe(formData, 'id')];
  const valeurs = valeursDe(formData, ['sortieId', ...CHAMPS_REPETITION]);
  return faire(objectifId, valeurs, async (usagerId, langue) => {
    const lue = lireNotes(valeurs);
    if ('vide' in lue) return { message: getT(langue)('rehearsal.empty'), valeurs };
    if ('trop' in lue) {
      const erreur = remplir(textesRepetitions[langue].form.long, { max: REPETITION_TEXTE_MAX });
      const erreurs = Object.fromEntries(lue.trop.map((nom) => [nom, erreur]));
      return { message: getT(langue)('forms.fixFields'), erreurs, valeurs };
    }
    if (id === '') await noterRepetition(usagerId, { objectifId, sortieId: valeurs.sortieId ?? '', notes: lue.notes });
    else await modifierRepetition(usagerId, { id, version: texteDe(formData, 'version') }, lue.notes);
    return { reussi: true, message: getT(langue)('rehearsal.saved') };
  });
}

export async function supprimerMaRepetition(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return faire(texteDe(formData, 'objectifId'), {}, async (usagerId, langue) => {
    await supprimerRepetition(usagerId, texteDe(formData, 'id'));
    return { reussi: true, message: getT(langue)('rehearsal.deleted') };
  });
}
