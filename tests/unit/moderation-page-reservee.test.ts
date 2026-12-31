import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { textesModeration } from '@/lib/i18n/textes/moderation';

describe('modération réservée au compte', () => {
  it('la page demande une session avant de lire les décisions et les signalements', () => {
    const page = readFileSync('app/mon-espace/moderation/page.tsx', 'utf8');
    expect(page).toContain("exigerUsager('/mon-espace/moderation')");
    expect(page.indexOf('exigerUsager')).toBeLessThan(page.indexOf('decisionsPourAuteur(usager.id, langue)'));
    expect(page.indexOf('exigerUsager')).toBeLessThan(page.indexOf('signalementsDe(usager.id, langue)'));
  });

  it('dit que l’auteur ne voit ni qui a signalé, ni qui a décidé', () => {
    expect(textesModeration.fr.decisions.intro).toMatch(/Vous ne voyez jamais qui a signalé/);
    expect(textesModeration.fr.decisions.intro).toMatch(/quelle personne de l’équipe a décidé/);
    expect(textesModeration.en.decisions.intro).toMatch(/You never see who reported your content/);
    expect(textesModeration.en.decisions.intro).toMatch(/which person on the team decided/);
  });
});
