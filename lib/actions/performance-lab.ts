'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { dateDuJour } from '@/lib/domain/validation';
import { distanceCourseLab, lireDateLab, lireKmLab, lireTempsLab } from '@/lib/domain/saisie-lab';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { validerConditions, validerNoteComparaison } from '@/lib/performance-lab/comparateur';
import { PROTOCOLES_TEST } from '@/lib/performance-lab/essais';
import { validerRapport } from '@/lib/performance-lab/rapports';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { garderComparaison, noterConditions, retirerComparaison } from '@/lib/serveur/lab-comparer';
import { creerRapport, partagerRapport, retirerPartageRapport, supprimerRapport } from '@/lib/serveur/lab-rapports';
import {
  definirSelectionLab,
  enregistrerCourseLab,
  enregistrerPrevuLab,
  enregistrerTestLab,
  proposerAvisLab,
  publierAvisLab,
  retirerPrevuLab,
  retirerTestLab,
  validerTestLab,
} from '@/lib/serveur/performance-lab';
import { espaceCoachPour } from '@/lib/serveur/coaching';
import { exigerUsager } from '@/lib/serveur/vue';
import { erreursPar, texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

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

export async function enregistrerPrevuAthlete(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const valeurs = valeursDe(formData, ['date', 'duree', 'km']);
  return sousPanne({ sujet: 'saisie', valeurs }, async (ecrire) => {
    const usager = await exigerUsager('/mon-espace/performance');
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
      await ecrire(() => enregistrerPrevuLab(usager.id, { date: date!, dureeS: dureeS!, distanceM }));
      rafraichirAthlete();
      return { reussi: true, message: getT(langue)('lab.plannedSaved') };
    }, valeurs);
  });
}

export async function enregistrerCourseAthlete(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const valeurs = valeursDe(formData, ['date', 'distance', 'objectif', 'resultat']);
  return sousPanne({ sujet: 'saisie', valeurs }, async (ecrire) => {
    const usager = await exigerUsager('/mon-espace/performance');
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
      await ecrire(() => enregistrerCourseLab(usager.id, { date: date!, distanceM: distanceM!, objectifS, resultatS }));
      rafraichirAthlete();
      return { reussi: true, message: getT(langue)('lab.raceSaved') };
    }, valeurs);
  });
}

export async function enregistrerTestAthlete(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const valeurs = valeursDe(formData, ['protocole', 'contexte', 'date', 'km', 'duree']);
  return sousPanne({ sujet: 'saisie', valeurs }, async (ecrire) => {
    const usager = await exigerUsager('/mon-espace/performance');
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
      await ecrire(() =>
        enregistrerTestLab(usager.id, {
          protocole,
          contexte: valeurs.contexte ?? '',
          date: date!,
          distanceM: distanceM!,
          dureeS: dureeS!,
          valideHumain: false,
        }),
      );
      rafraichirAthlete();
      return { reussi: true, message: getT(langue)('lab.testSaved') };
    }, valeurs);
  });
}

export async function retirerSaisieAthlete(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  return sousPanne({ sujet: 'suppression' }, async (ecrire) => {
    const usager = await exigerUsager('/mon-espace/performance');
    return executer(async () => {
      const id = texteDe(formData, 'id');
      await (texteDe(formData, 'type') === 'test'
        ? ecrire(() => retirerTestLab(usager.id, id))
        : ecrire(() => retirerPrevuLab(usager.id, id)));
      rafraichirAthlete();
      revalidatePath('/mon-espace/intelligence');
      return { reussi: true, message: getT(langue)('lab.entryRemoved') };
    });
  });
}

export async function enregistrerSelectionAthlete(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  return sousPanne(
    { sujet: 'choix', valeurs: { sortieId: JSON.stringify(formData.getAll('sortieId')) } },
    async (ecrire) => {
      const usager = await exigerUsager('/mon-espace/performance');
      return executer(async () => {
        const ids = formData.getAll('sortieId').filter((valeur): valeur is string => typeof valeur === 'string');
        await ecrire(() => definirSelectionLab(usager.id, ids, texteDe(formData, 'affectationId') || null));
        rafraichirAthlete();
        return { reussi: true, message: getT(langue)('lab.shareSaved') };
      });
    },
  );
}

export async function proposerAvisCoachLab(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const valeurs = valeursDe(formData, ['affectationId', 'texte', 'date']);
  return sousPanne({ sujet: 'saisie', valeurs }, async (ecrire) => {
    const usager = await exigerUsager('/mon-espace/coach');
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
      await ecrire(() => proposerAvisLab(usager.id, suivi.athleteId, texte, date!));
      rafraichirCoach(suivi.affectationId);
      return { reussi: true, message: getT(langue)('lab.noteDrafted') };
    }, valeurs);
  });
}

export async function validerTestCoachLab(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  return sousPanne({ sujet: 'geste' }, async (ecrire) => {
    const usager = await exigerUsager('/mon-espace/coach');
    const affectationId = texteDe(formData, 'affectationId');
    return executer(async () => {
      const suivi = await espaceCoachPour(usager.id, affectationId);
      if (!suivi) throw ErreurMetier.traduite('lab.followUpMissing');
      await ecrire(() => validerTestLab(usager.id, suivi.athleteId, texteDe(formData, 'testId')));
      rafraichirCoach(suivi.affectationId);
      revalidatePath('/mon-espace/intelligence');
      return { reussi: true, message: getT(langue)('lab.testValidated') };
    });
  });
}

export async function publierAvisCoachLab(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  return sousPanne({ sujet: 'publication' }, async (ecrire) => {
    const usager = await exigerUsager('/mon-espace/coach');
    const affectationId = texteDe(formData, 'affectationId');
    return executer(async () => {
      const suivi = await espaceCoachPour(usager.id, affectationId);
      if (!suivi) throw ErreurMetier.traduite('lab.followUpMissing');
      await ecrire(() => publierAvisLab(usager.id, texteDe(formData, 'avisId')));
      rafraichirCoach(suivi.affectationId);
      return { reussi: true, message: getT(langue)('lab.notePublished') };
    });
  });
}

const RAPPORTS = '/mon-espace/performance/rapports';

function rafraichirRapport(rapportId: string, affectationId = ''): void {
  revalidatePath(RAPPORTS);
  revalidatePath(`${RAPPORTS}/${rapportId}`);
  revalidatePath(`/mon-espace/coach/rapports/${rapportId}`);
  if (affectationId) revalidatePath(`/mon-espace/coach/athletes/${affectationId}`);
}

export async function creerMonRapport(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const valeurs = valeursDe(formData, ['titre', 'debut', 'semaines', 'note']);
  return sousPanne({ sujet: 'rapport', valeurs }, async (ecrire) => {
    const usager = await exigerUsager(RAPPORTS);
    const { titre = '', debut = '', semaines = '', note = '' } = valeurs;
    const lu = validerRapport({ titre, debut, semaines, note }, dateDuJour(new Date()), langue);
    if (!lu.ok) return { message: t('forms.fixFields'), erreurs: erreursPar(lu.erreurs), valeurs };
    let id: string;
    try {
      id = await ecrire(() => creerRapport(usager.id, lu.valeur));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
      throw erreur;
    }
    revalidatePath(RAPPORTS);
    redirect(await adresseDansLaLangue(`${RAPPORTS}/${id}`));
  });
}

/** Montre un rapport au coach du suivi affiché. Un rapport à la fois, par ce seul geste. */
export async function partagerMonRapport(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  return sousPanne({ sujet: 'rapport', valeurs: valeursDe(formData, ['affectationId']) }, async (ecrire) => {
    const usager = await exigerUsager(RAPPORTS);
    const { rapportId = '', affectationId = '' } = valeursDe(formData, ['rapportId', 'affectationId']);
    return executer(async () => {
      await ecrire(() => partagerRapport(usager.id, rapportId, affectationId));
      rafraichirRapport(rapportId, affectationId);
      return { reussi: true, message: getT(langue)('lab.reportShared') };
    });
  });
}

export async function reprendreMonRapport(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  return sousPanne({ sujet: 'retraitAcces' }, async (ecrire) => {
    const usager = await exigerUsager(RAPPORTS);
    const { rapportId = '', affectationId = '' } = valeursDe(formData, ['rapportId', 'affectationId']);
    return executer(async () => {
      await ecrire(() => retirerPartageRapport(usager.id, rapportId));
      rafraichirRapport(rapportId, affectationId);
      return { reussi: true, message: getT(langue)('lab.reportUnshared') };
    });
  });
}

export async function supprimerMonRapport(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'rapport' }, async (ecrire) => {
    const usager = await exigerUsager(RAPPORTS);
    const rapportId = texteDe(formData, 'rapportId');
    const etat = await executer(async () => {
      await ecrire(() => supprimerRapport(usager.id, rapportId));
      return { reussi: true };
    });
    if (!etat.reussi) return etat;
    rafraichirRapport(rapportId);
    redirect(await adresseDansLaLangue(`${RAPPORTS}?avis=supprime`));
  });
}

const COMPARER = '/mon-espace/performance/comparer';

/** Un geste du comparateur : sa réussite, ou son refus dit sans perdre la saisie. */
async function gesteDuComparateur(
  reussite: 'lab.conditionsSaved' | 'lab.comparisonKept' | 'lab.comparisonRemoved',
  valeurs: Record<string, string>,
  agir: () => Promise<void>,
): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  try {
    await agir();
  } catch (erreur) {
    if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue), valeurs };
    throw erreur;
  }
  revalidatePath(COMPARER);
  return { reussi: true, message: getT(langue)(reussite) };
}

export async function noterMesConditions(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const valeurs = valeursDe(formData, ['temperature', 'vent']);
  return sousPanne({ sujet: 'comparaison', valeurs }, async (ecrire) => {
    const usager = await exigerUsager(COMPARER);
    const lu = validerConditions({ temperature: valeurs.temperature ?? '', vent: valeurs.vent ?? '' }, langue);
    if (!lu.ok) return { message: getT(langue)('forms.fixFields'), erreurs: erreursPar(lu.erreurs), valeurs };
    return gesteDuComparateur('lab.conditionsSaved', valeurs, () =>
      ecrire(() => noterConditions(usager.id, texteDe(formData, 'sortieId'), lu.valeur)),
    );
  });
}

export async function garderMaComparaison(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const valeurs = valeursDe(formData, ['note']);
  return sousPanne({ sujet: 'comparaison', valeurs }, async (ecrire) => {
    const usager = await exigerUsager(COMPARER);
    const lu = validerNoteComparaison(valeurs.note ?? '', langue);
    if (!lu.ok) return { message: getT(langue)('forms.fixFields'), erreurs: erreursPar(lu.erreurs), valeurs };
    const sorties = [texteDe(formData, 'a'), texteDe(formData, 'b')] as const;
    return gesteDuComparateur('lab.comparisonKept', valeurs, () =>
      ecrire(() => garderComparaison(usager.id, { sorties, note: lu.valeur })),
    );
  });
}

export async function retirerMaComparaison(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'comparaison' }, async (ecrire) => {
    const usager = await exigerUsager(COMPARER);
    const etat = await gesteDuComparateur('lab.comparisonRemoved', {}, () =>
      ecrire(() => retirerComparaison(usager.id, texteDe(formData, 'comparaisonId'))),
    );
    if (!etat.reussi) return etat;
    redirect(await adresseDansLaLangue(`${COMPARER}?avis=retiree`));
  });
}
