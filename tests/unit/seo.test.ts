import { describe, expect, it } from 'vitest';
import { estHorsIndex } from '@/lib/seo';

describe('pages hors indexation', () => {
  it("exclut l'espace personnel, l'administration, les comptes et les profils et sorties des membres", () => {
    const prives = [
      '/mon-espace',
      '/mon-espace/sorties/abc',
      '/compte/connexion',
      '/administration/signalements',
      '/api/sante',
      '/communaute/membres/test-coureur',
      '/communaute/sorties/abc',
      '/outils/import',
      '/contact',
    ];
    for (const chemin of prives) {
      expect(estHorsIndex(chemin), chemin).toBe(true);
    }
  });

  it('garde indexables les pages publiques, y compris la communauté et la sortie de Montréal', () => {
    const publics = ['/', '/communaute', '/communaute/sortie-montreal', '/outils/allure', '/legal/confidentialite'];
    for (const chemin of publics) {
      expect(estHorsIndex(chemin), chemin).toBe(false);
    }
  });

  it('ne confond pas un préfixe avec un autre chemin', () => {
    expect(estHorsIndex('/comptes-rendus')).toBe(false);
    expect(estHorsIndex('/communaute/sorties-de-groupe')).toBe(false);
  });
});
