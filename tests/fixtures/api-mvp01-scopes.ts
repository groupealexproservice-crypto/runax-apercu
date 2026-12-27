/** Modèle de contrat API exclusivement fictif : aucune authentification, I/O ou route. */
export const CONTRAT = {
  version: 1,
  ressource: 'volume-7j',
  scope: 'volume:read',
  finalite: 'suivi-volume',
  operation: 'read',
} as const;
const ACCORD_VERSION = 1; // Version du texte FICTIF, pas celle de BENEX.
const DUREE_MAX_MS = 5 * 60_000; // Limite de fixture, pas de politique de production.
const JOUR_MS = 86_400_000;
const MAX_VOLUME_M = 7 * 300_000; // Borne technique synthétique, non physiologique.

type Fenetre = { debut: string; finExclusive: string };
type Demande = typeof CONTRAT & {
  acteur: string;
  organisation: string;
  sujet: string;
  capacite: string;
  requete: string;
  fenetre: Fenetre;
};
type Liaison = { acteur: string; organisation: string; actif: boolean };
type Accord = typeof CONTRAT & {
  acteur: string;
  organisation: string;
  sujet: string;
  generation: number;
  actif: boolean;
  accordVersion: number;
  accepte: boolean;
  retireLe: string | null;
  fenetre: Fenetre;
};
type Capacite = Omit<Demande, 'requete'> & {
  generation: number;
  accordVersion: number;
  emisLe: string;
  expireLe: string;
  retireLe: string | null;
};
export type AutoriteFixture = {
  maintenant: string;
  liaison: Liaison;
  accord: Accord;
  capacite: Capacite;
  /** Références publiques de fixture, jamais des secrets ni une preuve de possession. */
  utilisees: string[];
  requetes: string[];
};
type Agregat = {
  sujet: string;
  organisation: string;
  fenetre: Fenetre;
  sources: readonly ('fixture-direct' | 'fixture-fichier')[];
  etat: 'complet' | 'partiel' | 'absent';
  metres: number | null;
};
export type DtoVolume = {
  version: 1;
  ressource: 'volume-7j';
  fenetreJours: 7;
  unite: 'm';
} & (
  | { etat: 'complet'; valeur: number; motif: null }
  | { etat: 'abstention'; valeur: null; motif: 'couverture-partielle' | 'donnees-absentes' }
);
type Resultat = { ok: false; erreur: 'lecture-refusee' } | { ok: true; donnees: DtoVolume };
export type Lecture = { etat: AutoriteFixture; reponse: Resultat };

const DEMANDE = [
  'version',
  'ressource',
  'scope',
  'finalite',
  'operation',
  'acteur',
  'organisation',
  'sujet',
  'capacite',
  'requete',
  'fenetre',
];
const AGREGAT = ['sujet', 'organisation', 'fenetre', 'sources', 'etat', 'metres'];
function objet(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function exact(v: Record<string, unknown>, cles: readonly string[]) {
  return Object.keys(v).length === cles.length && cles.every((c) => Object.hasOwn(v, c));
}
function id(v: unknown, prefixe: string): v is string {
  return typeof v === 'string' && new RegExp('^fixture-' + prefixe + '-[a-z0-9]{1,24}$').test(v);
}
function canonInstant(v: unknown): v is string {
  return (
    typeof v === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString() === v
  );
}
function jour(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && canonInstant(v + 'T00:00:00.000Z');
}
function valideFenetre(v: unknown): v is Fenetre {
  return (
    objet(v) &&
    exact(v, ['debut', 'finExclusive']) &&
    jour(v.debut) &&
    jour(v.finExclusive) &&
    Date.parse(v.finExclusive) - Date.parse(v.debut) === 7 * JOUR_MS
  );
}
function memeFenetre(a: Fenetre, b: Fenetre) {
  return valideFenetre(a) && valideFenetre(b) && a.debut === b.debut && a.finExclusive === b.finExclusive;
}
function contrat(v: Record<string, unknown>) {
  return Object.entries(CONTRAT).every(([k, valeur]) => v[k] === valeur);
}
function lireDemande(v: unknown): Demande | null {
  if (
    !objet(v) ||
    !exact(v, DEMANDE) ||
    !contrat(v) ||
    !id(v.acteur, 'acteur') ||
    !id(v.organisation, 'orga') ||
    !id(v.sujet, 'sujet') ||
    !id(v.capacite, 'cap') ||
    !id(v.requete, 'req') ||
    !valideFenetre(v.fenetre)
  )
    return null;
  return {
    ...CONTRAT,
    acteur: v.acteur,
    organisation: v.organisation,
    sujet: v.sujet,
    capacite: v.capacite,
    requete: v.requete,
    fenetre: { debut: v.fenetre.debut, finExclusive: v.fenetre.finExclusive },
  };
}

/** Compare les faits indépendants supposés fournis par une autorité et non le client. */
function autorise(d: Demande, a: AutoriteFixture, verifierRejeu: boolean) {
  const { liaison: l, accord: g, capacite: c } = a;
  return (
    canonInstant(a.maintenant) &&
    canonInstant(c.emisLe) &&
    canonInstant(c.expireLe) &&
    Date.parse(c.expireLe) > Date.parse(c.emisLe) &&
    Date.parse(c.expireLe) - Date.parse(c.emisLe) <= DUREE_MAX_MS &&
    c.emisLe <= a.maintenant &&
    a.maintenant < c.expireLe &&
    Date.parse(d.fenetre.finExclusive) <= Date.parse(a.maintenant) &&
    l.actif === true &&
    l.acteur === d.acteur &&
    l.organisation === d.organisation &&
    g.actif === true &&
    g.accepte === true &&
    g.retireLe === null &&
    g.accordVersion === ACCORD_VERSION &&
    Number.isSafeInteger(g.generation) &&
    g.generation > 0 &&
    g.acteur === d.acteur &&
    g.organisation === d.organisation &&
    g.sujet === d.sujet &&
    contrat(g) &&
    memeFenetre(g.fenetre, d.fenetre) &&
    c.retireLe === null &&
    c.capacite === d.capacite &&
    c.acteur === d.acteur &&
    c.organisation === d.organisation &&
    c.sujet === d.sujet &&
    contrat(c) &&
    c.generation === g.generation &&
    c.accordVersion === g.accordVersion &&
    memeFenetre(c.fenetre, d.fenetre) &&
    (!verifierRejeu || (!a.utilisees.includes(d.capacite) && !a.requetes.includes(d.requete)))
  );
}
function projection(v: unknown, d: Demande): DtoVolume | null {
  if (
    !objet(v) ||
    !exact(v, AGREGAT) ||
    v.sujet !== d.sujet ||
    v.organisation !== d.organisation ||
    !valideFenetre(v.fenetre) ||
    !memeFenetre(v.fenetre, d.fenetre) ||
    !Array.isArray(v.sources) ||
    new Set(v.sources).size !== v.sources.length ||
    v.sources.some((s: unknown) => s !== 'fixture-direct' && s !== 'fixture-fichier')
  )
    return null;
  const base = { version: 1, ressource: 'volume-7j', fenetreJours: 7, unite: 'm' } as const;
  if (v.etat === 'absent' && v.metres === null && v.sources.length === 0)
    return { ...base, etat: 'abstention', valeur: null, motif: 'donnees-absentes' };
  if (v.etat === 'partiel' && v.metres === null && v.sources.length > 0)
    return { ...base, etat: 'abstention', valeur: null, motif: 'couverture-partielle' };
  if (
    v.etat !== 'complet' ||
    v.sources.length === 0 ||
    typeof v.metres !== 'number' ||
    !Number.isSafeInteger(v.metres) ||
    v.metres < 0 ||
    v.metres > MAX_VOLUME_M
  )
    return null;
  return { ...base, etat: 'complet', valeur: v.metres === 0 ? 0 : v.metres, motif: null };
}
function refuse(etat: AutoriteFixture): Lecture {
  return { etat, reponse: { ok: false, erreur: 'lecture-refusee' } };
}

/**
 * Lecture à usage unique, pure en mémoire.
 * L'autorité et le lecteur de fixture sont supposés fiables, distincts de la
 * demande. Le second snapshot modélise une révocation pendant collecte ; aucun
 * verrou, réseau ni atomicité entre fonctions n'est prétendu.
 */
export function lireVolumeFixture(
  demande: unknown,
  avant: AutoriteFixture,
  lireAgregat: () => unknown,
  lireAutoriteApres: () => AutoriteFixture,
): Lecture {
  const d = lireDemande(demande);
  if (!d) return refuse(avant);
  try {
    if (!autorise(d, avant, true)) return refuse(avant);
  } catch {
    // Une autorité fictive manquante/incohérente n'ouvre aucune lecture.
    return refuse(avant);
  }
  // Réservation logique, y compris en cas d'erreur de lecture : aucune nouvelle
  // tentative avec le même identifiant ou la même capacité dans l'état retourné.
  const reserve: AutoriteFixture = {
    ...structuredClone(avant),
    utilisees: [...avant.utilisees, d.capacite],
    requetes: [...avant.requetes, d.requete],
  };
  try {
    const brut = lireAgregat();
    const apres = lireAutoriteApres();
    const etat: AutoriteFixture = {
      ...structuredClone(apres),
      utilisees: [...new Set([...reserve.utilisees, ...apres.utilisees])],
      requetes: [...new Set([...reserve.requetes, ...apres.requetes])],
    };
    // Révocation, modification de portée, expiration/horloge rétrograde,
    // changement de génération ou remplacement de capacité : aucune donnée.
    if (
      !autorise(d, apres, false) ||
      apres.maintenant < reserve.maintenant ||
      apres.accord.generation !== reserve.accord.generation ||
      apres.capacite.emisLe !== reserve.capacite.emisLe ||
      apres.capacite.expireLe !== reserve.capacite.expireLe ||
      apres.utilisees.includes(d.capacite) ||
      apres.requetes.includes(d.requete)
    )
      return refuse(etat);
    const dto = projection(brut, d);
    return dto ? { etat, reponse: { ok: true, donnees: dto } } : refuse(etat);
  } catch {
    return refuse(reserve);
  }
}

/** Données synthétiques, jamais dérivées d'un utilisateur. Références publiques constantes. */
export function fixtureAutorisee(): { demande: Demande; autorite: AutoriteFixture; agregat: Agregat } {
  const fenetre = { debut: '2026-12-01', finExclusive: '2026-12-08' };
  const demande: Demande = {
    ...CONTRAT,
    acteur: 'fixture-acteur-a',
    organisation: 'fixture-orga-a',
    sujet: 'fixture-sujet-a',
    capacite: 'fixture-cap-a',
    requete: 'fixture-req-a',
    fenetre,
  };
  const { acteur, organisation, sujet, capacite } = demande;
  return {
    demande,
    autorite: {
      maintenant: '2026-12-08T00:02:00.000Z',
      liaison: { acteur, organisation, actif: true },
      accord: {
        ...CONTRAT,
        acteur,
        organisation,
        sujet,
        generation: 1,
        actif: true,
        accordVersion: 1,
        accepte: true,
        retireLe: null,
        fenetre: { ...fenetre },
      },
      capacite: {
        ...CONTRAT,
        acteur,
        organisation,
        sujet,
        capacite,
        generation: 1,
        accordVersion: 1,
        emisLe: '2026-12-08T00:00:00.000Z',
        expireLe: '2026-12-08T00:05:00.000Z',
        retireLe: null,
        fenetre: { ...fenetre },
      },
      utilisees: [],
      requetes: [],
    },
    agregat: {
      sujet,
      organisation,
      fenetre: { ...fenetre },
      sources: ['fixture-direct'],
      etat: 'complet',
      metres: 12000,
    },
  };
}
