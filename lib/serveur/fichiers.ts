import 'server-only';
import { NextResponse } from 'next/server';
import { defaultLocale, isLocale, type Locale } from '@/lib/i18n/locales';

/** Fichiers qu'une personne connectée télécharge : jamais gardés en cache, ni sur l'appareil ni en chemin. */
const SANS_CACHE = { 'Cache-Control': 'no-store' };

export function refusSansSession(): NextResponse {
  return NextResponse.json({ erreur: 'Connexion requise.' }, { status: 401, headers: SANS_CACHE });
}

/** Langue du fichier, donnée par la page qui le propose. */
export function langueDemandee(requete: Request): Locale {
  const langue = new URL(requete.url).searchParams.get('langue') ?? '';
  return isLocale(langue) ? langue : defaultLocale;
}

/** `nom` vient du site, jamais de la personne : il entre tel quel dans l'en-tête. */
export function fichierCsv(contenu: string, nom: string): NextResponse {
  return new NextResponse(contenu, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${nom}"`,
      ...SANS_CACHE,
    },
  });
}
