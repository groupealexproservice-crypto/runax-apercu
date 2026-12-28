/** Un espace vide dit ce qui manque, ce qui viendra, et propose une action : aucun écran sans suite. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EtatVide } from '@/components/espace/EtatVide';
import { locales } from '@/lib/i18n/locales';
import { textesCommunaute } from '@/lib/i18n/textes/communaute';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesMesPlans } from '@/lib/i18n/textes/mes-plans';
import { textesPerformance } from '@/lib/i18n/textes/performance';

const texteDe = (html: string) => html.replace(/<[^>]+>/g, '').trim();

describe('espace vide', () => {
  it('met en avant la première phrase et garde le texte entier, dans l’ordre', () => {
    const html = renderToStaticMarkup(
      createElement(
        EtatVide,
        { espace: 'activites', texte: 'Rien ici. Ajoutez une sortie.', suite: 'Elle s’ouvrira d’ici.' },
        createElement('a', { href: '/x' }, 'Ajouter'),
      ),
    );
    expect(html).toContain('<strong>Rien ici.</strong> Ajoutez une sortie. Elle s’ouvrira d’ici.');
    expect(html).toContain('<div class="btn-row"><a href="/x">Ajouter</a></div>');
    // Le trait est un décor : rien de plus à lire.
    expect(html).toContain('<svg viewBox="0 0 24 24" aria-hidden="true"');
  });

  it('chaque texte d’espace vide commence par ce qui manque, puis dit la suite, dans les deux langues', () => {
    for (const langue of locales) {
      const { aucun, aucunSuite } = textesMesPlans[langue].liste;
      for (const texte of [
        textesEspace[langue].journal.vide,
        textesPerformance[langue].vide,
        textesCommunaute[langue].filVide,
        `${aucun} ${aucunSuite}`,
      ]) {
        const html = renderToStaticMarkup(createElement(EtatVide, { espace: 'analyse', texte }));
        expect(texteDe(html)).toBe(texte);
        expect(html).toMatch(/<strong>[^<]{10,60}\.<\/strong> [^<]{20,}/);
      }
    }
  });
});
