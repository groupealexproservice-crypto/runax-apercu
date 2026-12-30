'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  ANNEES_D_AVANCE,
  CHAMPS_OBJECTIF,
  lireObjectif,
  lireTempsDeCourse,
  NOTE_OBJECTIF_MAX,
  TITRE_OBJECTIF_MAX,
  type ErreurSaisie,
  type ObjectifSaisi,
} from '@/lib/domain/objectifs';
import { DISTANCE_MAX_KM } from '@/lib/domain/sorties';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesObjectifs } from '@/lib/i18n/textes/objectifs';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  ajouterObjectif,
  changerEtat,
  modifierObjectif,
  noterResultat,
  objectifDe,
  supprimerObjectif,
  type PassageObjectif,
} from '@/lib/serveur/objectifs';
import { exigerUsager } from '@/lib/serveur/vue';
import { texteDe, valeursDe, type EtatForm } from './formulaire';
import { etatPanneStockage, sousPanne } from './panne-stockage';

const LISTE = '/mon-espace/objectifs';

/** Fait le geste ; renvoie le refus du service, dans la langue de la page, ou null s'il est fait. */
async function refusDe(geste: () => Promise<void>, langue: Locale): Promise<string | null> {
  try {
    await geste();
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return erreur.dans(langue);
    throw erreur;
  }
  revalidatePath(LISTE);
  return null;
}

function expliquer(raison: ErreurSaisie, langue: Locale): string {
  return remplir(textesObjectifs[langue].erreurs[raison], {
    titreMax: TITRE_OBJECTIF_MAX,
    annees: ANNEES_D_AVANCE,
    kmMax: DISTANCE_MAX_KM,
    noteMax: NOTE_OBJECTIF_MAX,
  });
}

/** Ajoute un objectif, ou modifie celui dont l'envoi porte l'identifiant ; ouvre ensuite sa page. */
export async function enregistrerMonObjectif(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const existant = texteDe(formData, 'id');
  const valeurs = valeursDe(formData, CHAMPS_OBJECTIF);
  let id = existant;
  let ecritureTentee = false;
  try {
    const usager = await exigerUsager(existant === '' ? `${LISTE}/nouveau` : `${LISTE}/${existant}/modifier`);
    const lu = lireObjectif(valeurs as ObjectifSaisi, new Date());
    if ('erreurs' in lu) {
      const erreurs = Object.fromEntries(
        Object.entries(lu.erreurs).map(([nom, raison]) => [nom, expliquer(raison, langue)]),
      );
      return { message: getT(langue)('forms.fixFields'), erreurs, valeurs };
    }
    ecritureTentee = true;
    const refus = await refusDe(async () => {
      if (existant === '') id = await ajouterObjectif(usager.id, lu.champs);
      else await modifierObjectif(usager.id, existant, texteDe(formData, 'version'), lu.champs);
    }, langue);
    if (refus !== null) return { message: refus, valeurs };
  } catch (erreur) {
    return etatPanneStockage(erreur, ecritureTentee, valeurs, getT(langue));
  }
  redirect(await adresseDansLaLangue(`${LISTE}/${id}`));
}

/** Note le résultat : un temps écrit, une sortie du journal, les deux ou aucun des deux. */
export async function noterMonResultat(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = textesObjectifs[langue];
  const id = texteDe(formData, 'id');
  const valeurs = valeursDe(formData, ['temps', 'sortieId']);
  let ecritureTentee = false;
  try {
    const usager = await exigerUsager(`${LISTE}/${id}`);
    const fiche = await objectifDe(usager.id, id);
    if (!fiche) return { message: t.refus.introuvable, valeurs };
    const resultatS = lireTempsDeCourse(valeurs.temps ?? '', fiche.objectif.distanceM);
    if (typeof resultatS === 'string') {
      return { message: getT(langue)('forms.fixFields'), erreurs: { temps: expliquer(resultatS, langue) }, valeurs };
    }
    const sortieId = valeurs.sortieId || null;
    ecritureTentee = true;
    const refus = await refusDe(
      () => noterResultat(usager.id, id, texteDe(formData, 'version'), { resultatS, sortieId }),
      langue,
    );
    if (refus !== null) return { message: refus, valeurs };
  } catch (erreur) {
    return etatPanneStockage(erreur, ecritureTentee, valeurs, getT(langue));
  }
  revalidatePath(`${LISTE}/${id}`);
  return { reussi: true, message: t.resultat.enregistre };
}

/** Depuis la page d'une sortie : elle devient le résultat de la course prévue ce jour-là. */
export async function relierMaSortie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const sortieId = texteDe(formData, 'sortieId');
  const page = `/mon-espace/sorties/${sortieId}`;
  return sousPanne({ sujet: 'objectif' }, async (ecrire) => {
    const usager = await exigerUsager(page);
    const refus = await refusDe(
      () =>
        ecrire(() =>
          noterResultat(usager.id, texteDe(formData, 'id'), texteDe(formData, 'version'), {
            resultatS: null,
            sortieId,
          }),
        ),
      langue,
    );
    if (refus !== null) return { message: refus };
    revalidatePath(page);
    return { reussi: true, message: textesObjectifs[langue].sortie.reliee };
  });
}

async function passer(formData: FormData, passage: PassageObjectif): Promise<EtatForm> {
  const id = texteDe(formData, 'id');
  return sousPanne({ sujet: 'objectif' }, async (ecrire) => {
    const usager = await exigerUsager(`${LISTE}/${id}`);
    const refus = await refusDe(() => ecrire(() => changerEtat(usager.id, id, passage)), await langueDeLaRequete());
    // Un refus vient d'un changement fait ailleurs : la page rechargée montre l'état réel.
    revalidatePath(`${LISTE}/${id}`);
    return refus === null ? { reussi: true } : { message: refus };
  });
}

export async function abandonnerMonObjectif(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return passer(formData, 'abandonner');
}

export async function reprendreMonObjectif(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return passer(formData, 'reprendre');
}

export async function retirerMonResultat(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return passer(formData, 'rouvrir');
}

export async function supprimerMonObjectif(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'objectif' }, async (ecrire) => {
    const usager = await exigerUsager(LISTE);
    const langue = await langueDeLaRequete();
    const refus = await refusDe(() => ecrire(() => supprimerObjectif(usager.id, texteDe(formData, 'id'))), langue);
    if (refus !== null) return { message: refus };
    redirect(await adresseDansLaLangue(LISTE));
  });
}
