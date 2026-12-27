/**
 * Rattache les lignes écrites avant la migration 0029 à leur suivi et à leur accord « recuperation », comme elle : à la
 * seule période qui les contient strictement. Aucune, ou plusieurs qui se chevauchent : l'identifiant reste nul, et le
 * coach ne lit pas la ligne.
 * Appelée à la lecture d'un fichier JSON et avant un import : les objets peuvent donc être incomplets.
 */
import { CODES_ALERTE_SANTE } from '@/lib/domain/pilotage';

type Ligne = Record<string, unknown>;

interface Periode {
  id: string;
  personne: unknown;
  coach: unknown;
  debut: number;
  fin: number;
}

/** La seule période retenue, ou null : entre deux, rien ne dit laquelle est la bonne. */
function unique(periodes: Periode[]): string | null {
  return periodes.length === 1 ? periodes[0]!.id : null;
}

const instant = (valeur: unknown): number => (typeof valeur === 'string' ? Date.parse(valeur) : Number.NaN);

/** Collections, champ de la personne, champ de la date ; « coach » si la ligne appartient aussi à un coach. */
const RATTACHEES = [
  { nom: 'sorties', personne: 'auteurId', date: 'creeLe' },
  { nom: 'plans', personne: 'usagerId', date: 'creeLe' },
  { nom: 'programmes', personne: 'athleteId', date: 'creeLe', coach: true },
  { nom: 'labAvis', personne: 'athleteId', date: 'creeLe', coach: true },
  { nom: 'labTests', personne: 'usagerId', date: 'saisiLe' },
  // Sans date de saisie : jamais rattachée.
  { nom: 'labCourses', personne: 'usagerId', date: null },
  { nom: 'messagesCoach', personne: 'athleteId', date: 'creeLe', coach: true, code: 'alerteCode' },
  { nom: 'alertesSuivi', personne: 'athleteId', date: 'detecteeLe', code: 'code' },
  { nom: 'bilansRecuperation', personne: 'athleteId', date: 'saisiLe', sante: true },
] as const;

export function rattacherAuxSuivis(donnees: object): void {
  const collection = (nom: string): Ligne[] => {
    const lignes = (donnees as Record<string, unknown>)[nom];
    return Array.isArray(lignes) ? lignes.filter((l): l is Ligne => typeof l === 'object' && l !== null) : [];
  };
  const periodes = (lignes: Ligne[], personne: string, debut: string, fin: string): Periode[] =>
    lignes.map((l) => ({
      id: String(l.id),
      personne: l[personne],
      coach: l.coachId,
      debut: instant(l[debut]),
      fin: l[fin] === null || l[fin] === undefined ? Infinity : instant(l[fin]),
    }));
  const suivis = periodes(
    collection('affectations').filter((a) => a.statut === 'active' || a.statut === 'terminee'),
    'athleteId',
    'repondueLe',
    'termineeLe',
  );
  const accords = periodes(
    collection('consentements').filter((c) => c.type === 'recuperation'),
    'usagerId',
    'accordeLe',
    'retireLe',
  );
  for (const regle of RATTACHEES) {
    for (const ligne of collection(regle.nom)) {
      const quand = regle.date === null ? Number.NaN : instant(ligne[regle.date]);
      const dans = (p: Periode) => p.personne === ligne[regle.personne] && quand > p.debut && quand < p.fin;
      if (ligne.affectationId === undefined) {
        ligne.affectationId = unique(
          suivis.filter((p) => dans(p) && (!('coach' in regle) || p.coach === ligne.coachId)),
        );
      }
      if (!('code' in regle || 'sante' in regle) || ligne.consentementId !== undefined) continue;
      const sante = 'sante' in regle || (CODES_ALERTE_SANTE as readonly unknown[]).includes(ligne[regle.code]);
      ligne.consentementId = sante ? unique(accords.filter(dans)) : null;
    }
  }
  for (const sortie of collection('sorties')) sortie.accordsNotes ??= null;
}
