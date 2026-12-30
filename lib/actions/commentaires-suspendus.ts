'use server';

import { revalidatePath } from 'next/cache';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { effacerMesCommentairesSuspendus, remettreMesCommentaires } from '@/lib/serveur/commentaires-suspendus';
import { usagerConnecte } from '@/lib/serveur/vue';
import type { EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

function rafraichir(): void {
  revalidatePath('/mon-espace/confidentialite');
  revalidatePath('/communaute', 'layout');
}

/** Les remettre les republie : comme pour commenter, la politique en vigueur doit être acceptée. */
export async function remettreCommentairesSuspendus(_etat: EtatForm, _formData: FormData): Promise<EtatForm> {
  const t = getT(await langueDeLaRequete());
  return sousPanne({ sujet: 'geste' }, async (ecrire) => {
    const usager = await usagerConnecte();
    if (!usager) return { message: t('community.comment.manageSignIn') };
    if (!usager.politiqueAJour) return { message: t('community.comment.policyFirst') };
    const nombre = await ecrire(() => remettreMesCommentaires(usager.id));
    rafraichir();
    return { reussi: true, message: t(nombre > 0 ? 'community.comment.restored' : 'community.comment.noneSuspended') };
  });
}

/** Les effacer reste possible sans accord à la version en vigueur de la politique. */
export async function effacerCommentairesSuspendus(_etat: EtatForm, _formData: FormData): Promise<EtatForm> {
  const t = getT(await langueDeLaRequete());
  return sousPanne({ sujet: 'suppression' }, async (ecrire) => {
    const usager = await usagerConnecte();
    if (!usager) return { message: t('community.comment.manageSignIn') };
    const nombre = await ecrire(() => effacerMesCommentairesSuspendus(usager.id));
    rafraichir();
    return { reussi: true, message: t(nombre > 0 ? 'community.comment.erased' : 'community.comment.noneSuspended') };
  });
}
