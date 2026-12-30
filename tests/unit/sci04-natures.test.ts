/**
 * L'écran des moteurs dit de chaque chiffre s'il est observé, estimé ou recommandé, dans les deux langues. Les fiches sont
 * rendues avec des journaux fictifs : un nombre venu des données sans mot au-dessus de lui fait échouer un essai, un mot
 * faux aussi. Les natures attendues sont écrites ici, sans les demander au contrat.
 */
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import * as Fiches from '@/components/performance/FichesMoteurs';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { textesIntelligence } from '@/lib/i18n/textes/intelligence';
import { typographierPour } from '@/lib/i18n/typographie';
import { CATALOGUE_FACTEURS } from '@/lib/intelligence/facteurs';
import { assemblerIntelligence, type InstantaneIntelligence, type SortieIntelligence } from '@/lib/intelligence/moteur';

const JOUR = '2026-12-26';
const ilYA = (jours: number) => ajouterJoursIso(JOUR, -jours);
const LANGUES = ['fr', 'en'] as const;
type Langue = (typeof LANGUES)[number];
type Entree = Parameters<typeof assemblerIntelligence>[0];

const course = (jours: number, champs: Partial<SortieIntelligence> = {}): SortieIntelligence => ({
  ...{ date: ilYA(jours), distanceM: 8000, dureeS: 2400, rpe: 4, deniveleM: null },
  ...{ doublonDe: null, sport: 'course', origine: 'saisie' },
  ...champs,
});
const essai = (dureeS: number) => ({
  ...{ protocole: '5km', date: ilYA(12), distanceM: 5000, dureeS, valideHumain: true },
});
const lire = (champs: Partial<Entree> = {}) =>
  assemblerIntelligence({
    aujourdhui: JOUR,
    sorties: [course(2, { deniveleM: 254 }), course(9), course(16), course(23), course(3, { origine: 'strava' })],
    accordRecuperation: true,
    bilans: [0, 1, 2].map((j) => ({ date: ilYA(j), fatigue: 2, sommeilMin: 450, qualiteSommeil: 4 })),
    distanceCibleM: 10_000,
    ...{ discipline: 'route', objectif: 'courir 10 km', versionProfil: 1, tests: [], seancesManquees: 0 },
    ...champs,
  });
const vide = { sorties: [], bilans: [], distanceCibleM: null, discipline: null, objectif: null };

const LECTURES: Record<string, InstantaneIntelligence> = {
  'quatre courses': lire(),
  'un test validé': lire({ tests: [essai(1440)] }),
  'deux tests contradictoires': lire({ tests: [essai(1440), essai(1500)] }),
  'une charge en hausse': lire({ sorties: [0, 1, 2, 3, 4, 5, 6, 8, 16].map((j) => course(j, { rpe: 9 })) }),
  'une fatigue forte': lire({ bilans: [{ date: JOUR, fatigue: 5, sommeilMin: 300, qualiteSommeil: 1 }] }),
  'une interruption': lire({ sorties: [course(12, { rpe: null }), course(30)], seancesManquees: 3 }),
  'une donnée manquante': lire({ sorties: [course(1, { dureeS: 0 }), course(4)] }),
  'un autre terrain': lire({
    sorties: [course(2, { terrain: 'route' }), course(9), course(16), course(23)],
    terrainVise: 'sentier',
  }),
  'aucune donnée': lire(vide),
};

const html = (lu: InstantaneIntelligence, langue: Langue) =>
  Object.entries(Fiches)
    .filter(([nom]) => nom.startsWith('Fiche'))
    .map(([, Fiche]) =>
      createElement(Fiche as ComponentType<{ lu: InstantaneIntelligence; langue: Langue }>, { lu, langue }),
    )
    .map((fiche) => renderToStaticMarkup(fiche))
    .join('');

const plat = (texte: string) =>
  texte
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

interface Morceau {
  texte: string;
  /** Nature de l'élément le plus proche qui en porte une. */
  nature: string | null;
}

/** Les textes d'un rendu, dans l'ordre, chacun avec la nature qui le couvre. */
function morceaux(rendu: string): Morceau[] {
  const pile: (string | null)[] = [null];
  const lus: Morceau[] = [];
  for (const [balise, attributs = ''] of rendu.matchAll(/<[^>/]+?(\s[^>]*)?>|<\/[^>]+>|[^<]+/g)) {
    if (balise.startsWith('</')) pile.pop();
    else if (!balise.startsWith('<')) lus.push({ texte: plat(balise), nature: pile.at(-1) ?? null });
    else if (!balise.endsWith('/>')) {
      pile.push(/data-nature="([^"]+)"/.exec(attributs)?.[1] ?? pile.at(-1) ?? null);
    }
  }
  return lus;
}

/** Ce qui est écrit d'avance, sans les places laissées aux données : ces nombres-là sont les mêmes pour tout le monde. */
function phrasesFixes(langue: Langue): string[] {
  const textes = (valeur: unknown): string[] =>
    typeof valeur === 'string'
      ? [valeur]
      : typeof valeur === 'object' && valeur !== null
        ? Object.values(valeur).flatMap(textes)
        : [];
  const motifs = Object.values(CATALOGUE_FACTEURS).map((f) => f[langue]);
  return [...textes(textesIntelligence[langue]), ...motifs, ...motifs.map((m) => typographierPour(langue, m))]
    .flatMap((phrase) => plat(phrase).split(/\{\w+\}/))
    .filter((morceau) => /\d/.test(morceau))
    .sort((a, b) => b.length - a.length);
}

describe('chaque chiffre de l’écran des moteurs dit ce qu’il est', () => {
  it('huit fiches sont rendues', () => {
    expect(Object.keys(Fiches).filter((nom) => nom.startsWith('Fiche'))).toHaveLength(8);
  });

  it.each(LANGUES)('%s : aucun nombre venu des données ne se lit sans son mot', (langue) => {
    const fixes = phrasesFixes(langue);
    for (const [nom, lu] of Object.entries(LECTURES)) {
      const nus = morceaux(html(lu, langue))
        .filter((m) => m.nature === null)
        .map((m) => fixes.reduce((reste, phrase) => reste.replaceAll(phrase, ''), m.texte))
        .filter((reste) => /\d/.test(reste));
      expect(nus, nom).toEqual([]);
    }
  });

  it.each(LANGUES)('%s : le mot affiché en tête d’un groupe est celui de sa nature', (langue) => {
    const mots =
      langue === 'fr'
        ? { observee: 'Observé', estimee: 'Estimé', recommandation: 'Recommandé', regle: 'Règle' }
        : { observee: 'Observed', estimee: 'Estimated', recommandation: 'Recommended', regle: 'Rule' };
    const vus = new Set<string>();
    for (const lu of Object.values(LECTURES)) {
      for (const [, nature = '', contenu = ''] of html(lu, langue).matchAll(
        /data-nature="([^"]+)">(.*?)(?=data-nature=|$)/gs,
      )) {
        vus.add(nature);
        expect(plat(contenu.replace(/<[^>]+>/g, ' ')), nature).toContain(mots[nature as keyof typeof mots]);
      }
    }
    expect([...vus].sort()).toEqual(['estimee', 'observee', 'recommandation', 'regle']);
  });

  /** Lecture, phrase attendue en français et en anglais, nature attendue. Les nombres sont refaits à la main. */
  const ATTENDUS: [string, string, string, string][] = [
    // Score du parcours sci-cinq-moteurs : 4 courses sur 12, volumes égaux, une course de 3 km, aucune de 15 km.
    ['quatre courses', 'Score estimé : 64/100', 'Estimated score: 64/100', 'estimee'],
    ['quatre courses', 'régularité 33', 'regularity 33', 'estimee'],
    ['quatre courses', '4 courses, du', '4 runs, from', 'observee'],
    ['quatre courses', 'régularité 25 %', 'regularity 25%', 'regle'],
    // Une course de 40 minutes à 4 d'effort : 160.
    ['quatre courses', 'Charge estimée : 160', 'Estimated load: 160', 'estimee'],
    // 50 + 8 (fatigue) + 10 (sommeil) + 4 (qualité).
    ['quatre courses', 'Indice estimé : 72/100', 'Estimated index: 72/100', 'estimee'],
    ['quatre courses', '26 décembre 2026. La charge', 'December 26, 2026. Recent load', 'observee'],
    // 2 400 s × (10 ÷ 8)^1,06 = 3 040 s ; ± 3 %.
    ['quatre courses', '50:40, fourchette de 49:09 à 52:11', '50:40, range 49:09 to 52:11', 'estimee'],
    ['quatre courses', 'Distance visée : 10 km', 'Target distance: 10 km', 'observee'],
    ['quatre courses', '8 km en 40:00', '8 km in 40:00', 'observee'],
    ['quatre courses', 'Dénivelé noté : 254 m', 'Elevation logged: 254 m', 'observee'],
    ['quatre courses', 'Plus ou moins 3 %', 'Plus or minus 3%', 'estimee'],
    [
      ...['un autre terrain', 'Terrain de l’effort : route. Terrain de la course visée : sentier.'],
      ...['Terrain of the effort: road. Target race terrain: trail.', 'observee'],
    ] as [string, string, string, string],
    ['un autre terrain', 'n’ont pas le même terrain', 'are on different terrain', 'estimee'],
    ['un test validé', '5 km en 24:00', '5 km in 24:00', 'observee'],
    ['un test validé', 'Dernier test validé', 'Latest validated test', 'observee'],
    ['deux tests contradictoires', 'Tests validés contradictoires', 'Conflicting validated tests', 'observee'],
    ['une charge en hausse', 'Un allègement est proposé', 'An easier block is proposed', 'recommandation'],
    ['une charge en hausse', '2520 sur les 7 derniers jours', '2,520 over the last 7 days', 'estimee'],
    [
      'une charge en hausse',
      'dépasse de plus de 30 % celle des 7 jours',
      'more than 30% above the previous 7',
      'estimee',
    ],
    ['une charge en hausse', 'effort ressenti élevé', 'high perceived effort', 'observee'],
    ['une fatigue forte', 'Une journée plus légère est proposée', 'A lighter day is proposed', 'recommandation'],
    ['une fatigue forte', '5 sur 5, déclarée aujourd’hui', '5 out of 5, reported today', 'observee'],
    ['une interruption', 'Une reprise progressive est proposée', 'A gradual return is proposed', 'recommandation'],
    ['une interruption', 'Il y a 12 jours', '12 days ago', 'observee'],
    ['une interruption', '3 sur les 14 derniers jours', '3 over the last 14 days', 'observee'],
    ['quatre courses', '4 séances autorisées, 32 km connus', '4 authorized sessions, 32 km known', 'observee'],
    ['quatre courses', 'Allure médiane sur 28 jours : 5:00', 'Median pace over 28 days: 5:00', 'observee'],
    ['quatre courses', 'Pratique régulière selon', 'Regular practice based', 'estimee'],
    ['quatre courses', 'Total : 32 km, 2:40:00', 'Total: 32 km, 2:40:00', 'observee'],
    ['quatre courses', 'saisie 4, fichier 0', 'manual 4, file 0', 'observee'],
  ];
  it.each(ATTENDUS)('%s : « %s »', (nom, fr, en, nature) => {
    const lu = LECTURES[nom] as InstantaneIntelligence;
    for (const [langue, phrase] of [
      ['fr', fr],
      ['en', en],
    ] as const) {
      const trouves = morceaux(html(lu, langue)).filter((m) =>
        m.texte.replaceAll(' ', '').includes(phrase.replaceAll(' ', '')),
      );
      expect(
        trouves.map((m) => m.nature),
        `${langue} : ${phrase}`,
      ).toContain(nature);
      // La même phrase, écrite d'avance, peut aussi expliquer un autre moteur ; elle n'y prend jamais une autre nature.
      const natures = trouves.flatMap((m) => m.nature ?? []);
      expect([...new Set(natures)], `${langue} : ${phrase}`).toEqual([nature]);
    }
  });

  it('sans donnée, aucune estimation ni recommandation n’est annoncée', () => {
    for (const langue of LANGUES) {
      const natures = morceaux(html(lire(vide), langue)).map((m) => m.nature);
      expect(natures).not.toContain('estimee');
      expect(natures).not.toContain('recommandation');
    }
  });

  it.each(LANGUES)('%s : les signaux qui n’ont pas pu être vérifiés sont nommés avec leur raison', (langue) => {
    const [noms, raison] =
      langue === 'fr'
        ? [
            ['Charge en hausse', 'Rapport des charges élevé', 'Monotonie élevée', 'Allure ralentie'],
            'Il faut au moins deux courses',
          ]
        : [['Load increase', 'High load ratio', 'High monotony', 'Slower pace'], 'It takes at least two runs'];
    const textes = morceaux(html(LECTURES['une interruption'] as InstantaneIntelligence, langue)).map((m) => m.texte);
    for (const nom of noms) expect(textes).toContain(nom);
    expect(textes.some((texte) => texte.startsWith(raison))).toBe(true);
  });
});
