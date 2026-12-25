/**
 * Image d'un récap : ce qu'elle montre tant que rien n'est coché, ce que chaque case ajoute, le texte qui la décrit, et sa
 * mise en page. Les largeurs sont mesurées ici à la louche ; le vrai dessin est vérifié dans un navigateur
 * (tests/e2e/recap.spec.ts).
 */
import { describe, expect, it } from 'vitest';
import {
  CHOIX_PAR_DEFAUT,
  contenuDeLImage,
  elementsProposes,
  texteDeLImage,
  type ChoixImage,
} from '@/components/recap/contenu-image';
import { attendrePolices, mettreEnPage, TAILLE_RECAP, ZONE_LISIBLE, type MiseEnPage } from '@/components/recap/dessin';
import { periodeDe, recapDe, type Periode, type Recap, type SortieRecap } from '@/lib/domain/recap';
import type { Locale } from '@/lib/i18n/locales';

const sortie = (date: string, km: number, dureeS = km * 360): SortieRecap => ({
  id: `${date}-${km}`,
  date,
  titre: 'Boucle du parc',
  sport: 'course',
  distanceM: km * 1000,
  dureeS,
  allure: '6:00 /km',
  deniveleM: null,
  doublonDe: null,
});
/** Un journal qui a tous les repères : une série, du repos, une première distance et un meilleur temps. */
const JOURNAL = [
  ...['2026-01-06', '2026-10-06', '2026-10-13', '2026-10-20', '2026-10-27', '2026-11-10'].map((d) =>
    sortie(d, 5, 1800),
  ),
  ...['2026-12-01', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-12', '2026-12-15'].map((d) =>
    sortie(d, 5, 1700),
  ),
  sortie('2026-12-20', 21.2),
];
function recap(cle: string, aujourdhui = '2026-12-25', journal = JOURNAL): Recap {
  const lu = recapDe(journal, periodeDe(cle) as Periode, aujourdhui);
  if (!lu) throw new Error('Récap attendu.');
  return lu;
}
const TOUT: ChoixImage = { km: true, sorties: true, barres: true, temps: true, reperes: true, pseudo: true };
const RIEN: ChoixImage = { km: false, sorties: false, barres: false, temps: false, reperes: false, pseudo: false };
const contenu = (lu: Recap, choix: ChoixImage, langue: Locale = 'fr') => contenuDeLImage(lu, choix, langue, 'test-ana');
const simple = (texte: string) => texte.replace(/[\u00a0\u202f]/g, ' ');

describe('contenu de l’image', () => {
  it('par défaut, ni nom, ni durée, ni repère daté', () => {
    const lu = recap('2026-12');
    const montre = contenu(lu, CHOIX_PAR_DEFAUT);
    expect(montre).toMatchObject({ titre: ['Décembre', '2026'], reperes: [], pseudo: null });
    const texte = simple(texteDeLImage(lu, montre, 'fr'));
    expect(texte).toBe(
      'Décembre 2026. Jusqu’au 25 décembre 2026. 51,2 km. 7 sorties de course à pied. ' +
        'Semaine par semaine (la plus longue, du 14 au 20 décembre).',
    );
    for (const prive of ['test-ana', 'Boucle du parc', ' h ', '1:']) expect(texte).not.toContain(prive);
  });

  it('chaque case ajoute son élément, et lui seul', () => {
    const lu = recap('2026-12');
    const seul = (element: keyof ChoixImage) =>
      simple(texteDeLImage(lu, contenu(lu, { ...RIEN, [element]: true }), 'fr')).replace(
        'Décembre 2026. Jusqu’au 25 décembre 2026.',
        '',
      );
    expect(seul('km').trim()).toBe('51,2 km.');
    expect(seul('sorties').trim()).toBe('7 sorties de course à pied.');
    expect(seul('temps').trim()).toBe('4 h 57 de course.');
    expect(seul('pseudo').trim()).toBe('@test-ana.');
    expect(seul('barres')).toContain('Semaine par semaine');
    expect(seul('reperes')).toContain('Première course d’au moins 21,1 km dans votre journal');
    expect(simple(texteDeLImage(lu, contenu(lu, RIEN), 'fr'))).toBe('Décembre 2026. Jusqu’au 25 décembre 2026.');
  });

  it('des kilomètres comptés sur une partie de la période disent laquelle', () => {
    const journal = [sortie('2026-11-12', 5), sortie('2026-12-08', 6)];
    const precision = (cle: string, langue: Locale = 'fr') =>
      simple(contenu(recap(cle, '2026-12-25', journal), RIEN, langue).precision ?? '');
    expect(precision('2026')).toBe('Du 12 novembre au 25 décembre 2026.');
    expect(precision('2026-11')).toBe('Du 12 au 30 novembre 2026.');
    expect(precision('2026-12')).toBe('Jusqu’au 25 décembre 2026.');
    expect(precision('2026', 'en')).toBe('From November 12 to December 25, 2026.');
  });

  it('une période finie n’a pas de date ; sans repère, pas de case ; trois repères au plus', () => {
    expect(contenu(recap('2026-11'), TOUT).precision).toBeNull();
    expect(elementsProposes(recap('2026-11'))).toEqual(['km', 'sorties', 'barres', 'temps', 'pseudo']);
    const decembre = recap('2026-12');
    expect(decembre.reperes.length).toBeGreaterThan(3);
    expect(elementsProposes(decembre)).toContain('reperes');
    expect(contenu(decembre, TOUT).reperes).toHaveLength(3);
  });

  it('en anglais, tout se dit en anglais', () => {
    const lu = recap('2026-12');
    expect(simple(texteDeLImage(lu, contenu(lu, { ...TOUT, reperes: false }, 'en'), 'en'))).toBe(
      'December 2026. Up to December 25, 2026. @test-ana. 51.2 km. 7 runs. 4 h 57 min of running. ' +
        'Week by week (the longest, December 14 to 20).',
    );
  });
});

describe('mise en page', () => {
  const mesurer = (texte: string, police: string) => {
    const corps = Number(/(\d+)px/.exec(police)?.[1]);
    return texte.length * corps * (police.includes('Titres') ? 0.46 : 0.56);
  };
  const page = (lu: Recap, choix: ChoixImage, langue: Locale = 'fr') =>
    mettreEnPage(contenu(lu, choix, langue), { titre: 'Titres', texte: 'Textes' }, mesurer);
  /** Boîte de chaque texte : de sa hauteur de majuscule à sa ligne de base. */
  const boites = ({ lignes }: MiseEnPage) =>
    lignes.map(({ texte, police, x, y, alignement }) => {
      const corps = Number(/(\d+)px/.exec(police)?.[1]);
      const large = mesurer(texte, police);
      return { texte, gauche: alignement === 'right' ? x - large : x, haut: y - corps * 0.72, large, bas: y };
    });

  it('tout reste dans la zone lisible, sans chevauchement, même avec chaque case cochée', () => {
    for (const cle of ['2026-12', '2026', '2026-11']) {
      for (const langue of ['fr', 'en'] as const) {
        const mise = page(recap(cle), TOUT, langue);
        const posees = boites(mise);
        for (const [i, a] of posees.entries()) {
          expect(a.gauche, a.texte).toBeGreaterThanOrEqual(60);
          expect(a.gauche + a.large, a.texte).toBeLessThanOrEqual(TAILLE_RECAP.largeur - 80);
          expect(a.haut, a.texte).toBeGreaterThanOrEqual(ZONE_LISIBLE.haut);
          expect(a.bas, a.texte).toBeLessThanOrEqual(ZONE_LISIBLE.bas);
          for (const b of posees.slice(i + 1)) {
            const separees =
              a.bas <= b.haut || b.bas <= a.haut || a.gauche + a.large <= b.gauche || b.gauche + b.large <= a.gauche;
            expect(separees, `${cle} ${langue} : « ${a.texte} » et « ${b.texte} »`).toBe(true);
          }
        }
      }
    }
  });

  it('chaque texte coché est écrit en entier, et chaque barre a son couloir', () => {
    const lu = recap('2026-12');
    const montre = contenu(lu, TOUT);
    const mise = page(lu, TOUT);
    const ecrit = mise.lignes.map(({ texte }) => texte).join(' ');
    for (const texte of [montre.km, montre.pseudo, montre.precision, ...montre.lignes, ...montre.reperes]) {
      expect(ecrit).toContain(texte);
    }
    expect(ecrit).toContain('BENEX ATHLETIC');
    expect(mise.couloirs.map(({ part }) => Math.round(part * 100))).toEqual([19, 76, 100, 0, 0]);
    expect(page(recap('2026'), TOUT).couloirs).toHaveLength(12);
    expect(page(lu, RIEN).couloirs).toEqual([]);
  });
});

describe('polices du dessin', () => {
  const polices = { titre: '"barlow", "barlow Fallback", "Oswald", sans-serif', texte: '"inter", "inter Fallback"' };

  it('attend celles du site, et jamais la police de secours, qui peut manquer sur l’appareil', async () => {
    const demandees: string[] = [];
    let arrivees = 0;
    await attendrePolices(
      {
        load: async (police) => {
          demandees.push(police);
          if (police.includes('Fallback')) throw new DOMException('A network error occurred.', 'NetworkError');
          await Promise.resolve();
          arrivees += 1;
          return [];
        },
      },
      polices,
    );
    expect(arrivees).toBe(demandees.length);
    expect(demandees).toEqual(['800 100px "barlow"', '700 46px "barlow"', '500 40px "inter"']);
  });

  it('une police qui n’arrive pas n’empêche pas le dessin', async () => {
    const load = () => Promise.reject(new DOMException('A network error occurred.', 'NetworkError'));
    await expect(attendrePolices({ load }, polices)).resolves.toBeUndefined();
  });
});
