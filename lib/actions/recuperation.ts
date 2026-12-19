'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { validerBilan } from '@/lib/domain/recuperation';
import { dateDuJour } from '@/lib/domain/validation';
import { stockageDe } from '@/lib/serveur/depots';
import { exigerUsager } from '@/lib/serveur/vue';

export async function enregistrerBilan(formData: FormData): Promise<void> {
  const usager = await exigerUsager('/mon-espace');
  const date = dateDuJour(new Date());
  const validation = validerBilan({
    fatigue: String(formData.get('fatigue') ?? ''),
    sommeil: String(formData.get('sommeil') ?? ''),
    qualite: String(formData.get('qualite') ?? ''),
    note: String(formData.get('note') ?? ''),
  });
  if (!validation.ok) redirect(`/mon-espace?bilan=${encodeURIComponent(validation.message)}`);
  await stockageDe().transaction(async (d) => {
    await d.bilansRecuperation.enregistrer({
      athleteId: usager.id,
      dateBilan: date,
      fatigue: validation.valeur.fatigue,
      sommeilMin: validation.valeur.sommeilMin,
      qualiteSommeil: validation.valeur.qualiteSommeil,
      note: validation.valeur.note,
      saisiLe: new Date().toISOString(),
    });
  });
  revalidatePath('/mon-espace');
  revalidatePath('/mon-espace/pilotage');
}
