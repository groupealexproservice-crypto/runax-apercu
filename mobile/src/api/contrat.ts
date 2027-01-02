/**
 * Contrat demandé à GROK-01. Ces adresses n’existent pas encore sur 40e88079.
 * Le client mobile les appelle ; un 404 est un état honnête, jamais une donnée inventée.
 */

export const PREFIXE_MOBILE = '/api/mobile/v1';

export const ROUTES_MOBILE = {
  santePublique: '/api/sante',
  connexion: `${PREFIXE_MOBILE}/connexion`,
  secondFacteur: `${PREFIXE_MOBILE}/second-facteur`,
  rafraichir: `${PREFIXE_MOBILE}/rafraichir`,
  deconnexion: `${PREFIXE_MOBILE}/deconnexion`,
  aujourdhui: `${PREFIXE_MOBILE}/aujourdhui`,
  journal: `${PREFIXE_MOBILE}/journal`,
  calendrier: `${PREFIXE_MOBILE}/calendrier`,
} as const;

export interface JetonsSession {
  jetonAcces: string;
  jetonRafraichissement: string;
  expireLe: string;
}

export type ReponseConnexion =
  ({ etape: 'session' } & JetonsSession) | { etape: 'second-facteur'; defi: string; expireLe: string };

export interface SortieJournalMobile {
  id: string;
  date: string;
  titre: string;
  distanceM: number;
  dureeS: number;
  allure: string;
  partage: 'prive' | 'membres';
}

export interface EntreeCalendrierMobile {
  id: string;
  date: string;
  type: 'evenement' | 'course' | 'but' | 'plan' | 'repetitions' | 'seance';
  titre: string;
}

export interface TableauAujourdhuiMobile {
  prenom: string | null;
  date: string;
  seanceDuJour: { titre: string; dureeMin: number } | null;
  volume7j: { sorties: number; metres: number; dureeS: number } | null;
}

export function estJetonsSession(valeur: unknown): valeur is JetonsSession {
  if (!valeur || typeof valeur !== 'object') return false;
  const o = valeur as Record<string, unknown>;
  return (
    typeof o.jetonAcces === 'string' &&
    o.jetonAcces.length > 0 &&
    typeof o.jetonRafraichissement === 'string' &&
    o.jetonRafraichissement.length > 0 &&
    typeof o.expireLe === 'string'
  );
}

export function estReponseConnexion(valeur: unknown): valeur is ReponseConnexion {
  if (!valeur || typeof valeur !== 'object') return false;
  const o = valeur as Record<string, unknown>;
  if (o.etape === 'session') return estJetonsSession(o);
  return (
    o.etape === 'second-facteur' && typeof o.defi === 'string' && o.defi.length > 0 && typeof o.expireLe === 'string'
  );
}

export function codeSecondFacteurValide(code: string): boolean {
  const nettoye = code.trim();
  if (/^\d{6}$/.test(nettoye)) return true;
  return /^[a-z0-9]{4}-?[a-z0-9]{4}-?[a-z0-9]{4}-?[a-z0-9]{4}$/i.test(nettoye.replace(/\s/g, ''));
}
