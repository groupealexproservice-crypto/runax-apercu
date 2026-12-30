/**
 * QA-RETENTION-ORACLE-P0B. Recette fictive, jours entiers relatifs au retrait J0. La règle est celle de conservation.ts.
 * Aucune décision d'exploitation. La conservation des copies et des clés suit
 * ses propres obligations, même si une entrée devient candidate à réexamen.
 *
 * Contrat du point de départ signé (validation externe, simulée ici) :
 * l'attestation lie version, journal, numéro et empreinte du dernier maillon
 * antérieur, date de coupure et identifiant de clé. Le vérificateur doit
 * authentifier cette attestation, la continuité de la suite et son rattachement
 * à une ancre indépendante, sans trou ni retour en arrière. Il fournit la
 * dernière borne vérifiée et toutes les clés requises par cette preuve.
 * Aucun calcul de signature ni accès au journal réel dans cet oracle.
 */
import { INTERVALLE_NON_COUVERT, motifsDeGarder } from './conservation';

const JOUR_MS = 24 * 60 * 60 * 1000;

export interface CasConservation {
  jour: number;
  margeJours: number;
  inventaireComplet: boolean;
  copies: readonly { prise: number; finRestaurabilite: number | null; horsSite: boolean }[];
  sauvegardesInterrompues: boolean;
  repriseEnCours: boolean;
  finaliteJuridiqueLevee: boolean;
  preuvesEnAttente: boolean;
  pointSigneValide: boolean;
  suiteComplete: boolean;
  ancre: { jour: number; authentifiee: boolean } | null;
  clesRequises: readonly string[];
  clesDisponibles: readonly string[];
}

type Verdict = {
  resultat: 'conserver' | 'refuser preuve' | 'échéance envisageable (simulation seulement)';
  borneIndependante: number | null;
  raison: string;
};

const enMs = (jour: number) => (Number.isSafeInteger(jour) ? jour * JOUR_MS : Number.NaN);

export function simulerConservation(cas: CasConservation): Verdict {
  const { jour, ancre } = cas;
  const depuisLAncre = ancre === null ? Number.NaN : enMs(jour) - enMs(ancre.jour);
  const [premier] = motifsDeGarder({
    maintenant: enMs(jour),
    retraitLe: 0,
    margeJours: cas.margeJours,
    // En jours entiers, l'ancre de la veille peut avoir presque deux jours : l'âge retenu est le plus grand possible.
    ancre: ancre && {
      ageMs: depuisLAncre >= 0 ? depuisLAncre + JOUR_MS - 1 : Number.NaN,
      authentifiee: ancre.authentifiee,
    },
    suiteVerifiee: cas.pointSigneValide && cas.suiteComplete,
    clesPresentes:
      cas.clesRequises.length > 0 && cas.clesRequises.every((cle) => cle.trim() && cas.clesDisponibles.includes(cle)),
    copies: cas.copies.map(({ prise, finRestaurabilite: fin, horsSite }) => ({
      // À J0, l'ordre intra-journalier est inconnu. Inclure la copie par prudence.
      anterieure: !(prise > 0),
      prise: enMs(prise),
      fin: fin === null ? null : enMs(fin),
      horsSite,
    })),
    inventaireAtteste: cas.inventaireComplet,
    sauvegardesInterrompues: cas.sauvegardesInterrompues,
    repriseEnCours: cas.repriseEnCours,
    finaliteJuridiqueLevee: cas.finaliteJuridiqueLevee,
    preuvesEnAttente: cas.preuvesEnAttente,
  });
  if (premier === undefined) {
    return {
      resultat: 'échéance envisageable (simulation seulement)',
      borneIndependante: ancre?.jour ?? null,
      raison: 'réexamen humain uniquement',
    };
  }
  const { nature, raison } = premier;
  const etablie = nature === 'garder' || raison === INTERVALLE_NON_COUVERT;
  return {
    resultat: nature === 'garder' ? 'conserver' : 'refuser preuve',
    borneIndependante: etablie ? (ancre?.jour ?? null) : null,
    raison,
  };
}
