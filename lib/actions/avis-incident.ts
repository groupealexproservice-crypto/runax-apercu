'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { LANGUES_AVIS, nomChamp, RUBRIQUES_AVIS } from '@/lib/domain/avis-incident';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { abandonnerAvis, envoyerAvis, preparerAvis } from '@/lib/serveur/avis-incident';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';
import { caseCochee, erreursPar, MESSAGE_CORRIGER, texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

const MESSAGE_EQUIPE = `Action réservée à l’équipe ${MARQUE}.`;
const CHAMPS_TEXTE = LANGUES_AVIS.flatMap((langue) => RUBRIQUES_AVIS.map((rubrique) => nomChamp(langue, rubrique)));

/** L'équipe prépare un avis : rien ne part à cette étape ; la page de l'avis permet de le relire, puis de l'envoyer. */
export async function preparerAvisEquipe(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const valeurs = valeursDe(formData, ['cible', 'destinataires', ...CHAMPS_TEXTE]);
  return sousPanne({ sujet: 'equipe', valeurs }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager?.estAdmin) return { message: MESSAGE_EQUIPE };
    let id: string;
    try {
      const resultat = await ecrire(() =>
        preparerAvis(vueDe(usager), {
          cible: valeurs.cible ?? '',
          destinataires: valeurs.destinataires ?? '',
          champs: valeurs,
        }),
      );
      if (!resultat.ok) return { message: MESSAGE_CORRIGER, erreurs: erreursPar(resultat.erreurs), valeurs };
      id = resultat.valeur;
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.message, valeurs };
      throw erreur;
    }
    revalidatePath('/administration/avis');
    redirect(`/administration/avis/${id}`);
  });
}

/**
 * L'équipe envoie une version relue. Elle confirme que l'incident est inscrit au registre des incidents et que
 * l'évaluation conclut à un risque de préjudice sérieux, puis écrit ENVOYER.
 */
export async function envoyerAvisEquipe(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne(
    { sujet: 'avisIncident', valeurs: valeursDe(formData, ['registre', 'confirmation']) },
    async (ecrire) => {
      const usager = await usagerCourant();
      if (!usager?.estAdmin) return { message: MESSAGE_EQUIPE };
      const id = texteDe(formData, 'avisId');
      if (!caseCochee(formData, 'registre')) {
        return {
          message: MESSAGE_CORRIGER,
          erreurs: {
            registre:
              'Confirmez que l’incident est inscrit au registre des incidents et que son évaluation conclut à un risque de préjudice sérieux.',
          },
        };
      }
      try {
        await ecrire(() => envoyerAvis(vueDe(usager), id, texteDe(formData, 'confirmation')));
      } catch (erreur) {
        if (erreur instanceof ErreurMetier) return { message: erreur.message };
        throw erreur;
      }
      revalidatePath('/administration/avis');
      revalidatePath('/administration/journal');
      redirect(`/administration/avis/${id}?etat=envoye`);
    },
  );
}

/** L'équipe abandonne une version préparée, jamais envoyée. */
export async function abandonnerAvisEquipe(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'equipe' }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager?.estAdmin) return { message: MESSAGE_EQUIPE };
    try {
      await ecrire(() => abandonnerAvis(vueDe(usager), texteDe(formData, 'avisId')));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.message };
      throw erreur;
    }
    revalidatePath('/administration/avis');
    redirect('/administration/avis?etat=abandonne');
  });
}
