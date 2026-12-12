import { describe, expect, it } from 'vitest';
import {
  criteresVides,
  ecrireCriteres,
  enregistrerPosition,
  filtrer,
  formaterMinutesSecondes,
  leconsTerminees,
  lireCriteres,
  marquerTerminee,
  progressionVide,
  reprise,
  trancheDuree,
  type CoursFiltrable,
} from '@/domain/cours';
import { resoudreVideo } from '@/domain/videos/fournisseurs';

const lecon = (slug: string, dureeMin: number, titre = slug) => ({
  slug,
  titre,
  resume: '',
  dureeMin,
});
const cours = (o: Partial<CoursFiltrable> & Pick<CoursFiltrable, 'slug'>): CoursFiltrable => ({
  titre: o.slug,
  resume: '',
  discipline: 'toutes',
  theme: 'technique',
  niveau: 'tous',
  ordre: 0,
  publieLe: '2026-12-12',
  lecons: [lecon('a', 5)],
  ...o,
});

const catalogue = [
  cours({
    slug: 'foulee',
    titre: 'Les bases de la foulée',
    ordre: 10,
    niveau: 'debutant',
    lecons: [lecon('a', 6), lecon('b', 7)],
  }),
  cours({
    slug: 'steeple',
    titre: 'Steeple',
    discipline: 'piste',
    theme: 'steeple-piste',
    niveau: 'avance',
    ordre: 20,
    lecons: [lecon('riviere', 25, 'La rivière')],
  }),
  cours({
    slug: 'trail',
    titre: 'Trail',
    discipline: 'trail',
    theme: 'trail',
    niveau: 'intermediaire',
    ordre: 40,
    lecons: [lecon('a', 34)],
  }),
  cours({
    slug: 'mobilite',
    titre: 'Mobilité',
    theme: 'mobilite',
    ordre: 60,
    publieLe: '2027-01-01',
    lecons: [lecon('a', 8)],
  }),
];

describe('vidéothèque : filtres', () => {
  it('sans critère, tout le catalogue dans l’ordre conseillé', () => {
    expect(filtrer(catalogue, criteresVides).map((c) => c.slug)).toEqual([
      'foulee',
      'steeple',
      'trail',
      'mobilite',
    ]);
  });

  it('un cours « toutes disciplines » ou « tous niveaux » reste visible', () => {
    const k = { ...criteresVides, discipline: 'trail' as const };
    expect(filtrer(catalogue, k).map((c) => c.slug)).toEqual(['foulee', 'trail', 'mobilite']);
    const n = { ...criteresVides, niveau: 'avance' as const };
    expect(filtrer(catalogue, n).map((c) => c.slug)).toEqual(['steeple', 'mobilite']);
  });

  it('combine thème, durée et recherche sans accent', () => {
    expect(filtrer(catalogue, { ...criteresVides, duree: 'longue' }).map((c) => c.slug)).toEqual([
      'trail',
    ]);
    expect(
      filtrer(catalogue, { ...criteresVides, recherche: 'RIVIERE' }).map((c) => c.slug),
    ).toEqual(['steeple']);
    expect(
      filtrer(catalogue, { ...criteresVides, recherche: 'foulee bases' }).map((c) => c.slug),
    ).toEqual(['foulee']);
    expect(filtrer(catalogue, { ...criteresVides, theme: 'trail', niveau: 'debutant' })).toEqual(
      [],
    );
  });

  it('trie par durée, date et titre', () => {
    expect(filtrer(catalogue, { ...criteresVides, tri: 'duree' }).map((c) => c.slug)).toEqual([
      'mobilite',
      'foulee',
      'steeple',
      'trail',
    ]);
    expect(filtrer(catalogue, { ...criteresVides, tri: 'recent' })[0]?.slug).toBe('mobilite');
    expect(
      filtrer(catalogue, { ...criteresVides, tri: 'alphabetique' }).map((c) => c.slug),
    ).toEqual(['foulee', 'mobilite', 'steeple', 'trail']);
  });

  it('tranches de durée', () => {
    expect([trancheDuree(14), trancheDuree(15), trancheDuree(30), trancheDuree(31)]).toEqual([
      'courte',
      'moyenne',
      'moyenne',
      'longue',
    ]);
  });

  it('les critères font l’aller-retour par l’adresse et ignorent les valeurs inconnues', () => {
    const k = {
      ...criteresVides,
      discipline: 'piste' as const,
      recherche: 'rivière',
      tri: 'duree' as const,
    };
    expect(lireCriteres(ecrireCriteres(k))).toEqual(k);
    expect(ecrireCriteres(criteresVides)).toBe('');
    expect(lireCriteres('?discipline=lune&tri=x')).toEqual(criteresVides);
  });
});

describe('vidéothèque : progression', () => {
  const c = { lecons: [lecon('un', 5), lecon('deux', 5), lecon('trois', 5)] };

  it('commence par la première leçon', () => {
    expect(reprise(c, undefined)).toMatchObject({
      lecon: { slug: 'un' },
      positionS: 0,
      action: 'commencer',
    });
  });

  it('reprend la leçon commencée à sa position', () => {
    let p = enregistrerPosition(progressionVide(), 'x', 'un', 300, 300, '2026-12-12T10:00:00Z');
    expect(p.cours.x?.un).toMatchObject({ terminee: true, positionS: 0 });
    p = enregistrerPosition(p, 'x', 'deux', 83.7, 300, '2026-12-12T10:05:00Z');
    expect(reprise(c, p.cours.x)).toMatchObject({
      lecon: { slug: 'deux' },
      positionS: 83,
      action: 'reprendre',
    });
    expect(leconsTerminees(c, p.cours.x)).toBe(1);
    expect(p.derniere).toEqual({ cours: 'x', lecon: 'deux' });
  });

  it('une leçon terminée le reste, et tout fini propose de revoir', () => {
    let p = marquerTerminee(progressionVide(), 'x', 'un', 't');
    p = enregistrerPosition(p, 'x', 'un', 10, 300, 't');
    expect(p.cours.x?.un?.terminee).toBe(true);
    p = marquerTerminee(marquerTerminee(p, 'x', 'deux', 't'), 'x', 'trois', 't');
    expect(reprise(c, p.cours.x)?.action).toBe('revoir');
  });

  it('formate les positions', () => {
    expect(formaterMinutesSecondes(83.9)).toBe('1:23');
    expect(formaterMinutesSecondes(5)).toBe('0:05');
  });
});

describe('vidéothèque : fournisseur de vidéo', () => {
  it('une vidéo à produire ne se résout pas', () => {
    expect(resoudreVideo({ statut: 'a-produire' })).toBeNull();
    expect(resoudreVideo({ statut: 'disponible', fournisseur: 'inconnu', id: 'x' })).toBeNull();
  });
  it('le fournisseur local donne sources, sous-titres et affiche', () => {
    const v = resoudreVideo({ statut: 'demonstration', fournisseur: 'local', id: 'demo-lecteur' });
    expect(v?.sources.map((s) => s.type)).toEqual(['video/webm', 'video/mp4']);
    expect(v?.pistes[0]).toMatchObject({ src: '/videos/demo-lecteur/fr.vtt', langue: 'fr' });
  });
});
