/** Contrat test-only, sans I/O, compte, jeton ou autorité opérationnelle. */
export const CONTRAT = { version: 1, operation: 'catalogue:read' } as const;
type Role = 'lecteur' | 'gestionnaire';
type Demande = typeof CONTRAT & { acteur: string; organisation: string; generation: number; ressource: string };
export type Autorite = {
  maintenant: string;
  acteur: string;
  organisation: string;
  role: Role;
  generation: number;
  version: number;
  actif: boolean;
  commenceLe: string;
  expireLe: string;
  retireLe: string | null;
};
type Dto = {
  version: 1;
  type: 'evenement' | 'publication';
  code: 'calendrier-fictif' | 'annonce-fictive';
  jour: string;
  statut: 'publie' | 'brouillon';
};
type Reponse = { ok: true; donnees: Dto } | { ok: false; erreur: 'lecture-refusee' };
const REFUS = { ok: false, erreur: 'lecture-refusee' } as const;
function objet(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function exact(v: Record<string, unknown>, cles: string[]) {
  return Object.keys(v).length === cles.length && cles.every((cle) => Object.hasOwn(v, cle));
}
function id(v: unknown, type: string): v is string {
  return typeof v === 'string' && new RegExp('^fixture-' + type + '-[a-z0-9]{1,24}$').test(v);
}
function generation(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
}
function instant(v: unknown): v is string {
  return (
    typeof v === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString() === v
  );
}
function jour(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && instant(v + 'T00:00:00.000Z');
}
function demande(brut: unknown): Demande | null {
  if (
    !objet(brut) ||
    !exact(brut, ['version', 'operation', 'acteur', 'organisation', 'generation', 'ressource']) ||
    brut.version !== 1 ||
    brut.operation !== CONTRAT.operation ||
    !id(brut.acteur, 'acteur') ||
    !id(brut.organisation, 'orga') ||
    !id(brut.ressource, 'ressource') ||
    !generation(brut.generation)
  )
    return null;
  return {
    ...CONTRAT,
    acteur: brut.acteur,
    organisation: brut.organisation,
    generation: brut.generation,
    ressource: brut.ressource,
  };
}
function autorise(d: Demande, a: Autorite) {
  return (
    a.version === 1 &&
    a.actif === true &&
    a.retireLe === null &&
    a.acteur === d.acteur &&
    a.organisation === d.organisation &&
    a.generation === d.generation &&
    (a.role === 'lecteur' || a.role === 'gestionnaire') &&
    instant(a.maintenant) &&
    instant(a.commenceLe) &&
    instant(a.expireLe) &&
    a.commenceLe <= a.maintenant &&
    a.maintenant < a.expireLe
  );
}
function projection(v: unknown, d: Demande, role: Role): Dto | null {
  if (
    !objet(v) ||
    !exact(v, ['version', 'organisation', 'id', 'type', 'code', 'jour', 'statut']) ||
    v.version !== 1 ||
    v.organisation !== d.organisation ||
    v.id !== d.ressource ||
    !jour(v.jour) ||
    (v.statut !== 'publie' && v.statut !== 'brouillon') ||
    (v.statut === 'brouillon' && role !== 'gestionnaire')
  )
    return null;
  if (v.type === 'evenement' && v.code === 'calendrier-fictif')
    return { version: 1, type: v.type, code: v.code, jour: v.jour, statut: v.statut };
  if (v.type === 'publication' && v.code === 'annonce-fictive')
    return { version: 1, type: v.type, code: v.code, jour: v.jour, statut: v.statut };
  return null;
}
/** Le lecteur reçoit uniquement le périmètre autorisé ; le second snapshot est simulé, pas atomique. */
export function lireCatalogueFixture(
  brut: unknown,
  avant: Autorite,
  lire: (organisation: string, ressource: string) => unknown,
  relire: () => Autorite,
): Reponse {
  const d = demande(brut);
  if (!d) return REFUS;
  try {
    if (!autorise(d, avant)) return REFUS;
    const snapshot = structuredClone(avant);
    const ressource = lire(d.organisation, d.ressource);
    const apres = relire();
    if (
      !autorise(d, apres) ||
      apres.role !== snapshot.role ||
      apres.maintenant < snapshot.maintenant ||
      apres.commenceLe !== snapshot.commenceLe ||
      apres.expireLe !== snapshot.expireLe
    )
      return REFUS;
    const dto = projection(ressource, d, apres.role);
    return dto ? { ok: true, donnees: dto } : REFUS;
  } catch {
    return REFUS;
  }
}
export function fixtureCatalogue(suffixe = 'a') {
  const acteur = 'fixture-acteur-' + suffixe;
  const organisation = 'fixture-orga-' + suffixe;
  const ressource = 'fixture-ressource-' + suffixe;
  const autorite: Autorite = {
    acteur,
    organisation,
    role: 'lecteur',
    generation: 1,
    version: 1,
    actif: true,
    maintenant: '2026-12-27T10:00:00.000Z',
    commenceLe: '2026-12-27T09:00:00.000Z',
    expireLe: '2026-12-27T11:00:00.000Z',
    retireLe: null,
  };
  return {
    autorite,
    demande: { ...CONTRAT, acteur, organisation, generation: 1, ressource },
    ressource: {
      version: 1,
      organisation,
      id: ressource,
      type: 'evenement',
      code: 'calendrier-fictif',
      jour: '2027-01-01',
      statut: 'publie',
    },
  };
}
