/**
 * Contrat commun v1 du Performance Lab. L'équipe A en est propriétaire : ne pas le changer unilatéralement.
 * null signifie inconnu. Une valeur absente n'est pas un zéro.
 */

export type SourceLab = 'mesuree' | 'declaree' | 'estimee';

export type LabV1 = {
  version: 1;
  etat: 'vide' | 'pret' | 'insuffisant';
  semaine: { debut: string; fin: string; metres: number; precedentMetres: number | null };
  seances: Array<{
    id: string;
    date: string;
    metres: number;
    dureeS: number;
    prevuS: number | null;
    source: SourceLab;
  }>;
  course: { date: string; distanceM: number; objectifS: number | null } | null;
  avisCoach: { texte: string; date: string } | null;
};
