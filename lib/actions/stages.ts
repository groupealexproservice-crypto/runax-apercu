'use server';

import { revalidatePath } from 'next/cache';
import { estSlug } from '@/lib/domain/campagnes';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesStages } from '@/lib/i18n/textes/stages';
import { autoriser } from '@/lib/serveur/limitation';
import { retirerInteret, signalerInteret } from '@/lib/serveur/stages';
import { exigerUsager } from '@/lib/serveur/vue';
import { refusTraduit } from './aides-social';
import { caseCochee, texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne, stockageIndisponible } from './panne-stockage';

const CATALOGUE = '/espaces/camps';
const UNE_HEURE = 60 * 60 * 1000;

/**
 * Signale l'intérêt de la personne pour un stage, ou retire sa demande. Le retrait reste ouvert sans l'accord à la dernière
 * politique, et ne se limite pas.
 */
export async function gererInteret(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = textesStages[langue];
  const slug = texteDe(formData, 'slug');
  const retrait = texteDe(formData, 'geste') === 'retirer';
  const cases = ['accord', 'majorite'] as const;
  const valeurs = valeursDe(formData, cases);
  return sousPanne({ sujet: 'geste', valeurs }, async (ecrire) => {
    const compte = await exigerUsager(estSlug(slug) ? `${CATALOGUE}/${slug}` : CATALOGUE, { memeSansAccord: retrait });
    const stageId = texteDe(formData, 'stageId');

    if (retrait) {
      await ecrire(() => retirerInteret(compte.id, stageId));
      revalidatePath(CATALOGUE, 'layout');
      return { reussi: true, message: t.reponses.retiree };
    }

    const vides = cases.filter((nom) => !caseCochee(formData, nom));
    if (vides.length > 0) {
      return { erreurs: Object.fromEntries(vides.map((nom) => [nom, t.reponses.cocher])), valeurs };
    }
    if (!(await autoriser(`stage-interet:${compte.id}`, 30, UNE_HEURE))) return { message: t.refus.trop, valeurs };
    try {
      const issue = await ecrire(() =>
        signalerInteret(compte.id, {
          stageId,
          version: Number(texteDe(formData, 'version')),
          accordVersion: texteDe(formData, 'accordVersion'),
          langue,
        }),
      );
      revalidatePath(CATALOGUE, 'layout');
      return { reussi: true, message: t.reponses[issue] };
    } catch (erreur) {
      if (stockageIndisponible(erreur)) throw erreur;
      // La page relue montre le stage tel qu'il est maintenant : ses dates, ou ses demandes fermées.
      revalidatePath(CATALOGUE, 'layout');
      return { ...(await refusTraduit(erreur)), valeurs };
    }
  });
}
