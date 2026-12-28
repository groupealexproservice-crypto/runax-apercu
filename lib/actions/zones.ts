'use server';

import { revalidatePath } from 'next/cache';
import { dateDuJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesZones } from '@/lib/i18n/textes/zones';
import { lireVitesseKmH, refusSeuils, VITESSE_MAX_KMH, VITESSE_MIN_KMH } from '@/lib/performance-lab/seuils';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { ajouterSeuilsLab, corrigerSeuilsLab, supprimerMesureLab } from '@/lib/serveur/mesures-lab';
import { exigerUsager } from '@/lib/serveur/vue';
import { texteDe, valeursDe, type EtatForm } from './formulaire';

const PAGE = '/mon-espace/zones';

async function executer(
  langue: Locale,
  geste: () => Promise<void>,
  reussite: string,
  valeurs?: Record<string, string>,
): Promise<EtatForm> {
  try {
    await geste();
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
    throw erreur;
  }
  revalidatePath(PAGE);
  return { reussi: true, message: reussite };
}

/** Ajoute une paire de seuils, ou corrige celle dont l'identifiant est envoyé. Le service revérifie tout. */
export async function enregistrerMesSeuils(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = textesZones[langue];
  const usager = await exigerUsager(PAGE);
  const valeurs = valeursDe(formData, ['date', 'seuil1KmH', 'seuil2KmH']);
  const saisie = {
    date: (valeurs.date ?? '').trim(),
    seuil1KmH: lireVitesseKmH(valeurs.seuil1KmH ?? '') ?? Number.NaN,
    seuil2KmH: lireVitesseKmH(valeurs.seuil2KmH ?? '') ?? Number.NaN,
  };
  const refus = Object.entries(refusSeuils(saisie, dateDuJour(new Date())));
  if (refus.length > 0) {
    return {
      message: getT(langue)('forms.fixFields'),
      erreurs: Object.fromEntries(
        refus.map(([champ, raison]) => [
          champ,
          remplir(t.refus[raison], { min: VITESSE_MIN_KMH, max: VITESSE_MAX_KMH }),
        ]),
      ),
      valeurs,
    };
  }
  const id = texteDe(formData, 'id');
  return executer(
    langue,
    () => (id === '' ? ajouterSeuilsLab(usager.id, saisie) : corrigerSeuilsLab(usager.id, id, saisie)),
    id === '' ? t.seuils.enregistres : t.seuils.corriges,
    valeurs,
  );
}

export async function supprimerMaMesure(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const usager = await exigerUsager(PAGE);
  return executer(
    langue,
    () => supprimerMesureLab(usager.id, texteDe(formData, 'id')),
    textesZones[langue].seuils.supprimee,
  );
}
