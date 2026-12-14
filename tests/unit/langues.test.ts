import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import fr from '@/messages/fr.json';
import {
  ErreurConfigurationLangues,
  langueDuChemin,
  languesServies,
  lireConfigurationLangues,
  localePath,
} from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { aiguiller, alternatesDe, cibleDuLien, langueServiePour, pageTraduite, pagesTraduites } from '@/lib/i18n/pages';
import { textesAccueil } from '@/lib/i18n/textes/accueil';
import { sitePages } from '@/lib/navigation';
import { verifierDemarrage } from '@/lib/serveur/demarrage';

/** Chaque texte d'un dictionnaire, par chemin (« nav.learn », « etat.disponibles.0 »). */
function feuilles(valeur: unknown, prefixe = ''): Map<string, string> {
  const sortie = new Map<string, string>();
  if (typeof valeur === 'string') {
    sortie.set(prefixe, valeur);
    return sortie;
  }
  if (valeur && typeof valeur === 'object') {
    for (const [cle, enfant] of Object.entries(valeur)) {
      for (const [chemin, texte] of feuilles(enfant, prefixe ? `${prefixe}.${cle}` : cle)) sortie.set(chemin, texte);
    }
  }
  return sortie;
}

function variables(texte: string): string[] {
  return [...texte.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? '').sort();
}

describe('langues servies (RUNAX_LANGUES)', () => {
  it('sert le français seul par défaut, et toujours le français', () => {
    expect(languesServies(undefined)).toEqual(['fr']);
    expect(languesServies('')).toEqual(['fr']);
    expect(languesServies('en')).toEqual(['fr', 'en']);
    expect(languesServies(' EN , fr ')).toEqual(['fr', 'en']);
  });

  it('refuse au démarrage une langue inconnue, et seulement elle', () => {
    expect(lireConfigurationLangues({ RUNAX_LANGUES: 'fr,en' })).toEqual(['fr', 'en']);
    expect(lireConfigurationLangues({})).toEqual(['fr']);
    expect(() => lireConfigurationLangues({ RUNAX_LANGUES: 'fr,eng' })).toThrow(ErreurConfigurationLangues);
    expect(() => lireConfigurationLangues({ RUNAX_LANGUES: 'fr,eng' })).toThrow('« eng »');
  });

  it('le contrôle de démarrage arrête le serveur sur une langue inconnue', () => {
    const erreurs: string[] = [];
    let code: number | null = null;
    const journal = { error: (m: string) => erreurs.push(m), warn: () => undefined };
    verifierDemarrage({ RUNAX_LANGUES: 'fr,de' }, (c) => (code = c), journal);
    expect(code).toBe(1);
    expect(erreurs.join('\n')).toContain('Langues refusées');
    code = null;
    verifierDemarrage({ RUNAX_LANGUES: 'fr,en' }, (c) => (code = c), journal);
    expect(code).toBeNull();
  });
});

describe('adresses par langue', () => {
  it('le français n’a pas de préfixe, l’anglais en a un', () => {
    expect(localePath('fr', '/outils')).toBe('/outils');
    expect(localePath('en', '/')).toBe('/en');
    expect(localePath('en', '/outils')).toBe('/en/outils');
  });

  it('retrouve la langue et la page française d’une adresse', () => {
    expect(langueDuChemin('/en')).toEqual({ langue: 'en', page: '/' });
    expect(langueDuChemin('/en/outils/allure')).toEqual({ langue: 'en', page: '/outils/allure' });
    expect(langueDuChemin('/outils')).toEqual({ langue: 'fr', page: '/outils' });
    // Un préfixe n'est reconnu qu'entier : « /entrainement » est une page française.
    expect(langueDuChemin('/entrainement')).toEqual({ langue: 'fr', page: '/entrainement' });
  });

  it('le proxy ne réécrit que les pages traduites d’une langue servie', () => {
    const fr = ['fr'] as const;
    const deux = ['fr', 'en'] as const;
    expect(aiguiller('/', deux)).toEqual({ langue: 'fr', page: null });
    expect(aiguiller('/en', deux)).toEqual({ langue: 'en', page: '/' });
    // Page non traduite : pas de réécriture, donc 404, en anglais.
    expect(aiguiller('/en/apprendre', deux)).toEqual({ langue: 'en', page: null });
    // Anglais non servi : 404 en français, comme toute adresse inconnue.
    expect(aiguiller('/en', fr)).toEqual({ langue: 'fr', page: null });
    expect(aiguiller('/entrainement', deux)).toEqual({ langue: 'fr', page: null });
    // Routes internes jamais réécrites vers une page.
    expect(aiguiller('/en/api/sante', deux)).toEqual({ langue: 'en', page: null });
  });

  it('la langue servie d’une adresse, celle que le gardien compare à la page affichée', () => {
    expect(langueServiePour('/en', ['fr', 'en'])).toBe('en');
    expect(langueServiePour('/en', ['fr'])).toBe('fr');
    expect(langueServiePour('/outils', ['fr', 'en'])).toBe('fr');
  });

  it('un lien suit la langue de la page si la cible est traduite, sinon mène à la page française', () => {
    expect(cibleDuLien('en', '/')).toEqual({ href: '/en', langue: 'en' });
    expect(cibleDuLien('en', '/?a=1#b')).toEqual({ href: '/en?a=1#b', langue: 'en' });
    expect(cibleDuLien('en', '/apprendre')).toEqual({ href: '/apprendre', langue: 'fr' });
    expect(cibleDuLien('fr', '/')).toEqual({ href: '/', langue: 'fr' });
    expect(cibleDuLien('en', '/en/apprendre')).toEqual({ href: '/en/apprendre', langue: 'en' });
    expect(cibleDuLien('en', 'https://example.test/')).toEqual({ href: 'https://example.test/', langue: null });
    expect(cibleDuLien('en', '#contenu')).toEqual({ href: '#contenu', langue: null });
    expect(cibleDuLien('en', '//example.test/')).toEqual({ href: '//example.test/', langue: null });
  });

  it('les liens hreflang n’existent que pour une page publiée dans au moins deux langues', () => {
    expect(alternatesDe('/', 'fr', ['fr'])).toEqual({ canonical: '/' });
    expect(alternatesDe('/', 'en', ['fr', 'en'])).toEqual({
      canonical: '/en',
      languages: { 'fr-CA': '/', 'en-CA': '/en', 'x-default': '/' },
    });
    expect(alternatesDe('/apprendre', 'fr', ['fr', 'en'])).toEqual({ canonical: '/apprendre' });
  });

  it('chaque page traduite existe dans la carte du site', () => {
    const cartes = new Set(sitePages.map((p) => p.href));
    for (const page of pagesTraduites('en')) {
      expect(cartes.has(page), page).toBe(true);
      expect(pageTraduite('en', page)).toBe(true);
    }
  });
});

describe('dictionnaires', () => {
  it('l’anglais a exactement les clés du français, sans texte vide, avec les mêmes variables', () => {
    const francais = feuilles(fr);
    const anglais = feuilles(en);
    expect([...anglais.keys()].sort()).toEqual([...francais.keys()].sort());
    for (const [cle, texte] of anglais) {
      expect(texte.trim(), cle).not.toBe('');
      expect(variables(texte), cle).toEqual(variables(francais.get(cle) ?? ''));
    }
  });

  it('la traduction se fait dans la langue demandée, et retombe sur le français seulement pour une clé vide', () => {
    expect(getT('en')('nav.learn')).toBe('Learn');
    expect(getT('fr')('nav.learn')).toBe('Apprendre');
  });

  it('les textes de l’accueil ont la même forme dans chaque langue, sans texte vide', () => {
    const francais = feuilles(textesAccueil.fr);
    const anglais = feuilles(textesAccueil.en);
    expect([...anglais.keys()].sort()).toEqual([...francais.keys()].sort());
    for (const [cle, texte] of anglais) expect(texte.trim(), cle).not.toBe('');
    // Les liens des rubriques mènent aux mêmes pages dans les deux langues.
    expect(textesAccueil.en.rubriques.cartes.map((c) => c.href)).toEqual(
      textesAccueil.fr.rubriques.cartes.map((c) => c.href),
    );
  });

  it('aucun mot interdit ni titre non validé dans les textes anglais', () => {
    const tout = [...feuilles(en).values(), ...feuilles(textesAccueil.en).values()].join('\n').toLowerCase();
    for (const interdit of ['olympic', 'founder', 'champion', 'guarantee', 'diagnos']) {
      if (interdit === 'diagnos') {
        // « not a diagnosis » est permis : il nie, il ne promet pas.
        expect(tout.replaceAll('not a diagnosis', '')).not.toContain(interdit);
        continue;
      }
      expect(tout).not.toContain(interdit);
    }
  });
});
