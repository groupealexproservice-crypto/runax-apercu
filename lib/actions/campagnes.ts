'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { estSlug } from '@/lib/domain/campagnes';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { quitterCampagne, rejoindreCampagne } from '@/lib/serveur/campagnes';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { autoriser } from '@/lib/serveur/limitation';
import { usagerCourant } from '@/lib/serveur/vue';
import { texteDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

const UNE_HEURE = 60 * 60 * 1000;
/** Inscriptions et départs par compte et par heure, comme pour les clubs. */
const LIMITE_ADHESIONS = 60;

/** Rejoindre ou quitter un challenge collectif. Réponse dans la langue de la page (messages/*.json, « campaigns »). */
export async function participerAuChallenge(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const slug = texteDe(formData, 'slug');
  const page = estSlug(slug) ? `/challenges/${slug}` : '/challenges';
  return sousPanne({ sujet: 'geste' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) redirect(await adresseDansLaLangue(`/compte/connexion?suite=${encodeURIComponent(page)}`));
    if (!(await autoriser(`campagne:${usager.id}`, LIMITE_ADHESIONS, UNE_HEURE))) {
      return { message: t('social.rateLimitedJoin') };
    }
    const campagneId = texteDe(formData, 'campagneId');
    let message: string;
    try {
      if (texteDe(formData, 'geste') === 'quitter') {
        await ecrire(() => quitterCampagne(usager.id, campagneId));
        message = t('campaigns.left');
      } else {
        const issue = await ecrire(() => rejoindreCampagne(usager.id, campagneId, langue));
        message = t(issue === 'deja' ? 'campaigns.already' : 'campaigns.joined');
      }
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    for (const chemin of ['/challenges', page, '/mon-espace']) revalidatePath(chemin);
    return { reussi: true, message };
  });
}
