import { describe, expect, it } from 'vitest';
import { coursFiches } from '@/lib/contenu/apprendre';
import { FOURNISSEURS_CONNECTEURS } from '@/lib/domain/connecteurs';
import { genererPlan } from '@/lib/domain/plan';
import type { Locale } from '@/lib/i18n/locales';
import { textesAccueil } from '@/lib/i18n/textes/accueil';
import { sitePages } from '@/lib/navigation';
import { semaineDExemple } from '@/lib/vitrine/exemple';

/** Ce que l'accueil affirme : rien d'inventé, rien de promis. Une règle par essai. */
const LANGUES = ['fr', 'en'] satisfies Locale[];

/** Tous les textes d'un objet, à plat. */
function textesDe(valeur: unknown): string[] {
  if (typeof valeur === 'string') return [valeur];
  return valeur !== null && typeof valeur === 'object' ? Object.values(valeur).flatMap(textesDe) : [];
}

describe('accueil', () => {
  it('les nombres écrits sont ceux du site : six fiches de cours, cinq outils', () => {
    expect(coursFiches).toHaveLength(6);
    expect(sitePages.filter(({ href }) => href.startsWith('/outils/'))).toHaveLength(5);
    expect(textesDe(textesAccueil.fr.etat.ouverts).join(' ')).toMatch(/six fiches de cours.*cinq outils/);
    expect(textesDe(textesAccueil.en.etat.ouverts).join(' ')).toMatch(/six written lessons.*five tools/);
  });

  it('aucune montre n’est dite reliée tant que le seul connecteur est celui des essais', () => {
    // Un vrai fournisseur ajouté ? Cette ligne échoue, et la phrase de l'accueil est à récrire avec elle.
    expect(FOURNISSEURS_CONNECTEURS).toEqual(['essai']);
    expect(textesAccueil.fr.etat.fermes.montres).toContain('aucune connexion directe');
    expect(textesAccueil.en.etat.fermes.montres).toContain('no direct connection');
  });

  it.each(LANGUES)('ni promesse médicale, ni résultat garanti, ni avis de client (%s)', (langue) => {
    const interdits =
      /guéri|soigne|traitement|sans blessure|garanti|témoign|avis (?:de |des )?(?:client|membre)|nos clients|recommandé par|\bcures?\b|\bheals?\b|treatment|injury[- ]free|guarantee|testimonial|our clients|recommended by|\d\s?(?:%|\/\s?5)/i;
    for (const texte of textesDe(textesAccueil[langue])) expect(texte).not.toMatch(interdits);
  });

  it.each(LANGUES)('la semaine d’exemple vient du générateur, et ses totaux se recalculent (%s)', (langue) => {
    const jour = '2026-12-29';
    const exemple = semaineDExemple(langue, jour);
    const plan = genererPlan(
      {
        discipline: 'route',
        objectif: '10km',
        niveau: 'intermediaire',
        semaines: 12,
        joursDisponibles: [1, 2, 4, 6],
        dureeDepartMin: 160,
      },
      langue,
    );
    expect(exemple.seances).toEqual(plan.semaines[0]?.seances);
    expect(exemple.distanceM).toBe(exemple.sorties.reduce((somme, { distanceM }) => somme + distanceM, 0));
    expect(exemple.minutes * 60).toBe(exemple.sorties.reduce((somme, { dureeS }) => somme + dureeS, 0));
    // Aucune sortie n'est datée du futur, et la séance du jour reste à faire.
    expect(exemple.aujourdhui < jour).toBe(true);
    for (const { date } of exemple.sorties) expect(date < exemple.aujourdhui).toBe(true);
  });
});
