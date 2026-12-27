/** BENEX SCIENTIFIC CORE — contrat et adaptateurs de lecture. Aucun moteur n’est reconstruit ici. */

export {
  ETATS_LECTURE,
  FUSEAU_SCIENCE,
  fenetreGlissante,
  lecturesEquivalentes,
  valeurComparable,
  type EtatLecture,
  type FenetreLecture,
  type LectureScientifique,
  type ProvenanceLecture,
  type SourcesLecture,
} from './contrat';
export {
  lireChargeFoster,
  lireChargeQuotidienne,
  lireVolumeCourse,
  optionsCanoniques,
  retenirSeances,
  METHODE_CHARGE_FOSTER,
  METHODE_VOLUME_COURSE,
} from './charge';
export {
  adapterDepuisDomaine,
  adapterDepuisIntelligence,
  adapterDepuisLab,
  adapterPerformanceLab,
  envelopperChargeIntelligence,
  envelopperSemaineDomaine,
  lireCanoniqueDepuisSeances,
  type LabAdapte,
  type LecturesCanoniques,
} from './adaptateurs';
export { couvertureScore, envelopperScore, scoreComparable, METHODE_SCORE, type CouvertureScore } from './score';
export { libelleChargeEtat, libelleChargeSemaine, libelleConfiance, libelleEtat, libelleScoreEtat } from './libelles';
export type { SeanceScientifique } from './seances';
