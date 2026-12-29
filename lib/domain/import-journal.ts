/**
 * D'un fichier lu au formulaire du journal : ce qui préremplit les champs, et ce qui part avec eux sans être saisi. La
 * personne peut tout corriger avant d'enregistrer ; ni position ni tracé n'est repris ici.
 */

import type { ActiviteSource } from './activite-source';
import type { ChiffresImport } from './confidentialite-gps';
import { jourDans } from './fuseaux';
import { TITRE_MAX, type SaisieSortie } from './sorties';
import { formaterTemps } from './temps';

/** Horloge et fuseau de l'appareil : le jour d'une sortie est celui que vit la personne, où qu'elle soit. */
export interface ContexteAppareil {
  maintenant: Date;
  fuseau: string;
}

/**
 * Chiffres et date du fichier, titre tiré de son nom, activité et terrain s'il les dit. Une valeur que le fichier ne donne
 * pas (la distance sans les positions, par exemple) reste à saisir. La distance s'écrit avec un point, lu dans les deux
 * langues (lireNombre). Une activité inconnue est proposée comme une course : le journal en est un.
 */
export function valeursPourJournal(
  nom: string,
  chiffres: ChiffresImport,
  activite: ActiviteSource,
  { maintenant, fuseau }: ContexteAppareil,
): SaisieSortie {
  return {
    date: jourDans(chiffres.debut ?? maintenant, fuseau),
    type: 'autre',
    sport: activite.sport ?? 'course',
    terrain: activite.terrain ?? '',
    titre: nom.replace(/\.(fit|gpx|tcx)$/i, '').slice(0, TITRE_MAX),
    distance: chiffres.distanceM !== null && chiffres.distanceM > 0 ? (chiffres.distanceM / 1000).toFixed(3) : '',
    duree: chiffres.dureeS !== null && chiffres.dureeS > 0 ? formaterTemps(chiffres.dureeS) : '',
    denivele: chiffres.dPlusM !== null ? String(chiffres.dPlusM) : '',
    notes: '',
  };
}

/** Heure de départ et fuseau, envoyés avec la sortie : le serveur ne les garde que s'ils tombent le jour écrit. */
export function departPourJournal(debut: string | null, fuseau: string): Record<string, string> {
  return debut === null ? {} : { debutLe: debut, fuseau };
}

/** Ce qu'il faut dire de l'activité lue : rien pour une course ; sinon, ce qu'elle change, ou qu'elle est à vérifier. */
export function avisActivite({ sport }: ActiviteSource): 'inconnue' | 'marche' | 'autre' | null {
  if (sport === null) return 'inconnue';
  return sport === 'course' ? null : sport;
}

/** Dès la sélection, invalider le résumé et l'annonce précédents, même en cas de refus avant lecture. */
export const TAILLE_MAX_MO = 10;
export function choisirImport(source: Pick<File, 'size'> | undefined) {
  if (!source) return null;
  return { fichier: null, annonce: '', tropGros: source.size > TAILLE_MAX_MO * 1024 * 1024 };
}
