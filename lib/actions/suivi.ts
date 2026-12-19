'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { pointsSuiviEnvoyables, type PointSuivi } from '@/lib/domain/suivi-direct';
import { lirePointsBruts } from '@/lib/domain/trace-stockee';
import { validerSortie } from '@/lib/domain/sorties';
import { dateDuJour } from '@/lib/domain/validation';
import { creerSortie } from '@/lib/serveur/journal';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { usagerCourant } from '@/lib/serveur/vue';
import { texteDe, type EtatForm } from './formulaire';

/** Garde les points utilisables. Un saut GPS ne fait pas échouer l’enregistrement de la sortie. */
function pointsDuSuivi(brut: string): PointSuivi[] | undefined {
  let valeur: unknown;
  try {
    valeur = JSON.parse(brut) as unknown;
  } catch {
    return undefined;
  }
  if (!Array.isArray(valeur) || valeur.length > 100_000) return undefined;
  const bruts: PointSuivi[] = [];
  for (const item of valeur) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const lat = (item as { lat?: unknown }).lat;
    const lon = (item as { lon?: unknown }).lon;
    const t = (item as { t?: unknown }).t;
    if (typeof lat !== 'number' || typeof lon !== 'number' || typeof t !== 'number') continue;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(t)) continue;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    bruts.push({ lat, lon, t });
  }
  const propres = pointsSuiviEnvoyables(bruts);
  if (propres.length < 2) return undefined;
  return lirePointsBruts(JSON.stringify(propres)) ? propres : undefined;
}

export async function enregistrerSuivi(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await usagerCourant();
  if (!usager) return { message: 'Connectez-vous pour enregistrer cette sortie.' };
  const aujourdhui = dateDuJour(new Date());
  const validation = validerSortie(
    {
      date: aujourdhui,
      type: 'facile',
      titre: texteDe(formData, 'titre') || 'Sortie chronométrée',
      distance: texteDe(formData, 'distance'),
      duree: texteDe(formData, 'duree'),
      denivele: '',
      notes: '',
      ressenti: '',
      rpe: '',
    },
    aujourdhui,
  );
  if (!validation.ok) return { message: validation.erreurs[0]?.message ?? 'Sortie invalide.' };
  const brut = texteDe(formData, 'pointsGps');
  const points = brut === '' ? undefined : pointsDuSuivi(brut);
  try {
    const id = await creerSortie(
      usager.id,
      validation.valeur,
      'saisie',
      { traceDirecte: Boolean(points) },
      undefined,
      points,
    );
    revalidatePath('/mon-espace/sorties');
    redirect(`/mon-espace/sorties/${id}`);
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.message };
    throw erreur;
  }
}
