/**
 * Le serveur garde une connexion inactive plus longtemps que le répartiteur placé devant lui. Sinon il la ferme au moment
 * où une demande y part, et la personne reçoit une erreur passagère sans que rien ne soit en panne. Traefik garde les
 * siennes 90 secondes et le répartiteur d'Amazon 60, par défaut ; `next start` seul n'en garde que 5.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const REPARTITEUR_MS = 90_000;
const lire = (chemin: string) => readFileSync(chemin, 'utf8');

/** Durée donnée à chaque `next start` d'un texte ; null pour un lancement qui n'en donne aucune. */
function durees(texte: string): (number | null)[] {
  return [...texte.matchAll(/next start([^\n"'`]*)/g)].map(([, options = '']) => {
    const duree = /--keepAliveTimeout (\d+)/.exec(options)?.[1];
    return duree === undefined ? null : Number(duree);
  });
}

describe('connexions inactives', () => {
  it.each([
    ['le lancement ordinaire, celui de l’image', 'package.json', 1],
    ['la pile du serveur existant', 'infra/preproduction/compose-serveur-existant.yml', 1],
    ['les parcours au navigateur', 'playwright.config.ts', 3],
  ])('%s les garde plus longtemps que le répartiteur', (_quoi, chemin, lancements) => {
    const lues = durees(lire(chemin));
    expect(lues).toHaveLength(lancements);
    for (const duree of lues) expect(duree).toBeGreaterThan(REPARTITEUR_MS);
  });

  it('l’image passe par ce lancement', () => {
    expect(lire('infra/preproduction/Dockerfile')).toContain('CMD ["npm", "start"]');
  });
});
