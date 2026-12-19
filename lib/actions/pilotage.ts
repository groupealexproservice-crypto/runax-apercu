'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { deciderAlerte, definirPreferenceRappel, lireDecision, marquerRappelLu } from '@/lib/serveur/pilotage';
import { exigerUsager } from '@/lib/serveur/vue';

function nombre(valeur: FormDataEntryValue | null): number {
  const texte = typeof valeur === 'string' ? valeur : '';
  return Number(texte);
}

export async function enregistrerPreference(formData: FormData): Promise<void> {
  const usager = await exigerUsager('/mon-espace/pilotage');
  try {
    await definirPreferenceRappel(usager.id, formData.get('actif') === 'on', nombre(formData.get('delai')));
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath('/mon-espace/pilotage');
}

export async function voirRappel(formData: FormData): Promise<void> {
  const usager = await exigerUsager('/mon-espace/pilotage');
  const id = typeof formData.get('rappelId') === 'string' ? String(formData.get('rappelId')) : '';
  try {
    await marquerRappelLu(usager.id, id);
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
  }
  revalidatePath('/mon-espace/pilotage');
}

export async function deciderAlerteCoach(formData: FormData): Promise<void> {
  const athleteId = typeof formData.get('athleteId') === 'string' ? String(formData.get('athleteId')) : '';
  const usager = await exigerUsager(`/mon-espace/coach/athletes/${athleteId}`);
  const alerteId = typeof formData.get('alerteId') === 'string' ? String(formData.get('alerteId')) : '';
  const note = typeof formData.get('note') === 'string' ? String(formData.get('note')) : '';
  const decision = String(formData.get('decision') ?? '');
  const correspondant = typeof formData.get('correspondant') === 'string' ? String(formData.get('correspondant')) : '';
  try {
    await deciderAlerte(usager.id, alerteId, lireDecision(decision), note);
  } catch (erreur) {
    if (!(erreur instanceof ErreurMetier)) throw erreur;
    redirect(`/mon-espace/coach/athletes/${athleteId}?avis=alerte`);
  }
  revalidatePath(`/mon-espace/coach/athletes/${athleteId}`);
  revalidatePath('/mon-espace/coach');
  revalidatePath('/mon-espace/pilotage');
  if ((decision === 'ajustee' || decision === 'ajustee_envoyee') && correspondant !== '') {
    redirect(`/mon-espace/messages/${correspondant}?brouillon=1`);
  }
  redirect(`/mon-espace/coach/athletes/${athleteId}`);
}
