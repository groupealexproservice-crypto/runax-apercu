'use server';

import { revalidatePath } from 'next/cache';
import {
  distanceCourseLab,
  lireDateLab,
  lireDisciplineLab,
  lireKmLab,
  lireObjectifLab,
  lireTempsLab,
  lireValeurMesureLab,
  provenanceMesureLab,
  typeMesureLab,
} from '@/lib/domain/saisie-lab';
import { dateDuJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { PROTOCOLES_TEST } from '@/lib/performance-lab/essais';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  corrigerMesureLab,
  definirSelectionLab,
  enregistrerCourseLab,
  enregistrerMesureLab,
  enregistrerPrevuLab,
  enregistrerProfilLab,
  enregistrerTestLab,
  supprimerMesureLab,
  proposerAvisLab,
  publierAvisLab,
  validerTestLab,
} from '@/lib/serveur/performance-lab';
import { espaceCoachPour } from '@/lib/serveur/coaching';
import { exigerUsager } from '@/lib/serveur/vue';
import { texteDe, valeursDe, type EtatForm } from './formulaire';

function rafraichirAthlete(): void {
  revalidatePath('/mon-espace/performance');
  revalidatePath('/mon-espace');
}

function rafraichirCoach(affectationId: string): void {
  revalidatePath(`/mon-espace/coach/athletes/${affectationId}`);
  revalidatePath('/mon-espace/coach');
  revalidatePath('/mon-espace/performance');
}

async function executer(traitement: () => Promise<EtatForm>, valeurs?: Record<string, string>): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  try {
    return await traitement();
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
    throw erreur;
  }
}

export async function enregistrerProfilAthlete(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const usager = await exigerUsager('/mon-espace/performance');
  const valeurs = valeursDe(formData, ['discipline', 'objectif']);
  return executer(async () => {
    const discipline = lireDisciplineLab(valeurs.discipline ?? '');
    const objectif = lireObjectifLab(valeurs.objectif ?? '');
    const erreurs: Record<string, string> = {};
    if (discipline === undefined) erreurs.discipline = getT(langue)('lab.invalidDiscipline');
    if (objectif === undefined) erreurs.objectif = getT(langue)('lab.invalidGoal');
    if (Object.keys(erreurs).length > 0) {
      return { message: getT(langue)('forms.fixFields'), erreurs, valeurs };
    }
    await enregistrerProfilLab(usager.id, { discipline: discipline ?? null, objectif: objectif ?? null });
    rafraichirAthlete();
    revalidatePath('/mon-espace/intelligence');
    return { reussi: true, message: getT(langue)('lab.profileSaved') };
  }, valeurs);
}

export async function enregistrerPrevuAthlete(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const usager = await exigerUsager('/mon-espace/performance');
  const valeurs = valeursDe(formData, ['date', 'duree', 'km']);
  return executer(async () => {
    const date = lireDateLab(valeurs.date ?? '');
    const dureeS = lireTempsLab(valeurs.duree ?? '');
    const km = (valeurs.km ?? '').trim();
    const distanceM = km === '' ? null : lireKmLab(km);
    const erreurs: Record<string, string> = {};
    if (!date) erreurs.date = getT(langue)('lab.invalidDate');
    if (dureeS === null) erreurs.duree = getT(langue)('lab.invalidTime');
    if (km !== '' && distanceM === null) erreurs.km = getT(langue)('lab.invalidDistance');
    if (Object.keys(erreurs).length > 0) {
      return { message: getT(langue)('forms.fixFields'), erreurs, valeurs };
    }
    await enregistrerPrevuLab(usager.id, { date: date!, dureeS: dureeS!, distanceM });
    rafraichirAthlete();
    return { reussi: true, message: getT(langue)('lab.plannedSaved') };
  }, valeurs);
}

export async function enregistrerCourseAthlete(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const usager = await exigerUsager('/mon-espace/performance');
  const valeurs = valeursDe(formData, ['date', 'distance', 'objectif', 'resultat']);
  return executer(async () => {
    const date = lireDateLab(valeurs.date ?? '');
    const distanceM = distanceCourseLab(valeurs.distance ?? '');
    const objectifBrut = (valeurs.objectif ?? '').trim();
    const resultatBrut = (valeurs.resultat ?? '').trim();
    const objectifS = objectifBrut === '' ? null : lireTempsLab(objectifBrut);
    const resultatS = resultatBrut === '' ? null : lireTempsLab(resultatBrut);
    const erreurs: Record<string, string> = {};
    if (!date) erreurs.date = getT(langue)('lab.invalidDate');
    if (distanceM === null) erreurs.distance = getT(langue)('lab.invalidRace');
    if (objectifBrut !== '' && objectifS === null) erreurs.objectif = getT(langue)('lab.invalidTime');
    if (resultatBrut !== '' && resultatS === null) erreurs.resultat = getT(langue)('lab.invalidTime');
    if (Object.keys(erreurs).length > 0) {
      return { message: getT(langue)('forms.fixFields'), erreurs, valeurs };
    }
    await enregistrerCourseLab(usager.id, { date: date!, distanceM: distanceM!, objectifS, resultatS });
    rafraichirAthlete();
    return { reussi: true, message: getT(langue)('lab.raceSaved') };
  }, valeurs);
}

export async function enregistrerTestAthlete(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const usager = await exigerUsager('/mon-espace/performance');
  const valeurs = valeursDe(formData, ['protocole', 'contexte', 'date', 'km', 'duree']);
  return executer(async () => {
    const protocole = valeurs.protocole ?? '';
    const date = lireDateLab(valeurs.date ?? '');
    const distanceM = lireKmLab(valeurs.km ?? '');
    const dureeS = lireTempsLab(valeurs.duree ?? '');
    const erreurs: Record<string, string> = {};
    if (!(PROTOCOLES_TEST as readonly string[]).includes(protocole)) {
      erreurs.protocole = getT(langue)('lab.invalidProtocol');
    }
    if (!date) erreurs.date = getT(langue)('lab.invalidDate');
    if (distanceM === null) erreurs.km = getT(langue)('lab.invalidDistance');
    if (dureeS === null) erreurs.duree = getT(langue)('lab.invalidTime');
    if (Object.keys(erreurs).length > 0) {
      return { message: getT(langue)('forms.fixFields'), erreurs, valeurs };
    }
    await enregistrerTestLab(usager.id, {
      protocole,
      contexte: valeurs.contexte ?? '',
      date: date!,
      distanceM: distanceM!,
      dureeS: dureeS!,
      valideHumain: false,
    });
    rafraichirAthlete();
    return { reussi: true, message: getT(langue)('lab.testSaved') };
  }, valeurs);
}

function instantMesure(date: string): string {
  const maintenant = new Date();
  if (date === dateDuJour(maintenant)) return maintenant.toISOString();
  return `${date}T16:00:00.000Z`;
}

export async function enregistrerMesureAthlete(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const usager = await exigerUsager('/mon-espace/performance');
  const valeurs = valeursDe(formData, ['type', 'valeur', 'date', 'provenance']);
  return executer(async () => {
    const type = typeMesureLab(valeurs.type ?? '');
    const valeur = lireValeurMesureLab(valeurs.valeur ?? '');
    const date = lireDateLab(valeurs.date ?? '');
    const provenance = provenanceMesureLab(valeurs.provenance ?? '');
    const erreurs: Record<string, string> = {};
    if (!type) erreurs.type = getT(langue)('lab.invalidMeasure');
    if (valeur === null) erreurs.valeur = getT(langue)('lab.invalidMeasureValue');
    if (!date) erreurs.date = getT(langue)('lab.invalidDate');
    if (!provenance) erreurs.provenance = getT(langue)('lab.invalidProvenance');
    if (Object.keys(erreurs).length > 0) {
      return { message: getT(langue)('forms.fixFields'), erreurs, valeurs };
    }
    await enregistrerMesureLab(usager.id, {
      type: type!.type,
      valeur: valeur!,
      unite: type!.unite,
      provenance: provenance!,
      mesureLe: instantMesure(date!),
    });
    rafraichirAthlete();
    return { reussi: true, message: getT(langue)('lab.measureSaved') };
  }, valeurs);
}

export async function corrigerMesureAthlete(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const usager = await exigerUsager('/mon-espace/performance');
  const valeurs = valeursDe(formData, ['mesureId', 'valeur']);
  return executer(async () => {
    const valeur = lireValeurMesureLab(valeurs.valeur ?? '');
    if (valeur === null) {
      return {
        message: getT(langue)('forms.fixFields'),
        erreurs: { valeur: getT(langue)('lab.invalidMeasureValue') },
        valeurs,
      };
    }
    await corrigerMesureLab(usager.id, valeurs.mesureId ?? '', valeur);
    rafraichirAthlete();
    return { reussi: true, message: getT(langue)('lab.measureCorrected') };
  }, valeurs);
}

export async function retirerMesureAthlete(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const usager = await exigerUsager('/mon-espace/performance');
  return executer(async () => {
    await supprimerMesureLab(usager.id, texteDe(formData, 'mesureId'));
    rafraichirAthlete();
    return { reussi: true, message: getT(langue)('lab.measureRemoved') };
  });
}

export async function enregistrerSelectionAthlete(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const usager = await exigerUsager('/mon-espace/performance');
  return executer(async () => {
    const ids = formData.getAll('sortieId').filter((valeur): valeur is string => typeof valeur === 'string');
    await definirSelectionLab(usager.id, ids);
    rafraichirAthlete();
    return { reussi: true, message: getT(langue)('lab.shareSaved') };
  });
}

export async function proposerAvisCoachLab(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const usager = await exigerUsager('/mon-espace/coach');
  const valeurs = valeursDe(formData, ['affectationId', 'texte', 'date']);
  return executer(async () => {
    const suivi = await espaceCoachPour(usager.id, valeurs.affectationId ?? '');
    if (!suivi) throw ErreurMetier.traduite('lab.followUpMissing');
    const date = lireDateLab(valeurs.date ?? '');
    const texte = (valeurs.texte ?? '').trim();
    const erreurs: Record<string, string> = {};
    if (!date) erreurs.date = getT(langue)('lab.invalidDate');
    if (texte.length === 0) erreurs.texte = getT(langue)('lab.emptyNote');
    if (Object.keys(erreurs).length > 0) {
      return { message: getT(langue)('forms.fixFields'), erreurs, valeurs };
    }
    await proposerAvisLab(usager.id, suivi.athleteId, texte, date!);
    rafraichirCoach(suivi.affectationId);
    return { reussi: true, message: getT(langue)('lab.noteDrafted') };
  }, valeurs);
}

export async function validerTestCoachLab(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const usager = await exigerUsager('/mon-espace/coach');
  const affectationId = texteDe(formData, 'affectationId');
  return executer(async () => {
    const suivi = await espaceCoachPour(usager.id, affectationId);
    if (!suivi) throw ErreurMetier.traduite('lab.followUpMissing');
    await validerTestLab(usager.id, suivi.athleteId, texteDe(formData, 'testId'));
    rafraichirCoach(suivi.affectationId);
    revalidatePath('/mon-espace/intelligence');
    return { reussi: true, message: getT(langue)('lab.testValidated') };
  });
}

export async function publierAvisCoachLab(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const usager = await exigerUsager('/mon-espace/coach');
  const affectationId = texteDe(formData, 'affectationId');
  return executer(async () => {
    const suivi = await espaceCoachPour(usager.id, affectationId);
    if (!suivi) throw ErreurMetier.traduite('lab.followUpMissing');
    await publierAvisLab(usager.id, texteDe(formData, 'avisId'));
    rafraichirCoach(suivi.affectationId);
    return { reussi: true, message: getT(langue)('lab.notePublished') };
  });
}
