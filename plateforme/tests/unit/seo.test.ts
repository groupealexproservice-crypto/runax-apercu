import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import {
  arianeDe,
  cours,
  dureeIso,
  filAriane,
  imagePage,
  organisation,
  siteWeb,
  video,
} from '@/lib/seo';
import { disponibles, equivalentsSitemap } from '@/i18n/routes';
import { fr } from '@/i18n/fr';

const site = new URL('https://exemple.test');
const interdits = /fondateur|founder|ceo|créateur|malek|olympique|méditerranée/i;

describe('données structurées', () => {
  it('décrit BENEX ATHLETIC sans fondateur ni réseau social inventé', () => {
    const org = organisation(site);
    expect(org['@type']).toBe('Organization');
    expect(org.slogan).toBe('Train smarter. Run stronger. Go further.');
    expect(org).not.toHaveProperty('founder');
    expect(org).not.toHaveProperty('sameAs');
    expect(JSON.stringify(org)).not.toMatch(interdits);
    expect(siteWeb(site).publisher).toEqual({ '@id': org['@id'] });
  });

  it('construit le fil d’Ariane depuis la table des routes', () => {
    const maillons = arianeDe('outilMinuteur', 'fr', (id) => fr.nav[id]);
    expect(maillons.map((m) => m.nom)).toEqual(['Accueil', 'Outils', "Minuteur d'intervalles"]);
    expect(arianeDe('accueil', 'fr', (id) => fr.nav[id])).toEqual([]);
    const liste = filAriane(maillons, site) as {
      itemListElement: { position: number; item: string }[];
    };
    expect(liste.itemListElement.map((m) => m.position)).toEqual([1, 2, 3]);
    expect(liste.itemListElement[2]?.item).toBe('https://exemple.test/fr/outils/minuteur');
  });

  it('écrit les durées au format ISO 8601', () => {
    expect(dureeIso(34)).toBe('PT34M');
    expect(dureeIso(90)).toBe('PT1H30M');
    expect(dureeIso(0.5)).toBe('PT30S');
    expect(dureeIso(0)).toBe('PT0S');
  });

  it('rattache chaque cours à BENEX ATHLETIC', () => {
    const c = cours(
      {
        titre: 'Les bases de la foulée',
        resume: 'Résumé',
        chemin: '/fr/cours/les-bases-de-la-foulee',
        niveau: 'Débutant',
        discipline: 'Toutes disciplines',
        theme: 'Technique de course',
        dureeMin: 19,
        publieLe: '2026-12-12',
      },
      site,
    );
    expect(c['@type']).toBe('Course');
    expect(c.timeRequired).toBe('PT19M');
    expect(c.provider).toMatchObject({ name: 'BENEX ATHLETIC' });
  });

  it('ne décrit jamais une vidéo à produire ou de démonstration', () => {
    const base = {
      titre: 'Posture',
      resume: 'Résumé',
      chemin: '/fr/cours/x/posture',
      dureeMin: 4,
      publieLe: '2026-12-12',
      affiche: '/videos/x/affiche.jpg',
      fichier: '/videos/x/video.mp4',
    };
    expect(video({ ...base, statut: 'a-produire' }, site)).toBeNull();
    expect(video({ ...base, statut: 'demonstration' }, site)).toBeNull();
    expect(video({ ...base, statut: 'disponible' }, site)).toMatchObject({
      '@type': 'VideoObject',
      duration: 'PT4M',
    });
  });
});

describe('images de partage et sitemap', () => {
  it('fournit une image existante à chaque page disponible', () => {
    for (const id of disponibles.fr) {
      const image = imagePage(id);
      expect(existsSync(new URL(`../../public${image}`, import.meta.url))).toBe(true);
    }
  });

  it("n'annonce aucun équivalent tant que l'anglais n'est pas traduit", () => {
    expect(equivalentsSitemap('/fr/methode', site)).toEqual([]);
    expect(equivalentsSitemap('/fr/inconnue', site)).toEqual([]);
  });
});
