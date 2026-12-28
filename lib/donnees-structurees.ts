/**
 * Données structurées (JSON-LD) pour les moteurs de recherche. Elles ne décrivent que ce que le site affiche déjà :
 * aucune note, aucun avis. Le logo est l'icône de l'application, tirée du logo officiel. L'offre du coaching reprend le
 * prix affiché, avant taxes, et n'est annoncée que si le paiement est ouvert : un moteur de recherche ne doit pas
 * proposer un achat impossible.
 */

import type { ContenuPage } from '@/lib/contenu/types';
import { bornesUtc, textesDuChallenge } from '@/lib/domain/campagnes';
import { PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';
import { intlLocale, localePath, type Locale } from '@/lib/i18n/locales';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { descriptionSite } from '@/lib/seo';

const NOM = MARQUE;
const CONTEXTE = 'https://schema.org';

/** L'organisation et le site, liés entre eux, pour la page d'accueil, dans la langue de la page. */
export function siteEtOrganisationJsonLd(
  siteUrl: string,
  langue: Locale = 'fr',
  offreOuverte = false,
): Record<string, unknown> {
  const organisation = {
    '@type': 'Organization',
    '@id': `${siteUrl}/#organisation`,
    name: NOM,
    url: siteUrl,
    logo: `${siteUrl}/icones/icone-512.png`,
    description: descriptionSite(langue),
  };
  const site = {
    '@type': 'WebSite',
    '@id': `${siteUrl}/#site`,
    name: NOM,
    url: siteUrl,
    inLanguage: intlLocale[langue],
    publisher: { '@id': `${siteUrl}/#organisation` },
  };
  const offre = {
    '@type': 'Offer',
    price: (PRIX_ABONNEMENT_HT_CENTS / 100).toFixed(2),
    priceCurrency: 'CAD',
    description: langue === 'en' ? 'Per month, before tax' : 'Par mois, avant taxes',
  };
  const service = {
    '@type': 'Service',
    '@id': `${siteUrl}/#coaching`,
    name: langue === 'en' ? 'Human running coaching' : 'Coaching humain en course à pied',
    provider: { '@id': `${siteUrl}/#organisation` },
    ...(offreOuverte ? { offers: offre } : {}),
  };
  return { '@context': CONTEXTE, '@graph': [organisation, site, service] };
}

/** Des programmes lisent ces données : elles gardent des espaces ordinaires, même là où la page en pose d'insécables. */
function espacesOrdinaires(texte: string): string {
  return texte.replaceAll('\u00a0', ' ');
}

/**
 * Une fiche de cours, dans la langue de la page : son titre, son résumé et son adresse dans cette langue (« /en/… » en
 * anglais). Aucune note, aucune offre.
 */
export function coursJsonLd(page: ContenuPage, siteUrl: string, langue: Locale = 'fr'): Record<string, unknown> {
  return {
    '@context': CONTEXTE,
    '@type': 'Course',
    name: espacesOrdinaires(page.titre),
    description: espacesOrdinaires(page.lead),
    url: `${siteUrl}${localePath(langue, page.href)}`,
    inLanguage: intlLocale[langue],
    isAccessibleForFree: true,
    provider: { '@type': 'Organization', name: NOM, url: siteUrl },
  };
}

/**
 * Un challenge collectif publié : un événement en ligne et gratuit, entre son premier et son dernier instant, à l'heure
 * de son fuseau. Ni lot, ni note, ni nombre de places : la page n'en montre pas.
 */
export function challengeJsonLd(
  challenge: Parameters<typeof textesDuChallenge>[0] & { slug: string; debut: string; fin: string; fuseau: string },
  siteUrl: string,
  langue: Locale,
): Record<string, unknown> {
  const { titre, accroche } = textesDuChallenge(challenge, langue);
  const { ouverture, fermeture } = bornesUtc(challenge);
  const url = `${siteUrl}${localePath(langue, `/challenges/${challenge.slug}`)}`;
  return {
    '@context': CONTEXTE,
    '@type': 'Event',
    name: espacesOrdinaires(titre),
    description: espacesOrdinaires(accroche),
    url,
    inLanguage: intlLocale[langue],
    startDate: ouverture,
    endDate: fermeture,
    isAccessibleForFree: true,
    eventAttendanceMode: `${CONTEXTE}/OnlineEventAttendanceMode`,
    location: { '@type': 'VirtualLocation', url },
    organizer: { '@type': 'Organization', name: NOM, url: siteUrl },
  };
}

/** Caractères à écrire en échappement dans un script : < > &, et les deux séparateurs de ligne Unicode. */
function doitEtreEchappe(caractere: string): boolean {
  const code = caractere.codePointAt(0) ?? 0;
  return caractere === '<' || caractere === '>' || caractere === '&' || code === 0x2028 || code === 0x2029;
}

/**
 * Sérialise une donnée pour un script JSON-LD. Les caractères à risque sont écrits en échappement Unicode,
 * pour qu'aucun texte ne puisse fermer le script. Le résultat se relit avec JSON.parse à l'identique.
 */
export function serialiserJsonLd(donnees: object): string {
  let sortie = '';
  for (const caractere of JSON.stringify(donnees)) {
    if (doitEtreEchappe(caractere)) {
      const code = caractere.codePointAt(0) ?? 0;
      sortie += `\\u${code.toString(16).padStart(4, '0')}`;
    } else {
      sortie += caractere;
    }
  }
  return sortie;
}
