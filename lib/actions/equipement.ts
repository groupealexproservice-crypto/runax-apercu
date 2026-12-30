'use server';

import { revalidatePath } from 'next/cache';
import { lireKmDejaCourus, lireNomChaussure, NOM_CHAUSSURE_MAX } from '@/lib/domain/equipement';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { ajouterChaussure, attribuerChaussure, rangerChaussure, supprimerChaussure } from '@/lib/serveur/equipement';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { exigerUsager } from '@/lib/serveur/vue';
import { texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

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
  const valeurs = valeursDe(formData, ['nom', 'km']);
  return sousPanne({ sujet: 'saisie', valeurs }, async (ecrire) => {
    const usager = await exigerUsager(PAGE);
    const nom = lireNomChaussure(valeurs.nom ?? '');
    const distanceInitialeM = lireKmDejaCourus(valeurs.km ?? '');
    if (nom === null || distanceInitialeM === null) {
      const erreurs: Record<string, string> = {};
      if (nom === null) erreurs.nom = t('gear.invalidName', { max: NOM_CHAUSSURE_MAX });
      if (distanceInitialeM === null) erreurs.km = t('gear.invalidKm');
      return { message: t('forms.fixFields'), erreurs, valeurs };
    }
    return executer(
      async () => void (await ecrire(() => ajouterChaussure(usager.id, { nom, distanceInitialeM }))),
      t('gear.added'),
      valeurs,
    );
  });
}

export async function attribuerPaire(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const t = getT(await langueDeLaRequete());
  const paire = texteDe(formData, 'paire');
  const sorties = formData.getAll('sorties').filter((id) => typeof id === 'string');
  const valeurs = { paire, sorties: JSON.stringify(sorties) };
  return sousPanne({ sujet: 'saisie', valeurs }, async (ecrire) => {
    const usager = await exigerUsager(PAGE);
    const erreurs: Record<string, string> = {};
    if (sorties.length === 0) erreurs.sorties = t('gear.chooseRuns');
    if (paire === '') erreurs.paire = t('gear.choosePair');
    if (Object.keys(erreurs).length > 0) return { message: t('forms.fixFields'), erreurs, valeurs };
    return executer(() => ecrire(() => attribuerChaussure(usager.id, sorties, paire)), t('gear.assigned'), valeurs);
  });
}

/** Depuis la page d'une sortie : une paire, ou aucune. */
export async function definirPaireDeSortie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const t = getT(await langueDeLaRequete());
  const sortieId = texteDe(formData, 'sortieId');
  const paire = texteDe(formData, 'paire');
  return sousPanne({ sujet: 'choix', valeurs: { paire } }, async (ecrire) => {
    const usager = await exigerUsager(`/mon-espace/sorties/${sortieId}`);
    const etat = await executer(
      () => ecrire(() => attribuerChaussure(usager.id, [sortieId], paire || null)),
      t(paire ? 'gear.assigned' : 'gear.removed'),
    );
    revalidatePath(`/mon-espace/sorties/${sortieId}`);
    return { ...etat, valeurs: { paire } };
  });
}

export async function rangerPaire(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'geste' }, async (ecrire) => {
    const usager = await exigerUsager(PAGE);
    // Un envoi périmé (paire supprimée ailleurs) ne change rien : la page rechargée montre l'état réel.
    await executer(
      () => ecrire(() => rangerChaussure(usager.id, texteDe(formData, 'id'), texteDe(formData, 'ranger') === 'oui')),
      '',
    );
    revalidatePath(PAGE);
    return {};
  });
}

export async function supprimerPaire(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'suppression' }, async (ecrire) => {
    const usager = await exigerUsager(PAGE);
    return executer(() => ecrire(() => supprimerChaussure(usager.id, texteDe(formData, 'id'))), '');
  });
}
