'use server';

import { revalidatePath } from 'next/cache';
import { lireKmDejaCourus, lireNomChaussure, NOM_CHAUSSURE_MAX } from '@/lib/domain/equipement';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { ajouterChaussure, attribuerChaussure, rangerChaussure, supprimerChaussure } from '@/lib/serveur/equipement';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { exigerUsager } from '@/lib/serveur/vue';
import { texteDe, valeursDe, type EtatForm } from './formulaire';

const PAGE = '/mon-espace/equipement';

async function executer(geste: () => Promise<void>, reussite: string, valeurs?: Record<string, string>) {
  try {
    await geste();
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(await langueDeLaRequete()), valeurs };
    throw erreur;
  }
  revalidatePath(PAGE);
  return { reussi: true, message: reussite };
}

export async function ajouterPaire(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const t = getT(await langueDeLaRequete());
  const usager = await exigerUsager(PAGE);
  const valeurs = valeursDe(formData, ['nom', 'km']);
  const nom = lireNomChaussure(valeurs.nom ?? '');
  const distanceInitialeM = lireKmDejaCourus(valeurs.km ?? '');
  if (nom === null || distanceInitialeM === null) {
    const erreurs: Record<string, string> = {};
    if (nom === null) erreurs.nom = t('gear.invalidName', { max: NOM_CHAUSSURE_MAX });
    if (distanceInitialeM === null) erreurs.km = t('gear.invalidKm');
    return { message: t('forms.fixFields'), erreurs, valeurs };
  }
  return executer(
    async () => void (await ajouterChaussure(usager.id, { nom, distanceInitialeM })),
    t('gear.added'),
    valeurs,
  );
}

export async function attribuerPaire(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const t = getT(await langueDeLaRequete());
  const usager = await exigerUsager(PAGE);
  const paire = texteDe(formData, 'paire');
  const sorties = formData.getAll('sorties').filter((id) => typeof id === 'string');
  const erreurs: Record<string, string> = {};
  if (sorties.length === 0) erreurs.sorties = t('gear.chooseRuns');
  if (paire === '') erreurs.paire = t('gear.choosePair');
  if (Object.keys(erreurs).length > 0) return { message: t('forms.fixFields'), erreurs, valeurs: { paire } };
  return executer(() => attribuerChaussure(usager.id, sorties, paire), t('gear.assigned'), { paire });
}

/** Depuis la page d'une sortie : une paire, ou aucune. */
export async function definirPaireDeSortie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const t = getT(await langueDeLaRequete());
  const sortieId = texteDe(formData, 'sortieId');
  const usager = await exigerUsager(`/mon-espace/sorties/${sortieId}`);
  const paire = texteDe(formData, 'paire');
  const etat = await executer(
    () => attribuerChaussure(usager.id, [sortieId], paire || null),
    t(paire ? 'gear.assigned' : 'gear.removed'),
  );
  revalidatePath(`/mon-espace/sorties/${sortieId}`);
  return { ...etat, valeurs: { paire } };
}

export async function rangerPaire(formData: FormData): Promise<void> {
  const usager = await exigerUsager(PAGE);
  // Un envoi périmé (paire supprimée ailleurs) ne change rien : la page rechargée montre l'état réel.
  await executer(() => rangerChaussure(usager.id, texteDe(formData, 'id'), texteDe(formData, 'ranger') === 'oui'), '');
  revalidatePath(PAGE);
}

export async function supprimerPaire(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const usager = await exigerUsager(PAGE);
  return executer(() => supprimerChaussure(usager.id, texteDe(formData, 'id')), '');
}
