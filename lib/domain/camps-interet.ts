/**
 * Règle d'une demande d'intérêt : une intention, jamais une réservation ni une liste d'attente. Les stages gardés en base
 * (lib/serveur/stages.ts) passent par elle avant toute écriture.
 */
export type Disponibilite = 'inconnue' | 'offerte' | 'complete';
export type NiveauCamp = 'tous' | 'decouverte' | 'regulier' | 'avance';
export type LangueCamp = 'fr' | 'en';

export interface CampInteret {
  id: string;
  debut: string; // Instant UTC canonique
  fin: string;
  fuseau: string;
  niveau: NiveauCamp;
  capacite: number | null;
  disponibilite: Disponibilite;
}

export interface EtatInteret {
  campId: string;
  revision: number;
  interet: boolean;
}

export type ActionInteret = { revision: number; action: 'exprimer' | 'retirer' };
type Refus = 'invalide' | 'inconnue' | 'complete' | 'periode' | 'revision';
type Resultat = { ok: true; etat: EtatInteret } | { ok: false; raison: Refus; etat: EtatInteret };

const niveaux = {
  fr: {
    tous: 'Tous les niveaux',
    decouverte: 'Découverte',
    regulier: 'Pratique régulière',
    avance: 'Pratique avancée',
  },
  en: { tous: 'All levels', decouverte: 'Discovery', regulier: 'Regular practice', avance: 'Advanced practice' },
};
const disponibilites = {
  fr: { inconnue: 'Disponibilité inconnue', offerte: 'Intérêt possible', complete: 'Complet' },
  en: { inconnue: 'Availability unknown', offerte: 'Interest possible', complete: 'Full' },
};

export function libelleNiveau(niveau: NiveauCamp, langue: LangueCamp): string {
  return niveaux[langue][niveau];
}

function instant(valeur: string): number {
  const n = Date.parse(valeur);
  return Number.isFinite(n) && new Date(n).toISOString() === valeur ? n : NaN;
}

function fuseauValide(fuseau: string): boolean {
  if (!/^(?:UTC|[A-Za-z_]+(?:\/[A-Za-z_+-]+)+)$/.test(fuseau)) return false;
  try {
    new Intl.DateTimeFormat('fr-CA', { timeZone: fuseau });
    return true;
  } catch {
    return false;
  }
}

function valide(camp: CampInteret): boolean {
  return (
    /^[a-z0-9-]{1,64}$/.test(camp.id) &&
    instant(camp.debut) < instant(camp.fin) &&
    fuseauValide(camp.fuseau) &&
    Object.hasOwn(niveaux.fr, camp.niveau) &&
    Object.hasOwn(disponibilites.fr, camp.disponibilite) &&
    (camp.capacite === null || (Number.isSafeInteger(camp.capacite) && camp.capacite > 0))
  );
}

function disponibilite(camp: CampInteret): Disponibilite {
  return camp.capacite === null ? 'inconnue' : camp.disponibilite;
}

export function initialiserInteret(campId: string): EtatInteret {
  return { campId, revision: 0, interet: false };
}

/** Réducteur d'une seule intention locale, sans horloge cachée ni décompte de places. */
export function modifierInteret(
  camp: CampInteret,
  etat: EtatInteret,
  commande: ActionInteret,
  maintenant: string,
): Resultat {
  const propre = { campId: etat.campId, revision: etat.revision, interet: etat.interet };
  const refus = (raison: Refus): Resultat => ({ ok: false, raison, etat: propre });
  if (
    camp.id !== etat.campId ||
    !Number.isSafeInteger(etat.revision) ||
    etat.revision < 0 ||
    typeof etat.interet !== 'boolean' ||
    (etat.revision === 0 && etat.interet) ||
    !Number.isSafeInteger(commande.revision) ||
    commande.revision <= 0 ||
    !['exprimer', 'retirer'].includes(commande.action)
  )
    return refus('invalide');
  const interet = commande.action === 'exprimer';
  if (commande.revision === etat.revision) {
    return interet === etat.interet ? { ok: true, etat: propre } : refus('revision');
  }
  if (commande.revision !== etat.revision + 1) return refus('revision');
  // Le retrait reste possible si l'offre a disparu, expiré ou changé.
  if (interet) {
    if (!valide(camp) || !Number.isFinite(instant(maintenant))) return refus('invalide');
    if (instant(maintenant) >= instant(camp.debut)) return refus('periode');
    const dispo = disponibilite(camp);
    if (dispo !== 'offerte') return refus(dispo);
  }
  return { ok: true, etat: { campId: propre.campId, revision: commande.revision, interet } };
}

export function vueInteret(camp: CampInteret, langue: LangueCamp) {
  if (!valide(camp)) return null;
  const { fuseau } = camp;
  const format = new Intl.DateTimeFormat(langue === 'fr' ? 'fr-CA' : 'en-CA', {
    timeZone: fuseau,
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const dispo = disponibilite(camp);
  return {
    debut: format.format(new Date(camp.debut)),
    fin: format.format(new Date(camp.fin)),
    fuseau: camp.fuseau,
    niveau: niveaux[langue][camp.niveau],
    capacite: camp.capacite,
    disponibilite: dispo,
    libelle: disponibilites[langue][dispo],
    avertissement:
      langue === 'fr'
        ? 'Intérêt uniquement. Aucune place réservée ou garantie.'
        : 'Interest only. No place reserved or guaranteed.',
  };
}
