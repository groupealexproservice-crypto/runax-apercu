/**
 * Carte des adresses (SEC-P0-A, docs/securite/acces-autrui.md). Le code est relu à chaque passage : chaque page et chaque
 * route de `app/` a sa fiche dans tests/partages/sec-p0a-pages.ts, avec les lectures d'autrui qu'elle appelle. Une page neuve,
 * ou une page qui en appelle une de plus, fait échouer cette série tant que personne ne l'a classée. Le parcours
 * tests/e2e/sec-p0a-pages.spec.ts demande ensuite chaque adresse au serveur construit, pour chaque rôle.
 */
import { describe, expect, it, vi } from 'vitest';
import { donneesDuTexte, jeuHttp } from '../partages/sec-p0a-lecteurs';
import { PAGES } from '../partages/sec-p0a-pages';
import { AUTRUI } from '../partages/sec-p0a-regles';
import { EQUIPE } from '../partages/sec-p0a-regles-equipe';
import { Site } from './aide-carte';

vi.mock('server-only', () => ({}));

/** Les fichiers de `app/` que Next sert à une adresse. */
const SERVI = /(^|\/)(page|route|manifest|robots|sitemap|icon|apple-icon|opengraph-image|twitter-image)\.tsx?$/;
const D_AUTRUI = new Set([...Object.keys(AUTRUI), ...Object.keys(EQUIPE)]);

const adresses = (site: Site) => [...site.fichiers.keys()].filter((f) => f.startsWith('app/') && SERVI.test(f)).sort();

/** Les lectures d'autrui qu'un fichier appelle, lui-même ou par un composant. Un geste ne s'exécute pas à l'affichage. */
function lecturesDe(site: Site, depart: string): string[] {
  const vus = new Set<string>();
  const lues = new Set<string>();
  const suivre = (fichier: string) => {
    if (vus.has(fichier) || fichier.startsWith('lib/actions/')) return;
    vus.add(fichier);
    for (const { fichier: source, nom } of site.imports.get(fichier)?.values() ?? []) {
      if (source.startsWith('lib/serveur/')) lues.add(`${source.slice(12).replace(/\.tsx?$/, '')}.${nom}`);
      else suivre(source);
    }
  };
  suivre(depart);
  return [...lues].filter((lecture) => D_AUTRUI.has(lecture)).sort();
}

const ecarts = (site: Site) =>
  adresses(site).flatMap((fichier) => {
    const fiche = PAGES[fichier];
    if (!fiche) return [`${fichier} : sans fiche`];
    const lues = lecturesDe(site, fichier).join(', ');
    return lues === [...fiche.lectures].sort().join(', ') ? [] : [`${fichier} : ${lues || 'aucune lecture d’autrui'}`];
  });

describe('carte des adresses', () => {
  const site = new Site();

  it('classe chaque page et chaque route, avec les lectures d’autrui qu’elle appelle', () => {
    expect(ecarts(site)).toEqual([]);
    expect(Object.keys(PAGES).filter((fichier) => !site.fichiers.has(fichier))).toEqual([]);
    expect(adresses(site).length).toBeGreaterThan(100);
  });

  it('demande un objet réel à chaque adresse qui porte un identifiant', () => {
    const avec = Object.keys(PAGES).filter((fichier) => PAGES[fichier]!.objets);
    expect(avec.sort()).toEqual(adresses(site).filter((fichier) => fichier.includes('[')));
  });

  it('ne lit rien d’autrui dans une mise en page : elle ne se relit pas à chaque navigation', () => {
    const communs = [...site.fichiers.keys()].filter((f) =>
      /^app\/(.*\/)?(layout|template|error|not-found)\.tsx$/.test(f),
    );
    expect(communs).toContain('app/mon-espace/layout.tsx');
    expect(communs.flatMap((fichier) => lecturesDe(site, fichier))).toEqual([]);
  });

  it('échoue pour une page neuve, et pour une lecture de plus, même derrière un composant', () => {
    const essai = new Site({
      'app/mon-espace/essai/page.tsx': 'export default function Page() { return null; }',
      'components/objectifs/Saison.tsx':
        "import { filPour } from '@/lib/serveur/suivi'; export const Saison = filPour;",
    });
    const calendrier = 'app/mon-espace/calendrier/page.tsx';
    expect(PAGES[calendrier]!.lectures).not.toContain('suivi.filPour');
    expect(ecarts(essai)).toEqual([
      expect.stringMatching(/^app\/mon-espace\/calendrier\/page\.tsx : .*suivi\.filPour/),
      'app/mon-espace/essai/page.tsx : sans fiche',
    ]);
  });

  it('un identifiant tiré au hasard n’est pas pris pour une donnée, une marque l’est toujours', () => {
    // Next met 21 signes au hasard dans chaque réponse de navigation. Le 30 décembre 2026, ils ont imité une marque.
    const jeu = jeuHttp(new Date('2026-12-30T12:00:00Z'));
    expect([...donneesDuTexte('{"id":"7kHYmQ1491QUFK7nyZ6Lv"}', jeu, '/').keys()]).toEqual([]);
    for (const marque of jeu.marques.keys()) {
      expect([...donneesDuTexte(`<p>${marque.toLowerCase()}</p>`, jeu, '/').keys()]).toEqual([marque]);
    }
  });
});
