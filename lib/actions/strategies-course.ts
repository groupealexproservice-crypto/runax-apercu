'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesStrategie } from '@/lib/i18n/textes/strategie';
import { adresseStrategie, CHAMPS_STRATEGIE, lireStrategie, PAGE_STRATEGIE } from '@/lib/performance-lab/strategie';
import {
  CHAMPS_RAVITAILLEMENT,
  lireRavitaillements,
  RAVITAILLEMENT_TEXTE_MAX,
} from '@/lib/performance-lab/strategies-gardees';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  garderStrategie,
  noterRavitaillements,
  renommerStrategie,
  strategieDe,
  supprimerStrategie,
} from '@/lib/serveur/strategies-course';
import { exigerUsager } from '@/lib/serveur/vue';
import { texteDe, valeursDe, type EtatForm } from './formulaire';
import { etatPanneStockage } from './panne-stockage';

/** Un geste de la personne connectée : un refus se lit dans sa langue avec sa saisie, une panne dit ce qui est incertain. */
async function faire(
  chemin: string,
  valeurs: Record<string, string>,
  geste: (usagerId: string, langue: Locale) => Promise<EtatForm>,
): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  let ecritureTentee = false;
  try {
    const usager = await exigerUsager(chemin);
    ecritureTentee = true;
    return await geste(usager.id, langue);
  } catch (erreur) {
    if (ecritureTentee && erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
    return etatPanneStockage(erreur, ecritureTentee, valeurs, getT(langue));
  }
}

const fiche = (id: string) => `${PAGE_STRATEGIE}/${id}`;
const cibleDe = (formData: FormData) => ({ id: texteDe(formData, 'id'), version: texteDe(formData, 'version') });

/** Garde le parcours calculé pour une course à venir, puis ouvre sa page. */
export async function garderMaStrategie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const saisie = valeursDe(formData, CHAMPS_STRATEGIE);
  const valeurs = valeursDe(formData, ['nom', 'objectifId']);
  let id = '';
  const reponse = await faire(adresseStrategie({ ...saisie, profil: '' }), valeurs, async (usagerId) => {
    const strategie = lireStrategie(saisie);
    if ('erreurs' in strategie) throw ErreurMetier.traduite('raceStrategy.invalid');
    const { nom = '', objectifId = '' } = valeurs;
    id = await garderStrategie(usagerId, { nom, objectifId, strategie });
    return {};
  });
  if (id === '') return reponse;
  revalidatePath(PAGE_STRATEGIE);
  redirect(await adresseDansLaLangue(fiche(id)));
}

export async function renommerMaStrategie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const cible = cibleDe(formData);
  const valeurs = valeursDe(formData, ['nom']);
  return faire(fiche(cible.id), valeurs, async (usagerId, langue) => {
    await renommerStrategie(usagerId, cible, valeurs.nom ?? '');
    revalidatePath(PAGE_STRATEGIE);
    revalidatePath(fiche(cible.id));
    return { reussi: true, message: getT(langue)('raceStrategy.renamed') };
  });
}

/** Garde ce que la personne prévoit de prendre, et ce qu'elle a pris. */
export async function noterMesRavitaillements(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const cible = cibleDe(formData);
  const valeurs = valeursDe(formData, CHAMPS_RAVITAILLEMENT);
  return faire(fiche(cible.id), valeurs, async (usagerId, langue) => {
    const gardee = await strategieDe(usagerId, cible.id);
    if (!gardee) throw ErreurMetier.traduite('raceStrategy.notFound');
    const lus = lireRavitaillements(valeurs, gardee.strategie.distanceM);
    if ('erreurs' in lus) {
      const { refus } = textesStrategie[langue].fiche.ravitaillements;
      const erreurs = Object.fromEntries(
        Object.entries(lus.erreurs).map(([nom, raison]) => [
          nom,
          remplir(refus[raison], { max: RAVITAILLEMENT_TEXTE_MAX }),
        ]),
      );
      return { message: getT(langue)('forms.fixFields'), erreurs, valeurs };
    }
    await noterRavitaillements(usagerId, cible, lus.items);
    revalidatePath(fiche(cible.id));
    return { reussi: true, message: getT(langue)('raceStrategy.refuelSaved') };
  });
}

/** Efface une stratégie, puis revient à la liste. */
export async function supprimerMaStrategie(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const id = texteDe(formData, 'id');
  let faite = false;
  const reponse = await faire(fiche(id), {}, async (usagerId) => {
    await supprimerStrategie(usagerId, id);
    faite = true;
    return {};
  });
  if (!faite) return reponse;
  revalidatePath(PAGE_STRATEGIE);
  redirect(await adresseDansLaLangue(PAGE_STRATEGIE));
}
