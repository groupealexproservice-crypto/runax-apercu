/**
 * QA-RETENTION-ORACLE-P0B. Recette fictive, jours entiers relatifs au retrait J0.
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
export interface CasConservation {
  jour: number;
  margeJours: number;
  inventaireComplet: boolean;
  copies: readonly { prise: number; finRestaurabilite: number | null; horsSite: boolean }[];
  sauvegardesInterrompues: boolean;
  repriseEnCours: boolean;
  finaliteJuridiqueLevee: boolean;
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

export function simulerConservation(cas: CasConservation): Verdict {
  const refuser = (raison: string, borneIndependante: number | null = null): Verdict => ({
    resultat: 'refuser preuve',
    borneIndependante,
    raison,
  });
  const { jour, margeJours, ancre } = cas;
  if (!Number.isSafeInteger(jour) || jour < 0 || !Number.isSafeInteger(margeJours) || margeJours < 0) {
    return refuser('horloge ou marge incohérente');
  }
  if (!ancre?.authentifiee || !Number.isSafeInteger(ancre.jour) || ancre.jour > jour) {
    return refuser('ancre absente, altérée ou future');
  }
  if (!cas.pointSigneValide || !cas.suiteComplete) return refuser('attestation ou suite non vérifiable');
  if (!cas.clesRequises.length || !cas.clesRequises.every((cle) => cle.trim() && cas.clesDisponibles.includes(cle))) {
    return refuser('clé nécessaire indisponible');
  }
  if (ancre.jour < jour) return refuser('intervalle non couvert', ancre.jour);
  const conserver = (raison: string): Verdict => ({ resultat: 'conserver', borneIndependante: ancre.jour, raison });
  let derniereFin = 0;
  for (const { prise, finRestaurabilite: fin, horsSite } of cas.copies) {
    if (!Number.isSafeInteger(prise) || prise > jour || (fin !== null && (!Number.isSafeInteger(fin) || fin < prise))) {
      return refuser('chronologie de copie incohérente');
    }
    // À J0, l'ordre intra-journalier est inconnu. Inclure la copie par prudence.
    if (prise > 0) continue;
    if (fin === null || fin >= jour) return conserver(horsSite ? 'copie externe restaurable' : 'copie restaurable');
    derniereFin = Math.max(derniereFin, fin);
  }
  if (!cas.inventaireComplet) return conserver('inventaire incomplet');
  if (cas.sauvegardesInterrompues) return conserver('sauvegardes interrompues');
  if (cas.repriseEnCours) return conserver('reprise en cours');
  if (!cas.finaliteJuridiqueLevee) return conserver('finalité juridique à valider');
  if (jour - derniereFin <= margeJours) return conserver('marge non écoulée');
  return {
    resultat: 'échéance envisageable (simulation seulement)',
    borneIndependante: ancre.jour,
    raison: 'réexamen humain uniquement',
  };
}
