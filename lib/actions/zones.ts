'use server';

import { revalidatePath } from 'next/cache';
import { lireKmLab, lireTempsLab } from '@/lib/domain/saisie-lab';
import { dateDuJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesZones, type RefusMesure } from '@/lib/i18n/textes/zones';
import { lireVitesseKmH, refusSeuils } from '@/lib/performance-lab/seuils';
import { lireEssais, lireMetres, lireTest30, refusDate, refusEssai } from '@/lib/performance-lab/zones-terrain';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { ajouterSeuilsLab, corrigerSeuilsLab, supprimerMesureLab, texteDuRefus } from '@/lib/serveur/mesures-lab';
import { ajouterTestTerrain, supprimerTestTerrain } from '@/lib/serveur/tests-terrain';
import { exigerUsager } from '@/lib/serveur/vue';
import { texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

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
  // Le laboratoire liste les tests, et l'estimation de course peut lire celui qu'un coach a validé.
  for (const page of [PAGE, '/mon-espace/performance', '/mon-espace/intelligence']) revalidatePath(page);
  return { reussi: true, message: reussite };
}

/** Réponse à une saisie refusée : la raison sous chaque champ, ou null si tous conviennent. */
function champsRefuses(
  langue: Locale,
  refus: Readonly<Record<string, RefusMesure | null | undefined>>,
  valeurs: Record<string, string>,
): EtatForm | null {
  const erreurs = Object.entries(refus).flatMap(([champ, raison]) =>
    raison ? [[champ, texteDuRefus(raison, langue)] as const] : [],
  );
  if (erreurs.length === 0) return null;
  return { message: getT(langue)('forms.fixFields'), erreurs: Object.fromEntries(erreurs), valeurs };
}

/** Ajoute une paire de seuils, ou corrige celle dont l'identifiant est envoyé. Le service revérifie tout. */
export async function enregistrerMesSeuils(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = textesZones[langue];
  const valeurs = valeursDe(formData, ['date', 'seuil1KmH', 'seuil2KmH']);
  return sousPanne({ sujet: 'saisie', valeurs }, async (ecrire) => {
    const usager = await exigerUsager(PAGE);
    const saisie = {
      date: (valeurs.date ?? '').trim(),
      seuil1KmH: lireVitesseKmH(valeurs.seuil1KmH ?? '') ?? Number.NaN,
      seuil2KmH: lireVitesseKmH(valeurs.seuil2KmH ?? '') ?? Number.NaN,
    };
    const refusee = champsRefuses(langue, refusSeuils(saisie, dateDuJour(new Date())), valeurs);
    if (refusee) return refusee;
    const id = texteDe(formData, 'id');
    return executer(
      langue,
      () =>
        id === ''
          ? ecrire(() => ajouterSeuilsLab(usager.id, saisie))
          : ecrire(() => corrigerSeuilsLab(usager.id, id, saisie)),
      id === '' ? t.seuils.enregistres : t.seuils.corriges,
      valeurs,
    );
  });
}

export async function supprimerMaMesure(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  return sousPanne({ sujet: 'suppression' }, async (ecrire) => {
    const usager = await exigerUsager(PAGE);
    return executer(
      langue,
      () => ecrire(() => supprimerMesureLab(usager.id, texteDe(formData, 'id'))),
      textesZones[langue].seuils.supprimee,
    );
  });
}

/** Test de 30 minutes : la durée est celle du protocole, seule la distance se saisit. */
export async function enregistrerMonTest30(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const valeurs = valeursDe(formData, ['date', 'distanceKm', 'conditions']);
  return sousPanne({ sujet: 'saisie', valeurs }, async (ecrire) => {
    const usager = await exigerUsager(PAGE);
    const date = (valeurs.date ?? '').trim();
    const distanceM = lireKmLab(valeurs.distanceKm ?? '') ?? Number.NaN;
    const refusee = champsRefuses(
      langue,
      { date: refusDate(date, dateDuJour(new Date())), distanceKm: lireTest30(distanceM) ? null : 'distance30' },
      valeurs,
    );
    if (refusee) return refusee;
    return executer(
      langue,
      () =>
        ecrire(() =>
          ajouterTestTerrain(usager.id, { methode: 'test30', date, distanceM, conditions: valeurs.conditions ?? '' }),
        ),
      textesZones[langue].terrain.enregistre,
      valeurs,
    );
  });
}

/** Trois essais du même jour. Un refus de la série entière se lit dans le message : il ne tient pas à un seul champ. */
export async function enregistrerMesEssais(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const valeurs = valeursDe(formData, [
    'date',
    'conditions',
    ...[1, 2, 3].flatMap((n) => [`distance${n}`, `duree${n}`]),
  ]);
  return sousPanne({ sujet: 'saisie', valeurs }, async (ecrire) => {
    const usager = await exigerUsager(PAGE);
    const date = (valeurs.date ?? '').trim();
    const essais = [1, 2, 3].map((n) => ({
      distanceM: lireMetres(valeurs[`distance${n}`] ?? ''),
      dureeS: lireTempsLab(valeurs[`duree${n}`] ?? '') ?? Number.NaN,
    }));
    const refus: Record<string, RefusMesure | null | undefined> = { date: refusDate(date, dateDuJour(new Date())) };
    for (const [i, essai] of essais.entries()) {
      const { distanceM, dureeS } = refusEssai(essai);
      refus[`distance${i + 1}`] = distanceM;
      refus[`duree${i + 1}`] = dureeS;
    }
    const refusee = champsRefuses(langue, refus, valeurs);
    if (refusee) return refusee;
    const lecture = lireEssais(essais);
    if ('refus' in lecture) return { message: texteDuRefus(lecture.refus, langue), valeurs };
    return executer(
      langue,
      () =>
        ecrire(() =>
          ajouterTestTerrain(usager.id, {
            methode: 'vitesseCritique',
            date,
            essais,
            conditions: valeurs.conditions ?? '',
          }),
        ),
      textesZones[langue].terrain.enregistre,
      valeurs,
    );
  });
}

export async function supprimerMonTest(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  return sousPanne({ sujet: 'suppression' }, async (ecrire) => {
    const usager = await exigerUsager(PAGE);
    return executer(
      langue,
      () => ecrire(() => supprimerTestTerrain(usager.id, texteDe(formData, 'id'))),
      textesZones[langue].terrain.supprime,
    );
  });
}
