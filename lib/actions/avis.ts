'use server';

import { revalidatePath } from 'next/cache';
import type { ReglagesAvis } from '@/lib/domain/avis';
import { getT, type MessageKey } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { enregistrerReglages, marquerAvisLus } from '@/lib/serveur/avis';
import { compteOuConnexion } from './aides-social';
import { caseCochee, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

/** Notifications de Mon espace (docs/clubs.md) : les marquer comme lues, et choisir celles qu'on reçoit. */
const PAGE = '/mon-espace/notifications';

const REGLAGES = [
  'nouvellesSorties',
  'changements',
  'rappels',
  'publications',
  'challenges',
  'rappelsChallenge',
  'courriel',
] as const satisfies readonly (keyof ReglagesAvis)[];

async function reussite(cle: MessageKey): Promise<EtatForm> {
  for (const page of [PAGE, '/mon-espace']) revalidatePath(page);
  return { reussi: true, message: getT(await langueDeLaRequete())(cle) };
}

export async function actionMarquerAvisLus(_etat: EtatForm, _formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'geste' }, async (ecrire) => {
    const usager = await compteOuConnexion(PAGE);
    await ecrire(() => marquerAvisLus(usager.id));
    return reussite('clubs.noticesRead');
  });
}

export async function actionReglagesAvis(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'reglage', valeurs: valeursDe(formData, REGLAGES) }, async (ecrire) => {
    const usager = await compteOuConnexion(PAGE);
    const reglages: ReglagesAvis = {
      nouvellesSorties: caseCochee(formData, 'nouvellesSorties'),
      changements: caseCochee(formData, 'changements'),
      rappels: caseCochee(formData, 'rappels'),
      publications: caseCochee(formData, 'publications'),
      challenges: caseCochee(formData, 'challenges'),
      rappelsChallenge: caseCochee(formData, 'rappelsChallenge'),
      courriel: caseCochee(formData, 'courriel'),
    };
    await ecrire(() => enregistrerReglages(usager.id, reglages));
    return reussite('clubs.noticesSaved');
  });
}
