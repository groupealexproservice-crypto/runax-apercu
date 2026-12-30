'use server';

import { revalidatePath } from 'next/cache';
import { connecteurOuvert, estConnecteur } from '@/lib/domain/connecteurs';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { connecterEssai, retirerAcces } from '@/lib/serveur/connexions';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { autoriser } from '@/lib/serveur/limitation';
import { abandonnerReception, relancerReception } from '@/lib/serveur/receptions';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';
import { caseCochee, texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

const UNE_HEURE = 60 * 60 * 1000;
const CHANGEMENTS_PAR_HEURE = 30;

/** Ouvre ou retire une connexion. Un connecteur fermé ne s'ouvre pas, mais son accès se retire toujours. */
export async function gererConnexion(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const retirer = texteDe(formData, 'geste') === 'retirer';
  return sousPanne(
    { sujet: retirer ? 'retraitAcces' : 'geste', valeurs: valeursDe(formData, ['avecSorties']) },
    async (ecrire) => {
      const usager = await usagerCourant();
      if (!usager) return { message: t('social.signIn') };
      const fournisseur = texteDe(formData, 'fournisseur');
      if (!estConnecteur(fournisseur) || (!retirer && !connecteurOuvert(fournisseur, process.env))) {
        return { message: t('connections.closed') };
      }
      if (!(await autoriser(`connexion:${usager.id}`, CHANGEMENTS_PAR_HEURE, UNE_HEURE))) {
        return { message: t('connections.rateLimited') };
      }
      const avecSorties = caseCochee(formData, 'avecSorties');
      try {
        if (retirer) await ecrire(() => retirerAcces(usager.id, fournisseur, avecSorties));
        else await ecrire(() => connecterEssai(usager.id));
      } catch (erreur) {
        if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
        throw erreur;
      }
      for (const chemin of ['/mon-espace/connexions', '/mon-espace/sorties', '/mon-espace']) revalidatePath(chemin);
      if (!retirer) return { reussi: true, message: t('connections.opened') };
      return { reussi: true, message: t(avecSorties ? 'connections.removedWithRuns' : 'connections.removed') };
    },
  );
}

/** Relance ou abandonne un message en échec (/administration/receptions). Page et réponses en français. */
export async function deciderReception(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'equipe' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager?.estAdmin) return { message: `Action réservée à l’équipe ${MARQUE}.` };
    const id = texteDe(formData, 'receptionId');
    let reponse: EtatForm;
    try {
      if (texteDe(formData, 'geste') === 'abandonner') {
        await ecrire(() => abandonnerReception(vueDe(usager), id));
        reponse = { reussi: true, message: 'Message abandonné : son contenu est effacé.' };
      } else {
        const statut = await ecrire(() => relancerReception(vueDe(usager), id));
        if (statut === 'appliquee') reponse = { reussi: true, message: 'Message appliqué.' };
        else if (statut === 'ignoree') {
          reponse = { reussi: true, message: 'Message traité : il a été laissé de côté, le journal n’a pas changé.' };
        } else if (statut === null) reponse = { message: 'Ce message a déjà été traité.' };
        else reponse = { message: 'Le message a encore échoué. Un nouvel essai aura lieu de lui-même.' };
      }
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.message };
      throw erreur;
    }
    revalidatePath('/administration/receptions');
    return reponse;
  });
}
