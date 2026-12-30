/**
 * API de lecture des challenges collectifs (docs/api.md). Elle ne dit rien de plus que les pages publiques : ni nom, ni
 * sortie, ni brouillon, et un total seulement à partir de SEUIL_PUBLIC participants. Les textes sont donnés dans les
 * langues que le site sert. La réponse d'une adresse publique ne dépend jamais de la personne connectée.
 */
import { config } from '@/lib/config';
import { PHASES_CAMPAGNE, type PhaseCampagne } from '@/lib/domain/campagnes';
import type { Vue } from '@/lib/domain/communaute';
import type { Locale } from '@/lib/i18n/locales';
import { campagneParAdresse, type CarteCampagne, type PageCampagne } from './campagnes';

export const VISITEUR: Vue = { usagerId: null, estAdmin: false };

/** Réponse JSON, jamais gardée en cache : comme toute l'API (next.config.ts). */
export function repondre(corps: object, status = 200): Response {
  return Response.json(corps, { status, headers: { 'Cache-Control': 'no-store' } });
}

export type CodeErreurApi = 'introuvable' | 'connexion' | 'phase';
export const refuser = (erreur: CodeErreurApi, status: number) => repondre({ erreur }, status);

function parLangue(textes: Record<Locale, string>, langues: readonly Locale[]): Partial<Record<Locale, string>> {
  return Object.fromEntries(langues.map((langue) => [langue, textes[langue]]));
}

function totalApi(total: CarteCampagne['total']) {
  return (
    total && {
      metres: total.metres,
      sorties: total.activites,
      participants: total.participants,
      calculeLe: total.calculeLe,
    }
  );
}

export function carteApi(challenge: CarteCampagne, langues: readonly Locale[] = config.langues) {
  return {
    slug: challenge.slug,
    page: `${config.siteUrlPresentation}/challenges/${challenge.slug}`,
    phase: challenge.phase,
    demonstration: challenge.demonstration,
    titre: parLangue({ fr: challenge.titreFr, en: challenge.titreEn }, langues),
    accroche: parLangue({ fr: challenge.accrocheFr, en: challenge.accrocheEn }, langues),
    debut: challenge.debut,
    fin: challenge.fin,
    fuseau: challenge.fuseau,
    objectifM: challenge.objectifM,
    total: totalApi(challenge.total),
  };
}

function semainesApi(challenge: PageCampagne) {
  return challenge.semaines.map(({ numero, debut, fin, phase, close, metres }) => ({
    numero,
    debut,
    fin,
    phase,
    close,
    metres,
  }));
}

export function ficheApi(challenge: PageCampagne, langues: readonly Locale[] = config.langues) {
  return {
    ...carteApi(challenge, langues),
    description: parLangue({ fr: challenge.descriptionFr, en: challenge.descriptionEn }, langues),
    semaines: semainesApi(challenge),
    reglement: challenge.reglement.map((version) => ({
      version: version.version,
      effetLe: version.effetLe,
      enVigueur: version.enVigueur,
      resume: parLangue({ fr: version.resumeFr, en: version.resumeEn }, langues),
      regles: version.regles,
    })),
  };
}

export function progressionApi(challenge: PageCampagne) {
  return {
    slug: challenge.slug,
    phase: challenge.phase,
    objectifM: challenge.objectifM,
    total: totalApi(challenge.total),
    semaines: semainesApi(challenge),
  };
}

/** Challenge publié à cette adresse, vu par un visiteur, passé à `montrer` ; 404 sinon. */
export async function repondreChallenge(
  params: Promise<{ slug: string }>,
  montrer: (challenge: PageCampagne) => object,
): Promise<Response> {
  const challenge = await campagneParAdresse((await params).slug, VISITEUR);
  return challenge ? repondre(montrer(challenge)) : refuser('introuvable', 404);
}

/** Phase demandée ; null sans filtre, undefined si elle n'existe pas. */
export function phaseDemandee(requete: Request): PhaseCampagne | null | undefined {
  const phase = new URL(requete.url).searchParams.get('phase');
  return phase === null ? null : PHASES_CAMPAGNE.find((connue) => connue === phase);
}
