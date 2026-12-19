'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { lirePointsBruts } from '@/lib/domain/trace-stockee';
import { validerSortie } from '@/lib/domain/sorties';
import { dateDuJour } from '@/lib/domain/validation';
import { creerSortie } from '@/lib/serveur/journal';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { usagerCourant } from '@/lib/serveur/vue';
import { texteDe, type EtatForm } from './formulaire';

export async function enregistrerSuivi(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour enregistrer cette sortie.' };
  const validation = validerSortie(
    {
      date: texteDe(formData, 'date'),
      type: 'facile',
      titre: texteDe(formData, 'titre') || 'Sortie chronométrée',
      distance: texteDe(formData, 'distance'),
      duree: texteDe(formData, 'duree'),
      denivele: '',
      notes: '',
      ressenti: '',
      rpe: '',
    },
    dateDuJour(new Date()),
  );
  if (!validation.ok) return { message: validation.erreurs[0]?.message ?? 'Sortie invalide.' };
  const brut = texteDe(formData, 'pointsGps');
  const points = brut === '' ? undefined : lirePointsBruts(brut);
  if (brut !== '' && points === null) return { message: 'Les points du suivi n’ont pas pu être lus.' };
  try {
    const id = await creerSortie(
      usager.id,
      validation.valeur,
      'saisie',
      { traceDirecte: Boolean(points) },
      undefined,
      points ?? undefined,
    );
    revalidatePath('/mon-espace/sorties');
    redirect(`/mon-espace/sorties/${id}`);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
}
