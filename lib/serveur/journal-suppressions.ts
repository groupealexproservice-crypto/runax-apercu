/**
 * Trace des suppressions de comptes hors de la base (C3). À chaque suppression, une ligne est écrite dans le journal
 * du serveur (sortie standard), après la validation de la transaction. Elle ne contient que des identifiants opaques et
 * la date, jamais un courriel ni un pseudo :
 *
 *   runax:suppression-compte evenement=<id> compte=<id> le=<date ISO>
 *
 * Après la restauration d'une sauvegarde, ces lignes, gardées par l'hébergeur avec les journaux du serveur, servent à
 * supprimer à nouveau les comptes supprimés depuis la sauvegarde (npm run sauvegarde:suppressions,
 * docs/sauvegardes.md). Le format n'emploie ni guillemet ni barre oblique inverse : une ligne reste lisible même si
 * l'hébergeur l'enveloppe dans son propre JSON.
 */
import type { EvenementAudit } from '@/lib/domain/audit';

export const MARQUE_SUPPRESSION = 'runax:suppression-compte';

/** Une suppression de compte, telle que le journal du serveur ou celui de l'équipe la garde. */
export interface SuppressionCompte {
  /** Identifiant de l'entrée « compte.supprimer » du journal de l'équipe. */
  evenementId: string;
  compteId: string;
  /** Instant de la suppression (ISO 8601 UTC). */
  supprimeLe: string;
}

const IDENTIFIANT = '[A-Za-z0-9_-]{1,100}';
const INSTANT = '\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,6})?Z';
const LIGNE = new RegExp(
  `${MARQUE_SUPPRESSION} evenement=(${IDENTIFIANT}) compte=(${IDENTIFIANT}) le=(${INSTANT})(?![\\w.:-])`,
);

export function ligneSuppression(evenement: Pick<EvenementAudit, 'id' | 'cibleId' | 'creeLe'>): string {
  return `${MARQUE_SUPPRESSION} evenement=${evenement.id} compte=${evenement.cibleId} le=${evenement.creeLe}`;
}

export function suppressionDepuisEvenement(evenement: Pick<EvenementAudit, 'id' | 'cibleId' | 'creeLe'>) {
  return { evenementId: evenement.id, compteId: evenement.cibleId, supprimeLe: evenement.creeLe };
}

export interface LectureJournal {
  suppressions: SuppressionCompte[];
  /** Lignes qui portent la marque sans être lisibles (tronquées ou altérées) : à examiner à la main. */
  illisibles: number;
}

/**
 * Lit les suppressions dans un journal du serveur, quel que soit son format : les autres lignes sont ignorées. Une même
 * suppression lue deux fois (journal exporté en double) n'est gardée qu'une fois.
 */
export function lireSuppressions(texte: string): LectureJournal {
  const vues = new Map<string, SuppressionCompte>();
  let illisibles = 0;
  for (const ligne of texte.split(/\r?\n/)) {
    if (!ligne.includes(MARQUE_SUPPRESSION)) continue;
    const trouvee = LIGNE.exec(ligne);
    const instant = trouvee?.[3];
    if (!trouvee || !instant || Number.isNaN(Date.parse(instant))) {
      illisibles += 1;
      continue;
    }
    const [, evenementId = '', compteId = ''] = trouvee;
    vues.set(evenementId, { evenementId, compteId, supprimeLe: new Date(instant).toISOString() });
  }
  return { suppressions: [...vues.values()], illisibles };
}
