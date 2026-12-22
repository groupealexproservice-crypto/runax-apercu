import { describe, expect, it } from 'vitest';
import { contenus } from '@/lib/contenu';
import { coursFiches } from '@/lib/contenu/apprendre';
import { coursFichesEn } from '@/lib/contenu/apprendre-en';
import { coursJsonLd, serialiserJsonLd, siteEtOrganisationJsonLd } from '@/lib/donnees-structurees';
import { DESCRIPTION_SITE } from '@/lib/seo';

const SITE = 'https://site.example.test';

/** Mots-clés qui signaleraient une note, un avis ou une offre : rien de tel ne doit figurer dans les données. */
const INTERDITS = ['aggregateRating', 'review', 'rating', 'offers', 'price'];

function sansInterdit(donnees: object): void {
  const texte = JSON.stringify(donnees);
  for (const mot of INTERDITS) expect(texte).not.toContain(`"${mot}"`);
}

describe('Données structurées de l’accueil', () => {
  it('décrit l’organisation et le site, liés entre eux, sans note ni avis', () => {
    const donnees = siteEtOrganisationJsonLd(SITE) as { '@graph': Record<string, unknown>[] };
    expect(donnees['@graph']).toHaveLength(2);
    const [organisation, site] = donnees['@graph'] as [Record<string, unknown>, Record<string, unknown>];

    expect(organisation).toMatchObject({
      '@type': 'Organization',
      '@id': `${SITE}/#organisation`,
      name: 'RUNAX',
      url: SITE,
      description: DESCRIPTION_SITE,
    });
    expect(site).toMatchObject({
      '@type': 'WebSite',
      name: 'RUNAX',
      url: SITE,
      inLanguage: 'fr-CA',
      publisher: { '@id': `${SITE}/#organisation` },
    });
    sansInterdit(donnees);
  });

  it('ne décrit aucun logo : le dépôt ne contient pas de version raster du logo', () => {
    const texte = JSON.stringify(siteEtOrganisationJsonLd(SITE));
    expect(texte).not.toContain('"logo"');
  });
});

describe('Données structurées des fiches de cours', () => {
  it('a au moins une fiche, et chacune porte son titre, son résumé et son adresse', () => {
    expect(coursFiches.length).toBeGreaterThan(0);
    for (const fiche of coursFiches) {
      const donnees = coursJsonLd(fiche, SITE);
      expect(fiche.href.startsWith('/apprendre/cours/')).toBe(true);
      expect(donnees).toMatchObject({
        '@type': 'Course',
        name: fiche.titre,
        description: fiche.lead,
        url: `${SITE}${fiche.href}`,
        inLanguage: 'fr-CA',
        isAccessibleForFree: true,
        provider: { '@type': 'Organization', name: 'RUNAX' },
      });
      // La page servie porte des espaces insécables ; les données, lues par des programmes, gardent celles du texte.
      const servie = contenus.find((page) => page.href === fiche.href);
      expect(servie && coursJsonLd(servie, SITE)).toEqual(donnees);
      sansInterdit(donnees);
    }
  });

  it('en anglais, chaque fiche porte son titre et son résumé anglais, son adresse « /en/… » et sa langue', () => {
    expect(coursFichesEn.map((f) => f.href)).toEqual(coursFiches.map((f) => f.href));
    for (const fiche of coursFichesEn) {
      const donnees = coursJsonLd(fiche, SITE, 'en');
      expect(donnees).toMatchObject({
        '@type': 'Course',
        name: fiche.titre,
        description: fiche.lead,
        url: `${SITE}/en${fiche.href}`,
        inLanguage: 'en-CA',
        isAccessibleForFree: true,
        provider: { '@type': 'Organization', name: 'RUNAX', url: SITE },
      });
      sansInterdit(donnees);
    }
  });
});

describe('Sérialisation pour un script JSON-LD', () => {
  it('relit exactement la donnée et ne peut pas fermer le script', () => {
    const separateur = String.fromCharCode(0x2028);
    const donnee = { nom: `</script><script>alert(1)</script> & “guillemets” ${separateur}` };
    const texte = serialiserJsonLd(donnee);
    expect(texte).not.toMatch(/[<>&]/);
    expect(texte).not.toContain(separateur);
    expect(JSON.parse(texte)).toEqual(donnee);
  });
});
