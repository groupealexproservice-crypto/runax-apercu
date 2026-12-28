import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contenus } from '@/lib/contenu';
import { coursFiches } from '@/lib/contenu/apprendre';
import { coursFichesEn } from '@/lib/contenu/apprendre-en';
import { coursJsonLd, serialiserJsonLd, siteEtOrganisationJsonLd } from '@/lib/donnees-structurees';
import { DESCRIPTION_SITE } from '@/lib/seo';
import { ICONES } from '../../scripts/marque.mjs';

const SITE = 'https://site.example.test';

/** Mots-clés qui signaleraient une note ou un avis. L'offre du coaching est vérifiée à part, sur l'accueil. */
const INTERDITS = ['aggregateRating', 'review', 'rating'];

function sansInterdit(donnees: object): void {
  const texte = JSON.stringify(donnees);
  for (const mot of INTERDITS) expect(texte).not.toContain(`"${mot}"`);
}

describe('Données structurées de l’accueil', () => {
  const grapheDe = (...arguments_: Parameters<typeof siteEtOrganisationJsonLd>) =>
    siteEtOrganisationJsonLd(...arguments_) as { '@graph': Record<string, unknown>[] };

  it('décrit l’organisation, le site et le coaching, liés entre eux, sans note ni avis', () => {
    const donnees = grapheDe(SITE);
    expect(donnees['@graph']).toHaveLength(3);
    const [organisation, site, service] = donnees['@graph'] as [
      Record<string, unknown>,
      Record<string, unknown>,
      Record<string, unknown>,
    ];

    expect(organisation).toMatchObject({
      '@type': 'Organization',
      '@id': `${SITE}/#organisation`,
      name: 'RUNAX',
      url: SITE,
      logo: `${SITE}/icones/icone-512.png`,
      description: DESCRIPTION_SITE,
    });
    expect(site).toMatchObject({
      '@type': 'WebSite',
      name: 'RUNAX',
      url: SITE,
      inLanguage: 'fr-CA',
      publisher: { '@id': `${SITE}/#organisation` },
    });
    expect(service).toMatchObject({
      '@type': 'Service',
      name: 'Coaching humain en course à pied',
      provider: { '@id': `${SITE}/#organisation` },
    });
    sansInterdit(donnees);
    // Lue par des programmes, la description garde des espaces ordinaires, prix compris.
    expect(DESCRIPTION_SITE).toContain('35 $ CA par mois');
    expect(JSON.stringify(donnees)).not.toContain('\u00a0');
  });

  it('n’annonce le prix que si le paiement est ouvert : un moteur de recherche ne propose pas un achat impossible', () => {
    for (const langue of ['fr', 'en'] as const) {
      expect(JSON.stringify(grapheDe(SITE, langue)), langue).not.toMatch(/"offers"|"price"/);
      const [, , service] = grapheDe(SITE, langue, true)['@graph'];
      expect(service, langue).toMatchObject({
        offers: {
          '@type': 'Offer',
          price: '35.00',
          priceCurrency: 'CAD',
          description: langue === 'fr' ? 'Par mois, avant taxes' : 'Per month, before tax',
        },
      });
      sansInterdit(grapheDe(SITE, langue, true));
    }
  });

  it('le logo annoncé est une image servie par le site : l’icône tirée du logo officiel', () => {
    const [organisation] = siteEtOrganisationJsonLd(SITE)['@graph'] as [{ logo: string }];
    const chemin = `public${new URL(organisation.logo).pathname}`;
    expect(new URL(organisation.logo).origin).toBe(SITE);
    expect(ICONES.map((icone) => icone.chemin)).toContain(chemin);
    expect(existsSync(join(process.cwd(), chemin))).toBe(true);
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
      expect(JSON.stringify(donnees)).not.toContain('"offers"');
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
      expect(JSON.stringify(donnees)).not.toContain('"offers"');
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
