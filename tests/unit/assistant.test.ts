/** L'aide automatique du site : elle s'appelle « Assistant », sans prénom qu'on prendrait pour celui du coach. */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FournisseurLangue } from '@/components/i18n/Langue';
import { Assistant } from '@/components/layout/Assistant';
import { getT } from '@/lib/i18n/messages';
import { locales, type Locale } from '@/lib/i18n/locales';

const rendre = (langue: Locale, actif: boolean) =>
  renderToStaticMarkup(
    createElement(FournisseurLangue, { langue, langues: locales }, createElement(Assistant, { actif })),
  );

describe('assistant du site', () => {
  it('se nomme « Assistant » dans les deux langues, et se dit automatique une fois activé', () => {
    for (const langue of locales) {
      const mention = { fr: 'automatique', en: 'automated' }[langue];
      expect(rendre(langue, false)).toMatch(/>\s*Assistant<\/button>/);
      expect(rendre(langue, false)).not.toContain(mention);
      expect(rendre(langue, true)).toContain(`Assistant<small>${mention}</small></button>`);
    }
  });

  it('dit qu’il ne remplace ni un coach ni un professionnel de la santé', () => {
    expect(getT('fr')('assistant.disclaimer')).toMatch(/automatique.*ni un coach ni un professionnel de la santé/);
    expect(getT('en')('assistant.disclaimer')).toMatch(/automated.*a coach or a health professional/);
  });

  it('ne porte plus de prénom, ni à l’écran ni dans le code', () => {
    const fichiers = ['app', 'components', 'lib', 'messages'].flatMap((dossier) =>
      readdirSync(path.join(process.cwd(), dossier), { recursive: true, encoding: 'utf8' })
        .filter((chemin) => /\.(?:tsx?|json|css)$/.test(chemin))
        .map((chemin) => path.join(dossier, chemin)),
    );
    const nommes = fichiers.filter((chemin) => /\bAlex\b|\balex-/.test(readFileSync(chemin, 'utf8')));
    expect(nommes).toEqual([]);
  });
});
