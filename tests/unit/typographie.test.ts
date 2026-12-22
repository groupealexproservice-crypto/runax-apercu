import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TexteDuPlan } from '@/components/entrainement/PlanAffiche';
import { contenus, contenusTraduits } from '@/lib/contenu';
import { videosCatalogue } from '@/lib/contenu/videos';
import { DISTANCES_CALCUL, libelleDistance } from '@/lib/domain/riegel';
import { typographier } from '@/lib/i18n/typographie';

describe('typographie française', () => {
  it('garde un signe avec le mot qui le précède, un guillemet avec le mot qu’il ouvre ou ferme', () => {
    expect(typographier('Un repère : « facile » ? Oui ; non !')).toBe(
      'Un repère\u00a0: «\u00a0facile\u00a0»\u00a0? Oui\u00a0; non\u00a0!',
    );
  });

  it('garde un nombre avec ses milliers et son unité, et rien d’autre', () => {
    expect(typographier('au 3 000 m en 10 min, 12 km, 5 %, 35 $')).toBe(
      'au 3\u00a0000\u00a0m en 10\u00a0min, 12\u00a0km, 5\u00a0%, 35\u00a0$',
    );
    expect(typographier('1er juin 2016, 2 participations, 4 semaines')).toBe(
      '1er juin 2016, 2 participations, 4 semaines',
    );
  });

  it('parcourt une page entière sans toucher aux adresses, aux nombres ni aux choix', () => {
    const page = { href: '/a?b=1', titres: ['Un : deux'], carte: { duree: 5, vue: true, vide: null } };
    expect(typographier(page)).toEqual({ ...page, titres: ['Un\u00a0: deux'] });
    expect(page.titres).toEqual(['Un : deux']);
  });

  it('s’applique à tous les contenus français et à eux seuls', () => {
    const francais = JSON.stringify([contenus, videosCatalogue, DISTANCES_CALCUL.map((d) => libelleDistance(d))]);
    expect(francais.match(/.{12} [:;?!»]|« .{12}|\d \d{3}(?!\d)/g)).toBeNull();
    for (const extrait of [
      'La sortie longue\u00a0: tenir',
      'Foulée et cadence\u00a0: courir',
      'au 3\u00a0000\u00a0m steeple',
    ]) {
      expect(francais).toContain(extrait);
    }
    expect(JSON.stringify(contenusTraduits('en'))).not.toContain('\u00a0');
  });

  it('se pose à l’affichage du titre d’un plan enregistré, en français seulement', () => {
    const montrer = (texte: string, langue: 'fr' | 'en', languePage: 'fr' | 'en') =>
      renderToStaticMarkup(createElement(TexteDuPlan, { texte, langue, languePage }));
    expect(montrer('3 000 m · 8 semaines', 'fr', 'fr')).toBe('3\u00a0000\u00a0m · 8 semaines');
    expect(montrer('3 000 m · 8 semaines', 'fr', 'en')).toBe(
      '<span lang="fr-CA">3\u00a0000\u00a0m · 8 semaines</span>',
    );
    expect(montrer('3,000 m · 8 weeks', 'en', 'en')).toBe('3,000 m · 8 weeks');
  });
});
