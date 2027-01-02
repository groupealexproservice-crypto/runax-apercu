/**
 * Normalisation vers le modèle d’activité de la plateforme (`ActiviteRecue`).
 * Les enveloppes lues ici sont celles des essais, marquées fictives.
 * Le schéma réel Garmin ou COROS reste en attente de l’accès partenaire : un message non fictif n’est pas interprété.
 */
import { lireActiviteRecue, type ActiviteRecue, type EvenementRecu } from '@/lib/domain/connecteurs';
import { FUSEAU_ECRIT } from '@/lib/domain/xml';
import type { Partenaire } from './partenaires';

export const MENTION_FICTIVE =
  'Charge utile fictive de la plateforme — ne pas présenter comme un message réel du fournisseur.';

export type MotifAttente = 'en-attente-acces-partenaire' | 'illisible' | 'non-fictif';

export interface LecturePartenaire {
  ok: true;
  evenement: EvenementRecu;
}

export interface RefusPartenaire {
  ok: false;
  raison: MotifAttente;
}

function objetDe(brut: unknown): Record<string, unknown> | null {
  return brut !== null && typeof brut === 'object' && !Array.isArray(brut) ? (brut as Record<string, unknown>) : null;
}

function instantDe(brut: unknown): string | null {
  if (typeof brut !== 'string' || !FUSEAU_ECRIT.test(brut)) return null;
  const instant = Date.parse(brut);
  return Number.isFinite(instant) ? new Date(instant).toISOString() : null;
}

/**
 * Lit une enveloppe d’essai. `fictif` doit être vrai et `mention` doit reprendre la mention fictive.
 * Un résumé partenaire réel n’est pas traduit ici.
 */
export function lireEnveloppeFictive(
  partenaire: Partenaire,
  brut: unknown,
  maintenant: Date,
): LecturePartenaire | RefusPartenaire {
  const champs = objetDe(brut);
  if (champs === null) return { ok: false, raison: 'illisible' };
  if (champs.fictif !== true || champs.mention !== MENTION_FICTIVE) {
    return { ok: false, raison: champs.fictif === true ? 'illisible' : 'en-attente-acces-partenaire' };
  }
  if (champs.fournisseur !== partenaire) return { ok: false, raison: 'illisible' };
  const id = typeof champs.id === 'string' && champs.id.trim() !== '' && champs.id.length <= 200 ? champs.id : null;
  const compte =
    typeof champs.compte === 'string' && champs.compte.trim() !== '' && champs.compte.length <= 200
      ? champs.compte
      : null;
  const emisLe = instantDe(champs.emisLe);
  if (id === null || compte === null || emisLe === null) return { ok: false, raison: 'illisible' };
  if (Date.parse(emisLe) > maintenant.getTime() + 10 * 60_000) return { ok: false, raison: 'illisible' };
  if (champs.type === 'acces.retire') {
    return { ok: true, evenement: { id, compte, emisLe, geste: 'retrait', activite: null } };
  }
  if (champs.type === 'activite.supprimee') {
    const activite = objetDe(champs.activite);
    const activiteId = typeof activite?.id === 'string' && activite.id.trim() !== '' ? activite.id : null;
    return activiteId === null
      ? { ok: false, raison: 'illisible' }
      : { ok: true, evenement: { id, compte, emisLe, geste: 'suppression', activite: { id: activiteId } } };
  }
  if (champs.type !== 'activite.enregistree' && champs.type !== 'ping') return { ok: false, raison: 'illisible' };
  const activite = lireActiviteRecue(champs.activite);
  return activite === null
    ? { ok: false, raison: 'illisible' }
    : { ok: true, evenement: { id, compte, emisLe, geste: 'activite', activite } };
}

/** Ping : la notification ne porte que l’identifiant ; le détail attend l’accès partenaire, sauf charge fictive complète. */
export function lirePingFictif(
  partenaire: Partenaire,
  brut: unknown,
  maintenant: Date,
): LecturePartenaire | RefusPartenaire {
  const champs = objetDe(brut);
  if (champs?.type === 'ping' && champs.activite === undefined) {
    return { ok: false, raison: 'en-attente-acces-partenaire' };
  }
  return lireEnveloppeFictive(partenaire, brut, maintenant);
}

export function activiteNormalisee(activite: ActiviteRecue): ActiviteRecue {
  return {
    id: activite.id,
    nom: activite.nom,
    sport: activite.sport,
    debut: activite.debut,
    fuseau: activite.fuseau,
    dureeS: activite.dureeS,
    distanceM: activite.distanceM,
    deniveleM: activite.deniveleM,
  };
}
